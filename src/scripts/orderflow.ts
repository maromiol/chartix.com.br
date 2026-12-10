/**
 * Order flow e perfil de volume (frente F do Chartix).
 *
 * Regra do projeto (vale para este módulo inteiro):
 *   - NADA é inventado. O que só existe com trades individuais (agressor)
 *     volta como `{ dados: null, motivo: "..." }`, nunca como número estimado.
 *   - O que é derivado de OHLCV é declarado como APROXIMAÇÃO no JSDoc da
 *     função e sempre vem acompanhado de `metodo`/`aviso`.
 *   - Módulo puro: sem DOM, sem `fetch`, sem estado global. A camada de dados
 *     (src/scripts/market.ts) é responsável por buscar candles e trades.
 *
 * Unidades:
 *   - `volume` / `quantidade`: moeda base do par (ex.: BTC no BTCUSDT).
 *   - `precoMin`/`precoMax`/`central`: cotação da moeda de cotação (ex.: USDT).
 *   - `delta`: soma assinada de quantidade — compra (agressor comprador)
 *     positiva, venda (agressor vendedor) negativa. Unidade: moeda base.
 *   - `delta` aproximado (OHLCV): (fechamento - abertura) * volume, ou seja
 *     quantidade * variação de preço — ordem de grandeza em cotação (USDT),
 *     NÃO é delta de volume e não substitui o CVD real.
 */

import type { Candle } from "./market";

/* ------------------------------------------------------------------ *
 * Tipos públicos
 * ------------------------------------------------------------------ */

/** Uma faixa de preço do perfil. */
export interface FaixaVolume {
  precoMin: number;
  precoMax: number;
  /** ponto médio da faixa (arredondado a 12 casas para serialização estável) */
  central: number;
  /** volume total acumulado na faixa (moeda base) */
  volume: number;
}

/** Perfil de volume (todas as funções de perfil devolvem esta forma). */
export interface PerfilVolume {
  faixas: FaixaVolume[];
  /** faixa de maior volume (POC); `null` quando não há volume algum */
  pontoDeControle: FaixaVolume | null;
  /** soma de `faixas[].volume` — igual ao volume somado das velas consideradas */
  volumeTotal: number;
  /** aviso do método usado (a aproximação é sempre declarada) */
  aviso: string;
}

/** Faixa com volume separado por lado (agressor). */
export interface FaixaDelta {
  precoMin: number;
  precoMax: number;
  central: number;
  volumeCompra: number;
  volumeVenda: number;
  /** volumeCompra - volumeVenda (moeda base) */
  delta: number;
  /** volume total da faixa (moeda base) */
  volume: number;
}

/** Perfil de delta real por faixa (exige trades individuais). */
export interface PerfilDelta {
  faixas: FaixaDelta[];
  deltaTotal: number;
  volumeTotal: number;
  quantidadeTrades: number;
  /** true quando alguma faixa ficou sem volume de algum lado */
  haFaixaVazia: boolean;
}

/** Envelope padrão das funções que dependem de dados que podem faltar. */
export interface ResultadoComAviso<T> {
  dados: T | null;
  /** motivo da ausência dos dados (null quando tudo certo) */
  motivo: string | null;
}

/** Delta aproximado de uma vela (derivado de OHLCV). */
export interface DeltaVela {
  /** (fechamento - abertura) * volume */
  delta: number;
  /** 1 = alta (delta positivo), -1 = queda, 0 = neutro */
  sinal: 1 | 0 | -1;
  metodo: "aproximado-por-vela";
  aviso: string;
}

/** Ponto do CVD acumulado. */
export interface PontoCVD {
  /** tempo da vela em segundos (epoch) */
  tempo: number;
  /** delta aproximado da vela */
  delta: number;
  /** soma acumulada dos deltas até esta vela */
  acumulado: number;
}

/** CVD acumulado (série serializável: apenas números e chaves fixas). */
export interface CVD {
  pontos: PontoCVD[];
  acumuladoFinal: number;
  metodo: "aproximado-por-vela";
  aviso: string;
}

