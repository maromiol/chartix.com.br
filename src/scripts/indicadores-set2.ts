/**
 * FRENTE D2 — Indicadores avançados faltantes no Chartix.
 *
 * Regras do projeto (idênticas às de `indicadores.ts` e `indicadores-extras.ts`):
 *  - funções PURAS, sem estado global e sem DOM;
 *  - toda série devolvida tem o MESMO tamanho da série de entrada;
 *  - o período de aquecimento é SEMPRE `null` (nunca `0`, que significa "sem dado");
 *  - RSI/ATR usam a suavização de WILDER (mesma implementação já existente no motor);
 *  - nenhuma dependência externa e nenhuma alteração em outros arquivos do projeto.
 *
 * ---------------------------------------------------------------------------
 * FÓRMULAS (a constante de cada uma está no JSDoc da função correspondente)
 * ---------------------------------------------------------------------------
 *  True Range (TR[t])  = max(H[t] - L[t], |H[t] - C[t-1]|, |L[t] - C[t-1]|)
 *  ATR[n] (Wilder)     = média de Wilder do TR
 *  SMA[n]              = (Σ v[i-n+1..i]) / n
 *  EMA[n]              = semente = SMA dos n primeiros valores;
 *                         EMA[t] = v[t]*k + EMA[t-1]*(1-k), com k = 2/(n+1)
 *  WMA[n]              = Σ v[i-j]*(n-j) / (n*(n+1)/2), para j = 0..n-1
 *
 * Este arquivo NÃO altera nem substitui `indicadores.ts` / `indicadores-extras.ts`:
 * apenas adiciona a FRENTE D2 de indicadores avançados.
 */

import { atr, ema, rsi, sma } from "./indicadores.ts";
import type { Serie } from "./indicadores.ts";

export type { Serie };

/* ------------------------------------------------------------------ */
/* helpers internos                                                    */
/* ------------------------------------------------------------------ */

/** Série zerada com `null` (aquecimento). */
function vazia(n: number): Serie {
  return new Array<number | null>(n).fill(null);
}

/** Índice do primeiro elemento não-nulo da série (-1 se a série for toda nula). */
function primeiroValor(serie: Serie): number {
  for (let i = 0; i < serie.length; i++) {
    if (serie[i] !== null && serie[i] !== undefined) return i;
  }
  return -1;
}

/**
 * SMA alinhada sobre uma série que só tem `null` no início.
 * A SMA dos `n` primeiros valores válidos é escrita na posição do último deles.
 */
function smaAlinhada(serie: Serie, n: number): Serie {
  const out: Serie = vazia(serie.length);
  if (n <= 0) return out;
  const ini = primeiroValor(serie);
  if (ini < 0) return out;
  let acc = 0;
  for (let i = ini; i < serie.length; i++) {
    const v = serie[i];
    if (v === null || v === undefined) break; // a série precisa ser contígua
    acc += v;
    if (i - ini >= n) acc -= serie[i - n] as number;
    if (i - ini >= n - 1) out[i] = acc / n;
  }
  return out;
}

/**
 * EMA alinhada sobre uma série que só tem `null` no início.
 * Semente: SMA dos `n` primeiros valores válidos (posição `ini + n - 1`).
 * k = 2 / (n + 1); EMA[t] = v[t]*k + EMA[t-1]*(1 - k).
 */
