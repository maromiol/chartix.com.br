/**
 * Indicadores extras do Chartix — complemento de `src/scripts/indicadores.ts`.
 *
 * Regras do projeto (as mesmas do motor base):
 *  - funções puras, sem estado e sem DOM;
 *  - toda série devolvida tem o MESMO tamanho da entrada;
 *  - o período de aquecimento é SEMPRE `null` (nunca `0`, que significa "sem dado");
 *  - nenhuma dependência externa.
 *
 * Este arquivo NÃO altera nem substitui `indicadores.ts`: apenas o complementa.
 * O motor gráfico (`engine.ts`) e o `motor.ts` pertencem a outros agentes —
 * nada aqui precisa ser integrado automaticamente para não quebrar o build.
 */

// A extensão `.ts` é necessária porque este arquivo é importado tanto pelo
// bundler do Astro (tsconfig permite `allowImportingTsExtensions`) quanto pelo
// runner de testes do Node com `--experimental-strip-types`, que não resolve
// importações sem extensão.
import { atr, bollinger, ema, rsi, sma, wma } from "./indicadores.ts";
import type { Serie } from "./indicadores.ts";

/* ------------------------------------------------------------------ */
/* helpers internos                                                    */
/* ------------------------------------------------------------------ */

/** Série zerada com `null` (aquecimento). */
function vazia(n: number): Serie {
  return new Array<number | null>(n).fill(null);
}

/** Máximo da janela de `n` barras terminando em `i`. */
function maxJanela(vals: number[], i: number, n: number): number {
  let m = -Infinity;
  for (let j = i - n + 1; j <= i; j++) if (vals[j] > m) m = vals[j];
  return m;
}

/** Mínimo da janela de `n` barras terminando em `i`. */
function minJanela(vals: number[], i: number, n: number): number {
  let m = Infinity;
  for (let j = i - n + 1; j <= i; j++) if (vals[j] < m) m = vals[j];
  return m;
}

/** Extrai só os valores não-nulos (mantém a ordem). */
function compactar(serie: Serie): number[] {
  const out: number[] = [];
  for (const v of serie) if (v !== null && v !== undefined) out.push(v as number);
  return out;
}

/** Re-expande uma série compacta sobre o formato (máscara) da série original. */
function descompactar(compacta: Serie, mascara: Serie): Serie {
  const out: Serie = vazia(mascara.length);
  let k = 0;
  for (let i = 0; i < mascara.length; i++) {
    if (mascara[i] === null) continue;
    out[i] = compacta[k] ?? null;
    k++;
  }
  return out;
}

/** (máxima + mínima) / 2 de uma janela de `n` barras. */
function meioJanela(alta: number[], baixa: number[], n: number): Serie {
  const out: Serie = vazia(alta.length);
  for (let i = n - 1; i < alta.length; i++) {
    out[i] = (maxJanela(alta, i, n) + minJanela(baixa, i, n)) / 2;
  }
  return out;
}