/** Uma faixa do footprint de uma vela. */
export interface FaixaFootprint {
  precoMin: number;
  precoMax: number;
  central: number;
  volumeCompra: number;
  volumeVenda: number;
  delta: number;
  volume: number;
}

/** Footprint (perfil de agressão) de uma vela. */
export interface Footprint {
  faixas: FaixaFootprint[];
  deltaTotal: number;
  volumeTotal: number;
  quantidadeTrades: number;
}

/** Desequilíbrio detectado entre faixas vizinhas. */
export interface Desequilibrio {
  /** índice da faixa com volume dominante */
  faixa: number;
  /** índice da faixa vizinha comparada */
  vizinha: number;
  tipo: "compra" | "venda";
  /** razão entre o volume da faixa dominante e o da vizinha */
  razao: number;
  volumeFaixa: number;
  volumeVizinha: number;
}

/** Resultado da análise de desequilíbrio. */
export interface RelatorioImbalance {
  desequilibrios: Desequilibrio[];
  limiar: number;
}

/** Série temporal de volume por faixa (mapa de calor). */
export interface HeatmapLiquidez {
  faixas: Array<{ precoMin: number; precoMax: number; central: number }>;
  serie: Array<{ tempo: number; volumePorFaixa: number[]; volumeTotal: number }>;
  aviso: string;
}

/**
 * Trade individual normalizado.
 * `agressor` 1 = o comprador cruzou o spread (compra agressiva),
 * `agressor` -2 = o vendedor cruzou o spread (venda agressiva).
 */
export interface Trade {
  preco: number;
  quantidade: number;
  agressor: 1 | -2;
  /** tempo do trade em ms (epoch), quando informado */
  tempo?: number;
}

/**
 * Formato bruto aceito nas funções de trade: chaves da Binance
 * (`p`, `q`, `m`, `T`) e apelidos em português (`preco`, `quantidade`,
 * `agressor`, `tempo`).
 */
export interface TradeBruto {
  p?: number | string;
  preco?: number | string;
  price?: number | string;
  q?: number | string;
  quantidade?: number | string;
  quantity?: number | string;
  volume?: number | string;
  /** agressor: 1 = compra, -2 = venda */
  m?: number | string;
  agressor?: number | string;
  T?: number;
  tempo?: number;
}

/* ------------------------------------------------------------------ *
 * Constantes e utilidades internas
 * ------------------------------------------------------------------ */

const NIVELIS_PADRAO = 20;
const LIMIAR_PADRAO = 1.5;
const PRECISAO_CENTRAL = 12;

const AVISO_PERFIL_OHLCV =
  "APROXIMAÇÃO: o volume de cada vela foi distribuído uniformemente pelo " +
  "intervalo [mínima, máxima] da vela, proporcional à sobreposição com cada " +
  "faixa. Não há informação de onde o volume realmente foi negociado: " +
  "perfil exato exige trades individuais. A regra alternativa comum " +
  "(concentrar todo o volume no preço típico) também é aproximação e " +
  "mudaria o POC.";

const AVISO_DELTA_APROXIMADO =
  "APROXIMAÇÃO: delta derivado de (fechamento - abertura) * volume. " +
  "Não há informação de agressor no OHLCV; delta/CVD reais exigem trades " +
  "individuais (aggTrades) com o campo de agressor.";

function arredondar(valor: number): number {
  return Number(valor.toFixed(PRECISAO_CENTRAL));
}

function assertNiveis(numeroNiveis: number): void {
  if (!Number.isInteger(numeroNiveis) || numeroNiveis < 1) {
    throw new RangeError("numeroNiveis deve ser um inteiro >= 1");
  }
}

function assertLimiar(limiar: number): void {
  if (!Number.isFinite(limiar) || limiar < 1) {
    throw new RangeError("limiar deve ser um número finito >= 1");
  }
}

function assertPreco(valor: unknown, campo: string): number {
  const n = typeof valor === "string" ? Number(valor) : valor;
  if (typeof n !== "number" || !Number.isFinite(n)) {
    throw new TypeError(`${campo}: valor numérico inválido`);
  }
  return n;
}

