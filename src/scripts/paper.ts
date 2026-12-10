/**
 * Paper trading — motor puro de posições virtuais (SIMULAÇÃO).
 *
 * Regras do módulo:
 * - Nada é executado no mercado: este arquivo só calcula simulação.
 * - Sem DOM e sem I/O: todas as funções recebem e devolvem dados.
 * - Sem look-ahead: nenhuma decisão usa preço posterior ao preço informado.
 * - Sem NaN: funções que não conseguem responder devolvem `null` ou erro
 *   explícito `{ ok: false, erro: "..." }`.
 *
 * Contabilidade da conta:
 * - `patrimonio` = capitalInicial + pnlRealizado + pnlNaoRealizado.
 * - `pnlNaoRealizado` de cada posição é o resultado LÍQUIDO (custos de entrada
 *   e de saída embutidos) se ela fosse fechada agora.
 * - `capitalEmPosicao` é o capital bloqueado (risco inicial de cada posição).
 * - `capitalLivre` = patrimonio - capitalEmPosicao.
 * - O capital bloqueado é liberado no fechamento da posição.
 */

import {
  drawdownMaximo,
  expectancy,
  payoff,
  rmultiple,
  sharpe,
} from "./gestao-risco.ts";
import type { OperacaoRisco } from "./gestao-risco.ts";

export type DirecaoPaper = "long" | "short";

/** Motivo de encerramento de uma posição simulada. */
export type MotivoFechamento = "manual" | "stop" | "take" | "trailing";

/** Tipos de movimentação registrada no histórico da conta. */
export type TipoMovimentacao = "abertura" | "fechamento" | "ajuste_stop";

/** Origem do stop vigente de uma posição. */
export type OrigemStop = "entrada" | "trailing";

export interface ConfigContaPaper {
  /** Custo percentual por lado (ex.: 0,05 = 0,05%). */
  custoPorLado: number;
  /** Distância do trailing stop em % (0 = desativado). */
  trailingDistancia: number;
}

export interface PosicaoPaper {
  id: string;
  simbolo: string;
  direcao: DirecaoPaper;
  quantidade: number;
  precoEntrada: number;
  precoAtual: number;
  /** Stop vigente (inicial ou movido pelo trailing). */
  stop: number | null;
  /** Stop definido na abertura (inalterado pelo trailing). */
  stopInicial: number | null;
  /** Origem do stop vigente. */
  origemStop: OrigemStop | null;
  alvo: number | null;
  custoPorLado: number;
  /** Distância do trailing stop em % desta posição (null = usa o padrão da conta). */
  trailingDistancia: number | null;
  /** Preço mais favorável já visto (máximo em long, mínimo em short). */
  pico: number;
  /** Capital bloqueado pela posição. */
  margem: number;
  /** Risco inicial por unidade (null quando a posição não tem stop). */
  riscoPorUnidade: number | null;
  status: "aberta" | "fechada";
  resultado: number | null;
  resultadoR: number | null;
  motivoFechamento: MotivoFechamento | null;
  abertaEm: number;
  fechadaEm: number | null;
}

export interface MovimentacaoPaper {
  id: string;
  tipo: TipoMovimentacao;
  posicaoId: string;
  simbolo: string;
  direcao: DirecaoPaper;
  preco: number;
  quantidade: number;
  resultado: number | null;
  resultadoR: number | null;
  motivo: MotivoFechamento | null;
  /** Patrimônio da conta logo após a movimentação. */
  equity: number;
  criadoEm: number;
}

export interface PontoCurvaPaper {
  indice: number;
  equity: number;
  pico: number;
  vale: number;
}

export interface ContaPaper {
  simulacao: true;
  id: string;
  capitalInicial: number;
  pnlRealizado: number;
  config: ConfigContaPaper;
  posicoes: PosicaoPaper[];
  movimentacoes: MovimentacaoPaper[];
  curva: PontoCurvaPaper[];
  /** Contador de sequência (ids de posição e de movimentação). */
  sequencia: number;
}

export interface OpcoesAbertura {
  simbolo: string;
  direcao: DirecaoPaper;
  quantidade: number;
  preco: number;
  stop?: number | null;
  alvo?: number | null;
  custoPorLado?: number;
  trailingDistancia?: number | null;
}

export interface ResultadoAbertura {
  ok: boolean;
  simulacao: true;
  posicao?: PosicaoPaper;
  erro?: string;
}

export interface FechamentoPaper {
  posicaoId: string;
  simbolo: string;
  direcao: DirecaoPaper;
  quantidade: number;
  preco: number;
  motivo: MotivoFechamento;
  /** Resultado líquido em moeda. */
  resultado: number;
  /** Resultado em múltiplos de R (null quando não há risco de referência). */
  resultadoR: number | null;
  /** Risco inicial total da posição, em moeda. */
  riscoInicial: number | null;
  equity: number;
}

