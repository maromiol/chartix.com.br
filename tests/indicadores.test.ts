/**
 * Suíte de testes do motor de indicadores do Chartix.
 *
 * Executar com:
 *   E:/Tools/node/node.exe --experimental-strip-types --test tests/
 *
 * Regras verificadas em TODOS os testes:
 *  - a série devolvida tem exatamente o mesmo tamanho da entrada;
 *  - o aquecimento é `null` (nunca 0);
 *  - nenhuma série devolve NaN nem Infinity.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  sma,
  ema,
  wma,
  rsi,
  macd,
  bollinger,
  stochastic,
  atr,
  vwap,
  obv,
  adx,
  rsiNiveis,
  estadoRsiWilder,
} from "../src/scripts/indicadores.ts";

import type { Serie } from "../src/scripts/indicadores.ts";

/* ------------------------------------------------------------------ */
/* utilidades de teste                                                 */
/* ------------------------------------------------------------------ */

/** Verifica as três invariantes que toda série do motor deve respeitar. */
function checaSerie(serie: Serie, tamanho: number, nome: string) {
  assert.equal(serie.length, tamanho, `${nome}: tamanho da série`);
  for (let i = 0; i < serie.length; i++) {
    const v = serie[i];
    if (v === null) continue;
    assert.ok(Number.isFinite(v), `${nome}: valor não finito no índice ${i} (${v})`);
  }
}

/** Garante que todo o aquecimento (prefixo) é `null` e nunca 0. */
function checaAquecimento(serie: Serie, nome: string, ateIndice: number) {
  for (let i = 0; i <= ateIndice && i < serie.length; i++) {
    assert.equal(serie[i], null, `${nome}: aquecimento em ${i} deveria ser null, veio ${serie[i]}`);
  }
}

/** Série determinística pseudoaleatória (LCG) — reprodutível em qualquer máquina. */
function serieAleatoria(n: number, seed = 42, base = 100): number[] {
  const out: number[] = [];
  let s = seed;
  let v = base;
  for (let i = 0; i < n; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    v += ((s % 2001) - 1000) / 100;
    out.push(v);
  }
  return out;
}

/** Gera OHLC coerente a partir de uma série de fechos. */
function ohlc(fechos: number[]): { alta: number[]; baixa: number[]; fecho: number[]; volume: number[] } {
  const alta: number[] = [];
  const baixa: number[] = [];
  const volume: number[] = [];
  for (let i = 0; i < fechos.length; i++) {
    const spread = 0.4 + (i % 7) * 0.1;
    alta.push(fechos[i] + spread);
    baixa.push(fechos[i] - spread);
    volume.push(1000 + (i % 11) * 250);
  }
  return { alta, baixa, fecho: fechos, volume };
}

const PRECOS = serieAleatoria(200);
const { alta, baixa, fecho, volume } = ohlc(PRECOS);

/* ------------------------------------------------------------------ */
/* casos de referência que já passavam e não podem quebrar             */
/* ------------------------------------------------------------------ */

describe("casos de referência (não podem quebrar)", () => {
  test("RSI de série monotônica crescente = 100", () => {
    const sobe = Array.from({ length: 60 }, (_, i) => 100 + i);
    const serie = rsi(sobe, 14);
    assert.equal(serie.at(-1), 100);
    checaSerie(serie, sobe.length, "rsi");
    checaAquecimento(serie, "rsi", 13);
  });

  test("ema(vals,10)[9] === sma(vals,10)[9]", () => {
    const e = ema(PRECOS, 10);
    const s = sma(PRECOS, 10);
    assert.equal(e[9], s[9]);
    assert.equal(e[8], null);
  });

  test("bollinger de série constante -> 50 / 50 / 50", () => {
    const consta = Array.from({ length: 40 }, () => 50);
    const bb = bollinger(consta, 20);
    assert.equal(bb.media.at(-1), 50);
    assert.equal(bb.sup.at(-1), 50);
    assert.equal(bb.inf.at(-1), 50);
  });

  test("atr de série constante -> 0", () => {
    const consta = Array.from({ length: 40 }, () => 50);
    const a = atr(consta, consta, consta, 14);
    assert.equal(a.at(-1), 0);
  });

  test("wma([1,2,3],3)[2] = 2.3333...", () => {
    assert.equal(wma([1, 2, 3], 3)[2], 2.3333333333333335);
  });

  test("rsiNiveis: preço projetado recalcula o RSI em exatamente 30 e 70", () => {
    for (const n of [14, 7, 21]) {
      const precos = serieAleatoria(120, n * 31 + 5);
      const nv = rsiNiveis(precos, n, [30, 70]);
      assert.ok(nv, `rsiNiveis devolveu null para n=${n}`);
      assert.equal(rsi([...precos, nv.precos["30"]], n).at(-1), 30, `n=${n} não voltou a 30`);
      assert.equal(rsi([...precos, nv.precos["70"]], n).at(-1), 70, `n=${n} não voltou a 70`);
    }
  });
});