/** Desvio-padrão populacional (ddof = 0) numa janela de `n` valores. */
export function desvioPadrao(vals: number[], n = 20): Serie {
  const out: Serie = vazia(vals.length);
  if (n <= 0) return out;
  const media = sma(vals, n);
  for (let i = n - 1; i < vals.length; i++) {
    const m = media[i] as number;
    let acc = 0;
    for (let j = i - n + 1; j <= i; j++) acc += (vals[j] - m) ** 2;
    out[i] = Math.sqrt(acc / n);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* médias móveis alternativas                                           */
/* ------------------------------------------------------------------ */

/** VWMA — média móvel ponderada pelo volume. */
export function vwma(vals: number[], volume: number[], n = 20): Serie {
  const out: Serie = vazia(vals.length);
  if (n <= 0) return out;
  let pv = 0;
  let vol = 0;
  for (let i = 0; i < vals.length; i++) {
    pv += vals[i] * volume[i];
    vol += volume[i];
    if (i >= n) {
      pv -= vals[i - n] * volume[i - n];
      vol -= volume[i - n];
    }
    if (i >= n - 1 && vol !== 0) out[i] = pv / vol;
  }
  return out;
}

/**
 * HMA — Hull Moving Average.
 * HMA = WMA( 2 * WMA(n/2) - WMA(n), sqrt(n) )
 */
export function hma(vals: number[], n = 16): Serie {
  const out: Serie = vazia(vals.length);
  if (n <= 0) return out;
  if (n === 1) return sma(vals, 1);
  const meio = Math.max(1, Math.floor(n / 2));
  const w1 = wma(vals, meio);
  const w2 = wma(vals, n);
  const diff: Serie = vals.map((_, i) =>
    w1[i] !== null && w2[i] !== null ? 2 * (w1[i] as number) - (w2[i] as number) : null,
  );
  const periodoFinal = Math.max(1, Math.round(Math.sqrt(n)));
  const final = wma(compactar(diff), periodoFinal);
  return descompactar(final, diff);
}

/** DEMA — Double Exponential Moving Average: 2*EMA(n) - EMA(EMA(n)). */
export function dema(vals: number[], n = 20): Serie {
  const out: Serie = vazia(vals.length);
  if (n <= 0) return out;
  const e1 = ema(vals, n);
  const e2Compacta = ema(compactar(e1), n);
  const e2 = descompactar(e2Compacta, e1);
  for (let i = 0; i < vals.length; i++) {
    if (e1[i] === null || e2[i] === null) continue;
    out[i] = 2 * (e1[i] as number) - (e2[i] as number);
  }
  return out;
}

/** TEMA — Triple Exponential Moving Average: 3*e1 - 3*e2 + e3. */
export function tema(vals: number[], n = 20): Serie {
  const out: Serie = vazia(vals.length);
  if (n <= 0) return out;
  const e1 = ema(vals, n);
  const e2 = descompactar(ema(compactar(e1), n), e1);
  const e3 = descompactar(ema(compactar(e2), n), e2);
  for (let i = 0; i < vals.length; i++) {
    if (e1[i] === null || e2[i] === null || e3[i] === null) continue;
    out[i] = 3 * (e1[i] as number) - 3 * (e2[i] as number) + (e3[i] as number);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* volatilidade / canais                                               */
/* ------------------------------------------------------------------ */

/** Canal de Keltner: EMA(fecho) ± mult × ATR. */
export function keltner(
  alta: number[],
  baixa: number[],
  fecho: number[],
  n = 20,
  mult = 2,
) {
  const media = ema(fecho, n);
  const atrSerie = atr(alta, baixa, fecho, n);
  const superior: Serie = vazia(fecho.length);
  const inferior: Serie = vazia(fecho.length);
  for (let i = 0; i < fecho.length; i++) {
    if (media[i] === null || atrSerie[i] === null) continue;
    const m = media[i] as number;
    const a = atrSerie[i] as number;
    superior[i] = m + mult * a;
    inferior[i] = m - mult * a;
  }
  return { media, superior, inferior };
}

/** Canal de Donchian: máxima/mínima das últimas `n` barras. */
export function donchian(alta: number[], baixa: number[], n = 20) {
  const superior: Serie = vazia(alta.length);
  const inferior: Serie = vazia(baixa.length);
  const media: Serie = vazia(alta.length);
  const largura: Serie = vazia(alta.length);
  for (let i = n - 1; i < alta.length; i++) {
    const u = maxJanela(alta, i, n);
    const l = minJanela(baixa, i, n);
    superior[i] = u;
    inferior[i] = l;
    media[i] = (u + l) / 2;
    largura[i] = u - l;
  }
  return { superior, inferior, media, largura };
}

/** Supertrend: linha de tendência + bandas + direção (+1 alta, -1 baixa). */
export function supertrend(
  alta: number[],
  baixa: number[],
  fecho: number[],
  n = 10,
  mult = 3,
) {
  const total = fecho.length;
  const atrSerie = atr(alta, baixa, fecho, n);
  const superior: Serie = vazia(total);
  const inferior: Serie = vazia(total);
  const linha: Serie = vazia(total);
  const direcao: Serie = vazia(total);

  let bandaSup = 0;
  let bandaInf = 0;
  let tend = 1;
  let iniciado = false;

  for (let i = 0; i < total; i++) {
    const a = atrSerie[i];
    if (a === null) continue;
    const h = alta[i];
    const l = baixa[i];
    const c = fecho[i];
    const meio = (h + l) / 2;
    const brutaSup = meio + mult * a;
    const brutaInf = meio - mult * a;

    if (!iniciado) {
      bandaSup = brutaSup;
      bandaInf = brutaInf;
      tend = 1;
      iniciado = true;
    } else {
      const fechoAnterior = fecho[i - 1];
      bandaSup = brutaSup < bandaSup || fechoAnterior > bandaSup ? brutaSup : bandaSup;
      bandaInf = brutaInf > bandaInf || fechoAnterior < bandaInf ? brutaInf : bandaInf;
      if (tend === 1) tend = c < bandaInf ? -1 : 1;
      else tend = c > bandaSup ? 1 : -1;
    }
    superior[i] = bandaSup;
    inferior[i] = bandaInf;
    direcao[i] = tend;
    linha[i] = tend === 1 ? bandaInf : bandaSup;
  }
  return { linha, superior, inferior, direcao };
}

/** Envelopes: SMA ± percentual. */
export function envelopes(vals: number[], n = 20, percentual = 2.5) {
  const media = sma(vals, n);
  const superior: Serie = vazia(vals.length);
  const inferior: Serie = vazia(vals.length);
  for (let i = 0; i < vals.length; i++) {
    if (media[i] === null) continue;
    const m = media[i] as number;
    superior[i] = m * (1 + percentual / 100);
    inferior[i] = m * (1 - percentual / 100);
  }
  return { media, superior, inferior };
}

/** %B das bandas de Bollinger (posição do preço dentro da banda). */
export function percentB(vals: number[], n = 20, desvios = 2): Serie {
  const bb = bollinger(vals, n, desvios);
  const out: Serie = vazia(vals.length);
  for (let i = 0; i < vals.length; i++) {
    const s = bb.sup[i];
    const b = bb.inf[i];
    if (s === null || b === null) continue;
    if (s === b) continue;
    out[i] = ((vals[i] - b) / (s - b)) * 100;
  }
  return out;
}

/** Largura das bandas de Bollinger em % da média. */
export function larguraBollinger(vals: number[], n = 20, desvios = 2): Serie {
  const bb = bollinger(vals, n, desvios);
  const out: Serie = vazia(vals.length);
  for (let i = 0; i < vals.length; i++) {
    const s = bb.sup[i];
    const b = bb.inf[i];
    const m = bb.media[i];
    if (s === null || b === null || m === null) continue;
    if (m === 0) continue;
    out[i] = ((s - b) / m) * 100;
  }
  return out;
}

/** ATR relativo: ATR em % do preço de fecho. */
export function atrPercentual(
  alta: number[],
  baixa: number[],
  fecho: number[],
  n = 14,
): Serie {
  const a = atr(alta, baixa, fecho, n);
  const out: Serie = vazia(fecho.length);
  for (let i = 0; i < fecho.length; i++) {
    if (a[i] === null || fecho[i] === 0) continue;
    out[i] = ((a[i] as number) / fecho[i]) * 100;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* tendência / osciladores                                             */
/* ------------------------------------------------------------------ */

/**
 * Ichimoku Kinko Hyo.
 * Convenção de plotagem: Senkou A/B são deslocadas `kijun` barras para a FRENTE
 * e Chikou é o fecho deslocado `kijun` barras para TRÁS (ou seja, o valor de
 * `i + kijun` aparece na posição `i`).
 */
export function ichimoku(
  alta: number[],
  baixa: number[],
  fecho: number[],
  tenkanN = 9,
  kijunN = 26,
  senkouBN = 52,
) {
  const total = fecho.length;
  const tenkan = meioJanela(alta, baixa, tenkanN);
  const kijun = meioJanela(alta, baixa, kijunN);
  const senkouBRaw = meioJanela(alta, baixa, senkouBN);

  const senkouA: Serie = vazia(total);
  const senkouB: Serie = vazia(total);
  const chikou: Serie = vazia(total);

  for (let i = 0; i < total; i++) {
    if (tenkan[i] !== null && kijun[i] !== null) {
      const j = i + kijunN;
      if (j < total) senkouA[j] = ((tenkan[i] as number) + (kijun[i] as number)) / 2;
    }
    if (senkouBRaw[i] !== null) {
      const j = i + kijunN;
      if (j < total) senkouB[j] = senkouBRaw[i];
    }
    const j = i + kijunN;
    if (j < total) chikou[i] = fecho[j];
  }
  return { tenkan, kijun, senkouA, senkouB, chikou };
}

/** Aroon (Up/Down) — janela de `n + 1` barras, como no TradingView. */
export function aroon(alta: number[], baixa: number[], n = 25) {
  const total = alta.length;
  const up: Serie = vazia(total);
  const down: Serie = vazia(total);
  const osc: Serie = vazia(total);
  for (let i = n; i < total; i++) {
    let idxMax = i - n;
    let idxMin = i - n;
    let hi = alta[i - n];
    let lo = baixa[i - n];
    for (let j = i - n + 1; j <= i; j++) {
      if (alta[j] > hi) {
        hi = alta[j];
        idxMax = j;
      }
      if (baixa[j] < lo) {
        lo = baixa[j];
        idxMin = j;
      }
    }
    const u = (100 * (n - (i - idxMax))) / n;
    const d = (100 * (n - (i - idxMin))) / n;
    up[i] = u;
    down[i] = d;
    osc[i] = u - d;
  }
  return { up, down, osc };
}

/** CCI — Commodity Channel Index (desvio médio de Wilder). */
export function cci(alta: number[], baixa: number[], fecho: number[], n = 20): Serie {
  const total = fecho.length;
  const tp: number[] = new Array(total);
  for (let i = 0; i < total; i++) tp[i] = (alta[i] + baixa[i] + fecho[i]) / 3;
  const media = sma(tp, n);
  const out: Serie = vazia(total);
  for (let i = n - 1; i < total; i++) {
    const m = media[i] as number;
    let acc = 0;
    for (let j = i - n + 1; j <= i; j++) acc += Math.abs(tp[j] - m);
    const desvioMedio = acc / n;
    // Preço constante => desvio médio 0 => CCI = 0 (valor legítimo, não "sem dado").
    out[i] = desvioMedio === 0 ? 0 : (tp[i] - m) / (0.015 * desvioMedio);
  }
  return out;
}

/** Williams %R. */
export function williamsR(
  alta: number[],
  baixa: number[],
  fecho: number[],
  n = 14,
): Serie {
  const total = fecho.length;
  const out: Serie = vazia(total);
  for (let i = n - 1; i < total; i++) {
    const hh = maxJanela(alta, i, n);
    const ll = minJanela(baixa, i, n);
    out[i] = hh === ll ? -50 : (-100 * (hh - fecho[i])) / (hh - ll);
  }
  return out;
}

/** ROC — Rate of Change em %. */
export function roc(vals: number[], n = 10): Serie {
  const out: Serie = vazia(vals.length);
  if (n <= 0) return out;
  for (let i = n; i < vals.length; i++) {
    const base = vals[i - n];
    if (base === 0) continue;
    out[i] = (100 * (vals[i] - base)) / base;
  }
  return out;
}

/** Momentum: diferença do preço em `n` barras. */
export function momentum(vals: number[], n = 10): Serie {
  const out: Serie = vazia(vals.length);
  if (n <= 0) return out;
  for (let i = n; i < vals.length; i++) out[i] = vals[i] - vals[i - n];
  return out;
}

/** Stochastic RSI (K e D). */
export function stochRsi(
  fecho: number[],
  rsiN = 14,
  estocN = 14,
  kN = 3,
  dN = 3,
) {
  const r = rsi(fecho, rsiN);
  const total = fecho.length;
  const bruto: Serie = vazia(total);
  for (let i = estocN - 1; i < total; i++) {
    let mn = Infinity;
    let mx = -Infinity;
    let completos = true;
    for (let j = i - estocN + 1; j <= i; j++) {
      const v = r[j];
      if (v === null) {
        completos = false;
        break;
      }
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    if (!completos) continue;
    bruto[i] = mx === mn ? 50 : (100 * ((r[i] as number) - mn)) / (mx - mn);
  }
  const k = sma(compactar(bruto), kN);
  const kSerie = descompactar(k, bruto);
  const d = sma(compactar(kSerie), dN);
  const dSerie = descompactar(d, kSerie);
  return { k: kSerie, d: dSerie };
}

/** DPO — Detrended Price Oscillator: preço deslocado menos a SMA. */
export function dpo(vals: number[], n = 21): Serie {
  const out: Serie = vazia(vals.length);
  if (n <= 0) return out;
  const desloc = Math.floor(n / 2) + 1;
  const media = sma(vals, n);
  for (let i = 0; i < vals.length; i++) {
    if (media[i] === null) continue;
    const j = i - desloc;
    if (j < 0) continue;
    out[i] = vals[j] - (media[i] as number);
  }
  return out;
}

/** TRIX — ROC triplo suavizado por EMA. */
export function trix(vals: number[], n = 15): Serie {
  const out: Serie = vazia(vals.length);
  if (n <= 0) return out;
  // Definição clássica: variação percentual de 1 dia da tripla suavização EMA.
  const e1 = ema(vals, n);
  const e2 = descompactar(ema(compactar(e1), n), e1);
  const e3 = descompactar(ema(compactar(e2), n), e2);
  for (let i = 0; i < vals.length; i++) {
    const atual = e3[i];
    if (atual === null) continue;
    const anterior = e3[i - 1];
    if (anterior === null || anterior === 0) continue;
    out[i] = 100 * (atual / anterior - 1);
  }
  return out;
}

/** Ultimate Oscillator (7 / 14 / 28). */
export function ultimateOscillator(
  alta: number[],
  baixa: number[],
  fecho: number[],
  p1 = 7,
  p2 = 14,
  p3 = 28,
): Serie {
  const total = fecho.length;
  const bp: number[] = new Array(total).fill(0);
  const tr: number[] = new Array(total).fill(0);
  for (let i = 0; i < total; i++) {
    const anterior = i > 0 ? fecho[i - 1] : fecho[i];
    bp[i] = fecho[i] - Math.min(baixa[i], anterior);
    tr[i] = Math.max(alta[i], anterior) - Math.min(baixa[i], anterior);
  }
  const media = (periodo: number): number[] => {
    const acc: number[] = new Array(total).fill(0);
    let somaBp = 0;
    let somaTr = 0;
    for (let i = 0; i < total; i++) {
      somaBp += bp[i];
      somaTr += tr[i];
      if (i >= periodo) {
        somaBp -= bp[i - periodo];
        somaTr -= tr[i - periodo];
      }
      acc[i] = somaTr > 0 ? somaBp / somaTr : 0.5;
    }
    return acc;
  };
  const a1 = media(p1);
  const a2 = media(p2);
  const a3 = media(p3);
  const out: Serie = vazia(total);
  for (let i = p3 - 1; i < total; i++) {
    out[i] = (100 * (4 * a1[i] + 2 * a2[i] + a3[i])) / 7;
  }
  return out;
}

/** Awesome Oscillator: SMA do preço médio (fast − slow). */
export function awesomeOscillator(
  alta: number[],
  baixa: number[],
  fast = 5,
  slow = 34,
): Serie {
  const total = fechoLength(alta, baixa);
  const medio: number[] = new Array(total);
  for (let i = 0; i < total; i++) medio[i] = (alta[i] + baixa[i]) / 2;
  const mFast = sma(medio, fast);
  const mSlow = sma(medio, slow);
  const out: Serie = vazia(total);
  for (let i = 0; i < total; i++) {
    if (mFast[i] === null || mSlow[i] === null) continue;
    out[i] = (mFast[i] as number) - (mSlow[i] as number);
  }
  return out;
}

/** Parabolic SAR. */
export function parabolicSar(
  alta: number[],
  baixa: number[],
  step = 0.02,
  stepMax = 0.2,
): Serie {
  const total = alta.length;
  const out: Serie = vazia(total);
  if (total === 0) return out;
  let sar = baixa[0];
  let ep = alta[0];
  let af = step;
  let tendencia = 1;
  for (let i = 0; i < total; i++) {
    const h = alta[i];
    const l = baixa[i];
    sar = sar + af * (ep - sar);
    if (tendencia === 1) {
      if (l < sar) {
        tendencia = -1;
        sar = ep;
        ep = l;
        af = step;
      } else if (h > ep) {
        ep = h;
        af = Math.min(af + step, stepMax);
      }
    } else if (h > sar) {
      tendencia = 1;
      sar = ep;
      ep = h;
      af = step;
    } else if (l < ep) {
      ep = l;
      af = Math.min(af + step, stepMax);
    }
    out[i] = sar;
  }
  return out;
}

/** Regressão linear móvel (inclinação, intercepto, R² e série ajustada). */
export function regressaoLinear(vals: number[], n = 14) {
  const total = vals.length;
  const inclinacao: Serie = vazia(total);
  const intercepto: Serie = vazia(total);
  const r2: Serie = vazia(total);
  const ajustada: Serie = vazia(total);
  for (let i = n - 1; i < total; i++) {
    let sx = 0;
    let sy = 0;
    for (let j = i - n + 1; j <= i; j++) {
      sx += j;
      sy += vals[j];
    }
    const mx = sx / n;
    const my = sy / n;
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    for (let j = i - n + 1; j <= i; j++) {
      const dx = j - mx;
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
    ajustada[i] = a + b * i;
    r2[i] = syy === 0 ? 1 : (sxy * sxy) / (sxx * syy);
  }
  return { inclinacao, intercepto, r2, ajustada };
}

/** Correlação de Pearson móvel entre duas séries. */
export function correlacao(a: number[], b: number[], n = 20): Serie {
  const total = a.length;
  const out: Serie = vazia(total);
  for (let i = n - 1; i < total; i++) {
    let sa = 0;
    let sb = 0;
    for (let j = i - n + 1; j <= i; j++) {
      sa += a[j];
      sb += b[j];
    }
    const ma = sa / n;
    const mb = sb / n;
    let num = 0;
    let da = 0;
    let db = 0;
    for (let j = i - n + 1; j <= i; j++) {
      const xa = a[j] - ma;
      const xb = b[j] - mb;
      num += xa * xb;
      da += xa * xa;
      db += xb * xb;
    }
    const denom = Math.sqrt(da * db);
    if (denom === 0) continue;
    out[i] = num / denom;
  }
  return out;
}

/** Z-Score do preço em relação à média móvel. */
export function zScore(vals: number[], n = 20): Serie {
  const media = sma(vals, n);
  const desvio = desvioPadrao(vals, n);
  const out: Serie = vazia(vals.length);
  for (let i = 0; i < vals.length; i++) {
    if (media[i] === null || desvio[i] === null) continue;
    if ((desvio[i] as number) === 0) continue;
    out[i] = (vals[i] - (media[i] as number)) / (desvio[i] as number);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* volume / fluxo                                                       */
/* ------------------------------------------------------------------ */

/** MFI — Money Flow Index. */
export function mfi(
  alta: number[],
  baixa: number[],
  fecho: number[],
  volume: number[],
  n = 14,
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
  let somaPos = 0;
  let somaNeg = 0;
  for (let i = 1; i < total; i++) {
    somaPos += pos[i];
    somaNeg += neg[i];
    if (i > n) {
      somaPos -= pos[i - n];
      somaNeg -= neg[i - n];
    }
    if (i < n) continue;
    if (somaPos === 0 && somaNeg === 0) continue; // sem dados (preço parado)
    out[i] = somaNeg === 0 ? 100 : 100 - 100 / (1 + somaPos / somaNeg);
  }
  return out;
}

/** CMF — Chaikin Money Flow. */
export function chaikinMoneyFlow(
  alta: number[],
  baixa: number[],
  fecho: number[],
  volume: number[],
  n = 20,
): Serie {
  const total = fecho.length;
  const mfv: number[] = new Array(total).fill(0);
  for (let i = 0; i < total; i++) {
    const faixa = alta[i] - baixa[i];
    const mult = faixa === 0 ? 0 : ((fecho[i] - baixa[i]) - (alta[i] - fecho[i])) / faixa;
    mfv[i] = mult * volume[i];
  }
  const out: Serie = vazia(total);
  for (let i = n - 1; i < total; i++) {
    let somaMfv = 0;
    let somaVol = 0;
    for (let j = i - n + 1; j <= i; j++) {
      somaMfv += mfv[j];
      somaVol += volume[j];
    }
    if (somaVol === 0) continue;
    out[i] = somaMfv / somaVol;
  }
  return out;
}

/** Linha de Acumulação/Distribuição. */
export function acumulacaoDistribuicao(
  alta: number[],
  baixa: number[],
  fecho: number[],
  volume: number[],
): Serie {
  const total = fecho.length;
  const out: Serie = vazia(total);
  let acc = 0;
  for (let i = 0; i < total; i++) {
    const faixa = alta[i] - baixa[i];
    const mult = faixa === 0 ? 0 : ((fecho[i] - baixa[i]) - (alta[i] - fecho[i])) / faixa;
    acc += mult * volume[i];
    out[i] = i === 0 ? null : acc;
  }
  return out;
}

/** VWAP ancorado num índice escolhido (ex.: início da sessão). */
export function vwapAncorado(
  alta: number[],
  baixa: number[],
  fecho: number[],
  volume: number[],
  ancora: number,
): Serie {
  const total = fecho.length;
  const out: Serie = vazia(total);
  let pv = 0;
  let vol = 0;
  for (let i = 0; i < total; i++) {
    if (i < ancora) continue;
    const tipico = (alta[i] + baixa[i] + fecho[i]) / 3;
    pv += tipico * volume[i];
    vol += volume[i];
    out[i] = vol > 0 ? pv / vol : null;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* pivôs e estrutura                                                    */
/* ------------------------------------------------------------------ */

interface Niveis {
  pivo: number;
  r1: number;
  r2: number;
  r3: number;
  s1: number;
  s2: number;
  s3: number;
}

/** Níveis de pivô calculados com a barra ANTERIOR (H/L/C). */
function seriePivo(
  alta: number[],
  baixa: number[],
  fecho: number[],
  calc: (h: number, l: number, c: number) => Niveis,
) {
  const total = fecho.length;
  const pivo: Serie = vazia(total);
  const r1: Serie = vazia(total);
  const r2: Serie = vazia(total);
  const r3: Serie = vazia(total);
  const s1: Serie = vazia(total);
  const s2: Serie = vazia(total);
  const s3: Serie = vazia(total);
  for (let i = 1; i < total; i++) {
    const n = calc(alta[i - 1], baixa[i - 1], fecho[i - 1]);
    pivo[i] = n.pivo;
    r1[i] = n.r1;
    r2[i] = n.r2;
    r3[i] = n.r3;
    s1[i] = n.s1;
    s2[i] = n.s2;
    s3[i] = n.s3;
  }
  return { pivo, r1, r2, r3, s1, s2, s3 };
}

/** Pivô clássico (Floor Trader). */
export function pivotsPadrao(alta: number[], baixa: number[], fecho: number[]) {
  return seriePivo(alta, baixa, fecho, (h, l, c) => {
    const p = (h + l + c) / 3;
    const faixa = h - l;
    return {
      pivo: p,
      r1: 2 * p - l,
      s1: 2 * p - h,
      r2: p + faixa,
      s2: p - faixa,
      r3: h + 2 * (p - l),
      s3: l - 2 * (h - p),
    };
  });
}

/** Pivôs Fibonacci. */
export function pivotsFibonacci(alta: number[], baixa: number[], fecho: number[]) {
  return seriePivo(alta, baixa, fecho, (h, l, c) => {
    const p = (h + l + c) / 3;
    const faixa = h - l;
    return {
      pivo: p,
      r1: p + 0.382 * faixa,
      s1: p - 0.382 * faixa,
      r2: p + 0.618 * faixa,
      s2: p - 0.618 * faixa,
      r3: p + faixa,
      s3: p - faixa,
    };
  });
}

/** Pivôs Camarilla. */
export function pivotsCamarilla(alta: number[], baixa: number[], fecho: number[]) {
  return seriePivo(alta, baixa, fecho, (h, l, c) => {
    const p = (h + l + c) / 3;
    const faixa = h - l;
    return {
      pivo: p,
      r1: c + (faixa * 1.1) / 12,
      s1: c - (faixa * 1.1) / 12,
      r2: c + (faixa * 1.1) / 6,
      s2: c - (faixa * 1.1) / 6,
      r3: c + (faixa * 1.1) / 4,
      s3: c - (faixa * 1.1) / 4,
    };
  });
}

/** Pivôs Woodie. */
export function pivotsWoodie(alta: number[], baixa: number[], fecho: number[]) {
  return seriePivo(alta, baixa, fecho, (h, l, c) => {
    const p = (h + l + 2 * c) / 4;
    const faixa = h - l;
    return {
      pivo: p,
      r1: 2 * p - l,
      s1: 2 * p - h,
      r2: p + faixa,
      s2: p - faixa,
      r3: p + 2 * faixa,
      s3: p - 2 * faixa,
    };
  });
}

/**
 * Pivôs DeMark — dependem da direção do candle (fecho vs abertura).
 * Sem a série de abertura, a direção é estimada comparando o fecho com o meio
 * da faixa (H+L)/2.
 */
export function pivotsDeMark(
  alta: number[],
  baixa: number[],
  fecho: number[],
  abertura?: number[],
) {
  const dir: number[] = [];
  for (let i = 0; i < fecho.length; i++) {
    const ref = abertura && abertura[i] !== undefined ? abertura[i] : (alta[i] + baixa[i]) / 2;
    dir.push(fecho[i] < ref ? -1 : fecho[i] > ref ? 1 : 0);
  }
  const total = fecho.length;
  const pivo: Serie = vazia(total);
  const r1: Serie = vazia(total);
  const r2: Serie = vazia(total);
  const r3: Serie = vazia(total);
  const s1: Serie = vazia(total);
  const s2: Serie = vazia(total);
  const s3: Serie = vazia(total);
  for (let i = 1; i < total; i++) {
    const h = alta[i - 1];
    const l = baixa[i - 1];
    const c = fecho[i - 1];
    const x = dir[i - 1] < 0 ? h + 2 * l + c : dir[i - 1] > 0 ? 2 * h + l + c : h + l + 2 * c;
    const faixa = h - l;
    pivo[i] = x / 4;
    r1[i] = x / 2 - l;
    s1[i] = x / 2 - h;
    r2[i] = x / 2 + faixa;
    s2[i] = x / 2 - faixa;
    r3[i] = x / 2 + 2 * faixa;
    s3[i] = x / 2 - 2 * faixa;
  }
  return { pivo, r1, r2, r3, s1, s2, s3 };
}

export interface PivoZigzag {
  indice: number;
  preco: number;
  tipo: "alta" | "baixa";
}

/** ZigZag: pivôs de swing com tolerância percentual. */
export function zigzag(alta: number[], baixa: number[], toleranciaPct = 1.5): PivoZigzag[] {
  const total = alta.length;
  const pontos: PivoZigzag[] = [];
  if (total === 0) return pontos;
  const tol = toleranciaPct / 100;

  // Antes de existir direção, rastreia o máximo e o mínimo desde o início.
  let maxAlto = alta[0];
  let idxMaxAlto = 0;
  let minBaixo = baixa[0];
  let idxMinBaixo = 0;

  // Depois de existir direção, rastreia só o extremo na direção do movimento.
  let direcao: 1 | -1 | 0 = 0;
  let extremo = 0;
  let idxExtremo = 0;

  for (let i = 1; i < total; i++) {
    if (direcao === 0) {
      if (alta[i] > maxAlto) {
        maxAlto = alta[i];
        idxMaxAlto = i;
      }
      if (baixa[i] < minBaixo) {
        minBaixo = baixa[i];
        idxMinBaixo = i;
      }
      if ((maxAlto - baixa[i]) / maxAlto >= tol) {
        // Confirmou topo: o pivô de alta é o máximo alcançado.
        pontos.push({ indice: idxMaxAlto, preco: maxAlto, tipo: "alta" });
        direcao = -1;
        extremo = baixa[i];
        idxExtremo = i;
        minBaixo = baixa[i];
        idxMinBaixo = i;
      } else if ((alta[i] - minBaixo) / minBaixo >= tol) {
        // Confirmou fundo: o pivô de baixa é o mínimo alcançado.
        pontos.push({ indice: idxMinBaixo, preco: minBaixo, tipo: "baixa" });
        direcao = 1;
        extremo = alta[i];
        idxExtremo = i;
        maxAlto = alta[i];
        idxMaxAlto = i;
      }
      continue;
    }
    if (direcao === 1) {
      if (alta[i] > extremo) {
        extremo = alta[i];
        idxExtremo = i;
      } else if ((extremo - baixa[i]) / extremo >= tol) {
        pontos.push({ indice: idxExtremo, preco: extremo, tipo: "alta" });
        direcao = -1;
        extremo = baixa[i];
        idxExtremo = i;
      }
    } else {
      if (baixa[i] < extremo) {
        extremo = baixa[i];
        idxExtremo = i;
      } else if ((alta[i] - extremo) / extremo >= tol) {
        pontos.push({ indice: idxExtremo, preco: extremo, tipo: "baixa" });
        direcao = 1;
        extremo = alta[i];
        idxExtremo = i;
      }
    }
  }

  // Fecha com o extremo em curso (se já houver movimento definido).
  if (direcao !== 0) {
    pontos.push({ indice: idxExtremo, preco: extremo, tipo: direcao === 1 ? "alta" : "baixa" });
  }
  return pontos;
}

/* ------------------------------------------------------------------ */
/* estatística / suavização                                             */
/* ------------------------------------------------------------------ */

/** Filtro de Kalman de 1 dimensão (preço). */
export function kalman(vals: number[], q = 0.001, r = 0.01): Serie {
  const total = vals.length;
  const out: Serie = vazia(total);
  if (total === 0) return out;
  let x = vals[0];
  let p = 1;
  out[0] = null;
  for (let i = 1; i < total; i++) {
    p = p + q;
    const k = p / (p + r);
    x = x + k * (vals[i] - x);
    p = (1 - k) * p;
    out[i] = x;
  }
  return out;
}

/** Regressão de Nadaraya-Watson (núcleo gaussiano) sobre `lookback` barras. */
export function nadarayaWatson(vals: number[], h = 8, lookback = 64): Serie {
  const total = vals.length;
  const out: Serie = vazia(total);
  if (lookback <= 0 || h <= 0) return out;
  for (let i = lookback - 1; i < total; i++) {
    let somaPesos = 0;
    let somaValores = 0;
    for (let j = i - lookback + 1; j <= i; j++) {
      const d = (i - j) / h;
      const peso = Math.exp(-0.5 * d * d);
      somaPesos += peso;
      somaValores += peso * vals[j];
    }
    if (somaPesos === 0) continue;
    out[i] = somaValores / somaPesos;
  }
  return out;
}

/** Transformada de Fisher (normaliza e amplifica a tendência). */
export function fisher(vals: number[], n = 9): Serie {
  const total = vals.length;
  const out: Serie = vazia(total);
  let anterior = 0;
  for (let i = n - 1; i < total; i++) {
    const mn = minJanela(vals, i, n);
    const mx = maxJanela(vals, i, n);
    const bruto = mx === mn ? 0 : 2 * ((vals[i] - mn) / (mx - mn) - 0.5);
    const suavizado = 0.66 * bruto + 0.67 * anterior;
    anterior = suavizado;
    const limitado = Math.max(-0.999, Math.min(0.999, suavizado));
    out[i] = 0.5 * Math.log((1 + limitado) / (1 - limitado));
  }
  return out;
}

/** helper interno: garantearrays de mesmo tamanho nos osciladores de preço médio. */
function fechoLength(alta: number[], baixa: number[]): number {
  return Math.min(alta.length, baixa.length);
}