export interface ResultadoFechamento {
  ok: boolean;
  simulacao: true;
  fechamento?: FechamentoPaper;
  erro?: string;
}

export interface AjustesStopPaper {
  posicaoId: string;
  simbolo: string;
  stopAnterior: number | null;
  stopNovo: number;
}

export interface ResultadoAtualizacao {
  ok: boolean;
  simulacao: true;
  /** Posições fechadas automaticamente pela regra de risco. */
  fechamentos: FechamentoPaper[];
  /** Ajustes de stop (trailing) aplicados nesta atualização. */
  ajustes: AjustesStopPaper[];
  erro?: string;
}

export interface EquityConta {
  simulacao: true;
  capitalLivre: number;
  capitalEmPosicao: number;
  patrimonio: number;
  pnlRealizado: number;
  pnlNaoRealizado: number;
  /** Notional de mercado somado, dividido pelo patrimônio. */
  exposicao: number;
}

export interface ResumoPerformance {
  simulacao: true;
  capitalInicial: number;
  patrimonio: number;
  /** Retorno total em fração (ex.: 0,02 = 2%). */
  retornoTotal: number;
  numeroOperacoes: number;
  posicoesAbertas: number;
  /** Taxa de acerto em % (0..100). */
  taxaAcerto: number;
  /** Soma dos ganhos / soma das perdas; null quando não há perdas. */
  profitFactor: number | null;
  /** Drawdown máximo em fração (negativo ou zero). */
  drawdownMaximo: number;
  /** Sharpe sobre os resultados em R (anualização neutra). */
  sharpe: number | null;
  /** Expectancy em R (null sem operações). */
  expectancy: number | null;
  /** Payoff em R (null sem perdas). */
  payoff: number | null;
  pnlRealizado: number;
  pnlNaoRealizado: number;
}

export interface ResultadoValidacao {
  ok: boolean;
  simulacao: true;
  erros: string[];
}

const EPS = 1e-9;

function finito(valor: number): boolean {
  return typeof valor === "number" && Number.isFinite(valor);
}

function arredondar(valor: number): number {
  if (!Number.isFinite(valor)) return 0;
  if (Math.abs(valor) < EPS) return 0;
  return Math.round(valor * 1e8) / 1e8;
}

/**
 * Cria uma conta simulada.
 * `custoPorLado` e `trailingDistancia` são os padrões da conta.
 */
export function criarConta(
  capitalInicial: number,
  opcoes: { id?: string; custoPorLado?: number; trailingDistancia?: number } = {},
): ContaPaper {
  const capital = finito(capitalInicial) && capitalInicial > 0 ? capitalInicial : 0;
  const custo = opcoes.custoPorLado !== undefined && finito(opcoes.custoPorLado) && opcoes.custoPorLado >= 0
    ? opcoes.custoPorLado
    : 0;
  const trailing = opcoes.trailingDistancia !== undefined && finito(opcoes.trailingDistancia) && opcoes.trailingDistancia > 0
    ? opcoes.trailingDistancia
    : 0;
  return {
    simulacao: true,
    id: opcoes.id ?? "padrao",
    capitalInicial: capital,
    pnlRealizado: 0,
    config: { custoPorLado: custo, trailingDistancia: trailing },
    posicoes: [],
    movimentacoes: [],
    curva: [],
    sequencia: 0,
  };
}

/**
 * Resultado líquido da posição se ela fosse fechada no preço informado.
 * Long: (saída*(1-t) - entrada*(1+t)) * quantidade. Short: sinal invertido.
 * `t` é o custo percentual por lado dividido por 100.
 */
export function resultadoLiquido(
  direcao: DirecaoPaper,
  entrada: number,
  saida: number,
  quantidade: number,
  custoPorLado: number,
): number {
  const t = custoPorLado / 100;
  if (direcao === "long") return arredondar((saida * (1 - t) - entrada * (1 + t)) * quantidade);
  return arredondar((entrada * (1 - t) - saida * (1 + t)) * quantidade);
}

function resultadoEmR(
  direcao: DirecaoPaper,
  entrada: number,
  saida: number,
  custoPorLado: number,
  riscoPorUnidade: number | null,
): number | null {
  if (riscoPorUnidade === null || riscoPorUnidade <= 0) return null;
  const valor = rmultiple(entrada, saida, direcao, { taxaPorLado: custoPorLado, riscoPorUnidade });
  return valor === null ? null : valor;
}

