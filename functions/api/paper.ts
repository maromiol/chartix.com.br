/**
 * Paper trading (SIMULAÇÃO) — endpoint D1.
 * GET    /api/paper            → { ok, simulacao, conta, posicoes, movimentos, equity, performance, curva }
 * POST   /api/paper {tipo:"abrir"|"fechar"|"atualizar", ...}
 *
 * Este endpoint NUNCA envia ordem para o mercado: apenas simula.
 * O estado vive em D1 (`paper_conta`, `paper_posicoes`, `paper_movimentacoes`)
 * e é reidratado no motor puro `src/scripts/paper.ts` a cada requisição.
 */

import type { D1 } from "../_shared/db.ts";
import { json, lerCorpoJson } from "../_shared/http.ts";
import { validarSimbolo } from "../_shared/validation.ts";
import {
  abrirPosicao,
  aplicarTrailing,
  atualizarPrecos,
  fecharPosicao,
  criarConta,
  equityDaConta,
  historicoMovimentacoes,
  reconstruirCurva,
  resumoDePerformance,
  serieDeEquity,
  validarConta,
  type ContaPaper,
  type DirecaoPaper,
  type MovimentacaoPaper,
  type PosicaoPaper,
} from "../../src/scripts/paper.ts";

interface Env {
  DB?: D1;
}

const TABELAS = [
  "CREATE TABLE IF NOT EXISTS paper_conta (id TEXT PRIMARY KEY, capital_inicial REAL NOT NULL, custo_por_lado REAL NOT NULL DEFAULT 0, trailing_distancia REAL NOT NULL DEFAULT 0, atualizado_em INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS paper_posicoes (id TEXT PRIMARY KEY, conta_id TEXT NOT NULL, simbolo TEXT NOT NULL, direcao TEXT NOT NULL, quantidade REAL NOT NULL, preco_entrada REAL NOT NULL, preco_atual REAL NOT NULL, stop REAL, stop_inicial REAL, origem_stop TEXT, alvo REAL, custo_por_lado REAL NOT NULL, trailing_distancia REAL, pico REAL NOT NULL, margem REAL NOT NULL, risco_por_unidade REAL, status TEXT NOT NULL, resultado REAL, resultado_r REAL, motivo TEXT, aberta_em INTEGER NOT NULL, fechada_em INTEGER)",
  "CREATE TABLE IF NOT EXISTS paper_movimentacoes (id TEXT PRIMARY KEY, conta_id TEXT NOT NULL, tipo TEXT NOT NULL, posicao_id TEXT NOT NULL, simbolo TEXT NOT NULL, direcao TEXT NOT NULL, preco REAL NOT NULL, quantidade REAL NOT NULL, resultado REAL, resultado_r REAL, motivo TEXT, equity REAL NOT NULL, criado_em INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS ix_paper_posicoes_conta ON paper_posicoes (conta_id, status)",
  "CREATE INDEX IF NOT EXISTS ix_paper_movimentacoes_conta ON paper_movimentacoes (conta_id, criado_em DESC)",
];

const CONTA_PADRAO = "padrao";
const CAPITAL_PADRAO = 10_000;

/** Resposta de erro no padrão dos endpoints existentes, sempre com `simulacao`. */
function falha(mensagem: string, status = 400, codigo = "REQUISICAO_INVALIDA"): Response {
  return json({ ok: false, simulacao: true, erro: mensagem, codigo }, status);
}

async function garantirTabelas(db: D1): Promise<void> {
  for (const sql of TABELAS) {
    await db.prepare(sql).run();
  }
}

interface LinhaConta {
  id: string;
  capital_inicial: number;
  custo_por_lado: number;
  trailing_distancia: number;
}

interface LinhaPosicao {
  id: string;
  conta_id: string;
  simbolo: string;
  direcao: string;
  quantidade: number;
  preco_entrada: number;
  preco_atual: number;
  stop: number | null;
  stop_inicial: number | null;
  origem_stop: string | null;
  alvo: number | null;
  custo_por_lado: number;
  trailing_distancia: number | null;
  pico: number;
  margem: number;
  risco_por_unidade: number | null;
  status: string;
  resultado: number | null;
  resultado_r: number | null;
  motivo: string | null;
  aberta_em: number;
  fechada_em: number | null;
}

interface LinhaMovimento {
  id: string;
  conta_id: string;
  tipo: string;
  posicao_id: string;
  simbolo: string;
  direcao: string;
  preco: number;
  quantidade: number;
  resultado: number | null;
  resultado_r: number | null;
  motivo: string | null;
  equity: number;
  criado_em: number;
}

