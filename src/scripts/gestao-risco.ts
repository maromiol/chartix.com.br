/**
 * Gestão de risco e métricas de backtest — funções puras e tipadas.
 *
 * Este módulo não decide entradas nem saídas. Todas as séries e operações
 * recebidas já são causalmente calculadas pela estratégia; em particular, a
 * regra que encerra uma operação pertence à estratégia, não a estas métricas.
 * Assim, nenhuma função usa informação futura para decidir o resultado.
 */

export type Direcao = "long" | "short";

export interface OperacaoRisco {
  entrada: number;
  saida: number;
  direcao: Direcao;
  /** Resultado da operação em múltiplos de R. */
  resultadoR: number;
  /** Duração da operação em barras. */
  duracaoBarras: number;
  /** Primeiro período/barra ocupado, inclusive. */
  inicioPeriodo?: number;
  /** Último período/barra ocupado, exclusivo. */
  fimPeriodo?: number;
  /** Risco inicial por unidade, usado para converter resultado em R. */
  riscoPorUnidade?: number;
  /** Percentual do capital que representa 1R na curva (padrão: 1%). */
  riscoPercentualPorR?: number;
}

export interface NiveisStopAlvo {
  entrada: number;
  stop: number;
  alvo: number;
  direcao: Direcao;
}

export interface CustosRmultiple {
  /** Custo percentual por lado (ex.: 0,1 = 0,1%). */
  taxaPorLado?: number;
  /** Risco inicial por unidade; divisor de 1R. */
  riscoPorUnidade?: number;
}

export interface PontoCurvaCapital {
  indice: number;
  equity: number;
  pico: number;
  vale: number;
}

export interface DeslocamentoTemporal {
  /** Maior deslocamento favorável à posição, em fração positiva. */
  favoravel: number;
  /** Maior deslocamento adverso à posição, em fração positiva. */
  adverso: number;
}

/**
 * Calcula a quantidade pela regra de risco.
 *
 * Fórmula: `q = floor((capital * riscoPercentual / 100) / |entrada - stop|)`.
 * Por padrão o arredondamento é para baixo, em unidades inteiras, para nunca ultrapassar
 * o risco autorizado. Retorna 0 se o risco não for positivo ou o stop for
 * inválido (igual à entrada ou preço não finito).
 */
export function tamanhoPosicao(
  capital: number,
  riscoPercentual: number,
  precoEntrada: number,
  precoStop: number,
  fracionario = false,
): number {
  if (![capital, riscoPercentual, precoEntrada, precoStop].every(Number.isFinite)) return 0;
  if (capital <= 0 || riscoPercentual <= 0 || precoEntrada <= 0 || precoStop <= 0) return 0;
  const riscoPorUnidade = Math.abs(precoEntrada - precoStop);
  if (riscoPorUnidade === 0) return 0;
  const quantidade = (capital * (riscoPercentual / 100)) / riscoPorUnidade;
  // por padrão arredonda para baixo em unidades inteiras; com `fracionario`
  // devolve a fração exata (necessário em cripto, onde se compra fração).
  return fracionario ? quantidade : Math.floor(quantidade);
}

/**
 * Valida entrada, stop e alvo e devolve os níveis coerentes.
 *
 * Long exige `stop < entrada < alvo`; short exige `alvo < entrada < stop`.
 * Retorna null para preços não finitos ou combinações incoerentes.
 */
export function stopEAlvo(niveis: NiveisStopAlvo): NiveisStopAlvo | null {
  const { entrada, stop, alvo, direcao } = niveis;
  if (![entrada, stop, alvo].every(Number.isFinite)) return null;
  if (entrada <= 0 || stop <= 0 || alvo <= 0) return null;
  const coerente = direcao === "long"
    ? stop < entrada && entrada < alvo
    : direcao === "short" && alvo < entrada && entrada < stop;
  return coerente ? { entrada, stop, alvo, direcao } : null;
}

/**
 * Calcula um trailing stop a partir do pico (long) ou vale (short).
 *
 * Fórmula: long `pico * (1 - distância / 100)`; short `vale * (1 + distância / 100)`.
 * O nível só é válido se ficar do lado protetor do preço atual. Retorna null
 * enquanto preço, distância ou direção não forem válidos.
 */