function posicoesAbertas(conta: ContaPaper): PosicaoPaper[] {
  return conta.posicoes.filter((posicao) => posicao.status === "aberta");
}

/**
 * P&L não realizado BRUTO: o custo por lado é reconhecido no fechamento.
 * Assim o patrimônio logo após a abertura é o capital inicial (sem custo
 * antecipado) e o resultado líquido aparece integralmente no fechamento.
 */
function naoRealizadoDaPosicao(posicao: PosicaoPaper): number {
  const direcao = posicao.direcao === "long" ? 1 : -1;
  return arredondar((posicao.precoAtual - posicao.precoEntrada) * posicao.quantidade * direcao);
}

function naoRealizadoTotal(conta: ContaPaper): number {
  return posicoesAbertas(conta).reduce((soma, posicao) => soma + naoRealizadoDaPosicao(posicao), 0);
}

function capitalEmPosicaoTotal(conta: ContaPaper): number {
  return posicoesAbertas(conta).reduce((soma, posicao) => soma + posicao.margem, 0);
}

function patrimonioAtual(conta: ContaPaper): number {
  return conta.capitalInicial + conta.pnlRealizado + naoRealizadoTotal(conta);
}

function registrarMovimentacao(
  conta: ContaPaper,
  dados: Omit<MovimentacaoPaper, "id" | "equity" | "criadoEm">,
): MovimentacaoPaper {
  conta.sequencia += 1;
  const movimentacao: MovimentacaoPaper = {
    ...dados,
    id: `M${conta.sequencia}`,
    equity: patrimonioAtual(conta),
    criadoEm: Date.now(),
  };
  conta.movimentacoes.push(movimentacao);
  registrarPontoCurva(conta);
  return movimentacao;
}

function registrarPontoCurva(conta: ContaPaper): void {
  const equity = patrimonioAtual(conta);
  const anterior = conta.curva[conta.curva.length - 1];
  const pico = Math.max(anterior?.pico ?? equity, equity);
  const vale = Math.min(anterior?.vale ?? equity, equity);
  if (anterior && Math.abs(anterior.equity - equity) < EPS) {
    anterior.pico = pico;
    anterior.vale = vale;
    return;
  }
  conta.curva.push({ indice: anterior ? anterior.indice + 1 : 0, equity, pico, vale });
}

function distanciaTrailingDaPosicao(conta: ContaPaper, posicao: PosicaoPaper): number | null {
  if (posicao.trailingDistancia !== null) {
    return posicao.trailingDistancia > 0 ? posicao.trailingDistancia : null;
  }
  return conta.config.trailingDistancia > 0 ? conta.config.trailingDistancia : null;
}

/** Nível do trailing stop calculado a partir do pico/vale acumulado. */
function nivelTrailing(posicao: PosicaoPaper, distancia: number, pico: number): number {
  return posicao.direcao === "long"
    ? pico * (1 - distancia / 100)
    : pico * (1 + distancia / 100);
}

/**
 * Abre uma posição simulada.
 * Valida direção, quantidade, preço e coerência de stop/alvo.
 * Devolve `{ ok: false, erro }` quando os dados não são válidos.
 */