function numeroOuUndefined(valor: unknown): number | undefined {
  if (valor === undefined || valor === null) return undefined;
  const n = typeof valor === "string" ? Number(valor) : valor;
  if (typeof n !== "number" || !Number.isFinite(n)) return undefined;
  return n;
}

/**
 * Constrói as faixas (bins) de um intervalo de preço.
 * Devolve `numeroNiveis` faixas de largura constante; se o intervalo for
 * degenerado (min == max), devolve uma única faixa.
 */
function construirFaixas(
  precoMin: number,
  precoMax: number,
  numeroNiveis: number,
): Array<{ precoMin: number; precoMax: number; central: number }> {
  if (precoMax < precoMin) {
    throw new RangeError("precoMax não pode ser menor que precoMin");
  }
  if (precoMax === precoMin) {
    return [
      {
        precoMin: arredondar(precoMin),
        precoMax: arredondar(precoMax),
        central: arredondar(precoMin),
      },
    ];
  }
  const passo = (precoMax - precoMin) / numeroNiveis;
  const faixas: Array<{ precoMin: number; precoMax: number; central: number }> = [];
  for (let i = 0; i < numeroNiveis; i++) {
    const ini = precoMin + i * passo;
    const fim = i === numeroNiveis - 1 ? precoMax : precoMin + (i + 1) * passo;
    faixas.push({
      precoMin: arredondar(ini),
      precoMax: arredondar(fim),
      central: arredondar((ini + fim) / 2),
    });
  }
  return faixas;
}

/**
 * Índice da faixa que contém `preco`.
 * Convenção de fronteira: a faixa é `[precoMin, precoMax)`, exceto a última,
 * que é fechada — assim um preço exatamente no limite pertence à faixa
 * superior.
 */
function indiceDaFaixa(
  faixas: Array<{ precoMin: number; precoMax: number }>,
  preco: number,
): number {
  const ultima = faixas.length - 1;
  for (let i = 0; i <= ultima; i++) {
    const f = faixas[i] as { precoMin: number; precoMax: number };
    const fecha = i === ultima ? preco <= f.precoMax : preco < f.precoMax;
    if (preco >= f.precoMin && fecha) return i;
  }
  if (preco < (faixas[0] as { precoMin: number }).precoMin) return 0;
  return ultima;
}

/**
 * Distribui o volume de UMA vela pelas faixas, proporcionalmente à
 * sobreposição entre o intervalo [low, high] da vela e cada faixa.
 * A soma das partes é exatamente o volume da vela.
 */
function distribuirVolumeDaVela(
  vela: Candle,
  faixas: Array<{ precoMin: number; precoMax: number }>,
  destino: number[],
): void {
  const amplitude = vela.high - vela.low;
  if (amplitude <= 0) {
    const indice = indiceDaFaixa(faixas, vela.close);
    destino[indice] = (destino[indice] ?? 0) + vela.volume;
    return;
  }
  const sobreposicoes = faixas.map((f) => {
    const inicio = Math.max(f.precoMin, vela.low);
    const fim = Math.min(f.precoMax, vela.high);
    return fim > inicio ? fim - inicio : 0;
  });
  const total = sobreposicoes.reduce((a, b) => a + b, 0);
  if (total <= 0) return;
  for (let i = 0; i < faixas.length; i++) {
    const parte = sobreposicoes[i] as number;
    if (parte <= 0) continue;
    destino[i] = (destino[i] ?? 0) + (vela.volume * parte) / total;
  }
}

function pontoDeControle(faixas: FaixaVolume[]): FaixaVolume | null {
  let melhor: FaixaVolume | null = null;
  for (const faixa of faixas) {
    if (melhor === null || faixa.volume > melhor.volume) melhor = faixa;
  }
  return melhor;
}

function faixasVazias(): PerfilVolume {
  return { faixas: [], pontoDeControle: null, volumeTotal: 0, aviso: AVISO_PERFIL_OHLCV };
}

/* ------------------------------------------------------------------ *
 * 1) Perfil de volume
 * ------------------------------------------------------------------ */

