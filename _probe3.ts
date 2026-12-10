import { hma, dema, tema } from "./src/scripts/indicadores-extras.ts";
import { sma, ema } from "./src/scripts/indicadores.ts";

const reta = Array.from({ length: 60 }, (_, i) => 50 + 2 * i);
const h = hma(reta, 16);
console.log("HMA reta:", h.slice(14, 24));
console.log("reta    :", reta.slice(14, 24));
console.log("diferenças HMA:", h.slice(20, 26).map((v, i) => i === 0 ? "-" : ((v as number) - (h[19 + i] as number)).toFixed(6)));

const const50 = Array.from({ length: 40 }, () => 50);
console.log("HMA constante:", hma(const50, 16).slice(14, 24));

const d = dema(reta, 20);
console.log("DEMA reta idx 36..42:", d.slice(36, 43));
console.log("reta            idx 36..42:", reta.slice(36, 43));
const t = tema(reta, 20);
console.log("TEMA reta idx 56..62:", t.slice(56, 63));
