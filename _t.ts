import { sma, ema, rsi, bollinger, atr, wma } from "./src/scripts/indicadores.ts";

const sobe = Array.from({ length: 60 }, (_, i) => 100 + i);
const consta = Array.from({ length: 40 }, () => 50);

console.log("rsi subindo (fim):", rsi(sobe, 14).at(-1));
console.log("sma const 20:", sma(consta, 20).at(-1));
console.log("ema == sma no 1o valor:", ema(sobe, 10)[9], sma(sobe, 10)[9]);
const bb = bollinger(consta, 20);
console.log("bollinger const: media", bb.media.at(-1), "sup", bb.sup.at(-1), "inf", bb.inf.at(-1));
console.log("atr const:", atr(consta, consta, consta, 14).at(-1));
console.log("wma 3 de [1,2,3]:", wma([1,2,3], 3)[2]);