export function trailingStop(
  precoAtual: number,
  picoOuVale: number,
  distanciaPercentual: number,
  direcao: Direcao,
): number | null {
  if (![precoAtual, picoOuVale, distanciaPercentual].every(Number.isFinite)) return null;
  if (precoAtual <= 0 || picoOuVale <= 0 || distanciaPercentual <= 0) return null;
  if (direcao === "long") {
    const nivel = picoOuVale * (1 - distanciaPercentual / 100);
    return nivel > 0 && nivel < precoAtual ? nivel : null;
  }
  if (direcao === "short") {
    const nivel = picoOuVale * (1 + distanciaPercentual / 100);
    return nivel > precoAtual ? nivel : null;
  }
  return null;
}

/**
 * Converte entrada/saída em múltiplos de R, líquido de custos por lado.
 *
 * Fórmulas: entrada líquida `entrada * (1 + taxa/100)`, saída líquida
 * `saida * (1 - taxa/100)` e `R = lucro líquido / riscoPorUnidade`.
 * Retorna null se a direção, os preços, o custo ou o risco forem inválidos.
 */
export function rmultiple(
  entrada: number,
  saida: number,
  direcao: Direcao,
  custos: CustosRmultiple = {},
): number | null {
  if (![entrada, saida].every(Number.isFinite) || entrada <= 0 || saida <= 0) return null;
  const taxa = custos.taxaPorLado ?? 0;
  const risco = custos.riscoPorUnidade ?? 0;
  if (!Number.isFinite(taxa) || taxa < 0 || !Number.isFinite(risco) || risco <= 0) return null;
  const entradaLiquida = direcao === "long" ? entrada * (1 + taxa / 100) : entrada * (1 - taxa / 100);
  const saidaLiquida = direcao === "long" ? saida * (1 - taxa / 100) : saida * (1 + taxa / 100);
  const direcaoValor = direcao === "long" ? 1 : direcao === "short" ? -1 : 0;
  if (direcaoValor === 0) return null;
  return ((saidaLiquida - entradaLiquida) * direcaoValor) / risco;
}

/** Extrai resultados em R de operações estruturadas ou de uma série numérica. */
function resultadosEmR(operacoes: OperacaoRisco[] | number[]): number[] {
  return Array.isArray(operacoes)
    ? (operacoes as Array<OperacaoRisco | number>).map((op) =>
        typeof op === "number" ? op : op.resultadoR,
      )
    : [];
}

/**
 * Expectancy: média aritmética do resultado em R por operação.
 * Fórmula: `suma(R_i) / n`. Retorna null para lista vazia.
 */
export function expectancy(operacoes: OperacaoRisco[] | number[]): number | null {
  const rs = resultadosEmR(operacoes);
  if (rs.length === 0 || !rs.every(Number.isFinite)) return null;
  return rs.reduce((soma, r) => soma + r, 0) / rs.length;
}

/**
 * Payoff: média dos ganhos dividida pela média absoluta das perdas.
 * Fórmula: `mean(R > 0) / |mean(R <= 0)|`. Retorna null sem perdas.
 */
export function payoff(operacoes: OperacaoRisco[] | number[]): number | null {
  const rs = resultadosEmR(operacoes);
  if (!rs.every(Number.isFinite)) return null;
  const ganhos = rs.filter((r) => r > 0);
  const perdas = rs.filter((r) => r <= 0);
  if (ganhos.length === 0 || perdas.length === 0) return null;
  const mediaGanho = ganhos.reduce((soma, r) => soma + r, 0) / ganhos.length;
  const mediaPerda = Math.abs(perdas.reduce((soma, r) => soma + r, 0) / perdas.length);
  return mediaPerda === 0 ? null : mediaGanho / mediaPerda;
}

/**
 * Sharpe anualizado, com desvio-padrão amostral.
 *
 * Fórmula: `((média - taxaLivre) / desvioAmostral) * sqrt(periodosPorAno)`.
 * `periodosPorAno` é informado pelo chamador (365 diário, 24*365 horário).
 * Retorna null para menos de dois retornos ou desvio zero.
 */