/**
 * Perfil de volume por faixa de preço a partir de velas OHLCV.
 *
 * FÓRMULA: o intervalo coberto é [min(low), max(high)] de todas as velas,
 * dividido em `numeroNiveis` faixas de largura constante. O volume de cada
 * vela é distribuído pelas faixas proporcionalmente à sobreposição do
 * intervalo [low, high] da vela com cada faixa.
 *
 * UNIDADE: volume em moeda base; preços em moeda de cotação.
 *
 * APROXIMAÇÃO (importante): OHLCV não diz EM QUE PREÇO o volume foi
 * negociado. Qualquer distribuição é uma aproximação — aqui, uniforme
 * dentro do range da vela. A alternativa clássica (concentrar todo o volume
 * no preço típico) também é aproximação e altera o POC. Para perfil fiel ao
 * mercado use `deltaPorFaixaDePreco` com trades individuais.
 *
 * @param velas velas OHLCV (formato `Candle` de src/scripts/market.ts)
 * @param numeroNiveis quantidade de faixas de preço (inteiro >= 1)
 */
export function volumeProfile(velas: Candle[], numeroNiveis = NIVELIS_PADRAO): PerfilVolume {
  assertNiveis(numeroNiveis);
  if (!Array.isArray(velas) || velas.length === 0) {
    return { ...faixasVazias(), aviso: `${AVISO_PERFIL_OHLCV} Sem velas: perfil vazio.` };
  }

  let min = Infinity;
  let max = -Infinity;
  for (const vela of velas) {
    assertPreco(vela.low, "vela.low");
    assertPreco(vela.high, "vela.high");
    if (!Number.isFinite(vela.volume) || vela.volume < 0) {
      throw new TypeError("vela.volume: valor inválido");
    }
    if (vela.low < min) min = vela.low;
    if (vela.high > max) max = vela.high;
  }

  const faixas = construirFaixas(min, max, numeroNiveis);
  const volumes = new Array<number>(faixas.length).fill(0);
  for (const vela of velas) {
    distribuirVolumeDaVela(vela, faixas, volumes);
  }

  const resultado: FaixaVolume[] = faixas.map((f, i) => ({
    precoMin: f.precoMin,
    precoMax: f.precoMax,
    central: f.central,
    volume: (volumes[i] as number) ?? 0,
  }));
  const volumeTotal = resultado.reduce((a, f) => a + f.volume, 0);
  return {
    faixas: resultado,
    pontoDeControle: pontoDeControle(resultado),
    volumeTotal,
    aviso: AVISO_PERFIL_OHLCV,
  };
}

/**
 * Perfil de volume limitado a uma faixa de preço fixa.
 *
 * FÓRMULA: idêntica a `volumeProfile`, mas o intervalo é
 * [precoInicio, precoFim] e só entram velas TOTALMENTE dentro da faixa
 * (velas parcialmente fora são excluídas — o volume delas não é recortado
 * porque não sabemos onde ele foi negociado).
 *
 * UNIDADE: idem `volumeProfile`.
 *
 * APROXIMAÇÃO: mesma de `volumeProfile` (distribuição uniforme do volume da
 * vela dentro do seu range).
 *
 * @returns perfil com `faixas: []` e `pontoDeControle: null` quando nada
 *          está dentro da faixa — nunca NaN/Infinity.
 */
export function fixedRangeVolumeProfile(
  velas: Candle[],
  precoInicio: number,
  precoFim: number,
  numeroNiveis: number,
): PerfilVolume {
  assertNiveis(numeroNiveis);
  const inicio = assertPreco(precoInicio, "precoInicio");
  const fim = assertPreco(precoFim, "precoFim");
  if (fim < inicio) {
    return {
      ...faixasVazias(),
      aviso: `${AVISO_PERFIL_OHLCV} Faixa de preço inválida (precoFim < precoInicio): perfil vazio.`,
    };
  }
  if (!Array.isArray(velas) || velas.length === 0) {
    return { ...faixasVazias(), aviso: `${AVISO_PERFIL_OHLCV} Sem velas: perfil vazio.` };
  }

  const dentro = velas.filter((v) => v.low >= inicio && v.high <= fim);
  if (dentro.length === 0) {
    return {
      ...faixasVazias(),
      aviso: `${AVISO_PERFIL_OHLCV} Nenhuma vela totalmente dentro da faixa: perfil vazio.`,
    };
  }

  const faixas = construirFaixas(inicio, fim, numeroNiveis);
  const volumes = new Array<number>(faixas.length).fill(0);
  for (const vela of dentro) {
    distribuirVolumeDaVela(vela, faixas, volumes);
  }

  const resultado: FaixaVolume[] = faixas.map((f, i) => ({
    precoMin: f.precoMin,
    precoMax: f.precoMax,
    central: f.central,
    volume: (volumes[i] as number) ?? 0,
  }));
  const volumeTotal = resultado.reduce((a, f) => a + f.volume, 0);
  return {
    faixas: resultado,
    pontoDeControle: pontoDeControle(resultado),
    volumeTotal,
    aviso: AVISO_PERFIL_OHLCV,
  };
}

