import { rsi, sma, ema, wma, bollinger, atr, rsiNiveis } from "./src/scripts/indicadores.ts";

const sobe = Array.from({ length: 60 }, (_, i) => 100 + i);
const consta = Array.from({ length: 40 }, () => 50);
console.log("rsi:", rsi(sobe, 14).at(-1));
console.log("ema==sma:", ema(sobe, 10)[9], sma(sobe, 10)[9]);
const bb = bollinger(consta, 20);
console.log("bb:", bb.media.at(-1), bb.sup.at(-1), bb.inf.at(-1));
console.log("atr:", atr(consta, consta, consta, 14).at(-1));
console.log("wma:", wma([1, 2, 3], 3)[2]);

// rsiNiveis
const osc = [10, 11, 12, 13, 14, 13, 12, 13, 14, 15, 16, 15, 14, 13, 14, 15, 16, 17, 16, 15, 16, 17, 18, 19, 18, 17, 18, 19, 20, 21, 20, 19, 18, 19, 20, 21, 22, 23, 22, 21, 20, 21, 22, 23, 24, 25];
const nv = rsiNiveis(osc, 14, [30, 70]);
console.log("rsiNiveis:", JSON.stringify(nv));
if (nv) {
  const p30 = nv.precos["30"];
  const p70 = nv.precos["70"];
  const com30 = rsi([...osc, p30], 14).at(-1);
  const com70 = rsi([...osc, p70], 14).at(-1);
  console.log("recalc 30:", com30, "recalc 70:", com70);
}