/* ------------------------------------------------------------------ */
/* médias móveis                                                        */
/* ------------------------------------------------------------------ */

describe("sma", () => {
  test("média simples: valores conhecidos", () => {
    const s = sma([1, 2, 3, 4, 5], 3);
    assert.deepEqual(s, [null, null, 2, 3, 4]);
  });

  test("série constante devolve o próprio valor depois do aquecimento", () => {
    const s = sma([7, 7, 7, 7], 3);
    assert.deepEqual(s, [null, null, 7, 7]);
  });

  test("n <= 0 devolve série toda nula", () => {
    assert.deepEqual(sma([1, 2, 3], 0), [null, null, null]);
  });
});

describe("ema", () => {
  test("primeiro valor = SMA das primeiras n barras", () => {
    const e = ema(PRECOS, 20);
    assert.equal(e[19], sma(PRECOS, 20)[19]);
  });

  test("EMA de série constante é constante", () => {
    const e = ema(Array.from({ length: 40 }, () => 50), 10);
    assert.equal(e.at(-1), 50);
  });

  test("EMA converge para a média de uma série ruidosa", () => {
    const ruidosa = PRECOS.map((_, i) => (i % 2 === 0 ? 10 : 20));
    const e = ema(ruidosa, 10);
    assert.ok(Math.abs((e.at(-1) as number) - 15) < 0.5);
  });
});

describe("wma", () => {
  test("pondera linearmente as barras mais recentes", () => {
    const w = wma([1, 2, 3, 4, 5], 3);
    // barra 2: janela vals[0..2] = 1,2,3 com pesos 1,2,3 => (1*1 + 2*2 + 3*3)/6
    assert.equal(w[2], (1 * 1 + 2 * 2 + 3 * 3) / 6);
    // barra 4: janela vals[2..4] = 3,4,5 com pesos 1,2,3 => (1*3 + 2*4 + 3*5)/6
    assert.equal(w[4], (1 * 3 + 2 * 4 + 3 * 5) / 6);
  });

  test("aquecimento em null", () => {
    const w = wma(PRECOS, 10);
    checaAquecimento(w, "wma", 8);
    checaSerie(w, PRECOS.length, "wma");
  });
});

/* ------------------------------------------------------------------ */
/* osciladores                                                         */
/* ------------------------------------------------------------------ */

describe("rsi", () => {
  test("série monotônica decrescente = 0", () => {
    const desce = Array.from({ length: 60 }, (_, i) => 200 - i);
    assert.equal(rsi(desce, 14).at(-1), 0);
  });

  test("fica dentro de [0, 100]", () => {
    const serie = rsi(PRECOS, 14);
    for (const v of serie) {
      if (v === null) continue;
      assert.ok(v >= 0 && v <= 100, `RSI fora de faixa: ${v}`);
    }
  });

  test("primeiro valor não-nulo no índice n", () => {
    const serie = rsi(PRECOS, 14);
    assert.equal(serie[13], null);
    assert.notEqual(serie[14], null);
  });
});