export function sharpe(
  retornos: number[],
  taxaLivreAnual = 0,
  periodosPorAno = 1,
): number | null {
  if (!Array.isArray(retornos) || retornos.length < 2) return null;
  if (!retornos.every(Number.isFinite) || !Number.isFinite(taxaLivreAnual)) return null;
  if (!Number.isFinite(periodosPorAno) || periodosPorAno <= 0) return null;
  const media = retornos.reduce((soma, r) => soma + r, 0) / retornos.length;
  const variancia = retornos.reduce((soma, r) => soma + (r - media) ** 2, 0) / (retornos.length - 1);
  const desvio = Math.sqrt(variancia);
  if (desvio === 0) return null;
  return ((media - taxaLivreAnual) / desvio) * Math.sqrt(periodosPorAno);
}

/**
 * Sortino anualizado, usando desvio downside em relação a zero.
 *
 * Fórmula: `((média - taxaLivre) / sqrt(sum(min(0, R_i)^2) / n)) * sqrt(periodosPorAno)`.
 * Retorna null para menos de dois retornos ou desvio downside zero.
 */
export function sortino(
  retornos: number[],
  taxaLivreAnual = 0,
  periodosPorAno = 1,
): number | null {
  if (!Array.isArray(retornos) || retornos.length < 2) return null;
  if (!retornos.every(Number.isFinite) || !Number.isFinite(taxaLivreAnual)) return null;
  if (!Number.isFinite(periodosPorAno) || periodosPorAno <= 0) return null;
  const media = retornos.reduce((soma, r) => soma + r, 0) / retornos.length;
  const desvioDownside = Math.sqrt(
    retornos.reduce((soma, r) => soma + Math.min(0, r) ** 2, 0) / retornos.length,
  );
  if (desvioDownside === 0) return null;
  return ((media - taxaLivreAnual) / desvioDownside) * Math.sqrt(periodosPorAno);
}

/**
 * Recovery factor: retorno total dividido pela profundidade máxima de drawdown.
 * Fórmula: `retornoTotal / |drawdownMaximo|`. Retorna null se o drawdown for zero.
 */
export function recoveryFactor(retornoTotal: number, drawdownMaximoValor: number): number | null {
  if (!Number.isFinite(retornoTotal) || !Number.isFinite(drawdownMaximoValor)) return null;
  const profundidade = Math.abs(drawdownMaximoValor);
  return profundidade === 0 ? null : retornoTotal / profundidade;
}

/**
 * Drawdown máximo contra o pico anterior.
 * Fórmula em cada ponto: `equity / max(equity anterior) - 1`.
 * Retorna 0 para série vazia ou com menos de dois pontos válidos.
 */
export function drawdownMaximo(equity: number[]): number {
  if (!Array.isArray(equity) || equity.length < 2) return 0;
  let pico = equity[0];
  let maximo = 0;
  for (const valor of equity) {
    if (!Number.isFinite(valor)) continue;
    pico = Math.max(pico, valor);
    maximo = Math.min(maximo, valor / pico - 1);
  }
  return maximo;
}

/**
 * Drawdown médio: média dos drawdowns negativos observados em cada ponto.
 * Fórmula: `soma(min(0, equity_i / pico_i - 1)) / quantidade de drawdowns`.
 * Retorna 0 quando não há drawdown.
 */
export function drawdownMedio(equity: number[]): number {
  if (!Array.isArray(equity) || equity.length < 2) return 0;
  let pico = equity[0];
  const drawdowns: number[] = [];
  for (const valor of equity) {
    if (!Number.isFinite(valor)) continue;
    pico = Math.max(pico, valor);
    const dd = valor / pico - 1;
    if (dd < 0) drawdowns.push(dd);
  }
  return drawdowns.length === 0
    ? 0
    : drawdowns.reduce((soma, dd) => soma + dd, 0) / drawdowns.length;
}

/**
 * Exposição ao mercado: fração dos períodos com posição.
 * Fórmula: `soma(min(fim - inicio, duracao)) / periodosTotais`.
 * Períodos contíguos não são somados duas vezes. Retorna 0 sem operações.
 */