export function abrirPosicao(conta: ContaPaper, opcoes: OpcoesAbertura): ResultadoAbertura {
  const simbolo = typeof opcoes.simbolo === "string" ? opcoes.simbolo.trim().toUpperCase() : "";
  if (!simbolo) return { ok: false, simulacao: true, erro: "símbolo é obrigatório" };
  if (opcoes.direcao !== "long" && opcoes.direcao !== "short") {
    return { ok: false, simulacao: true, erro: "direção deve ser 'long' ou 'short'" };
  }
  if (!finito(opcoes.quantidade) || opcoes.quantidade <= 0) {
    return { ok: false, simulacao: true, erro: "quantidade deve ser maior que zero" };
  }
  if (!finito(opcoes.preco) || opcoes.preco <= 0) {
    return { ok: false, simulacao: true, erro: "preço deve ser maior que zero" };
  }
  const stop = opcoes.stop === undefined || opcoes.stop === null ? null : opcoes.stop;
  const alvo = opcoes.alvo === undefined || opcoes.alvo === null ? null : opcoes.alvo;
  if (stop !== null && (!finito(stop) || stop <= 0)) {
    return { ok: false, simulacao: true, erro: "stop deve ser um preço positivo" };
  }
  if (alvo !== null && (!finito(alvo) || alvo <= 0)) {
    return { ok: false, simulacao: true, erro: "alvo deve ser um preço positivo" };
  }
  if (stop !== null) {
    const coerente = opcoes.direcao === "long" ? stop < opcoes.preco : stop > opcoes.preco;
    if (!coerente) {
      return {
        ok: false,
        simulacao: true,
        erro: opcoes.direcao === "long"
          ? "stop de long deve ficar abaixo do preço de entrada"
          : "stop de short deve ficar acima do preço de entrada",
      };
    }
  }
  if (alvo !== null) {
    const coerente = opcoes.direcao === "long" ? alvo > opcoes.preco : alvo < opcoes.preco;
    if (!coerente) {
      return {
        ok: false,
        simulacao: true,
        erro: opcoes.direcao === "long"
          ? "alvo de long deve ficar acima do preço de entrada"
          : "alvo de short deve ficar abaixo do preço de entrada",
      };
    }
  }
  const custoPorLado = opcoes.custoPorLado !== undefined ? opcoes.custoPorLado : conta.config.custoPorLado;
  if (!finito(custoPorLado) || custoPorLado < 0) {
    return { ok: false, simulacao: true, erro: "custo por lado deve ser um número não negativo" };
  }
  const trailing = opcoes.trailingDistancia !== undefined ? opcoes.trailingDistancia : null;
  if (trailing !== null && (!finito(trailing) || trailing < 0)) {
    return { ok: false, simulacao: true, erro: "distância do trailing deve ser não negativa" };
  }

  const riscoPorUnidade = stop === null ? null : Math.abs(opcoes.preco - stop);
  // Capital bloqueado: risco inicial quando há stop; notional quando não há.
  const margem = riscoPorUnidade !== null ? riscoPorUnidade * opcoes.quantidade : opcoes.preco * opcoes.quantidade;
  const patrimonio = patrimonioAtual(conta);
  if (margem > patrimonio) {
    return { ok: false, simulacao: true, erro: "capital livre insuficiente para o risco da posição" };
  }

  conta.sequencia += 1;
  const posicao: PosicaoPaper = {
    id: `P${conta.sequencia}`,
    simbolo,
    direcao: opcoes.direcao,
    quantidade: opcoes.quantidade,
    precoEntrada: opcoes.preco,
    precoAtual: opcoes.preco,
    stop,
    stopInicial: stop,
    origemStop: stop === null ? null : "entrada",
    alvo,
    custoPorLado,
    trailingDistancia: trailing,
    pico: opcoes.preco,
    margem,
    riscoPorUnidade,
    status: "aberta",
    resultado: null,
    resultadoR: null,
    motivoFechamento: null,
    abertaEm: Date.now(),
    fechadaEm: null,
  };
  conta.posicoes.push(posicao);
  registrarMovimentacao(conta, {
    tipo: "abertura",
    posicaoId: posicao.id,
    simbolo: posicao.simbolo,
    direcao: posicao.direcao,
    preco: posicao.precoEntrada,
    quantidade: posicao.quantidade,
    resultado: null,
    resultadoR: null,
    motivo: null,
  });
  return { ok: true, simulacao: true, posicao };
}

/**
 * Preço de execução no gatilho.
 * Stop e trailing preenchem pelo pior preço quando o preço já passou do nível
 * (gap). Take profit preenche no nível do alvo.
 */
function precoDeFechamento(
  direcao: DirecaoPaper,
  nivel: number,
  preco: number,
  motivo: MotivoFechamento,
): number {
  if (motivo === "take") return nivel;
  return direcao === "long" ? Math.min(nivel, preco) : Math.max(nivel, preco);
}

function encerrarPosicao(
  conta: ContaPaper,
  posicao: PosicaoPaper,
  preco: number,
  motivo: MotivoFechamento,
): FechamentoPaper {
  const resultado = resultadoLiquido(
    posicao.direcao,
    posicao.precoEntrada,
    preco,
    posicao.quantidade,
    posicao.custoPorLado,
  );
  const resultadoR = resultadoEmR(
    posicao.direcao,
    posicao.precoEntrada,
    preco,
    posicao.custoPorLado,
    posicao.riscoPorUnidade,
  );
  posicao.precoAtual = preco;
  posicao.status = "fechada";
  posicao.resultado = arredondar(resultado);
  posicao.resultadoR = resultadoR;
  posicao.motivoFechamento = motivo;
  posicao.fechadaEm = Date.now();
  conta.pnlRealizado = arredondar(conta.pnlRealizado + resultado);
  registrarMovimentacao(conta, {
    tipo: "fechamento",
    posicaoId: posicao.id,
    simbolo: posicao.simbolo,
    direcao: posicao.direcao,
    preco,
    quantidade: posicao.quantidade,
    resultado: posicao.resultado,
    resultadoR,
    motivo,
  });
  return {
    posicaoId: posicao.id,
    simbolo: posicao.simbolo,
    direcao: posicao.direcao,
    quantidade: posicao.quantidade,
    preco,
    motivo,
    resultado: posicao.resultado as number,
    resultadoR,
    riscoInicial: posicao.riscoPorUnidade !== null ? posicao.riscoPorUnidade * posicao.quantidade : null,
    equity: patrimonioAtual(conta),
  };
}