function maiorSequencia(conta: ContaPaper): number {
  let maior = 0;
  for (const posicao of conta.posicoes) {
    const numero = Number(posicao.id.replace(/^P/, ""));
    if (Number.isFinite(numero) && numero > maior) maior = numero;
  }
  for (const movimentacao of conta.movimentacoes) {
    const numero = Number(movimentacao.id.replace(/^M/, ""));
    if (Number.isFinite(numero) && numero > maior) maior = numero;
  }
  return maior;
}

/** Reconstrói o estado do motor a partir das linhas D1. */
async function carregarConta(db: D1, idConta: string): Promise<ContaPaper> {
  const linha = await db
    .prepare("SELECT id, capital_inicial, custo_por_lado, trailing_distancia FROM paper_conta WHERE id = ?")
    .bind(idConta)
    .first<LinhaConta>();

  const conta = criarConta(linha?.capital_inicial ?? CAPITAL_PADRAO, {
    id: linha?.id ?? idConta,
    custoPorLado: linha?.custo_por_lado ?? 0,
    trailingDistancia: linha?.trailing_distancia ?? 0,
  });

  const posicoes = await db
    .prepare("SELECT * FROM paper_posicoes WHERE conta_id = ? ORDER BY aberta_em ASC")
    .bind(idConta)
    .all<LinhaPosicao>();
  for (const registro of posicoes.results || []) {
    const posicao: PosicaoPaper = {
      id: registro.id,
      simbolo: registro.simbolo,
      direcao: registro.direcao === "short" ? "short" : "long",
      quantidade: registro.quantidade,
      precoEntrada: registro.preco_entrada,
      precoAtual: registro.preco_atual,
      stop: registro.stop,
      stopInicial: registro.stop_inicial,
      origemStop: registro.origem_stop === "trailing" ? "trailing" : registro.origem_stop === "entrada" ? "entrada" : null,
      alvo: registro.alvo,
      custoPorLado: registro.custo_por_lado,
      trailingDistancia: registro.trailing_distancia,
      pico: registro.pico,
      margem: registro.margem,
      riscoPorUnidade: registro.risco_por_unidade,
      status: registro.status === "fechada" ? "fechada" : "aberta",
      resultado: registro.resultado,
      resultadoR: registro.resultado_r,
      motivoFechamento: registro.motivo as PosicaoPaper["motivoFechamento"],
      abertaEm: registro.aberta_em,
      fechadaEm: registro.fechada_em,
    };
    conta.posicoes.push(posicao);
  }

  const movimentos = await db
    .prepare("SELECT * FROM paper_movimentacoes WHERE conta_id = ? ORDER BY criado_em ASC, id ASC")
    .bind(idConta)
    .all<LinhaMovimento>();
  for (const registro of movimentos.results || []) {
    const movimentacao: MovimentacaoPaper = {
      id: registro.id,
      tipo: registro.tipo as MovimentacaoPaper["tipo"],
      posicaoId: registro.posicao_id,
      simbolo: registro.simbolo,
      direcao: registro.direcao === "short" ? "short" : "long",
      preco: registro.preco,
      quantidade: registro.quantidade,
      resultado: registro.resultado,
      resultadoR: registro.resultado_r,
      motivo: registro.motivo as MovimentacaoPaper["motivo"],
      equity: registro.equity,
      criadoEm: registro.criado_em,
    };
    conta.movimentacoes.push(movimentacao);
  }

  conta.pnlRealizado = conta.posicoes
    .filter((posicao) => posicao.status === "fechada")
    .reduce((soma, posicao) => soma + (posicao.resultado ?? 0), 0);
  conta.sequencia = maiorSequencia(conta);
  // A curva de capital é reconstruída a partir do patrimônio de cada
  // movimentação persistida (sem look-ahead: só o passado gravado).
  reconstruirCurva(conta);
  return conta;
}

