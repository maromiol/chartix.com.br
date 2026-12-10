/**
 * Alertas de indicador e condições compostas — backend em D1.
 * GET    /api/alertas-indicador                  → { itens: [...] }
 * POST   /api/alertas-indicador {simbolo, tipo, ...}
 * PUT    /api/alertas-indicador {id, valor?}
 * DELETE /api/alertas-indicador?id=...
 *
 * A tabela `alertas_indicador` é criada aqui mesmo (CREATE TABLE IF NOT
 * EXISTS), no mesmo padrão adotado pelos demais endpoints.
 */

import type { D1 } from "../_shared/db.ts";
import { erro, json, lerCorpoJson, metodoNaoSuportado } from "../_shared/http.ts";
import { validarId, validarSimbolo } from "../_shared/validation.ts";

interface Env {
  DB?: D1;
}

const TIPOS_ALERTA = [
  "rsi_nivel",
  "rsi_cruzamento",
  "macd_cruzamento",
  "cruzamento_medias",
  "adx_nivel",
  "atr_nivel",
  "preco_linha",
  "composta",
] as const;

type TipoAlerta = (typeof TIPOS_ALERTA)[number];

const INDICADOR_PADRAO: Partial<Record<TipoAlerta, string>> = {
  rsi_nivel: "rsi",
  rsi_cruzamento: "rsi",
  macd_cruzamento: "macd",
  adx_nivel: "adx",
  atr_nivel: "atr",
};

const EXIGE_NIVEL: TipoAlerta[] = ["rsi_nivel", "rsi_cruzamento", "adx_nivel", "atr_nivel"];

const PADRAO_MEDIA = /^(ema|sma|wma|rsi)[0-9]{1,4}$/i;

interface LinhaAlerta {
  id: string;
  simbolo: string;
  tipo: string;
  indicador: string | null;
  nivel: number | null;
  direcao: string | null;
  criado_em: number;
  disparado_em: number | null;
  ativo: number;
  config?: string | null;
}