/**
 * Fecha manualmente uma posição simulada no preço informado.
 * Devolve o resultado em moeda e em múltiplos de R.
 */
export function fecharPosicao(
  conta: ContaPaper,
  idPosicao: string,
  preco: number,
  custoPorLado?: number,
): ResultadoFechamento {
  const posicao = conta.posicoes.find((item) => item.id === idPosicao);
  if (!posicao) return { ok: false, simulacao: true, erro: "posição não encontrada" };
  if (posicao.status !== "aberta") {
    return { ok: false, simulacao: true, erro: "posição já está fechada" };
  }
  if (!finito(preco) || preco <= 0) {
    return { ok: false, simulacao: true, erro: "preço deve ser um número finito maior que zero" };
  }
  if (custoPorLado !== undefined) {
    if (!finito(custoPorLado) || custoPorLado < 0) {
      return { ok: false, simulacao: true, erro: "custo por lado deve ser um número não negativo" };
    }
    posicao.custoPorLado = custoPorLado;
  }
  const fechamento = encerrarPosicao(conta, posicao, preco, "manual");
  return { ok: true, simulacao: true, fechamento };
}

/**
 * Atualiza os preços de mercado e aplica a regra de risco.
 *
 * Para cada posição com preço informado:
 * - atualiza o valor de mercado e o P&L não realizado;
 * - dispara stop, take profit ou trailing stop (fechamento automático);
 * - devolve os fechamentos com o motivo de cada um.
 *
 * O trailing usa o pico/vale ANTERIOR (sem look-ahead sobre o próprio preço).
 */
export function atualizarPrecos(
  conta: ContaPaper,
  precos: Record<string, number>,
): ResultadoAtualizacao {
  const fechamentos: FechamentoPaper[] = [];
  const ajustes: AjustesStopPaper[] = [];
  if (!precos || typeof precos !== "object" || Array.isArray(precos)) {
    return { ok: false, simulacao: true, fechamentos, ajustes, erro: "preços devem ser um objeto" };
  }
  for (const posicao of posicoesAbertas(conta)) {
    const preco = precos[posicao.simbolo];
    if (preco === undefined) continue;
    if (!finito(preco) || preco <= 0) {
      return { ok: false, simulacao: true, fechamentos, ajustes, erro: `preço inválido para ${posicao.simbolo}` };
    }

    const distancia = distanciaTrailingDaPosicao(conta, posicao);
    const picoAnterior = posicao.pico;
    // Nível de trailing calculado com o pico ANTERIOR (sem look-ahead).
    const candidatoAnterior = distancia !== null ? nivelTrailing(posicao, distancia, picoAnterior) : null;

    // Stop efetivo no instante: o mais próximo do preço entre o stop definido
    // na abertura e o nível de trailing do pico anterior.
    let nivelEfetivo: number | null = null;
    let origemEfetiva: OrigemStop | null = null;
    if (posicao.stopInicial !== null) {
      nivelEfetivo = posicao.stopInicial;
      origemEfetiva = "entrada";
    }
    if (candidatoAnterior !== null) {
      const maisApertado = nivelEfetivo === null
        || (posicao.direcao === "long" ? candidatoAnterior > nivelEfetivo : candidatoAnterior < nivelEfetivo);
      if (maisApertado) {
        nivelEfetivo = candidatoAnterior;
        origemEfetiva = "trailing";
      }
    }

    let motivo: MotivoFechamento | null = null;
    let nivel: number | null = null;
    if (nivelEfetivo !== null) {
      const disparado = posicao.direcao === "long" ? preco <= nivelEfetivo : preco >= nivelEfetivo;
      if (disparado) {
        nivel = nivelEfetivo;
        motivo = origemEfetiva === "trailing" ? "trailing" : "stop";
      }
    }
    if (motivo === null && posicao.alvo !== null) {
      const atingido = posicao.direcao === "long" ? preco >= posicao.alvo : preco <= posicao.alvo;
      if (atingido) {
        nivel = posicao.alvo;
        motivo = "take";
      }
    }

    if (motivo !== null && nivel !== null) {
      const precoExecucao = precoDeFechamento(posicao.direcao, nivel, preco, motivo);
      fechamentos.push(encerrarPosicao(conta, posicao, precoExecucao, motivo));
      continue;
    }

    posicao.precoAtual = preco;
    posicao.pico = posicao.direcao === "long"
      ? Math.max(posicao.pico, preco)
      : Math.min(posicao.pico, preco);

    // Materializa o trailing: move o stop vigente quando ele melhora.
    if (distancia !== null) {
      const novoNivel = nivelTrailing(posicao, distancia, posicao.pico);
      const protege = posicao.direcao === "long" ? novoNivel < preco : novoNivel > preco;
      const melhora = posicao.stop === null
        || (posicao.direcao === "long" ? novoNivel > posicao.stop : novoNivel < posicao.stop);
      if (protege && melhora) {
        const stopAnterior = posicao.stop;
        posicao.stop = novoNivel;
        posicao.origemStop = "trailing";
        ajustes.push({ posicaoId: posicao.id, simbolo: posicao.simbolo, stopAnterior, stopNovo: novoNivel });
        registrarMovimentacao(conta, {
          tipo: "ajuste_stop",
          posicaoId: posicao.id,
          simbolo: posicao.simbolo,
          direcao: posicao.direcao,
          preco: novoNivel,
          quantidade: posicao.quantidade,
          resultado: null,
          resultadoR: null,
          motivo: "trailing",
        });
      }
    }
  }
  return { ok: true, simulacao: true, fechamentos, ajustes };
}