/* ------------------------------------------------------------------ *
 * 3) Delta por vela (aproximado)
 * ------------------------------------------------------------------ */

/**
 * Delta APROXIMADO de uma vela.
 *
 * FÓRMULA: delta = (fechamento - abertura) * volume.
 *
 * UNIDADE: quantidade (moeda base) * variação de preço — ou seja, em
 * cotação (ex.: USDT). É uma proxy de direção, NÃO um delta de volume.
 *
 * LIMITAÇÃO: não existe agressor no OHLCV. Para delta real (volume de
 * compra menos volume de venda) use `deltaPorFaixaDePreco` com trades.
 */
export function deltaDeVela(vela: Candle): DeltaVela {
  assertPreco(vela.open, "vela.open");
  assertPreco(vela.close, "vela.close");
  if (!Number.isFinite(vela.volume) || vela.volume < 0) {
    throw new TypeError("vela.volume: valor inválido");
  }
  const delta = (vela.close - vela.open) * vela.volume;
  const sinal: 1 | 0 | -1 = delta > 0 ? 1 : delta < 0 ? -1 : 0;
  return { delta, sinal, metodo: "aproximado-por-vela", aviso: AVISO_DELTA_APROXIMADO };
}

/**
 * CVD (delta cumulativo) aproximado, a partir das velas.
 *
 * FÓRMULA: CVD(t) = soma de deltaDeVela(vela_i) para i <= t.
 *
 * UNIDADE: mesma de `deltaDeVela` (cotação, por aproximação).
 *
 * Serialização: `pontos` é uma lista de objetos planos com números apenas
 * (nada de Date/Map), pronta para JSON.stringify.
 */
export function cumulativeDelta(velas: Candle[]): CVD {
  const pontos: PontoCVD[] = [];
  let acumulado = 0;
  for (const vela of velas) {
    const { delta } = deltaDeVela(vela);
    acumulado += delta;
    pontos.push({
      tempo: Number(vela.time),
      delta,
      acumulado,
    });
  }
  return {
    pontos,
    acumuladoFinal: acumulado,
    metodo: "aproximado-por-vela",
    aviso: AVISO_DELTA_APROXIMADO,
  };
}

/* ------------------------------------------------------------------ *
 * 5) e 6) Trades: normalização, delta por faixa, footprint
 * ------------------------------------------------------------------ */

/**
 * Normaliza um trade bruto para `Trade`.
 *
 * O campo de agressor é `m` (convenção da Binance usada neste projeto):
 * `1` = agressor comprador, `-2` = agressor vendedor. Se o campo não existir
 * ou for inválido, devolve `null` — o chamador deve então reportar
 * "requer trades individuais" em vez de estimar a agressão.
 */
export function normalizarTrade(bruto: TradeBruto): Trade | null {
  if (!bruto || typeof bruto !== "object") return null;

  const preco = numeroOuUndefined(bruto.p ?? bruto.preco ?? bruto.price);
  const quantidade = numeroOuUndefined(
    bruto.q ?? bruto.quantidade ?? bruto.quantity ?? bruto.volume,
  );
  if (preco === undefined || preco <= 0) return null;
  if (quantidade === undefined || quantidade < 0) return null;

  const brutoAgressor = bruto.m ?? bruto.agressor;
  const agressorNum = numeroOuUndefined(brutoAgressor);
  if (agressorNum === undefined) return null;
  let agressor: 1 | -2;
  if (agressorNum === 1) agressor = 1;
  else if (agressorNum === -2 || agressorNum === -1) agressor = -2;
  else return null;

  const tempo = numeroOuUndefined(bruto.T ?? bruto.tempo);
  const trade: Trade = { preco, quantidade, agressor };
  if (tempo !== undefined) trade.tempo = tempo;
  return trade;
}

