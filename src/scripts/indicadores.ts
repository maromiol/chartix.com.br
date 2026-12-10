/**
 * Motor de indicadores — funções puras, sem estado.
 * Todas as séries devolvem array do mesmo tamanho da entrada, com `null` no
 * período de aquecimento (nunca zero no lugar de "sem dado").
 */

export type Serie = (number | null)[];

export function sma(vals: number[], n: number): Serie {
  const out: Serie = new Array(vals.length).fill(null);
  if (n <= 0) return out;
  let soma = 0;
  for (let i = 0; i < vals.length; i++) {
    soma += vals[i];
    if (i >= n) soma -= vals[i - n];
    if (i >= n - 1) out[i] = soma / n;
  }
  return out;
}

export function ema(vals: number[], n: number): Serie {
  const out: Serie = new Array(vals.length).fill(null);
  if (n <= 0 || vals.length < n) return out;
  const k = 2 / (n + 1);
  let prev = vals.slice(0, n).reduce((a, b) => a + b, 0) / n;
  out[n - 1] = prev;
  for (let i = n; i < vals.length; i++) {
    prev = vals[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function wma(vals: number[], n: number): Serie {
  const out: Serie = new Array(vals.length).fill(null);
  const denom = (n * (n + 1)) / 2;
  for (let i = n - 1; i < vals.length; i++) {
    let soma = 0;
    for (let j = 0; j < n; j++) soma += vals[i - j] * (n - j);
    out[i] = soma / denom;
  }
  return out;
}

/** RSI de Wilder (mesma definição usada por exchanges e TradingView) */
export function rsi(vals: number[], n = 14): Serie {
  const out: Serie = new Array(vals.length).fill(null);
  if (vals.length <= n) return out;

  let ganho = 0;
  let perda = 0;
  for (let i = 1; i <= n; i++) {
    const d = vals[i] - vals[i - 1];
    if (d >= 0) ganho += d;
    else perda -= d;
  }
  let mediaGanho = ganho / n;
  let mediaPerda = perda / n;
  out[n] = mediaPerda === 0 ? 100 : 100 - 100 / (1 + mediaGanho / mediaPerda);

  for (let i = n + 1; i < vals.length; i++) {
    const d = vals[i] - vals[i - 1];
    const g = d > 0 ? d : 0;
    const p = d < 0 ? -d : 0;
    mediaGanho = (mediaGanho * (n - 1) + g) / n;
    mediaPerda = (mediaPerda * (n - 1) + p) / n;
    out[i] = mediaPerda === 0 ? 100 : 100 - 100 / (1 + mediaGanho / mediaPerda);
  }
  return out;
}

export function macd(vals: number[], rapida = 12, lenta = 26, sinal = 9) {
  const eR = ema(vals, rapida);
  const eL = ema(vals, lenta);
  const linha: Serie = vals.map((_, i) => (eR[i] !== null && eL[i] !== null ? (eR[i] as number) - (eL[i] as number) : null));
  const validos = linha.filter((v) => v !== null) as number[];
  const s = ema(validos, sinal);
  const sinalSerie: Serie = new Array(vals.length).fill(null);
  let k = 0;
  for (let i = 0; i < linha.length; i++) {
    if (linha[i] === null) continue;
    sinalSerie[i] = s[k] ?? null;
    k++;
  }
  const hist: Serie = linha.map((v, i) => (v !== null && sinalSerie[i] !== null ? v - (sinalSerie[i] as number) : null));
  return { linha, sinal: sinalSerie, hist };
}

export function bollinger(vals: number[], n = 20, desvios = 2) {
  const media = sma(vals, n);
  const sup: Serie = new Array(vals.length).fill(null);
  const inf: Serie = new Array(vals.length).fill(null);
  for (let i = n - 1; i < vals.length; i++) {
    const janela = vals.slice(i - n + 1, i + 1);
    const m = media[i] as number;
    const variancia = janela.reduce((a, v) => a + (v - m) ** 2, 0) / n;
    const dp = Math.sqrt(variancia);
    sup[i] = m + desvios * dp;
    inf[i] = m - desvios * dp;
  }
  return { media, sup, inf };
}

export function stochastic(alta: number[], baixa: number[], fecho: number[], k = 14, d = 3) {
  const linhaK: Serie = new Array(fecho.length).fill(null);
  for (let i = k - 1; i < fecho.length; i++) {
    const hh = Math.max(...alta.slice(i - k + 1, i + 1));
    const ll = Math.min(...baixa.slice(i - k + 1, i + 1));
    linhaK[i] = hh === ll ? 50 : ((fecho[i] - ll) / (hh - ll)) * 100;
  }
  const validos = linhaK.filter((v) => v !== null) as number[];
  const s = sma(validos, d);
  const linhaD: Serie = new Array(fecho.length).fill(null);
  let j = 0;
  for (let i = 0; i < linhaK.length; i++) {
    if (linhaK[i] === null) continue;
    linhaD[i] = s[j] ?? null;
    j++;
  }
  return { k: linhaK, d: linhaD };
}

export function atr(alta: number[], baixa: number[], fecho: number[], n = 14): Serie {
  const tr: number[] = [];
  for (let i = 0; i < fecho.length; i++) {
    if (i === 0) {
      tr.push(alta[i] - baixa[i]);
      continue;
    }
    tr.push(Math.max(alta[i] - baixa[i], Math.abs(alta[i] - fecho[i - 1]), Math.abs(baixa[i] - fecho[i - 1])));
  }
  return rsiWilderMedia(tr, n);
}

/** média de Wilder (usada por ATR e RSI) */
function rsiWilderMedia(vals: number[], n: number): Serie {
  const out: Serie = new Array(vals.length).fill(null);
  if (vals.length < n) return out;
  let acc = 0;
  for (let i = 0; i < n; i++) acc += vals[i];
  out[n - 1] = acc / n;
  for (let i = n; i < vals.length; i++) {
    out[i] = ((out[i - 1] as number) * (n - 1) + vals[i]) / n;
  }
  return out;
}

export function vwap(alta: number[], baixa: number[], fecho: number[], volume: number[]): Serie {
  const out: Serie = new Array(fecho.length).fill(null);
  let pv = 0;
  let vol = 0;
  for (let i = 0; i < fecho.length; i++) {
    const tipico = (alta[i] + baixa[i] + fecho[i]) / 3;
    pv += tipico * volume[i];
    vol += volume[i];
    out[i] = vol > 0 ? pv / vol : null;
  }
  return out;
}

export function obv(fecho: number[], volume: number[]): Serie {
  const out: Serie = new Array(fecho.length).fill(null);
  let acc = 0;
  for (let i = 0; i < fecho.length; i++) {
    if (i > 0) {
      if (fecho[i] > fecho[i - 1]) acc += volume[i];
      else if (fecho[i] < fecho[i - 1]) acc -= volume[i];
    }
    out[i] = acc;
  }
  return out;
}

export function adx(alta: number[], baixa: number[], fecho: number[], n = 14): Serie {
  const maisAlto: number[] = [];
  const maisBaixo: number[] = [];
  for (let i = 0; i < fecho.length; i++) {
    if (i === 0) {
      maisAlto.push(0);
      maisBaixo.push(0);
      continue;
    }
    const cima = alta[i] - alta[i - 1];
    const baixo = baixa[i - 1] - baixa[i];
    maisAlto.push(cima > baixo && cima > 0 ? cima : 0);
    maisBaixo.push(baixo > cima && baixo > 0 ? baixo : 0);
  }
  const atrSerie = atr(alta, baixa, fecho, n);
  const diMais = rsiWilderMedia(maisAlto, n);
  const diMenos = rsiWilderMedia(maisBaixo, n);
  const dx: number[] = [];
  const dxIdx: number[] = [];
  for (let i = 0; i < fecho.length; i++) {
    const a = atrSerie[i];
    if (a === null || a === 0 || diMais[i] === null || diMenos[i] === null) continue;
    const dmp = ((diMais[i] as number) / a) * 100;
    const dmm = ((diMenos[i] as number) / a) * 100;
    const soma = dmp + dmm;
    if (soma === 0) continue;
    dx.push((Math.abs(dmp - dmm) / soma) * 100);
    dxIdx.push(i);
  }
  const suave = rsiWilderMedia(dx, n);
  const out: Serie = new Array(fecho.length).fill(null);
  for (let i = 0; i < dxIdx.length; i++) out[dxIdx[i]] = suave[i];
  return out;
}

/**
 * Estado interno do RSI de Wilder no último ponto da série:
 * as médias de ganho (G) e perda (L) exatamente como a função `rsi` as mantém.
 * É esse estado que precisa ser usado para projetar o preço do próximo candle.
 */
export function estadoRsiWilder(
  vals: number[],
  n = 14,
): { ganho: number; perda: number; rsi: number } | null {
  if (n <= 0 || vals.length <= n) return null;

  let ganho = 0;
  let perda = 0;
  for (let i = 1; i <= n; i++) {
    const d = vals[i] - vals[i - 1];
    if (d >= 0) ganho += d;
    else perda -= d;
  }
  let G = ganho / n;
  let L = perda / n;
  for (let i = n + 1; i < vals.length; i++) {
    const d = vals[i] - vals[i - 1];
    G = (G * (n - 1) + Math.max(d, 0)) / n;
    L = (L * (n - 1) + Math.max(-d, 0)) / n;
  }
  const valor = L === 0 ? 100 : 100 - 100 / (1 + G / L);
  return { ganho: G, perda: L, rsi: valor };
}

/**
 * RSI + preço projetado para cada nível (V. RSI).
 * Resolve, para o próximo candle, o preço que levaria o RSI de Wilder ao nível alvo,
 * mantendo as médias atuais de ganho e perda:
 *   alta:  d  = RS_alvo * L*(n-1) - G*(n-1)
 *   baixa: |d| = G*(n-1)/RS_alvo - L*(n-1)
 */
export function rsiNiveis(fechos: number[], n = 14, niveis: number[] = [30, 70]) {
  const serie = rsi(fechos, n);
  const atual = serie.at(-1);
  if (atual === null || atual === undefined) return null;

  // O estado tem de ser o MESMO que o `rsi` mantém na série. Usar uma semente
  // truncada (só as últimas n barras) faz o preço projetado errar o nível alvo,
  // porque o RSI recalculado não volta exatamente a 30/70.
  const estado = estadoRsiWilder(fechos, n);
  if (!estado) return null;
  const G = estado.ganho;
  const L = estado.perda;

  const preco = fechos[fechos.length - 1];
  const precos: Record<string, number> = {};
  for (const nivel of niveis) {
    const alvo = nivel / (100 - nivel); // RS desejado
    const giro = G * (n - 1);
    const per = L * (n - 1);
    if (nivel < atual) {
      const queda = giro / alvo - per; // > 0 ⇒ preço precisa cair
      precos[String(nivel)] = preco - queda;
    } else {
      const subida = alvo * per - giro;
      precos[String(nivel)] = preco + subida;
    }
  }
  return { rsi: atual, precos, anterior: serie.at(-2) ?? null };
}
