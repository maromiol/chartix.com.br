import { nadarayaWatson, kalman, hma, tema, dema } from "./src/scripts/indicadores-extras.ts";

const reta = Array.from({ length: 120 }, (_, i) => 50 + i);
for (const [h, lb] of [[8, 20], [4, 20], [2, 12], [8, 64]] as const) {
  const nw = nadarayaWatson(reta, h, lb);
  const i = 119;
  console.log(`h=${h} lb=${lb}: nw=${nw[i]} reta=${reta[i]} erro=${((nw[i] as number) - reta[i]).toFixed(4)}`);
}

// kalman: variância das diferenças
function variancia(vals: number[]) {
  const m = vals.reduce((a, b) => a + b, 0) / vals.length;
  return vals.reduce((a, v) => a + (v - m) ** 2, 0) / vals.length;
}
const ruidosa = Array.from({ length: 100 }, (_, i) => 100 + Math.sin(i) * 0.5 + ((i % 3) - 1) * 0.4);
const k = kalman(ruidosa, 0.001, 0.05);
const difCru = ruidosa.slice(1).map((v, i) => v - ruidosa[i]);
const difKal = k.slice(30).map((v, i) => (v as number) - (k[29 + i] as number));
console.log("var dif cru:", variancia(difCru), "var dif kalman:", variancia(difKal));
console.log("kalman ultimo:", k.at(-1));

const const60 = Array.from({ length: 60 }, () => 50);
console.log("tema const60:", tema(const60, 20).at(-1), "dema:", dema(const60, 20).at(-1));
console.log("hma const40:", hma(Array.from({ length: 40 }, () => 50), 16).at(-1));
console.log("hma indices validos:", hma(Array.from({ length: 40 }, () => 50), 16).map((v, i) => (v !== null ? i : null)).filter((v) => v !== null)[0]);