/**
 * Normaliza uma lista de trades devolvendo apenas os que têm agressor
 * válido. Devolve `{ trades, semAgressor }` — `semAgressor` conta os
 * registros descartados por falta do campo `m`.
 */
function prepararTrades(brutos: TradeBruto[]): { trades: Trade[]; semAgressor: number } {
  const trades: Trade[] = [];
  let semAgressor = 0;
  if (!Array.isArray(brutos)) return { trades, semAgressor };
  for (const bruto of brutos) {
    const trade = normalizarTrade(bruto);
    if (trade === null) semAgressor += 1;
    else trades.push(trade);
  }
  return { trades, semAgressor };
}

/**
 * Delta REAL por faixa de preço, usando trades individuais.
 *
 * FÓRMULA: o intervalo de preço dos trades é dividido em `numeroNiveis`
 * faixas. Cada trade é atribuído à faixa que contém seu preço e soma sua
 * quantidade em `volumeCompra` (agressor `m = 1`) ou `volumeVenda`
 * (agressor `m = -2`). `delta = volumeCompra - volumeVenda`.
 *
 * UNIDADE: delta e volume em moeda base.
 *
 * EXIGÊNCIA DE DADOS: trades individuais com o campo de agressor (`m`).
 * Sem ele não há como saber quem cruzou o spread: a função devolve
 * `{ dados: null, motivo: "requer trades individuais" }` em vez de estimar.
 *
 * @param trades trades brutos (formato Binance aggTrades ou equivalentes)
 */
export function deltaPorFaixaDePreco(
  trades: TradeBruto[],
  numeroNiveis = NIVELIS_PADRAO,
): ResultadoComAviso<PerfilDelta> {
  assertNiveis(numeroNiveis);

  if (!Array.isArray(trades) || trades.length === 0) {
    return { dados: null, motivo: "requer trades individuais: nenhum trade informado" };
  }
  const { trades: validos, semAgressor } = prepararTrades(trades);
  if (validos.length === 0) {
    return {
      dados: null,
      motivo: `requer trades individuais: nenhum trade com campo de agressor 'm' (${semAgressor} descartado(s))`,
    };
  }

  let min = Infinity;
  let max = -Infinity;
  for (const t of validos) {
    if (t.preco < min) min = t.preco;
    if (t.preco > max) max = t.preco;
  }

  const faixas = construirFaixas(min, max, numeroNiveis);
  const compra = new Array<number>(faixas.length).fill(0);
  const venda = new Array<number>(faixas.length).fill(0);

  for (const t of validos) {
    const indice = indiceDaFaixa(faixas, t.preco);
    if (t.agressor === 1) compra[indice] = (compra[indice] ?? 0) + t.quantidade;
    else venda[indice] = (venda[indice] ?? 0) + t.quantidade;
  }

  const resultado: FaixaDelta[] = faixas.map((f, i) => {
    const volumeCompra = compra[i] ?? 0;
    const volumeVenda = venda[i] ?? 0;
    return {
      precoMin: f.precoMin,
      precoMax: f.precoMax,
      central: f.central,
      volumeCompra,
      volumeVenda,
      delta: volumeCompra - volumeVenda,
      volume: volumeCompra + volumeVenda,
    };
  });

  const volumeTotal = resultado.reduce((a, f) => a + f.volume, 0);
  const deltaTotal = resultado.reduce((a, f) => a + f.delta, 0);
  const haFaixaVazia = resultado.some((f) => f.volumeCompra === 0 || f.volumeVenda === 0);

  const dados: PerfilDelta = {
    faixas: resultado,
    deltaTotal,
    volumeTotal,
    quantidadeTrades: validos.length,
    haFaixaVazia,
  };
  return {
    dados,
    motivo:
      semAgressor > 0
        ? `${semAgressor} trade(s) sem campo de agressor 'm' foram descartados`
        : null,
  };
}