/**
 * Aplica o trailing stop: move o stop do pico (long) ou do vale (short)
 * conforme a distância configurada na posição ou na conta.
 */
export function aplicarTrailing(
  conta: ContaPaper,
  preco: number,
  simbolo?: string,
): { ok: boolean; simulacao: true; ajustes: AjustesStopPaper[]; erro?: string } {
  const ajustes: AjustesStopPaper[] = [];
  if (!finito(preco) || preco <= 0) {
    return { ok: false, simulacao: true, ajustes, erro: "preço deve ser um número finito maior que zero" };
  }
  const filtro = simbolo !== undefined ? simbolo.trim().toUpperCase() : null;
  for (const posicao of posicoesAbertas(conta)) {
    if (filtro !== null && posicao.simbolo !== filtro) continue;
    const distancia = distanciaTrailingDaPosicao(conta, posicao);
    if (distancia === null) continue;
    // Preço além do stop é gatilho de fechamento, não motivo para trailing.
    if (posicao.stop !== null && (posicao.direcao === "long" ? preco <= posicao.stop : preco >= posicao.stop)) {
      continue;
    }
    posicao.precoAtual = preco;
    posicao.pico = posicao.direcao === "long"
      ? Math.max(posicao.pico, preco)
      : Math.min(posicao.pico, preco);
    const novoNivel = nivelTrailing(posicao, distancia, posicao.pico);
    const protege = posicao.direcao === "long" ? novoNivel < preco : novoNivel > preco;
    if (!protege) continue;
    if (posicao.stop !== null && (posicao.direcao === "long" ? novoNivel <= posicao.stop : novoNivel >= posicao.stop)) {
      continue;
    }
    const stopAnterior = posicao.stop;
    posicao.stop = novoNivel;
    posicao.origemStop = "trailing";
    ajustes.push({ posicaoId: posicao.id, simbolo: posicao.simbolo, stopAnterior, stopNovo: novoNivel });
    registrarMovimentacao(conta, {
      tipo: "ajuste_stop",
      posicaoId: posicao.id,
      simbolo: posicao.simbolo,
      direcao: posicao.direcao,
      preco: novoNivel,
      quantidade: posicao.quantidade,
      resultado: null,
      resultadoR: null,
      motivo: "trailing",
    });
  }
  return { ok: true, simulacao: true, ajustes };
}

/** Situação patrimonial da conta simulada. */
export function equityDaConta(conta: ContaPaper): EquityConta {
  const pnlNaoRealizado = arredondar(naoRealizadoTotal(conta));
  const capitalEmPosicao = arredondar(capitalEmPosicaoTotal(conta));
  const patrimonio = arredondar(patrimonioAtual(conta));
  const notional = posicoesAbertas(conta).reduce(
    (soma, posicao) => soma + posicao.quantidade * posicao.precoAtual,
    0,
  );
  const exposicao = patrimonio > 0 ? arredondar(notional / patrimonio) : 0;
  return {
    simulacao: true,
    capitalLivre: arredondar(patrimonio - capitalEmPosicao),
    capitalEmPosicao,
    patrimonio,
    pnlRealizado: arredondar(conta.pnlRealizado),
    pnlNaoRealizado,
    exposicao,
  };
}