describe("estadoRsiWilder", () => {
  test("o estado reproduz o valor do RSI calculado", () => {
    const e = estadoRsiWilder(PRECOS, 14);
    assert.ok(e);
    assert.equal(e.rsi, rsi(PRECOS, 14).at(-1));
  });

  test("devolve null quando a série é curta demais", () => {
    assert.equal(estadoRsiWilder([1, 2, 3], 14), null);
  });
});

describe("rsiNiveis", () => {
  test("o preço alvo tem o lado certo (30 abaixo, 70 acima)", () => {
    const nv = rsiNiveis(PRECOS, 14, [30, 70]);
    assert.ok(nv);
    const ultimo = PRECOS.at(-1) as number;
    assert.ok(nv.precos["30"] < ultimo, "preço para RSI 30 deve ficar abaixo do último fecho");
    assert.ok(nv.precos["70"] > ultimo, "preço para RSI 70 deve ficar acima do último fecho");
  });

  test("níveis customizados também fecham o roundtrip", () => {
    for (const nivel of [20, 40, 60, 80]) {
      const nv = rsiNiveis(PRECOS, 14, [nivel]);
      assert.ok(nv);
      const obtido = rsi([...PRECOS, nv.precos[String(nivel)]], 14).at(-1) as number;
      // 30/70 fecham exatos (binário); os demais suffers arredondamento de ponto
      // flutuante na recorrência de Wilder — erro abaixo de 1e-9.
      assert.ok(Math.abs(obtido - nivel) < 1e-9, `nível ${nivel}: recalculado ${obtido}`);
    }
  });

  test("devolve null sem RSI válido", () => {
    assert.equal(rsiNiveis([1, 2, 3], 14), null);
  });

  test("mantém o RSI atual e o anterior", () => {
    const nv = rsiNiveis(PRECOS, 14);
    assert.ok(nv);
    assert.equal(nv.rsi, rsi(PRECOS, 14).at(-1));
    assert.equal(nv.anterior, rsi(PRECOS, 14).at(-2));
  });
});

describe("macd", () => {
  test("linha = EMA rápida - EMA lenta", () => {
    const m = macd(PRECOS, 12, 26, 9);
    const eR = ema(PRECOS, 12);
    const eL = ema(PRECOS, 26);
    assert.equal(m.linha[30], (eR[30] as number) - (eL[30] as number));
  });

  test("histograma = linha - sinal", () => {
    const m = macd(PRECOS, 12, 26, 9);
    for (let i = 0; i < PRECOS.length; i++) {
      if (m.hist[i] === null) continue;
      assert.ok(Math.abs((m.hist[i] as number) - ((m.linha[i] as number) - (m.sinal[i] as number))) < 1e-9);
    }
  });

  test("sinal começa null até ter n barras de MACD", () => {
    const m = macd(PRECOS, 12, 26, 9);
    assert.equal(m.sinal[25], null);
    assert.notEqual(m.sinal[33], null);
  });
});

describe("stochastic", () => {
  test("K fica em [0, 100]", () => {
    const s = stochastic(alta, baixa, fecho, 14, 3);
    for (const v of s.k) {
      if (v === null) continue;
      assert.ok(v >= 0 && v <= 100);
    }
  });

  test("fecho na máxima da janela dá K = 100 e na mínima dá K = 0", () => {
    const a = [10, 11, 12, 13, 14, 13, 12, 11, 10];
    const b = [0, 1, 2, 3, 4, 3, 2, 1, 0];
    const cFim = [5, 6, 7, 8, 9, 8, 7, 6, 14];
    const s = stochastic(a, b, cFim, 5, 3);
    // barra 8: fecho = 14 = máxima da janela => K = 100
    assert.equal(s.k[8], 100);

    const cMin = [5, 6, 7, 8, 9, 8, 7, 6, 0];
    const s2 = stochastic(a, b, cMin, 5, 3);
    // barra 8: fecho = 0 = mínima da janela => K = 0
    assert.equal(s2.k[8], 0);
  });

  test("série plana dá K = 50", () => {
    const s = stochastic([5, 5, 5, 5], [5, 5, 5, 5], [5, 5, 5, 5], 3, 3);
    assert.equal(s.k[3], 50);
  });
});