/**
 * Footprint de UMA vela: volume de compra, volume de venda e delta por faixa.
 *
 * FÓRMULA: mesma de `deltaPorFaixaDePreco`, mas aplicada apenas aos trades
 * daquela vela e com o intervalo de preço derivado desses trades.
 *
 * UNIDADE: delta e volume em moeda base.
 *
 * EXIGÊNCIA DE DADOS: trades individuais com agressor (`m`). Sem o campo,
 * devolve `{ dados: null, motivo: "requer trades individuais" }`.
 */
export function footprintDeVela(
  tradesDaVela: TradeBruto[],
  numeroNiveis = NIVELIS_PADRAO,
): ResultadoComAviso<Footprint> {
  assertNiveis(numeroNiveis);

  if (!Array.isArray(tradesDaVela) || tradesDaVela.length === 0) {
    return { dados: null, motivo: "requer trades individuais: nenhum trade informado" };
  }
  const { trades: validos, semAgressor } = prepararTrades(tradesDaVela);
  if (validos.length === 0) {
    return {
      dados: null,
      motivo: `requer trades individuais: nenhum trade com campo de agressor 'm' (${semAgressor} descartado(s))`,
    };
  }

  let min = Infinity;
  let max = -Infinity;
  for (const t of validos) {
    if (t.preco < min) min = t.preco;
    if (t.preco > max) max = t.preco;
  }

  const faixas = construirFaixas(min, max, numeroNiveis);
  const compra = new Array<number>(faixas.length).fill(0);
  const venda = new Array<number>(faixas.length).fill(0);

  for (const t of validos) {
    const indice = indiceDaFaixa(faixas, t.preco);
    if (t.agressor === 1) compra[indice] = (compra[indice] ?? 0) + t.quantidade;
    else venda[indice] = (venda[indice] ?? 0) + t.quantidade;
  }

  const resultado: FaixaFootprint[] = faixas.map((f, i) => {
    const volumeCompra = compra[i] ?? 0;
    const volumeVenda = venda[i] ?? 0;
    return {
      precoMin: f.precoMin,
      precoMax: f.precoMax,
      central: f.central,
      volumeCompra,
      volumeVenda,
      delta: volumeCompra - volumeVenda,
      volume: volumeCompra + volumeVenda,
    };
  });

  return {
    dados: {
      faixas: resultado,
      deltaTotal: resultado.reduce((a, f) => a + f.delta, 0),
      volumeTotal: resultado.reduce((a, f) => a + f.volume, 0),
      quantidadeTrades: validos.length,
    },
    motivo:
      semAgressor > 0
        ? `${semAgressor} trade(s) sem campo de agressor 'm' foram descartados`
        : null,
  };
}

/* ------------------------------------------------------------------ *
 * 7) Desequilíbrio entre faixas vizinhas
 * ------------------------------------------------------------------ */

/**
 * Marca desequilíbrios de volume entre faixas vizinhas de um perfil de delta.
 *
 * FÓRMULA: para cada par de faixas vizinhas (i, i+1), a faixa i é marcada
 * como desequilibrada de COMPRA quando
 *   volumeCompra(i) >= limiar * volumeCompra(i+1),
 * e de VENDA quando
 *   volumeVenda(i) >= limiar * volumeVenda(i+1).
 * A comparação é feita também na direção inversa (i+1 contra i), de modo que
 * a razão reportada é sempre >= `limiar`. Faixa vizinha com volume zero não
 * gera desequilíbrio (evita razão infinita).
 *
 * UNIDADE: volumes em moeda base; `razao` é adimensional.
 *
 * EXIGÊNCIA DE DADOS: um perfil de delta real (veja `deltaPorFaixaDePreco`).
 * Entradas sem as faixas de compra/venda devolvem relatório vazio.
 *
 * @param perfilDelta perfil de delta (`PerfilDelta`), envelope
 *        `{ dados, motivo }` ou lista de `FaixaDelta`
 * @param limiar razão mínima para considerar desequilíbrio (>= 1)
 */