export function exposicaoAoMercado(operacoes: OperacaoRisco[], periodosTotais: number): number {
  if (!Array.isArray(operacoes) || operacoes.length === 0) return 0;
  if (!Number.isFinite(periodosTotais) || periodosTotais <= 0) return 0;
  const intervalos = operacoes
    .map((op) => {
      const inicio = op.inicioPeriodo ?? 0;
      const fim = op.fimPeriodo ?? inicio + op.duracaoBarras;
      return [inicio, Math.max(inicio, fim)] as const;
    })
    .sort((a, b) => a[0] - b[0]);
  let periodos = 0;
  let inicioAtual: number | null = null;
  let fimAtual = 0;
  for (const [inicio, fim] of intervalos) {
    if (inicioAtual === null) {
      inicioAtual = inicio;
      fimAtual = fim;
    } else if (inicio <= fimAtual) {
      fimAtual = Math.max(fimAtual, fim);
    } else {
      periodos += fimAtual - inicioAtual;
      inicioAtual = inicio;
      fimAtual = fim;
    }
  }
  if (inicioAtual !== null) periodos += fimAtual - inicioAtual;
  return Math.min(1, periodos / periodosTotais);
}

/**
 * Duração média em barras.
 * Fórmula: `soma(duracaoBarras) / n`. Retorna 0 sem operações.
 */
export function duracaoMedia(operacoes: OperacaoRisco[]): number {
  if (!Array.isArray(operacoes) || operacoes.length === 0) return 0;
  return operacoes.reduce((soma, op) => soma + op.duracaoBarras, 0) / operacoes.length;
}

/**
 * Constrói a curva de capital passo a passo e seu pico/vale corrente.
 *
 * Por padrão, 1R representa 1% do capital; `riscoPercentualPorR` permite
 * alterar essa convenção por operação. A cada resultado: `equity *= (1 +
 * R * riscoPercentualPorR / 100)`. Retorna uma série vazia sem operações.
 */
export function curvaDeCapital(operacoes: OperacaoRisco[], capitalInicial: number): PontoCurvaCapital[] {
  if (!Array.isArray(operacoes) || !Number.isFinite(capitalInicial)) return [];
  const pontos: PontoCurvaCapital[] = [];
  let equity = capitalInicial;
  let pico = capitalInicial;
  let vale = capitalInicial;
  pontos.push({ indice: 0, equity, pico, vale });
  operacoes.forEach((op, indice) => {
    const riscoPercentual = op.riscoPercentualPorR ?? 1;
    if (!Number.isFinite(op.resultadoR) || !Number.isFinite(riscoPercentual)) return;
    const variacao = op.resultadoR * (riscoPercentual / 100);
    equity *= 1 + variacao;
    pico = Math.max(pico, equity);
    vale = Math.min(vale, equity);
    pontos.push({ indice: indice + 1, equity, pico, vale });
  });
  return pontos;
}

/**
 * Mede o maior deslocamento temporal favorável e adverso.
 *
 * Para long: favorable `max(preço)/entrada - 1` e adverse
 * `1 - min(preço)/entrada`. Para short, os sentidos são invertidos.
 * Retorna zeros para séries vazias ou entrada inválida.
 */
export function maxDeslocamentoTemporal(
  precos: number[],
  entrada: number,
  direcao: Direcao,
): DeslocamentoTemporal {
  if (!Array.isArray(precos) || precos.length === 0 || !Number.isFinite(entrada) || entrada <= 0) {
    return { favoravel: 0, adverso: 0 };
  }
  const validos = precos.filter(Number.isFinite);
  if (validos.length === 0) return { favoravel: 0, adverso: 0 };
  const minimo = Math.min(...validos);
  const maximo = Math.max(...validos);
  const favoravelLong = maximo / entrada - 1;
  const adversoLong = 1 - minimo / entrada;
  return direcao === "long"
    ? { favoravel: Math.max(0, favoravelLong), adverso: Math.max(0, adversoLong) }
    : { favoravel: Math.max(0, adversoLong), adverso: Math.max(0, favoravelLong) };
}
