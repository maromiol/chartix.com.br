/**
 * Backtest puro e reutilizável — sem DOM, sem timers e sem estado global.
 *
 * Garantias:
 * - cada vela é processada usando apenas velas até o seu índice (sem look-ahead);
 * - os custos de entrada e saída são aplicados no preço de execução;
 * - o resultado traz curva de capital, lista de operações e métricas de risco.
 *
 * Compatibilidade: a entrada e a saída por sinal usam o fechamento da vela do
 * sinal, exatamente como o backtest legado do motor. Uma posição ainda aberta
 * no fim da série não é fechada (o capital final considera apenas as
 * operações encerradas), preservando os números já medidos no projeto.
 */

import type { Sinal, VelaEstrategia, Estrategia } from "./estrategias.ts";

export type { VelaEstrategia } from "./estrategias.ts";

export interface CandleBacktest extends VelaEstrategia {}

export interface CustosBacktest {
  /** Taxa por lado, em porcentagem (ex.: 0.05 = 0,05%). */
  taxaPorLado?: number;
  /** Slippage por lado, em porcentagem (ex.: 0.02 = 0,02%). */
  slippagePorLado?: number;
  /** Comissão fixa por operação, em moeda do capital. */
  comissaoFixa?: number;
}

export interface RiscoBacktest {
  /** Stop loss em % sobre o preço de referência da entrada. */
  stopLoss?: number;
  /** Take profit em % sobre o preço de referência da entrada. */
  takeProfit?: number;
  /** Trailing stop em % sobre o maior preço visto desde a entrada. */
  trailingStop?: number;
  /** Número de velas que a operação pode ficar aberta. */
  expiracaoVelas?: number;
}

export interface OpcoesMetricas {
  /** Fator de anualização do Sharpe/Sortino (1 = sem anualizar). */
  periodosPorAno?: number;
  /** Taxa livre de risco por período, em fração (0 = padrão). */
  taxaLivreRisco?: number;
}

export interface ConfigBacktest {
  capitalInicial: number;
  estrategia: Estrategia;
  custos?: CustosBacktest;
  risco?: RiscoBacktest;
  metricas?: OpcoesMetricas;
}

export type MotivoSaida = "sinal" | "stop_loss" | "take_profit" | "trailing_stop" | "expiracao";

export interface Operacao {
  indiceEntrada: number;
  indiceSaida: number;
  tempoEntrada: number;
  tempoSaida: number;
  precoEntrada: number;
  precoSaida: number;
  /** Retorno da operação em fração (ex.: -0.0576). */
  retorno: number;
  resultado: "ganho" | "perda";
  motivoSaida: MotivoSaida;
  duracaoVelas: number;
  duracaoDias: number;
}

export interface PontoCurva {
  indice: number;
  tempo: number;
  capital: number;
}

export interface MetricasBacktest {
  capitalInicial: number;
  capitalFinal: number;
  /** Retorno total em fração (ex.: -0.0576). */
  retornoTotal: number;
  /** Taxa de acerto em % (0..100). */
  taxaAcerto: number;
  /** Soma dos ganhos / soma das perdas, em fração de retorno. */
  profitFactor: number;
  /** Drawdown máximo em fração, negativo ou zero. */
  drawdownMaximo: number;
  sharpe: number;
  sortino: number;
  /** Retorno médio por operação, em fração. */
  expectancy: number;
  /** Retorno médio dos vencedores. */
  payoff: number;
  duracaoMediaVelas: number;
  duracaoMediaDias: number;
  totalOperacoes: number;
}

export interface ResultadoBacktest {
  metricas: MetricasBacktest;
  curva: PontoCurva[];
  operacoes: Operacao[];
}

/** Gera os sinais de toda a série usando apenas o passado de cada índice. */
export function gerarSinais(velas: CandleBacktest[], estrategia: Estrategia): (Sinal | null)[] {
  const sinais: (Sinal | null)[] = [];
  for (let i = 0; i < velas.length; i++) {
    sinais.push(estrategia.sinal({ indice: i, velas: velas.slice(0, i + 1) }));
  }
  return sinais;
}

