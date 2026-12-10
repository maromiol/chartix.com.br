import { cci, mfi, regressaoLinear, nadarayaWatson, fisher, trix, roc, williamsR, ichimoku, keltner, chaikinMoneyFlow, acumulacaoDistribuicao, kalman, supertrend } from "./src/scripts/indicadores-extras.ts";
import { atr, ema } from "./src/scripts/indicadores.ts";

const reta = Array.from({ length: 60 }, (_, i) => 50 + 2 * i);
console.log("ROC reta n=10:", [10, 20, 30].map((i) => roc(reta, 10)[i]));

const geo = Array.from({ length: 200 }, (_, i) => 100 * 1.01 ** i);
const t = trix(geo, 15);
console.log("TRIX geo:", t.slice(150, 155), "esperado ~1");
const t2 = trix(reta, 15);
console.log("TRIX reta:", t2.slice(50, 55));

const c = Array.from({ length: 40 }, () => 50);
console.log("regressao const:", JSON.stringify({
  inc: regressaoLinear(c, 14).inclinacao.at(-1),
  r2: regressaoLinear(c, 14).r2.at(-1),
}));

const nw = nadarayaWatson(reta, 8, 64);
console.log("NW reta:", nw.slice(60, 65), "reta:", reta.slice(60, 65));

const cc = cci([51, 51, 51, 51], [49, 49, 49, 49], [50, 50, 50, 50], 3);
console.log("CCI const:", cc);

const wr = williamsR([10, 11, 12, 13, 14, 15], [0, 1, 2, 3, 4, 5], [5, 6, 7, 8, 9, 15], 5);
console.log("williamsR max:", wr[5], Object.is(wr[5], -0));

const ic = ichimoku([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30],
  [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29],
  [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30], 9, 26, 52);
console.log("senkouA[26]:", ic.senkouA[26], "tenkan[0]:", ic.tenkan[0], "senkouA[34]:", ic.senkouA[34], "tenkan[8]:", ic.tenkan[8], "kijun[8]:", ic.kijun[8]);

const kc = keltner([51,51,51,51],[49,49,49,49],[50,50,50,50], 3);
console.log("keltner const:", kc.media.at(-1), kc.superior.at(-1), kc.inferior.at(-1));

// CMF com fecho no alto da faixa
const cmf1 = chaikinMoneyFlow([11,11,11,11,11],[9,9,9,9,9],[11,11,11,11,11],[100,100,100,100,100],5);
console.log("CMF topo:", cmf1.at(-1));
const ad1 = acumulacaoDistribuicao([10,10,10,10],[8,8,8,8],[8,8,8,8],[100,100,100,100]);
console.log("AD fundo:", ad1.at(-1));

const st = supertrend([2,2,2,2],[0,0,0,0],[1,1,1,1],2,3);
console.log("supertrend const:", st.linha, st.direcao);