function ehNumero(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

function ehTipo(valor: unknown): valor is TipoAlerta {
  return typeof valor === "string" && (TIPOS_ALERTA as readonly string[]).includes(valor);
}

async function garantirTabelas(db: D1): Promise<void> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS alertas_indicador (
        id TEXT PRIMARY KEY,
        simbolo TEXT NOT NULL,
        tipo TEXT NOT NULL,
        indicador TEXT,
        nivel REAL,
        direcao TEXT,
        criado_em INTEGER NOT NULL,
        disparado_em INTEGER,
        ativo INTEGER NOT NULL DEFAULT 1
      )`,
    )
    .run();
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS alertas_indicador_detalhe (
        alerta_id TEXT PRIMARY KEY,
        config TEXT NOT NULL,
        criado_em INTEGER NOT NULL
      )`,
    )
    .run();
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS alertas_indicador_chaves (
        chave TEXT PRIMARY KEY,
        alerta_id TEXT NOT NULL,
        criado_em INTEGER NOT NULL
      )`,
    )
    .run();
}

function validarCorpo(corpo: Record<string, unknown>): { ok: true; valor: Record<string, unknown> } | { ok: false; erro: string } {
  const tipo = corpo.tipo;
  if (!ehTipo(tipo)) {
    return { ok: false, erro: `tipo: tipo de alerta desconhecido (use um de: ${TIPOS_ALERTA.join(", ")})` };
  }

  const simbolo = validarSimbolo(corpo.simbolo);
  if (!simbolo.ok) return { ok: false, erro: `simbolo: ${simbolo.erro}` };

  const indicadorPadrao = INDICADOR_PADRAO[tipo];
  let indicador: string | null = null;
  if (indicadorPadrao) {
    const informado = corpo.indicador;
    if (informado !== undefined && informado !== null) {
      if (typeof informado !== "string" || informado.trim().toLowerCase() !== indicadorPadrao) {
        return { ok: false, erro: `indicador: indicador desconhecido para ${tipo} (esperado "${indicadorPadrao}")` };
      }
    }
    indicador = indicadorPadrao;
  } else if (corpo.indicador !== undefined && corpo.indicador !== null) {
    if (typeof corpo.indicador !== "string" || !corpo.indicador.trim()) {
      return { ok: false, erro: "indicador: indicador deve ser texto" };
    }
    indicador = corpo.indicador.trim().toLowerCase();
  }

  let nivel: number | null = null;
  if (EXIGE_NIVEL.includes(tipo)) {
    if (corpo.nivel === undefined || corpo.nivel === null) {
      return { ok: false, erro: "nivel: nível é obrigatório" };
    }
    if (!ehNumero(corpo.nivel)) {
      return { ok: false, erro: "nivel: nível deve ser um número finito" };
    }
    nivel = corpo.nivel;
  } else if (corpo.nivel !== undefined && corpo.nivel !== null) {
    if (!ehNumero(corpo.nivel)) {
      return { ok: false, erro: "nivel: nível deve ser um número finito" };
    }
    nivel = corpo.nivel;
  }

  let direcao: string | null = null;
  if (corpo.direcao !== undefined && corpo.direcao !== null) {
    if (corpo.direcao !== "acima" && corpo.direcao !== "abaixo") {
      return { ok: false, erro: "direcao: direção deve ser 'acima' ou 'abaixo'" };
    }
    if ((tipo === "adx_nivel" || tipo === "atr_nivel") && corpo.direcao !== "acima") {
      return { ok: false, erro: `direcao: ${tipo} só suporta direção 'acima'` };
    }
    direcao = corpo.direcao;
  } else if (tipo === "adx_nivel" || tipo === "atr_nivel") {
    direcao = "acima";
  } else if (tipo !== "composta") {
    return { ok: false, erro: "direcao: direção é obrigatória ('acima' ou 'abaixo')" };
  }

  const config: Record<string, unknown> = {};

  if (tipo === "cruzamento_medias") {
    const rapida = corpo.mediaRapida;
    const lenta = corpo.mediaLenta;
    if (typeof rapida !== "string" || !PADRAO_MEDIA.test(rapida.trim())) {
      return { ok: false, erro: "mediaRapida: média rápida inválida (use ema/sma/wma + período)" };
    }
    if (typeof lenta !== "string" || !PADRAO_MEDIA.test(lenta.trim())) {
      return { ok: false, erro: "mediaLenta: média lenta inválida (use ema/sma/wma + período)" };
    }
    config.mediaRapida = rapida.trim().toLowerCase();
    config.mediaLenta = lenta.trim().toLowerCase();
  }

  if (tipo === "preco_linha") {
    const linha = corpo.linha;
    if (typeof linha !== "string" || !linha.trim()) {
      return { ok: false, erro: "linha: linha é obrigatória" };
    }
    config.linha = linha.trim();
  }

  if (tipo === "composta") {
    const operador = corpo.operador;
    if (operador !== "E" && operador !== "OU") {
      return { ok: false, erro: "operador: operador deve ser 'E' ou 'OU'" };
    }
    const condicoes = corpo.condicoes;
    if (!Array.isArray(condicoes) || condicoes.length === 0) {
      return { ok: false, erro: "condicoes: condição composta exige ao menos uma condição" };
    }
    const normalizadas: Record<string, unknown>[] = [];
    for (const condicao of condicoes) {
      if (typeof condicao !== "object" || condicao === null || Array.isArray(condicao)) {
        return { ok: false, erro: "condicoes: cada condição deve ser um objeto" };
      }
      const item = condicao as Record<string, unknown>;
      if (!ehTipo(item.tipo)) {
        return { ok: false, erro: `condicoes: tipo de alerta desconhecido (use um de: ${TIPOS_ALERTA.join(", ")})` };
      }
      const nivelItem = item.nivel;
      if (nivelItem !== undefined && nivelItem !== null && !ehNumero(nivelItem)) {
        return { ok: false, erro: "condicoes: nível deve ser um número finito" };
      }
      const direcaoItem = item.direcao;
      if (direcaoItem !== undefined && direcaoItem !== null && direcaoItem !== "acima" && direcaoItem !== "abaixo") {
        return { ok: false, erro: "condicoes: direção deve ser 'acima' ou 'abaixo'" };
      }
      normalizadas.push(item);
    }
    config.operador = operador;
    config.condicoes = normalizadas;
  }

  return {
    ok: true,
    valor: { simbolo: simbolo.valor, tipo, indicador, nivel, direcao, config },
  };
}

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;
  const db = env.DB;
  if (!db) return erro("binding DB ausente", 503, "INDISPONIVEL");

  try {
    await garantirTabelas(db);
    const url = new URL(request.url);

    if (request.method === "GET") {
      const r = await db
        .prepare(
          `SELECT a.id, a.simbolo, a.tipo, a.indicador, a.nivel, a.direcao, a.criado_em, a.disparado_em, a.ativo, d.config
             FROM alertas_indicador a
             LEFT JOIN alertas_indicador_detalhe d ON d.alerta_id = a.id
            WHERE a.ativo = 1
            ORDER BY a.criado_em DESC
            LIMIT 200`,
        )
        .all<LinhaAlerta>();
      const itens = (r.results || []).map((linha) => {
        let config: Record<string, unknown> | null = null;
        if (linha.config) {
          try {
            config = JSON.parse(linha.config) as Record<string, unknown>;
          } catch {
            config = null;
          }
        }
        return { ...linha, config };
      });
      return json({ itens });
    }

    if (request.method === "POST") {
      const corpo = await lerCorpoJson(request);
      if (!corpo.ok) return erro(corpo.erro);
      const validado = validarCorpo(corpo.valor);
      if (!validado.ok) return erro(validado.erro);

      const dados = validado.valor as {
        simbolo: string;
        tipo: TipoAlerta;
        indicador: string | null;
        nivel: number | null;
        direcao: string | null;
        config: Record<string, unknown>;
      };

      const chave = request.headers.get("Idempotency-Key");
      if (chave !== null && !/^[A-Za-z0-9_-]{8,100}$/.test(chave)) {
        return erro("Idempotency-Key inválida");
      }

      if (chave !== null) {
        const existente = await db
          .prepare("SELECT alerta_id FROM alertas_indicador_chaves WHERE chave = ?")
          .bind(chave)
          .first<{ alerta_id: string }>();
        if (existente) return json({ ok: true, id: existente.alerta_id, repetido: true });
      }

      const id = crypto.randomUUID();
      const agora = Date.now();
      const config = dados.config;
      const temConfig = Object.keys(config).length > 0;

      const operacoes = [
        db
          .prepare(
            `INSERT INTO alertas_indicador (id, simbolo, tipo, indicador, nivel, direcao, criado_em, ativo)
             VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
          )
          .bind(id, dados.simbolo, dados.tipo, dados.indicador, dados.nivel, dados.direcao, agora),
      ];
      if (temConfig) {
        operacoes.push(
          db
            .prepare("INSERT OR REPLACE INTO alertas_indicador_detalhe (alerta_id, config, criado_em) VALUES (?, ?, ?)")
            .bind(id, JSON.stringify(config), agora),
        );
      }
      if (chave !== null) {
        operacoes.push(
          db
            .prepare("INSERT OR IGNORE INTO alertas_indicador_chaves (chave, alerta_id, criado_em) VALUES (?, ?, ?)")
            .bind(chave, id, agora),
        );
      }
      await db.batch(operacoes);

      if (chave !== null) {
        const registrada = await db
          .prepare("SELECT alerta_id FROM alertas_indicador_chaves WHERE chave = ?")
          .bind(chave)
          .first<{ alerta_id: string }>();
        if (registrada && registrada.alerta_id !== id) {
          // corrida de idempotência: a chave já pertence a outro alerta
          await db.prepare("UPDATE alertas_indicador SET ativo = 0 WHERE id = ?").bind(id).run();
          return json({ ok: true, id: registrada.alerta_id, repetido: true });
        }
      }

      return json({ ok: true, id });
    }

    if (request.method === "PUT") {
      const corpo = await lerCorpoJson(request);
      if (!corpo.ok) return erro(corpo.erro);
      const id = validarId(corpo.valor.id);
      if (!id.ok) return erro(id.erro);
      const alerta = await db
        .prepare("SELECT id FROM alertas_indicador WHERE id = ? AND ativo = 1")
        .bind(id.valor)
        .first<{ id: string }>();
      if (!alerta) return erro("alerta não encontrado", 404, "NAO_ENCONTRADO");
      const disparadoEm = Date.now();
      await db
        .prepare("UPDATE alertas_indicador SET disparado_em = ? WHERE id = ?")
        .bind(disparadoEm, id.valor)
        .run();
      return json({ ok: true, id: id.valor, disparado_em: disparadoEm });
    }

    if (request.method === "DELETE") {
      const idCrua = url.searchParams.get("id");
      if (!idCrua) return erro("id obrigatório");
      const id = validarId(idCrua);
      if (!id.ok) return erro(id.erro);
      const existente = await db
        .prepare("SELECT id FROM alertas_indicador WHERE id = ? AND ativo = 1")
        .bind(id.valor)
        .first<{ id: string }>();
      if (!existente) return erro("alerta não encontrado", 404, "NAO_ENCONTRADO");
      await db.prepare("UPDATE alertas_indicador SET ativo = 0 WHERE id = ?").bind(id.valor).run();
      return json({ ok: true, id: id.valor });
    }

    return metodoNaoSuportado(["GET", "POST", "PUT", "DELETE"]);
  } catch (falha) {
    console.error("Falha ao executar alertas-indicador.ts", falha);
    return erro("erro interno ao acessar os alertas de indicador", 500, "ERRO_INTERNO");
  }
};