/** Histórico completo de movimentações da conta (abertura, fechamento, ajuste de stop). */
export function historicoMovimentacoes(conta: ContaPaper): MovimentacaoPaper[] {
  return conta.movimentacoes.map((movimentacao) => ({ ...movimentacao }));
}

function interpolar(serie: PontoCurvaPaper[], pontos: number): PontoCurvaPaper[] {
  if (pontos <= 0 || serie.length === 0) return [];
  if (pontos === 1) return [{ ...serie[serie.length - 1], indice: 0 }];
  const saida: PontoCurvaPaper[] = [];
  const ultimo = serie.length - 1;
  for (let i = 0; i < pontos; i += 1) {
    const posicao = (i / (pontos - 1)) * ultimo;
    const esquerda = Math.floor(posicao);
    const direita = Math.min(esquerda + 1, ultimo);
    const peso = posicao - esquerda;
    const a = serie[esquerda];
    const b = serie[direita];
    saida.push({
      indice: i,
      equity: arredondar(a.equity + (b.equity - a.equity) * peso),
      pico: arredondar(a.pico + (b.pico - a.pico) * peso),
      vale: arredondar(a.vale + (b.vale - a.vale) * peso),
    });
  }
  return saida;
}

/**
 * Reconstrói a curva de capital a partir do histórico de movimentações.
 * Usado ao reidratar uma conta persistida: cada movimentação guarda o
 * patrimônio do instante, então a curva é exatamente a série histórica.
 */
export function reconstruirCurva(conta: ContaPaper): PontoCurvaPaper[] {
  const pontos: PontoCurvaPaper[] = [];
  let pico = -Infinity;
  let vale = Infinity;
  for (const movimentacao of conta.movimentacoes) {
    const equity = movimentacao.equity;
    if (!finito(equity)) continue;
    pico = Math.max(pico, equity);
    vale = Math.min(vale, equity);
    const anterior = pontos[pontos.length - 1];
    if (anterior && Math.abs(anterior.equity - equity) < EPS) {
      anterior.pico = pico;
      anterior.vale = vale;
      continue;
    }
    pontos.push({ indice: pontos.length, equity: arredondar(equity), pico: arredondar(pico), vale: arredondar(vale) });
  }
  conta.curva = pontos;
  return pontos;
}

/**
 * Curva de capital para o gráfico.
 * `pontos` = quantidade de pontos desejada (0 ou menos devolve a série bruta).
 */
export function serieDeEquity(conta: ContaPaper, pontos = 0): PontoCurvaPaper[] {
  const base = conta.curva.map((ponto) => ({ ...ponto }));
  if (base.length === 0) return [];
  if (pontos > 0 && pontos !== base.length) return interpolar(base, pontos);
  return base;
}

function operacoesParaRisco(conta: ContaPaper): OperacaoRisco[] {
  return conta.posicoes
    .filter((posicao) => posicao.status === "fechada" && posicao.resultadoR !== null)
    .map((posicao, indice) => ({
      entrada: posicao.precoEntrada,
      saida: posicao.precoAtual,
      direcao: posicao.direcao,
      resultadoR: posicao.resultadoR as number,
      duracaoBarras: indice + 1,
    }));
}

/** Resumo de performance da conta simulada. */
export function resumoDePerformance(conta: ContaPaper): ResumoPerformance {
  const equity = equityDaConta(conta);
  const fechadas = conta.posicoes.filter((posicao) => posicao.status === "fechada");
  const resultados = fechadas.map((posicao) => posicao.resultado ?? 0);
  const ganhos = resultados.filter((valor) => valor > 0);
  const perdas = resultados.filter((valor) => valor <= 0);
  const somaGanho = ganhos.reduce((soma, valor) => soma + valor, 0);
  const somaPerda = Math.abs(perdas.reduce((soma, valor) => soma + valor, 0));
  const profitFactor = somaPerda > 0 ? somaGanho / somaPerda : somaGanho > 0 ? null : 0;
  const taxaAcerto = fechadas.length > 0 ? (ganhos.length / fechadas.length) * 100 : 0;

  const operacoes = operacoesParaRisco(conta);
  const serie = serieDeEquity(conta, 0).map((ponto) => ponto.equity);
  const rs = operacoes.map((operacao) => operacao.resultadoR);

  return {
    simulacao: true,
    capitalInicial: conta.capitalInicial,
    patrimonio: equity.patrimonio,
    retornoTotal: conta.capitalInicial > 0 ? arredondar(equity.patrimonio / conta.capitalInicial - 1) : 0,
    numeroOperacoes: fechadas.length,
    posicoesAbertas: posicoesAbertas(conta).length,
    taxaAcerto: arredondar(taxaAcerto),
    profitFactor: profitFactor === null ? null : arredondar(profitFactor),
    drawdownMaximo: arredondar(drawdownMaximo(serie)),
    sharpe: sharpe(rs, 0, 1),
    expectancy: expectancy(operacoes),
    payoff: payoff(operacoes),
    pnlRealizado: equity.pnlRealizado,
    pnlNaoRealizado: equity.pnlNaoRealizado,
  };
}