export function imbalance(
  perfilDelta:
    | PerfilDelta
    | ResultadoComAviso<PerfilDelta>
    | FaixaDelta[]
    | null
    | undefined,
  limiar = LIMIAR_PADRAO,
): RelatorioImbalance {
  assertLimiar(limiar);

  let faixas: FaixaDelta[] = [];
  if (Array.isArray(perfilDelta)) {
    faixas = perfilDelta;
  } else if (perfilDelta && "faixas" in perfilDelta && Array.isArray(perfilDelta.faixas)) {
    faixas = perfilDelta.faixas;
  } else if (perfilDelta && "dados" in perfilDelta && perfilDelta.dados) {
    faixas = perfilDelta.dados.faixas;
  }

  const desequilibrios: Desequilibrio[] = [];

  const comparar = (
    dominante: FaixaDelta,
    vizinha: FaixaDelta,
    indiceDominante: number,
    indiceVizinha: number,
    tipo: "compra" | "venda",
  ) => {
    const volumeDominante = tipo === "compra" ? dominante.volumeCompra : dominante.volumeVenda;
    const volumeDaVizinha = tipo === "compra" ? vizinha.volumeCompra : vizinha.volumeVenda;
    if (volumeDominante <= 0 || volumeDaVizinha <= 0) return;
    const razao = volumeDominante / volumeDaVizinha;
    if (razao < limiar) return;
    desequilibrios.push({
      faixa: indiceDominante,
      vizinha: indiceVizinha,
      tipo,
      razao,
      volumeFaixa: volumeDominante,
      volumeVizinha: volumeDaVizinha,
    });
  };

  for (let i = 0; i + 1 < faixas.length; i++) {
    const atual = faixas[i] as FaixaDelta;
    const vizinha = faixas[i + 1] as FaixaDelta;

    comparar(atual, vizinha, i, i + 1, "compra");
    comparar(vizinha, atual, i + 1, i, "compra");
    comparar(atual, vizinha, i, i + 1, "venda");
    comparar(vizinha, atual, i + 1, i, "venda");
  }

  return { desequilibrios, limiar };
}

/* ------------------------------------------------------------------ *
 * 8) Heatmap de liquidez
 * ------------------------------------------------------------------ */

/**
 * Heatmap de liquidez: série temporal de volume por faixa de preço.
 *
 * FÓRMULA: as faixas são fixas sobre [min(low), max(high)] de todas as velas
 * (mesma grade do `volumeProfile`). Para cada vela, o volume é distribuído
 * pelas faixas pela MESMA regra aproximada do perfil (uniforme no range da
 * vela).
 *
 * UNIDADE: volume em moeda base; `tempo` em segundos (epoch da vela).
 *
 * APROXIMAÇÃO: idem `volumeProfile` — o heatmap mostra onde o volume
 * *poderia* ter sido negociado; sem trades não há certeza de preço.
 */
export function heatmapDeLiquidez(
  velas: Candle[],
  numeroNiveis = NIVELIS_PADRAO,
): HeatmapLiquidez {
  assertNiveis(numeroNiveis);
  if (!Array.isArray(velas) || velas.length === 0) {
    return { faixas: [], serie: [], aviso: `${AVISO_PERFIL_OHLCV} Sem velas: heatmap vazio.` };
  }

  let min = Infinity;
  let max = -Infinity;
  for (const vela of velas) {
    assertPreco(vela.low, "vela.low");
    assertPreco(vela.high, "vela.high");
    if (vela.low < min) min = vela.low;
    if (vela.high > max) max = vela.high;
  }

  const faixas = construirFaixas(min, max, numeroNiveis);
  const serie: HeatmapLiquidez["serie"] = [];

  for (const vela of velas) {
    const volumes = new Array<number>(faixas.length).fill(0);
    distribuirVolumeDaVela(vela, faixas, volumes);
    serie.push({
      tempo: Number(vela.time),
      volumePorFaixa: volumes,
      volumeTotal: volumes.reduce((a, b) => a + b, 0),
    });
  }

  return { faixas, serie, aviso: AVISO_PERFIL_OHLCV };
}