/** Persiste o estado completo do motor. */
async function salvarConta(db: D1, conta: ContaPaper): Promise<void> {
  const agora = Date.now();
  await db
    .prepare(
      "INSERT INTO paper_conta (id, capital_inicial, custo_por_lado, trailing_distancia, atualizado_em) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET capital_inicial = excluded.capital_inicial, custo_por_lado = excluded.custo_por_lado, trailing_distancia = excluded.trailing_distancia, atualizado_em = excluded.atualizado_em",
    )
    .bind(conta.id, conta.capitalInicial, conta.config.custoPorLado, conta.config.trailingDistancia, agora)
    .run();

  const statements = conta.posicoes.map((posicao) =>
    db
      .prepare(
        "INSERT INTO paper_posicoes (id, conta_id, simbolo, direcao, quantidade, preco_entrada, preco_atual, stop, stop_inicial, origem_stop, alvo, custo_por_lado, trailing_distancia, pico, margem, risco_por_unidade, status, resultado, resultado_r, motivo, aberta_em, fechada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET preco_atual = excluded.preco_atual, stop = excluded.stop, stop_inicial = excluded.stop_inicial, origem_stop = excluded.origem_stop, alvo = excluded.alvo, pico = excluded.pico, status = excluded.status, resultado = excluded.resultado, resultado_r = excluded.resultado_r, motivo = excluded.motivo, fechada_em = excluded.fechada_em",
      )
      .bind(
        posicao.id,
        conta.id,
        posicao.simbolo,
        posicao.direcao,
        posicao.quantidade,
        posicao.precoEntrada,
        posicao.precoAtual,
        posicao.stop,
        posicao.stopInicial,
        posicao.origemStop,
        posicao.alvo,
        posicao.custoPorLado,
        posicao.trailingDistancia,
        posicao.pico,
        posicao.margem,
        posicao.riscoPorUnidade,
        posicao.status,
        posicao.resultado,
        posicao.resultadoR,
        posicao.motivoFechamento,
        posicao.abertaEm,
        posicao.fechadaEm,
      ),
  );

  const jaSalvos = await db
    .prepare("SELECT id FROM paper_movimentacoes WHERE conta_id = ?")
    .bind(conta.id)
    .all<{ id: string }>();
  const conhecidos = new Set((jaSalvos.results || []).map((linha) => linha.id));
  for (const movimentacao of conta.movimentacoes) {
    if (conhecidos.has(movimentacao.id)) continue;
    statements.push(
      db
        .prepare(
          "INSERT INTO paper_movimentacoes (id, conta_id, tipo, posicao_id, simbolo, direcao, preco, quantidade, resultado, resultado_r, motivo, equity, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(
          movimentacao.id,
          conta.id,
          movimentacao.tipo,
          movimentacao.posicaoId,
          movimentacao.simbolo,
          movimentacao.direcao,
          movimentacao.preco,
          movimentacao.quantidade,
          movimentacao.resultado,
          movimentacao.resultadoR,
          movimentacao.motivo,
          movimentacao.equity,
          movimentacao.criadoEm,
        ),
    );
  }

  if (statements.length > 0) await db.batch(statements);
}

function estadoResposta(conta: ContaPaper): Record<string, unknown> {
  const validacao = validarConta(conta);
  return {
    ok: true,
    simulacao: true,
    conta: {
      id: conta.id,
      capitalInicial: conta.capitalInicial,
      custoPorLado: conta.config.custoPorLado,
      trailingDistancia: conta.config.trailingDistancia,
    },
    posicoes: conta.posicoes,
    movimentos: historicoMovimentacoes(conta),
    equity: equityDaConta(conta),
    performance: resumoDePerformance(conta),
    curva: serieDeEquity(conta, 0),
    validacao,
  };
}