/**
 * Valida as invariantes da conta simulada.
 * Retorna a lista de problemas encontrados (vazia quando tudo confere).
 */
export function validarConta(conta: ContaPaper): ResultadoValidacao {
  const erros: string[] = [];

  if (!finito(conta.capitalInicial)) erros.push("capital inicial inválido");
  if (!finito(conta.pnlRealizado)) erros.push("pnl realizado inválido");

  const ids = new Set<string>();
  let somaRealizado = 0;
  let somaNaoRealizado = 0;
  let somaMargem = 0;

  for (const posicao of conta.posicoes) {
    if (ids.has(posicao.id)) erros.push(`id de posição duplicado: ${posicao.id}`);
    ids.add(posicao.id);
    if (!finito(posicao.quantidade) || posicao.quantidade <= 0) {
      erros.push(`quantidade inválida em ${posicao.id}`);
    }
    if (!finito(posicao.precoEntrada) || posicao.precoEntrada <= 0) {
      erros.push(`preço de entrada inválido em ${posicao.id}`);
    }
    if (!finito(posicao.precoAtual) || posicao.precoAtual <= 0) {
      erros.push(`preço atual inválido em ${posicao.id}`);
    }
    if (!finito(posicao.margem) || posicao.margem < 0) {
      erros.push(`margem inválida em ${posicao.id}`);
    }
    if (posicao.stop !== null && !finito(posicao.stop)) {
      erros.push(`stop inválido em ${posicao.id}`);
    }
    if (posicao.alvo !== null && !finito(posicao.alvo)) {
      erros.push(`alvo inválido em ${posicao.id}`);
    }
    if (posicao.status === "aberta") {
      if (posicao.stop !== null) {
        const stopCoerente = posicao.direcao === "long"
          ? posicao.stop < posicao.precoAtual
          : posicao.stop > posicao.precoAtual;
        if (!stopCoerente) {
          erros.push(`stop incoerente com o preço atual em ${posicao.id}`);
        }
      }
      if (posicao.alvo !== null) {
        const alvoCoerente = posicao.direcao === "long"
          ? posicao.alvo > posicao.precoAtual
          : posicao.alvo < posicao.precoAtual;
        if (!alvoCoerente) {
          erros.push(`alvo incoerente com o preço atual em ${posicao.id}`);
        }
      }
      somaNaoRealizado += naoRealizadoDaPosicao(posicao);
      somaMargem += posicao.margem;
    } else {
      if (posicao.resultado === null || !finito(posicao.resultado)) {
        erros.push(`posição fechada sem resultado: ${posicao.id}`);
      }
      if (posicao.motivoFechamento === null) {
        erros.push(`posição fechada sem motivo: ${posicao.id}`);
      }
      somaRealizado += posicao.resultado ?? 0;
    }
  }

  if (Math.abs(somaRealizado - conta.pnlRealizado) > 1e-6) {
    erros.push("pnl realizado diverge da soma das posições fechadas");
  }
  if (Math.abs(somaNaoRealizado - naoRealizadoTotal(conta)) > 1e-6) {
    erros.push("pnl não realizado diverge da soma das posições abertas");
  }

  const equity = equityDaConta(conta);
  if (Math.abs(equity.patrimonio - patrimonioAtual(conta)) > 1e-6) {
    erros.push("patrimônio inconsistente");
  }
  if (Math.abs(equity.capitalLivre + equity.capitalEmPosicao - equity.patrimonio) > 1e-6) {
    erros.push("capital livre + capital em posição ≠ patrimônio");
  }
  if (Math.abs(somaMargem - equity.capitalEmPosicao) > 1e-6) {
    erros.push("capital em posição diverge das margens das posições abertas");
  }

  const posicoesConhecidas = new Set(conta.posicoes.map((posicao) => posicao.id));
  for (const movimentacao of conta.movimentacoes) {
    if (!posicoesConhecidas.has(movimentacao.posicaoId)) {
      erros.push(`movimentação ${movimentacao.id} referencia posição inexistente`);
    }
    if (!finito(movimentacao.equity)) {
      erros.push(`movimentação ${movimentacao.id} com equity inválido`);
    }
  }

  return { ok: erros.length === 0, simulacao: true, erros };
}