interface PosicaoAberta {
  indiceEntrada: number;
  tempoEntrada: number;
  precoReferenciaEntrada: number;
  precoEntrada: number;
  maiorPreco: number;
  velasAbertas: number;
}

export function rodarBacktest(velas: CandleBacktest[], config: ConfigBacktest): ResultadoBacktest {
  const capitalInicial = config.capitalInicial;
  const custos = config.custos ?? {};
  const risco = config.risco ?? {};
  const opcoes = config.metricas ?? {};

  const custoLado = (custos.taxaPorLado ?? 0) / 100 + (custos.slippagePorLado ?? 0) / 100;
  const comissao = custos.comissaoFixa ?? 0;

  const stopLoss = risco.stopLoss !== undefined ? risco.stopLoss / 100 : null;
  const takeProfit = risco.takeProfit !== undefined ? risco.takeProfit / 100 : null;
  const trailingStop = risco.trailingStop !== undefined ? risco.trailingStop / 100 : null;
  const expiracao =
    risco.expiracaoVelas !== undefined && risco.expiracaoVelas > 0
      ? Math.round(risco.expiracaoVelas)
      : null;

  const sinais = gerarSinais(velas, config.estrategia);

  let capital = capitalInicial;
  let posicao: PosicaoAberta | null = null;
  const operacoes: Operacao[] = [];
  const curva: PontoCurva[] = [];

  for (let i = 0; i < velas.length; i++) {
    const vela = velas[i];
    const sinal = sinais[i];

    if (posicao) {
      const referencia = posicao.precoReferenciaEntrada;
      // O trailing usa o pico anterior: o topo da vela atual ainda pode vir
      // depois da mínima que dispara o stop.
      const picoAnterior = posicao.maiorPreco;

      let motivo: MotivoSaida | null = null;
      let precoReferenciaSaida = 0;

      if (stopLoss !== null && vela.low <= referencia * (1 - stopLoss)) {
        motivo = "stop_loss";
        const nivel = referencia * (1 - stopLoss);
        precoReferenciaSaida = Math.min(nivel, vela.open);
      } else if (takeProfit !== null && vela.high >= referencia * (1 + takeProfit)) {
        motivo = "take_profit";
        const nivel = referencia * (1 + takeProfit);
        precoReferenciaSaida = Math.max(nivel, vela.open);
      } else if (trailingStop !== null && vela.low <= picoAnterior * (1 - trailingStop)) {
        motivo = "trailing_stop";
        const nivel = picoAnterior * (1 - trailingStop);
        precoReferenciaSaida = Math.min(nivel, vela.open);
      } else if (expiracao !== null && posicao.velasAbertas + 1 >= expiracao) {
        motivo = "expiracao";
        precoReferenciaSaida = vela.close;
      } else if (sinal === "venda") {
        motivo = "sinal";
        precoReferenciaSaida = vela.close;
      }

      posicao.maiorPreco = Math.max(picoAnterior, vela.high);

      if (motivo) {
        const precoSaida = precoReferenciaSaida * (1 - custoLado);
        const retorno = precoSaida / posicao.precoEntrada - 1;
        capital = capital * (1 + retorno) - comissao;
        operacoes.push({
          indiceEntrada: posicao.indiceEntrada,
          indiceSaida: i,
          tempoEntrada: posicao.tempoEntrada,
          tempoSaida: vela.time,
          precoEntrada: posicao.precoEntrada,
          precoSaida,
          retorno,
          resultado: retorno > 0 ? "ganho" : "perda",
          motivoSaida: motivo,
          duracaoVelas: i - posicao.indiceEntrada,
          duracaoDias: (vela.time - posicao.tempoEntrada) / 86400,
        });
        posicao = null;
      } else {
        posicao.velasAbertas += 1;
      }
    }

    if (!posicao && sinal === "compra") {
      posicao = {
        indiceEntrada: i,
        tempoEntrada: vela.time,
        precoReferenciaEntrada: vela.close,
        precoEntrada: vela.close * (1 + custoLado),
        maiorPreco: vela.high,
        velasAbertas: 0,
      };
    }

    curva.push({ indice: i, tempo: vela.time, capital });
  }

  const metricas = calcularMetricas(operacoes, curva, capitalInicial, capital, opcoes);
  return { metricas, curva, operacoes };
}