function numero(valor: unknown): number | null {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;
  const db = env.DB;
  if (!db) return falha("banco não vinculado (binding DB ausente)", 503, "INDISPONIVEL");

  try {
    await garantirTabelas(db);
    const url = new URL(request.url);
    const idConta = url.searchParams.get("conta") || CONTA_PADRAO;

    if (request.method === "GET") {
      const conta = await carregarConta(db, idConta);
      return json(estadoResposta(conta));
    }

    if (request.method === "POST") {
      const corpo = await lerCorpoJson(request);
      if (!corpo.ok) return falha(corpo.erro);
      const tipo = corpo.valor.tipo;
      if (tipo !== "abrir" && tipo !== "fechar" && tipo !== "atualizar") {
        return falha("tipo deve ser 'abrir', 'fechar' ou 'atualizar'");
      }

      const conta = await carregarConta(db, idConta);

      if (tipo === "abrir") {
        const simbolo = validarSimbolo(corpo.valor.simbolo);
        if (!simbolo.ok) return falha(simbolo.erro);
        const direcaoRaw = corpo.valor.direcao;
        if (direcaoRaw !== "long" && direcaoRaw !== "short") {
          return falha("direção deve ser 'long' ou 'short'");
        }
        const direcao: DirecaoPaper = direcaoRaw;
        const quantidade = numero(corpo.valor.quantidade);
        if (quantidade === null || quantidade <= 0) {
          return falha("quantidade deve ser um número finito maior que zero");
        }
        const preco = numero(corpo.valor.preco);
        if (preco === null || preco <= 0) {
          return falha("preço deve ser um número finito maior que zero");
        }
        const stop = corpo.valor.stop === undefined || corpo.valor.stop === null ? null : numero(corpo.valor.stop);
        if (corpo.valor.stop !== undefined && corpo.valor.stop !== null && stop === null) {
          return falha("stop deve ser um número finito");
        }
        const alvo = corpo.valor.alvo === undefined || corpo.valor.alvo === null ? null : numero(corpo.valor.alvo);
        if (corpo.valor.alvo !== undefined && corpo.valor.alvo !== null && alvo === null) {
          return falha("alvo deve ser um número finito");
        }
        const custo = corpo.valor.custoPorLado === undefined ? undefined : numero(corpo.valor.custoPorLado);
        if (custo !== undefined && (custo === null || custo < 0)) {
          return falha("custo por lado deve ser um número não negativo");
        }
        const trailing = corpo.valor.trailingDistancia === undefined || corpo.valor.trailingDistancia === null
          ? null
          : numero(corpo.valor.trailingDistancia);
        if (corpo.valor.trailingDistancia !== undefined && corpo.valor.trailingDistancia !== null && trailing === null) {
          return falha("distância do trailing deve ser um número finito");
        }

        const resultado = abrirPosicao(conta, {
          simbolo: simbolo.valor,
          direcao,
          quantidade,
          preco,
          stop,
          alvo,
          custoPorLado: custo ?? undefined,
          trailingDistancia: trailing,
        });
        if (!resultado.ok || !resultado.posicao) {
          return falha(resultado.erro ?? "não foi possível abrir a posição");
        }
        await salvarConta(db, conta);
        return json({ ...estadoResposta(conta), acao: "abrir", posicao: resultado.posicao });
      }

      if (tipo === "fechar") {
        const id = corpo.valor.id;
        if (typeof id !== "string" || id.length === 0) {
          return falha("id da posição é obrigatório");
        }
        const preco = numero(corpo.valor.preco);
        if (preco === null || preco <= 0) {
          return falha("preço deve ser um número finito maior que zero");
        }
        const custo = corpo.valor.custoPorLado === undefined ? undefined : numero(corpo.valor.custoPorLado);
        if (custo !== undefined && (custo === null || custo < 0)) {
          return falha("custo por lado deve ser um número não negativo");
        }
        const resultado = fecharPosicao(conta, id, preco, custo ?? undefined);
        if (!resultado.ok || !resultado.fechamento) {
          const inexistente = conta.posicoes.every((posicao) => posicao.id !== id);
          return falha(resultado.erro ?? "não foi possível fechar a posição", inexistente ? 404 : 400, inexistente ? "NAO_ENCONTRADO" : "REQUISICAO_INVALIDA");
        }
        await salvarConta(db, conta);
        return json({ ...estadoResposta(conta), acao: "fechar", fechamento: resultado.fechamento });
      }

      // tipo === "atualizar"
      const precosRaw = corpo.valor.precos;
      if (!precosRaw || typeof precosRaw !== "object" || Array.isArray(precosRaw)) {
        return falha("preços devem ser um objeto com símbolo e preço");
      }
      const precos: Record<string, number> = {};
      for (const [chave, valor] of Object.entries(precosRaw as Record<string, unknown>)) {
        const simbolo = validarSimbolo(chave);
        if (!simbolo.ok) return falha(simbolo.erro);
        const preco = numero(valor);
        if (preco === null || preco <= 0) {
          return falha(`preço inválido para ${simbolo.valor}`);
        }
        precos[simbolo.valor] = preco;
      }
      const resultado = atualizarPrecos(conta, precos);
      if (!resultado.ok) return falha(resultado.erro ?? "não foi possível atualizar os preços");
      const ajustes = [...resultado.ajustes];
      for (const [simbolo, preco] of Object.entries(precos)) {
        const aplicado = aplicarTrailing(conta, preco, simbolo);
        ajustes.push(...aplicado.ajustes);
      }
      await salvarConta(db, conta);
      return json({
        ...estadoResposta(conta),
        acao: "atualizar",
        fechamentos: resultado.fechamentos,
        ajustes,
      });
    }

    return json({ ok: false, simulacao: true, erro: "método não suportado", codigo: "METODO_NAO_SUPORTADO" }, 405, {
      allow: "GET, POST",
    });
  } catch (falhaInterna) {
    console.error("Falha ao executar paper.ts", falhaInterna);
    return falha("erro interno ao acessar o paper trading", 500, "ERRO_INTERNO");
  }
};