function emaAlinhada(serie: Serie, n: number): Serie {
  const out: Serie = vazia(serie.length);
  if (n <= 0) return out;
  const ini = primeiroValor(serie);
  if (ini < 0) return out;
  if (serie.length - ini < n) return out;
  const k = 2 / (n + 1);
  let acc = 0;
  for (let i = ini; i < ini + n; i++) {
    const v = serie[i];
    if (v === null || v === undefined) return out;
    acc += v;
  }
  let prev = acc / n;
  out[ini + n - 1] = prev;
  for (let i = ini + n; i < serie.length; i++) {
    const v = serie[i];
    if (v === null || v === undefined) break;
    prev = v * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

/**
 * WMA alinhada sobre uma série que só tem `null` no início.
 * WMA[n](t) = Σ_{j=0..n-1} v[t-j]*(n-j) / (n*(n+1)/2).
 */
function wmaAlinhada(serie: Serie, n: number): Serie {
  const out: Serie = vazia(serie.length);
  if (n <= 0) return out;
  const ini = primeiroValor(serie);
  if (ini < 0) return out;
  const denom = (n * (n + 1)) / 2;
  for (let i = ini + n - 1; i < serie.length; i++) {
    let acc = 0;
    let ok = true;
    for (let j = 0; j < n; j++) {
      const v = serie[i - j];
      if (v === null || v === undefined) {
        ok = false;
        break;
      }
      acc += v * (n - j);
    }
    if (ok) out[i] = acc / denom;
  }
  return out;
}

/** (máxima + mínima) / 2 de uma janela de `n` barras terminando em `i`. */
function meioJanela(alta: number[], baixa: number[], n: number): Serie {
  const out: Serie = vazia(alta.length);
  if (n <= 0) return out;
  for (let i = n - 1; i < alta.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - n + 1; j <= i; j++) {
      if (alta[j] > hi) hi = alta[j];
      if (baixa[j] < lo) lo = baixa[j];
    }
    out[i] = (hi + lo) / 2;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 1) Supertrend                                                        */
/* ------------------------------------------------------------------ */

export interface SupertrendResultado {
  /** Linha do Supertrend (apoio em alta, resistência em baixa). `null` no aquecimento. */
  linha: Serie;
  /** Direção da tendência: `1` = alta, `-1` = baixa, `null` no aquecimento. */
  direcao: Serie;
}

/**
 * SUPERTREND (ATR-based, com bandas arrastadas — "trailing bands").
 *
 * FÓRMULA
 *   ATR[t]   = média de Wilder do True Range, período `periodo`
 *   src[t]   = (H[t] + L[t]) / 2
 *   upRaw[t] = src[t] - multiplicador * ATR[t]      (banda de APOIO)
 *   dnRaw[t] = src[t] + multiplicador * ATR[t]      (banda de RESISTÊNCIA)
 *
 *   Bandas finais (arrastadas): a banda só "cola" no preço quando a barra
 *   anterior fechou do lado que permite, caso contrário volta ao valor bruto:
 *     up[t] = (C[t-1] > up[t-1]) ? max(upRaw[t], up[t-1]) : upRaw[t]
 *     dn[t] = (C[t-1] < dn[t-1]) ? min(dnRaw[t], dn[t-1]) : dnRaw[t]
 *
 *   REGRA DE TROCA DE LADO (documentada):
 *     - em ALTA  (direcao = +1): vira BAIXA quando C[t] < up[t-1] (fecha abaixo do apoio);
 *     - em BAIXA (direcao = -1): vira ALTA  quando C[t] > dn[t-1] (fecha acima da resistência);
 *     - a primeira barra com ATR (índice `periodo - 1`) começa em ALTA (+1).
 *
 *   LINHA:
 *     - em ALTA  => linha[t] = up[t] (apoio; fica ABAIXO do fechamento);
 *     - em BAIXA => linha[t] = dn[t] (resistência; fica ACIMA do fechamento).
 *
 * CASO DE REFERÊNCIA (verificado em teste):
 *   com ATR constante `a` e candles simétricos (H = C + a/2, L = C - a/2),
 *   de modo que src[t] = C[t]:
 *     - em alta  => linha[t] = C[t] - multiplicador * a  (exatamente `a*mult` abaixo);
 *     - em baixa => linha[t] = C[t] + multiplicador * a  (exatamente `a*mult` acima).
 *
 * @param alta          série de máximas
 * @param baixa         série de mínimas
 * @param fecho         série de fechamentos
 * @param periodo      período do ATR (Wilder)
 * @param multiplicador multiplicador do ATR
 */
export function supertrend(
  alta: number[],
  baixa: number[],
  fecho: number[],
  periodo = 10,
  multiplicador = 3,
): SupertrendResultado {
  const total = fecho.length;
  const linha: Serie = vazia(total);
  const direcao: Serie = vazia(total);
  const atrSerie = atr(alta, baixa, fecho, periodo);

  let up: number | null = null; // banda de apoio (final, arrastada)
  let dn: number | null = null; // banda de resistência (final, arrastada)
  let tend = 1;

  for (let i = 0; i < total; i++) {
    const a = atrSerie[i];
    if (a === null || a === undefined) continue; // aquecimento: ATR ainda não existe

    const src = (alta[i] + baixa[i]) / 2;
    const upRaw = src - multiplicador * a;
    const dnRaw = src + multiplicador * a;

    // Bandas da barra anterior (na primeira barra válida usa a bruta atual).
    const up1: number = up === null ? upRaw : up;
    const dn1: number = dn === null ? dnRaw : dn;
    const fechoAnterior = i > 0 ? fecho[i - 1] : fecho[i];

    up = fechoAnterior > up1 ? Math.max(upRaw, up1) : upRaw;
    dn = fechoAnterior < dn1 ? Math.min(dnRaw, dn1) : dnRaw;

    if (tend === 1 && fecho[i] < up1) tend = -1;
    else if (tend === -1 && fecho[i] > dn1) tend = 1;

    linha[i] = tend === 1 ? up : dn;
    direcao[i] = tend;
  }

  return { linha, direcao };
}

/* ------------------------------------------------------------------ */
/* 2) Ichimoku                                                          */
/* ------------------------------------------------------------------ */

export interface IchimokuResultado {
  /** Tenkan-sen: (máx da janela de conversão + mín da janela de conversão) / 2. */
  tenkan: Serie;
  /** Kijun-sen: (máx da janela de base + mín da janela de base) / 2. */
  kijun: Serie;
  /** Senkou_span A, deslocado para a FRENTE por `displacement` barras. */
  senkouA: Serie;
  /** Senkou_span B, deslocado para a FRENTE por `displacement` barras. */
  senkouB: Serie;
  /** Chikou-span: fechamento deslocado para TRÁS por `displacement` barras. */
  chikou: Serie;
}

/**
 * ICHIMOKU KINTO HYO.
 *
 * FÓRMULA
 *   tenkan[t]  = (max(H[t-conversion+1..t]) + min(L[t-conversion+1..t])) / 2
 *   kijun[t]   = (max(H[t-base+1..t])      + min(L[t-base+1..t]))      / 2
 *   senkouA[t] = (tenkan[t] + kijun[t]) / 2
 *   senkouB[t] = (max(H[t-spanB+1..t])    + min(L[t-spanB+1..t]))      / 2
 *
 * CONVENÇÃO DE DESLOCAMENTO (documentada):
 *   - Senkou A e Senkou B são projetados para a FRENTE: o valor calculado em `t`
 *     aparece na posição `t + displacement` da série (a "nuvem" fica à frente do preço);
 *   - Chikou é projetado para TRÁS: o fechamento de `t + displacement` aparece
 *     na posição `t` da série;
 *   - `displacement` (padrão 26) é independente do período `base`.
 */
export function ichimoku(
  alta: number[],
  baixa: number[],
  fecho: number[],
  conversion = 9,
  base = 26,
  spanB = 52,
  displacement = 26,
): IchimokuResultado {
  const total = fecho.length;
  const tenkan = meioJanela(alta, baixa, conversion);
  const kijun = meioJanela(alta, baixa, base);
  const senkouBRaw = meioJanela(alta, baixa, spanB);

  const senkouA: Serie = vazia(total);
  const senkouB: Serie = vazia(total);
  const chikou: Serie = vazia(total);

  for (let i = 0; i < total; i++) {
    const j = i + displacement;
    if (j >= total) continue;
    if (tenkan[i] !== null && kijun[i] !== null) {
      senkouA[j] = ((tenkan[i] as number) + (kijun[i] as number)) / 2;
    }
    if (senkouBRaw[i] !== null) senkouB[j] = senkouBRaw[i] as number;
    chikou[i] = fecho[j];
  }

  return { tenkan, kijun, senkouA, senkouB, chikou };
}

/* ------------------------------------------------------------------ */
/* 3) Keltner                                                           */
/* ------------------------------------------------------------------ */

export type TipoMedia = "ema" | "sma";

export interface KeltnerResultado {
  /** Média central (EMA ou SMA do fechamento, conforme `tipoMedia`). */
  media: Serie;
  /** Canal superior: media + mult * ATR. */
  superior: Serie;
  /** Canal inferior: media - mult * ATR. */
  inferior: Serie;
}

/**
 * CANAL DE KELTNER.
 *
 * FÓRMULA
 *   media[t]    = EMA (tipoMedia = "ema") ou SMA (tipoMedia = "sma") do fechamento, período `periodo`
 *   ATR[t]      = média de Wilder do True Range, período `periodo`
 *   superior[t] = media[t] + mult * ATR[t]
 *   inferior[t] = media[t] - mult * ATR[t]
 *
 * Observação: o ATR usa sempre a suavização de Wilder, independentemente de `tipoMedia`.
 */
export function keltner(
  alta: number[],
  baixa: number[],
  fecho: number[],
  periodo = 20,
  mult = 2,
  tipoMedia: TipoMedia = "ema",
): KeltnerResultado {
  const media = tipoMedia === "sma" ? sma(fecho, periodo) : ema(fecho, periodo);
  const atrSerie = atr(alta, baixa, fecho, periodo);
  const superior: Serie = vazia(fecho.length);
  const inferior: Serie = vazia(fecho.length);
  for (let i = 0; i < fecho.length; i++) {
    const m = media[i];
    const a = atrSerie[i];
    if (m === null || m === undefined || a === null || a === undefined) continue;
    superior[i] = (m as number) + mult * a;
    inferior[i] = (m as number) - mult * a;
  }
  return { media, superior, inferior };
}

/* ------------------------------------------------------------------ */
/* 4) Donchian                                                          */
/* ------------------------------------------------------------------ */

export interface DonchianResultado {
  /** Máxima da janela de `periodo` barras. */
  superior: Serie;
  /** Mínima da janela de `periodo` barras. */
  inferior: Serie;
  /** Média: (superior + inferior) / 2. */
  media: Serie;
}

/**
 * CANAL DE DONCHIAN.
 *
 * FÓRMULA
 *   superior[t] = max(H[t-periodo+1..t])
 *   inferior[t] = min(L[t-periodo+1..t])
 *   media[t]    = (superior[t] + inferior[t]) / 2
 */
export function donchian(
  alta: number[],
  baixa: number[],
  periodo = 20,
): DonchianResultado {
  const superior: Serie = vazia(alta.length);
  const inferior: Serie = vazia(baixa.length);
  const media: Serie = vazia(alta.length);
  if (periodo <= 0) return { superior, inferior, media };
  for (let i = periodo - 1; i < alta.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = i - periodo + 1; j <= i; j++) {
      if (alta[j] > hi) hi = alta[j];
      if (baixa[j] < lo) lo = baixa[j];
    }
    superior[i] = hi;
    inferior[i] = lo;
    media[i] = (hi + lo) / 2;
  }
  return { superior, inferior, media };
}

/* ------------------------------------------------------------------ */
/* 5) Stochastic RSI                                                     */
/* ------------------------------------------------------------------ */

export interface StochRsiResultado {
  /** %K do Stochastic RSI (SMA de `k` sobre o estocástico do RSI). */
  k: Serie;
  /** %D do Stochastic RSI (SMA de `d` sobre o %K). */
  d: Serie;
}

/**
 * STOCHASTIC RSI.
 *
 * FÓRMULA
 *   RSI[t]   = RSI de Wilder do fechamento, período `rsiPeriodo`
 *   estoc[t] = 100 * (RSI[t] - min(RSI[t-stoPeriodo+1..t])) / (max(...) - min(...))
 *   %K[t]    = SMA(estoc, k)
 *   %D[t]    = SMA(%K, d)
 *
 * Caso degenerado: quando max == min na janela do estocástico (RSI constante),
 * o estocástico é 50 (valor neutro) — a mesma convenção usada em `stochastic`.
 */
export function stochRsi(
  fecho: number[],
  rsiPeriodo = 14,
  stoPeriodo = 14,
  k = 3,
  d = 3,
): StochRsiResultado {
  const total = fecho.length;
  const r = rsi(fecho, rsiPeriodo);
  const bruto: Serie = vazia(total);
  for (let i = stoPeriodo - 1; i < total; i++) {
    let mn = Infinity;
    let mx = -Infinity;
    let completo = true;
    for (let j = i - stoPeriodo + 1; j <= i; j++) {
      const v = r[j];
      if (v === null || v === undefined) {
        completo = false;
        break;
      }
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    if (!completo) continue;
    bruto[i] = mx === mn ? 50 : (100 * ((r[i] as number) - mn)) / (mx - mn);
  }
  const kSerie = smaAlinhada(bruto, k);
  const dSerie = smaAlinhada(kSerie, d);
  return { k: kSerie, d: dSerie };
}

/* ------------------------------------------------------------------ */
/* 6) MFI                                                               */
/* ------------------------------------------------------------------ */

/**
 * MONEY FLOW INDEX (MFI).
 *
 * FÓRMULA
 *   TP[t]    = (H[t] + L[t] + C[t]) / 3
 *   fluxo[t] = TP[t] * volume[t]
 *   pos[t]   = fluxo[t] se TP[t] > TP[t-1];  0 caso contrário
 *   neg[t]   = fluxo[t] se TP[t] < TP[t-1];  0 caso contrário
 *   MFI[t]   = 100 - 100 / (1 + (Σ pos da janela) / (Σ neg da janela))
 *
 * A janela tem `periodo` barras de fluxo (cada fluxo exige a comparação com a
 * barra anterior), logo a primeira barra válida é o índice `periodo`.
 * Casos degenerados (documentados):
 *   - só fluxo positivo (Σ neg = 0)      => MFI = 100;
 *   - nenhum fluxo direcional (preço parado, Σ pos = Σ neg = 0) => MFI = 50 (neutro).
 */
export function mfi(
  alta: number[],
  baixa: number[],
  fecho: number[],
  volume: number[],
  periodo = 14,
): Serie {
  const total = fecho.length;
  const tp: number[] = new Array(total);
  for (let i = 0; i < total; i++) tp[i] = (alta[i] + baixa[i] + fecho[i]) / 3;
  const pos: number[] = new Array(total).fill(0);
  const neg: number[] = new Array(total).fill(0);
  for (let i = 1; i < total; i++) {
    const fluxo = tp[i] * volume[i];
    if (tp[i] > tp[i - 1]) pos[i] = fluxo;
    else if (tp[i] < tp[i - 1]) neg[i] = fluxo;
  }
  const out: Serie = vazia(total);
  if (periodo <= 0) return out;
  let somaPos = 0;
  let somaNeg = 0;
  for (let i = 1; i < total; i++) {
    somaPos += pos[i];
    somaNeg += neg[i];
    if (i > periodo) {
      somaPos -= pos[i - periodo];
      somaNeg -= neg[i - periodo];
    }
    if (i < periodo) continue;
    if (somaPos === 0 && somaNeg === 0) {
      out[i] = 50; // preço parado: sem direção de fluxo => neutro
      continue;
    }
    out[i] = somaNeg === 0 ? 100 : 100 - 100 / (1 + somaPos / somaNeg);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 7) Williams %R                                                       */
/* ------------------------------------------------------------------ */

/**
 * WILLIAMS %R.
 *
 * FÓRMULA
 *   HH[t] = max(H[t-periodo+1..t])
 *   LL[t] = min(L[t-periodo+1..t])
 *   %R[t] = -100 * (HH[t] - C[t]) / (HH[t] - LL[t])
 *
 * Faixa: de -100 (fecho na máxima da janela) a 0 (fecho na mínima).
 * Caso degenerado: quando HH == LL (janela sem amplitude) o preço coincide com a
 * única faixa disponível e o valor devolvido é -50 (mesma convenção do motor base).
 */
export function williamsR(
  alta: number[],
  baixa: number[],
  fecho: number[],
  periodo = 14,
): Serie {
  const total = fecho.length;
  const out: Serie = vazia(total);
  if (periodo <= 0) return out;
  for (let i = periodo - 1; i < total; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - periodo + 1; j <= i; j++) {
      if (alta[j] > hh) hh = alta[j];
      if (baixa[j] < ll) ll = baixa[j];
    }
    out[i] = hh === ll ? -50 : (-100 * (hh - fecho[i])) / (hh - ll);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 8) CCI                                                               */
/* ------------------------------------------------------------------ */

/**
 * COMMODITY CHANNEL INDEX.
 *
 * FÓRMULA
 *   TP[t]     = (H[t] + L[t] + C[t]) / 3
 *   SMA[t]    = SMA dos TP, período `periodo`
 *   desvio[t] = (Σ |TP[j] - SMA[t]|) / periodo
 *   CCI[t]    = (TP[t] - SMA[t]) / (0.015 * desvio[t])
 *
 * Observação: preço constante => desvio médio 0 => CCI = 0 (valor legítimo, não "sem dado").
 */
export function cci(
  alta: number[],
  baixa: number[],
  fecho: number[],
  periodo = 20,
): Serie {
  const total = fecho.length;
  const tp: number[] = new Array(total);
  for (let i = 0; i < total; i++) tp[i] = (alta[i] + baixa[i] + fecho[i]) / 3;
  const media = sma(tp, periodo);
  const out: Serie = vazia(total);
  if (periodo <= 0) return out;
  for (let i = periodo - 1; i < total; i++) {
    const m = media[i] as number;
    let acc = 0;
    for (let j = i - periodo + 1; j <= i; j++) acc += Math.abs(tp[j] - m);
    const desvio = acc / periodo;
    out[i] = desvio === 0 ? 0 : (tp[i] - m) / (0.015 * desvio);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 9) ROC                                                               */
/* ------------------------------------------------------------------ */

/**
 * RATE OF CHANGE (em %).
 *
 * FÓRMULA
 *   ROC[t] = 100 * (C[t] - C[t-periodo]) / C[t-periodo]
 *
 * A primeira barra válida é `t = periodo` (precisa do valor `periodo` barras atrás).
 */
export function roc(fecho: number[], periodo = 9): Serie {
  const out: Serie = vazia(fecho.length);
  if (periodo <= 0) return out;
  for (let i = periodo; i < fecho.length; i++) {
    const base = fecho[i - periodo];
    if (base === 0) continue;
    out[i] = (100 * (fecho[i] - base)) / base;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 10) Momentum                                                          */
/* ------------------------------------------------------------------ */

/**
 * MOMENTUM (MOM).
 *
 * FÓRMULA
 *   MOM[t] = C[t] - C[t-periodo]
 */
export function momentum(fecho: number[], periodo = 10): Serie {
  const out: Serie = vazia(fecho.length);
  if (periodo <= 0) return out;
  for (let i = periodo; i < fecho.length; i++) out[i] = fecho[i] - fecho[i - periodo];
  return out;
}

/* ------------------------------------------------------------------ */
/* 11) TRIX                                                             */
/* ------------------------------------------------------------------ */

/**
 * TRIX — taxa de variação (ROC de 1 período, em %) da tripla suavização EMA.
 *
 * FÓRMULA
 *   EMA1 = EMA(fecho, periodo)
 *   EMA2 = EMA(EMA1, periodo)
 *   EMA3 = EMA(EMA2, periodo)
 *   TRIX[t] = 100 * (EMA3[t] / EMA3[t-1] - 1)
 *
 * A inicialização de cada EMA é a SMA dos `periodo` primeiros valores válidos da
 * série de entrada; por isso EMA3 só existe a partir do índice 3*periodo - 3 e o
 * primeiro TRIX (que precisa de EMA3[t-1]) a partir de 3*periodo - 2.
 */
export function trix(fecho: number[], periodo = 15): Serie {
  const total = fecho.length;
  const base: Serie = fecho.map((v) => v);
  const e1 = emaAlinhada(base, periodo);
  const e2 = emaAlinhada(e1, periodo);
  const e3 = emaAlinhada(e2, periodo);
  const out: Serie = vazia(total);
  for (let i = 1; i < total; i++) {
    const atual = e3[i];
    const anterior = e3[i - 1];
    if (atual === null || atual === undefined) continue;
    if (anterior === null || anterior === undefined || anterior === 0) continue;
    out[i] = 100 * (atual / anterior - 1);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 12) Awesome Oscillator                                               */
/* ------------------------------------------------------------------ */

/**
 * AWESOME OSCILLATOR (SMA curta - SMA longa do fechamento).
 *
 * FÓRMULA
 *   mediaRapida[t] = SMA(fecho, periodo)       (padrão 5)
 *   mediaLenta[t]  = SMA(fecho, periodoLento)  (padrão 34)
 *   AO[t] = mediaRapida[t] - mediaLenta[t]
 *
 * Observação: o AO clássico do TradingView usa o preço médio (H+L)/2.
 * Aqui a assinatura pedida usa o fechamento; para o AO clássico sobre o preço
 * médio, calcule a SMA sobre `(H+L)/2` antes de subtrair.
 */
export function awesomeOscillator(
  fecho: number[],
  periodo = 5,
  periodoLento = 34,
): Serie {
  const total = fecho.length;
  const rapida = sma(fecho, periodo);
  const lenta = sma(fecho, periodoLento);
  const out: Serie = vazia(total);
  for (let i = 0; i < total; i++) {
    const r = rapida[i];
    const l = lenta[i];
    if (r === null || r === undefined || l === null || l === undefined) continue;
    out[i] = (r as number) - (l as number);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 13) HMA / DEMA / TEMA                                                 */
/* ------------------------------------------------------------------ */

/**
 * HULL MOVING AVERAGE (HMA).
 *
 * FÓRMULA
 *   meio  = floor(n/2)
 *   final = round(sqrt(n))
 *   HMA = WMA( 2 * WMA(meio) - WMA(n), final )
 *
 * Inicialização correta: cada WMA usa a janela completa (`periodo` valores) e o
 * WMA final só existe quando a série de diferença já tem `final` valores
 * válidos — daí o aquecimento em `n - 1 + final - 1`.
 */
export function hma(fecho: number[], periodo = 16): Serie {
  const base: Serie = fecho.map((v) => v);
  if (periodo <= 0) return vazia(fecho.length);
  if (periodo === 1) return sma(fecho, 1);
  const meio = Math.max(1, Math.floor(periodo / 2));
  const w1 = wmaAlinhada(base, meio);
  const w2 = wmaAlinhada(base, periodo);
  const dif: Serie = vazia(fecho.length);
  for (let i = 0; i < fecho.length; i++) {
    const a = w1[i];
    const b = w2[i];
    if (a === null || a === undefined || b === null || b === undefined) continue;
    dif[i] = 2 * a - b;
  }
  const final = Math.max(1, Math.round(Math.sqrt(periodo)));
  return wmaAlinhada(dif, final);
}

/**
 * DOUBLE EXPONENTIAL MOVING AVERAGE (DEMA).
 *
 * FÓRMULA
 *   EMA1 = EMA(fecho, periodo)
 *   EMA2 = EMA(EMA1, periodo)
 *   DEMA = 2 * EMA1 - EMA2
 *
 * A EMA2 é inicializada com a SMA dos `periodo` primeiros valores válidos de
 * EMA1, ou seja, DEMA só existe a partir do índice `2*periodo - 2`.
 */
export function dema(fecho: number[], periodo = 20): Serie {
  const base: Serie = fecho.map((v) => v);
  const e1 = emaAlinhada(base, periodo);
  const e2 = emaAlinhada(e1, periodo);
  const out: Serie = vazia(fecho.length);
  for (let i = 0; i < fecho.length; i++) {
    const a = e1[i];
    const b = e2[i];
    if (a === null || a === undefined || b === null || b === undefined) continue;
    out[i] = 2 * a - b;
  }
  return out;
}

/**
 * TRIPLE EXPONENTIAL MOVING AVERAGE (TEMA).
 *
 * FÓRMULA
 *   EMA1 = EMA(fecho, periodo)
 *   EMA2 = EMA(EMA1, periodo)
 *   EMA3 = EMA(EMA2, periodo)
 *   TEMA = 3*EMA1 - 3*EMA2 + EMA3
 *
 * Cada EMA é inicializada com a SMA dos `periodo` primeiros valores válidos da
 * série anterior, ou seja, TEMA só existe a partir do índice `3*periodo - 3`.
 */
export function tema(fecho: number[], periodo = 20): Serie {
  const base: Serie = fecho.map((v) => v);
  const e1 = emaAlinhada(base, periodo);
  const e2 = emaAlinhada(e1, periodo);
  const e3 = emaAlinhada(e2, periodo);
  const out: Serie = vazia(fecho.length);
  for (let i = 0; i < fecho.length; i++) {
    const a = e1[i];
    const b = e2[i];
    const c = e3[i];
    if (a === null || a === undefined) continue;
    if (b === null || b === undefined) continue;
    if (c === null || c === undefined) continue;
    out[i] = 3 * a - 3 * b + c;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 14) Correlação e Regressão Linear móvel                             */
/* ------------------------------------------------------------------ */

/**
 * CORRELAÇÃO DE PEARSON MÓVEL entre duas séries.
 *
 * FÓRMULA (janela de `periodo` barras terminando em `t`)
 *   r[t] = Σ (a[j] - mediaA)(b[j] - mediaB) / sqrt( Σ (a[j]-mediaA)² * Σ (b[j]-mediaB)² )
 *
 * Caso degenerado: se uma das séries não tem variância na janela (desvio zero),
 * a correlação é indefinida e o resultado é `null`.
 */
export function correlacaoRolling(
  serieA: number[],
  serieB: number[],
  periodo = 20,
): Serie {
  const total = Math.min(serieA.length, serieB.length);
  const out: Serie = vazia(total);
  if (periodo <= 0) return out;
  for (let i = periodo - 1; i < total; i++) {
    let sa = 0;
    let sb = 0;
    for (let j = i - periodo + 1; j <= i; j++) {
      sa += serieA[j];
      sb += serieB[j];
    }
    const ma = sa / periodo;
    const mb = sb / periodo;
    let num = 0;
    let da = 0;
    let db = 0;
    for (let j = i - periodo + 1; j <= i; j++) {
      const xa = serieA[j] - ma;
      const xb = serieB[j] - mb;
      num += xa * xb;
      da += xa * xa;
      db += xb * xb;
    }
    const denom = Math.sqrt(da * db);
    if (denom === 0) continue; // correlação indefinida
    out[i] = num / denom;
  }
  return out;
}

export interface RegressaoResultado {
  /** Inclinação (coeficiente angular) da reta de mínimos quadrados da janela. */
  inclinacao: Serie;
  /** Intercepto da reta, com origem no início da janela (x = 0 na 1ª barra da janela). */
  intercepto: Serie;
  /** Coeficiente de determinação R² da reta na janela. */
  r2: Serie;
  /** Valor da reta de regressão na ÚLTIMA barra da janela (barra atual). */
  ajustada: Serie;
}

/**
 * REGRESSÃO LINEAR MÓVEL (indicador "Regressão" do TradingView).
 *
 * FÓRMULA (janela de `periodo` barras terminando em `t`, com x = 0..periodo-1)
 *   mx = média de x, my = média de y
 *   b  = Σ (x - mx)(y - my) / Σ (x - mx)²      (inclinação)
 *   a  = my - b * mx                            (intercepto)
 *   R² = (Σ (x-mx)(y-my))² / (Σ (x-mx)² * Σ (y-my)²)
 *   ajustada[t] = a + b * (periodo - 1)         (valor da reta na barra atual)
 */
export function regressaoLinearMediaMovel(
  vals: number[],
  periodo = 14,
): RegressaoResultado {
  const total = vals.length;
  const inclinacao: Serie = vazia(total);
  const intercepto: Serie = vazia(total);
  const r2: Serie = vazia(total);
  const ajustada: Serie = vazia(total);
  if (periodo <= 1) {
    // Com uma única barra não há reta: a série ajustada é o próprio preço.
    for (let i = 0; i < total; i++) ajustada[i] = vals[i];
    return { inclinacao, intercepto, r2, ajustada };
  }
  for (let i = periodo - 1; i < total; i++) {
    const inicio = i - periodo + 1;
    let sx = 0;
    let sy = 0;
    for (let j = inicio; j <= i; j++) {
      sx += j - inicio;
      sy += vals[j];
    }
    const mx = sx / periodo;
    const my = sy / periodo;
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    for (let j = inicio; j <= i; j++) {
      const dx = (j - inicio) - mx;
      const dy = vals[j] - my;
      sxy += dx * dy;
      sxx += dx * dx;
      syy += dy * dy;
    }
    if (sxx === 0) continue;
    const b = sxy / sxx;
    const a = my - b * mx;
    inclinacao[i] = b;
    intercepto[i] = a;
    ajustada[i] = a + b * (periodo - 1);
    r2[i] = syy === 0 ? 1 : (sxy * sxy) / (sxx * syy);
  }
  return { inclinacao, intercepto, r2, ajustada };
}