function calcularMetricas(
  operacoes: Operacao[],
  curva: PontoCurva[],
  capitalInicial: number,
  capitalFinal: number,
  opcoes: OpcoesMetricas,
): MetricasBacktest {
  const retornos = operacoes.map((o) => o.retorno);
  const ganhos = retornos.filter((r) => r > 0);
  const perdas = retornos.filter((r) => r <= 0);
  const somaGanho = ganhos.reduce((a, r) => a + r, 0);
  const somaPerda = Math.abs(perdas.reduce((a, r) => a + r, 0));

  const taxaAcerto = retornos.length ? (ganhos.length / retornos.length) * 100 : 0;
  const profitFactor = somaPerda > 0 ? somaGanho / somaPerda : somaGanho > 0 ? Infinity : 0;

  let pico = capitalInicial;
  let drawdownMaximo = 0;
  for (const ponto of curva) {
    pico = Math.max(pico, ponto.capital);
    drawdownMaximo = Math.min(drawdownMaximo, ponto.capital / pico - 1);
  }

  const periodosPorAno = Math.max(1, opcoes.periodosPorAno ?? 1);
  const taxaLivreRisco = opcoes.taxaLivreRisco ?? 0;
  const sharpe = calcularSharpe(retornos, periodosPorAno, taxaLivreRisco);
  const sortino = calcularSortino(retornos, periodosPorAno, taxaLivreRisco);

  const mediaRetorno = retornos.length ? retornos.reduce((a, r) => a + r, 0) / retornos.length : 0;
  const mediaGanho = ganhos.length ? ganhos.reduce((a, r) => a + r, 0) / ganhos.length : 0;
  const mediaPerda = perdas.length ? Math.abs(perdas.reduce((a, r) => a + r, 0) / perdas.length) : 0;
  // Sem perdas não existe razão: usamos o ganho médio como payoff do período.
  const payoff = mediaPerda > 0 ? mediaGanho / mediaPerda : mediaGanho;

  const duracaoMediaVelas = operacoes.length
    ? operacoes.reduce((a, o) => a + o.duracaoVelas, 0) / operacoes.length
    : 0;
  const duracaoMediaDias = operacoes.length
    ? operacoes.reduce((a, o) => a + o.duracaoDias, 0) / operacoes.length
    : 0;

  return {
    capitalInicial,
    capitalFinal,
    retornoTotal: capitalInicial > 0 ? capitalFinal / capitalInicial - 1 : 0,
    taxaAcerto,
    profitFactor,
    drawdownMaximo,
    sharpe,
    sortino,
    expectancy: mediaRetorno,
    payoff,
    duracaoMediaVelas,
    duracaoMediaDias,
    totalOperacoes: operacoes.length,
  };
}

function calcularSharpe(retornos: number[], periodosPorAno: number, taxaLivreRisco: number): number {
  if (retornos.length < 2) return 0;
  const media = retornos.reduce((a, r) => a + r, 0) / retornos.length;
  const variancia = retornos.reduce((a, r) => a + (r - media) ** 2, 0) / (retornos.length - 1);
  const desvio = Math.sqrt(variancia);
  if (desvio === 0) return 0;
  return ((media - taxaLivreRisco) / desvio) * Math.sqrt(periodosPorAno);
}

function calcularSortino(retornos: number[], periodosPorAno: number, taxaLivreRisco: number): number {
  if (retornos.length < 2) return 0;
  const media = retornos.reduce((a, r) => a + r, 0) / retornos.length;
  const desvios = retornos.map((r) => Math.min(0, r));
  const variancia = desvios.reduce((a, r) => a + r * r, 0) / retornos.length;
  const desvio = Math.sqrt(variancia);
  if (desvio === 0) return 0;
  return ((media - taxaLivreRisco) / desvio) * Math.sqrt(periodosPorAno);
}
