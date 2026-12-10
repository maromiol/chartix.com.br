import { rsi, rsiNiveis } from "./src/scripts/indicadores.ts";

/** Recalcula internamente G e L de Wilder exatamente como a função rsi faz. */
function estadoWilder(fechos: number[], n: number) {
  let ganho = 0;
  let perda = 0;
  for (let i = 1; i <= n; i++) {
    const d = fechos[i] - fechos[i - 1];
    if (d >= 0) ganho += d;
    else perda -= d;
  }
  let G = ganho / n;
  let L = perda / n;
  for (let i = n + 1; i < fechos.length; i++) {
    const d = fechos[i] - fechos[i - 1];
    G = (G * (n - 1) + Math.max(d, 0)) / n;
    L = (L * (n - 1) + Math.max(-d, 0)) / n;
  }
  return { G, L };
}

/** G/L como a rsiNiveis calcula hoje (semente truncada). */
function estadoTruncado(fechos: number[], n: number) {
  const ini = fechos.length - n - 1;
  let ganho = 0;
  let perda = 0;
  for (let i = Math.max(1, ini + 1); i < fechos.length; i++) {
    const d = fechos[i] - fechos[i - 1];
    if (d >= 0) ganho += d;
    else perda -= d;
  }
  let G = ganho / n;
  let L = perda / n;
  for (let i = Math.max(n + 1, ini + 2); i < fechos.length; i++) {
    const d = fechos[i] - fechos[i - 1];
    G = (G * (n - 1) + Math.max(d, 0)) / n;
    L = (L * (n - 1) + Math.max(-d, 0)) / n;
  }
  return { G, L };
}

function serie(n: number, seed = 7) {
  const out: number[] = [];
  let s = seed;
  let v = 100;
  for (let i = 0; i < n; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    v += ((s % 2001) - 1000) / 100;
    out.push(v);
  }
  return out;
}

const n = 14;
for (const len of [16, 20, 30, 46, 60, 120]) {
  const v = serie(len);
  const w = estadoWilder(v, n);
  const t = estadoTruncado(v, n);
  const nv = rsiNiveis(v, n, [30, 70]);
  const p30 = nv!.precos["30"];
  const p70 = nv!.precos["70"];
  const c30 = rsi([...v, p30], n).at(-1);
  const c70 = rsi([...v, p70], n).at(-1);
  console.log(
    `len=${len} G(wilder)=${w.G.toFixed(6)} G(trunc)=${t.G.toFixed(6)} L(wilder)=${w.L.toFixed(6)} L(trunc)=${t.L.toFixed(6)}`,
  );
  console.log(`   roundtrip -> rsi@alvo30=${c30?.toFixed(6)} rsi@alvo70=${c70?.toFixed(6)}`);
}