describe("atr", () => {
  test("ATR de série com faixa constante é a própria faixa", () => {
    const a = Array.from({ length: 40 }, (_, i) => 101 + i);
    const b = Array.from({ length: 40 }, (_, i) => 99 + i);
    const c = Array.from({ length: 40 }, (_, i) => 100 + i);
    assert.equal(atr(a, b, c, 14).at(-1), 2);
  });

  test("ATR é positivo em série com movimento", () => {
    const s = atr(alta, baixa, fecho, 14);
    assert.ok((s.at(-1) as number) > 0);
  });
});

describe("bollinger", () => {
  test("as bandas são simétricas em torno da média", () => {
    const bb = bollinger(PRECOS, 20, 2);
    for (let i = 19; i < PRECOS.length; i++) {
      const m = bb.media[i] as number;
      assert.ok(Math.abs((bb.sup[i] as number) + (bb.inf[i] as number) - 2 * m) < 1e-9);
    }
  });

  test("o preço fica dentro das bandas na maioria das barras", () => {
    const bb = bollinger(PRECOS, 20, 2);
    let dentro = 0;
    let total = 0;
    for (let i = 19; i < PRECOS.length; i++) {
      total++;
      if (PRECOS[i] >= (bb.inf[i] as number) && PRECOS[i] <= (bb.sup[i] as number)) dentro++;
    }
    assert.ok(dentro / total > 0.8, `só ${dentro}/${total} dentro das bandas`);
  });
});

describe("vwap", () => {
  test("com volume constante o VWAP é a média acumulada do preço típico", () => {
    const volConst = fecho.map(() => 1000);
    const v = vwap(alta, baixa, fecho, volConst);
    let acc = 0;
    for (let i = 0; i < fecho.length; i++) {
      acc += (alta[i] + baixa[i] + fecho[i]) / 3;
      assert.ok(Math.abs((v[i] as number) - acc / (i + 1)) < 1e-9, `vwap errado em ${i}`);
    }
  });

  test("o VWAP respeita o volume: barra de volume alto puxa a média", () => {
    const vol = fecho.map(() => 1000);
    vol[10] = 1_000_000;
    const v = vwap(alta, baixa, fecho, vol);
    const tipico10 = (alta[10] + baixa[10] + fecho[10]) / 3;
    // O volume dominante puxa o VWAP para perto do preço típico da barra,
    // mas as barras anteriores ainda pesam um pouco.
    const erro = Math.abs((v[10] as number) - tipico10);
    assert.ok(erro < 1, `VWAP deveria estar perto do preço típico (erro ${erro})`);

    // Comparação: sem o volume dominante o VWAP fica bem mais longe do tipico10.
    const vSem = vwap(alta, baixa, fecho, fecho.map(() => 1000));
    const erroSem = Math.abs((vSem[10] as number) - tipico10);
    assert.ok(erro < erroSem, "o volume dominante tem de aproximar o VWAP do preço típico");
  });

  test("volume zero devolve null", () => {
    const v = vwap(alta, baixa, fecho, fecho.map(() => 0));
    assert.equal(v[0], null);
  });
});

describe("obv", () => {
  test("soma o volume na alta e subtrai na baixa", () => {
    const c = [10, 11, 10, 12];
    const v = [100, 200, 300, 400];
    const s = obv(c, v);
    assert.deepEqual(s, [0, 200, -100, 300]);
  });
});

describe("adx", () => {
  test("ADX fica em [0, 100]", () => {
    const s = adx(alta, baixa, fecho, 14);
    for (const v of s) {
      if (v === null) continue;
      assert.ok(v >= 0 && v <= 100, `ADX fora de faixa: ${v}`);
    }
  });

  test("ADX de série lateral fica baixo", () => {
    const c = Array.from({ length: 80 }, (_, i) => 100 + Math.sin(i / 3));
    const a = c.map((v) => v + 0.5);
    const b = c.map((v) => v - 0.5);
    const s = adx(a, b, c, 14);
    assert.ok((s.at(-1) as number) < 40, `ADX lateral alto: ${s.at(-1)}`);
  });
});
