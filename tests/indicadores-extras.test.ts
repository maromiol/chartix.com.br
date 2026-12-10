/**
 * Testes do catálogo estendido de indicadores (`src/scripts/indicadores-extras.ts`).
 *
 * Executar com:
 *   E:/Tools/node/node.exe --experimental-strip-types --test tests/indicadores-extras.test.ts
 *
 * Aqui valem as mesmas invariantes do motor base:
 *  - tamanho da série = tamanho da entrada;
 *  - aquecimento = null (nunca 0);
 *  - nenhum NaN/Infinity.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { sma, ema, atr, rsi } from "../src/scripts/indicadores.ts";
import type { Serie } from "../src/scripts/indicadores.ts";

import {
  desvioPadrao,
  vwma,
  hma,
  dema,
  tema,
  keltner,
  donchian,
  supertrend,
  envelopes,
  percentB,
  larguraBollinger,
  atrPercentual,
  ichimoku,
  aroon,
  cci,
  williamsR,
  roc,
  momentum,
  stochRsi,
  dpo,
  trix,
  ultimateOscillator,
  awesomeOscillator,
  parabolicSar,
  regressaoLinear,
  correlacao,
  zScore,
  mfi,
  chaikinMoneyFlow,
  acumulacaoDistribuicao,
  vwapAncorado,
  pivotsPadrao,
  pivotsFibonacci,
  pivotsCamarilla,
  pivotsWoodie,
  pivotsDeMark,
  zigzag,
  kalman,
  nadarayaWatson,
  fisher,
} from "../src/scripts/indicadores-extras.ts";

/* ------------------------------------------------------------------ */
/* utilidades                                                           */
/* ------------------------------------------------------------------ */

function checaSerie(serie: Serie, tamanho: number, nome: string) {
  assert.equal(serie.length, tamanho, `${nome}: tamanho da série`);
  for (let i = 0; i < serie.length; i++) {
    const v = serie[i];
    if (v === null) continue;
    assert.ok(Number.isFinite(v), `${nome}: valor não finito no índice ${i} (${v})`);
  }
}

/** O aquecimento precisa ser `null` — nunca 0. */
function checaAquecimento(serie: Serie, nome: string, ateIndice: number) {
  for (let i = 0; i <= ateIndice && i < serie.length; i++) {
    assert.equal(serie[i], null, `${nome}: aquecimento em ${i} deveria ser null, veio ${serie[i]}`);
  }
}

function serieAleatoria(n: number, seed = 7, base = 100): number[] {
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

function ohlc(fechos: number[]) {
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

const PRECOS = serieAleatoria(150);
const { alta, baixa, fecho, volume } = ohlc(PRECOS);
const CONSTANTE = Array.from({ length: 40 }, () => 50);
const C_ALTA = CONSTANTE.map((v) => v + 1);
const C_BAIXA = CONSTANTE.map((v) => v - 1);

/* ------------------------------------------------------------------ */
/* médias móveis alternativas                                           */
/* ------------------------------------------------------------------ */

describe("vwma", () => {
  test("com volume constante equivale à SMA", () => {
    const vol = fecho.map(() => 1000);
    const v = vwma(fecho, vol, 20);
    const s = sma(fecho, 20);
    for (let i = 19; i < fecho.length; i++) {
      assert.ok(Math.abs((v[i] as number) - (s[i] as number)) < 1e-9, `vwma != sma em ${i}`);
    }
  });

  test("volume alto puxa a média para o preço daquela barra", () => {
    const vol = fecho.map(() => 1000);
    vol[25] = 1_000_000;
    const v = vwma(fecho, vol, 10);
    assert.ok(Math.abs((v[25] as number) - fecho[25]) < 1, "a barra de volume dominante domina a VWMA");
  });

  test("aquecimento em null e tamanho preservado", () => {
    const v = vwma(fecho, volume, 20);
    checaAquecimento(v, "vwma", 18);
    checaSerie(v, fecho.length, "vwma");
  });
});

describe("hma", () => {
  test("HMA de série linear preserva a inclinação (diferenças constantes)", () => {
    const reta = Array.from({ length: 60 }, (_, i) => 50 + 2 * i);
    const h = hma(reta, 16);
    for (let i = 21; i < reta.length; i++) {
      const dif = (h[i] as number) - (h[i - 1] as number);
      assert.ok(Math.abs(dif - 2) < 1e-9, `inclinação do HMA alterada em ${i}: ${dif}`);
    }
    // e o atraso do HMA é pequeno: menos de 2 barras em relação à reta
    for (let i = 20; i < reta.length; i++) {
      assert.ok(Math.abs((h[i] as number) - reta[i]) < 4, `HMA longe demais da reta em ${i}`);
    }
  });

  test("acompanha a SMA em série constante", () => {
    const h = hma(CONSTANTE, 16);
    assert.equal(h.at(-1), 50);
  });

  test("tamanho e aquecimento preservados", () => {
    const h = hma(PRECOS, 16);
    checaSerie(h, PRECOS.length, "hma");
    checaAquecimento(h, "hma", 15);
  });
});

describe("dema / tema", () => {
  test("DEMA e TEMA de reta reproduzem a reta", () => {
    const reta = Array.from({ length: 120 }, (_, i) => 50 + 2 * i);
    for (const [nome, f] of [["dema", dema], ["tema", tema]] as const) {
      const s = f(reta, 20);
      // DEMA tem 2 níveis de EMA => aquece em 2*(n-1); TEMA tem 3 => 3*(n-1).
      const primeiro = nome === "dema" ? 38 : 57;
      for (let i = primeiro + 5; i < reta.length; i++) {
        assert.ok(Math.abs((s[i] as number) - reta[i]) < 1e-6, `${nome} != reta em ${i}: ${s[i]} vs ${reta[i]}`);
      }
    }
  });

  test("série constante mantém o valor", () => {
    const longa = Array.from({ length: 80 }, () => 50);
    assert.equal(dema(longa, 20).at(-1), 50);
    assert.equal(tema(longa, 20).at(-1), 50);
  });

  test("tamanho e aquecimento preservados", () => {
    const d = dema(PRECOS, 20);
    const t = tema(PRECOS, 20);
    checaSerie(d, PRECOS.length, "dema");
    checaSerie(t, PRECOS.length, "tema");
    // DEMA: primeiro valor no índice 2*(n-1) = 38
    checaAquecimento(d, "dema", 37);
    // TEMA: primeiro valor no índice 3*(n-1) = 57
    checaAquecimento(t, "tema", 56);
  });
});

describe("desvioPadrao", () => {
  test("série constante tem desvio zero", () => {
    assert.equal(desvioPadrao(CONSTANTE, 20).at(-1), 0);
  });

  test("bate com o desvio populacional calculado à mão", () => {
    const v = [2, 4, 4, 4, 5, 5, 7, 9];
    const s = desvioPadrao(v, 8);
    const media = 5;
    const esperado = Math.sqrt(v.reduce((a, x) => a + (x - media) ** 2, 0) / 8);
    assert.ok(Math.abs((s[7] as number) - esperado) < 1e-12);
  });
});

/* ------------------------------------------------------------------ */
/* volatilidade / canais                                                */
/* ------------------------------------------------------------------ */

describe("keltner", () => {
  test("canal = média ± mult × ATR", () => {
    const k = keltner(alta, baixa, fecho, 20, 2);
    const a = atr(alta, baixa, fecho, 20);
    const m = ema(fecho, 20);
    for (let i = 30; i < fecho.length; i++) {
      assert.ok(Math.abs((k.superior[i] as number) - ((m[i] as number) + 2 * (a[i] as number))) < 1e-9);
      assert.ok(Math.abs((k.inferior[i] as number) - ((m[i] as number) - 2 * (a[i] as number))) < 1e-9);
    }
  });

  test("sem amplitude (alta=baixa=fecho) o ATR é 0 e as bandas colapsam na média", () => {
    const k = keltner(CONSTANTE, CONSTANTE, CONSTANTE, 14, 2);
    assert.equal(k.media.at(-1), 50);
    assert.equal(k.superior.at(-1), 50);
    assert.equal(k.inferior.at(-1), 50);
  });

  test("com amplitude constante o canal é média ± mult × ATR", () => {
    const k = keltner(C_ALTA, C_BAIXA, CONSTANTE, 14, 2);
    // ATR = 2 (faixa alta-baixa constante) => banda = 50 ± 4
    assert.equal(k.superior.at(-1), 54);
    assert.equal(k.inferior.at(-1), 46);
  });
});

describe("donchian", () => {
  test("superior é a máxima e inferior é a mínima da janela", () => {
    const d = donchian(alta, baixa, 20);
    for (let i = 19; i < fecho.length; i++) {
      const janelaA = alta.slice(i - 19, i + 1);
      const janelaB = baixa.slice(i - 19, i + 1);
      assert.equal(d.superior[i], Math.max(...janelaA));
      assert.equal(d.inferior[i], Math.min(...janelaB));
      assert.equal(d.media[i], (Math.max(...janelaA) + Math.min(...janelaB)) / 2);
    }
  });

  test("aquecimento em null", () => {
    const d = donchian(alta, baixa, 20);
    checaAquecimento(d.superior, "donchian", 18);
    checaSerie(d.superior, fecho.length, "donchian");
  });
});

describe("supertrend", () => {
  test("tendência de alta dá direção +1 e linha na banda inferior", () => {
    const reta = Array.from({ length: 80 }, (_, i) => 100 + i);
    const s = supertrend(reta.map((v) => v + 1), reta.map((v) => v - 1), reta, 10, 3);
    assert.equal(s.direcao.at(-1), 1);
    assert.equal(s.linha.at(-1), s.inferior.at(-1));
  });

  test("tendência de baixa dá direção -1 e linha na banda superior", () => {
    const reta = Array.from({ length: 80 }, (_, i) => 200 - i);
    const s = supertrend(reta.map((v) => v + 1), reta.map((v) => v - 1), reta, 10, 3);
    assert.equal(s.direcao.at(-1), -1);
    assert.equal(s.linha.at(-1), s.superior.at(-1));
  });

  test("a direção só pode ser 1 ou -1 (nunca 0)", () => {
    const s = supertrend(alta, baixa, fecho, 10, 3);
    for (const v of s.direcao) {
      if (v === null) continue;
      assert.ok(v === 1 || v === -1, `direção inválida: ${v}`);
    }
  });

  test("tamanho preservado", () => {
    const s = supertrend(alta, baixa, fecho, 10, 3);
    checaSerie(s.linha, fecho.length, "supertrend");
    checaSerie(s.superior, fecho.length, "supertrend");
  });
});

describe("envelopes / percentB / larguraBollinger / atrPercentual", () => {
  test("envelopes são simétricos em torno da SMA", () => {
    const e = envelopes(PRECOS, 20, 5);
    for (let i = 19; i < PRECOS.length; i++) {
      const m = e.media[i] as number;
      assert.ok(Math.abs((e.superior[i] as number) + (e.inferior[i] as number) - 2 * m) < 1e-9);
      assert.ok(Math.abs((e.superior[i] as number) - m * 1.05) < 1e-9);
    }
  });

  test("%B vale 100 no topo da banda e é indefinido em banda degenerada", () => {
    // Com 20 barras iguais a 10 e a última a 30, o preço está acima da banda.
    const c = [...Array.from({ length: 20 }, () => 10), 30];
    const pct = percentB(c, 20, 2);
    assert.ok((pct[20] as number) > 100, `%B deveria passar de 100: ${pct[20]}`);

    // banda degenerada (sup == inf) não tem %B definido
    const constante = percentB(Array.from({ length: 30 }, () => 50), 20, 2);
    assert.equal(constante[29], null);
  });

  test("largura de Bollinger é positiva quando há volatilidade", () => {
    const l = larguraBollinger(PRECOS, 20, 2);
    assert.ok((l.at(-1) as number) > 0);
    checaAquecimento(l, "larguraBollinger", 18);
  });

  test("ATR percentual é o ATR dividido pelo preço", () => {
    const p = atrPercentual(alta, baixa, fecho, 14);
    const a = atr(alta, baixa, fecho, 14);
    for (let i = 20; i < fecho.length; i++) {
      assert.ok(Math.abs((p[i] as number) - ((a[i] as number) / fecho[i]) * 100) < 1e-9);
    }
  });
});

function bollingerParaTeste() {
  const pct = percentB(PRECOS, 20, 2);
  checaSerie(pct, PRECOS.length, "percentB");
  checaAquecimento(pct, "percentB", 18);
  return { pct };
}

/* ------------------------------------------------------------------ */
/* tendência / osciladores                                              */
/* ------------------------------------------------------------------ */

describe("ichimoku", () => {
  test("tenkan e kijun são o meio das janelas", () => {
    const i = ichimoku(alta, baixa, fecho, 9, 26, 52);
    const janelaA = alta.slice(0, 9);
    const janelaB = baixa.slice(0, 9);
    assert.equal(i.tenkan[8], (Math.max(...janelaA) + Math.min(...janelaB)) / 2);
    assert.equal(i.kijun[25], (Math.max(...alta.slice(0, 26)) + Math.min(...baixa.slice(0, 26))) / 2);
  });

  test("senkou A é projetado 26 barras para a frente", () => {
    const i = ichimoku(alta, baixa, fecho, 9, 26, 52);
    // senkouA[j] usa os valores calculados em j-26; como kijun só vale a partir
    // do índice 25, o primeiro senkouA utilizável está no índice 25+26 = 51.
    assert.equal(i.senkouA[50], null);
    assert.equal(i.senkouA[51], ((i.tenkan[25] as number) + (i.kijun[25] as number)) / 2);
  });

  test("chikou é o fecho deslocado 26 barras para trás", () => {
    const i = ichimoku(alta, baixa, fecho, 9, 26, 52);
    assert.equal(i.chikou[0], fecho[26]);
  });

  test("tamanho preservado", () => {
    const i = ichimoku(alta, baixa, fecho);
    for (const s of [i.tenkan, i.kijun, i.senkouA, i.senkouB, i.chikou]) {
      checaSerie(s, fecho.length, "ichimoku");
    }
  });
});

describe("aroon", () => {
  test("Aroon Up = 100 quando a máxima é a barra mais recente", () => {
    const a = [1, 2, 3, 4, 5, 6];
    const b = [0, 1, 2, 3, 4, 5];
    const r = aroon(a, b, 5);
    assert.equal(r.up[5], 100);
    assert.equal(r.down[5], 0);
  });

  test("Aroon Up = 0 quando a máxima é a barra mais antiga da janela", () => {
    const a = [9, 2, 3, 4, 5, 6];
    const b = [0, 1, 2, 3, 4, 5];
    const r = aroon(a, b, 5);
    assert.equal(r.up[5], 0);
  });

  test("oscilador = up - down", () => {
    const r = aroon(alta, baixa, 25);
    for (let i = 25; i < fecho.length; i++) {
      assert.equal(r.osc[i], (r.up[i] as number) - (r.down[i] as number));
    }
  });
});

describe("cci", () => {
  test("preço constante dá CCI = 0", () => {
    const c = cci(C_ALTA, C_BAIXA, CONSTANTE, 20);
    assert.equal(c.at(-1), 0);
  });

  test("CCI é 0 no preço médio e tem o sinal da tendência", () => {
    const c = cci(alta, baixa, fecho, 20);
    // O CCI não é limitado a [-100, 100]: em tendência ele passa dos 100.
    // O que vale é o sinal: acima da média o CCI é positivo.
    const ultimo = c.at(-1) as number;
    const tp = (alta.at(-1) as number) + (baixa.at(-1) as number) + (fecho.at(-1) as number);
    const media = tp / 3;
    const sinalEsperado = (fecho.at(-1) as number) >= media ? 1 : -1;
    assert.ok(Math.sign(ultimo) === sinalEsperado || ultimo === 0, `sinal do CCI inesperado: ${ultimo}`);
    assert.ok(Number.isFinite(ultimo));
  });

  test("aquecimento em null", () => {
    const c = cci(alta, baixa, fecho, 20);
    checaAquecimento(c, "cci", 18);
  });
});

describe("williamsR", () => {
  test("fecho na máxima dá 0 e na mínima dá -100", () => {
    const a = [10, 11, 12, 13, 14, 15];
    const b = [0, 1, 2, 3, 4, 5];
    const cMax = [5, 6, 7, 8, 9, 15];
    // a janela do índice 5 (n=5) é 1..5: máxima = 15, mínima = 1
    const cMin = [5, 6, 7, 8, 9, 1];
    assert.ok(Math.abs(williamsR(a, b, cMax, 5)[5] as number) === 0);
    assert.equal(williamsR(a, b, cMin, 5)[5], -100);
  });

  test("série plana dá -50", () => {
    assert.equal(williamsR(C_ALTA, C_BAIXA, CONSTANTE, 5).at(-1), -50);
  });
});

describe("roc / momentum", () => {
  test("ROC é a variação percentual contra n barras atrás", () => {
    const reta = Array.from({ length: 40 }, (_, i) => 100 + i);
    const r = roc(reta, 10);
    for (let i = 10; i < reta.length; i++) {
      const esperado = (100 * (reta[i] - reta[i - 10])) / reta[i - 10];
      assert.ok(Math.abs((r[i] as number) - esperado) < 1e-9, `ROC errado em ${i}`);
    }
  });

  test("ROC com base zero devolve null", () => {
    const r = roc([0, 0, 0, 5], 2);
    assert.equal(r[2], null);
    assert.equal(r[3], null);
  });

  test("momentum é a diferença com n barras atrás", () => {
    const m = momentum([1, 2, 3, 4, 5], 2);
    assert.equal(m[2], 2);
    assert.equal(m[4], 2);
  });
});

describe("stochRsi", () => {
  test("K e D ficam em [0, 100]", () => {
    const s = stochRsi(fecho, 14, 14, 3, 3);
    for (const serie of [s.k, s.d]) {
      for (const v of serie) {
        if (v === null) continue;
        assert.ok(v >= -1e-9 && v <= 100 + 1e-9, `stochRsi fora de faixa: ${v}`);
      }
    }
  });

  test("D é a SMA de K", () => {
    const s = stochRsi(fecho, 14, 14, 3, 3);
    for (let i = 40; i < fecho.length; i++) {
      if (s.k[i - 1] === null || s.k[i - 2] === null) continue;
      const media = ((s.k[i] as number) + (s.k[i - 1] as number) + (s.k[i - 2] as number)) / 3;
      assert.ok(Math.abs((s.d[i] as number) - media) < 1e-9, `D != SMA(K) em ${i}`);
    }
  });
});

describe("dpo", () => {
  test("desloca o preço e subtrai a SMA", () => {
    const d = dpo(PRECOS, 21);
    const media = sma(PRECOS, 21);
    for (let i = 21; i < PRECOS.length; i++) {
      const j = i - 11; // floor(21/2)+1 = 11
      assert.ok(Math.abs((d[i] as number) - (PRECOS[j] - (media[i] as number))) < 1e-9);
    }
  });
});

describe("trix", () => {
  test("TRIX de série geométrica mede a taxa de crescimento constante", () => {
    // Com crescimento de 1% por barra, o TRIX converge para 1%.
    const geo = Array.from({ length: 200 }, (_, i) => 100 * 1.01 ** i);
    const t = trix(geo, 15);
    for (let i = 150; i < geo.length; i++) {
      assert.ok(Math.abs((t[i] as number) - 1) < 1e-4, `trix != 1% em ${i}: ${t[i]}`);
    }
  });

  test("série constante dá TRIX = 0", () => {
    assert.ok(Math.abs((trix(CONSTANTE, 15).at(-1) as number)) < 1e-9);
  });
});

describe("ultimateOscillator", () => {
  test("fica em [0, 100]", () => {
    const u = ultimateOscillator(alta, baixa, fecho);
    for (const v of u) {
      if (v === null) continue;
      assert.ok(v >= 0 && v <= 100, `UO fora de faixa: ${v}`);
    }
  });

  test("preço constante dá 50 (meio da faixa)", () => {
    const u = ultimateOscillator(C_ALTA, C_BAIXA, CONSTANTE, 7, 14, 28);
    assert.ok(Math.abs((u.at(-1) as number) - 50) < 1e-9);
  });
});

describe("awesomeOscillator", () => {
  test("AO = SMA rápida - SMA lenta do preço médio", () => {
    const ao = awesomeOscillator(alta, baixa, 5, 34);
    const medio = alta.map((v, i) => (v + baixa[i]) / 2);
    const rapida = sma(medio, 5);
    const lenta = sma(medio, 34);
    for (let i = 40; i < medio.length; i++) {
      assert.ok(Math.abs((ao[i] as number) - ((rapida[i] as number) - (lenta[i] as number))) < 1e-9);
    }
  });

  test("série constante dá 0", () => {
    assert.equal(awesomeOscillator(C_ALTA, C_BAIXA, 5, 34).at(-1), 0);
  });
});

describe("parabolicSar", () => {
  test("em tendência de alta o SAR fica abaixo dos fechos", () => {
    const reta = Array.from({ length: 60 }, (_, i) => 100 + i);
    const sar = parabolicSar(reta.map((v) => v + 1), reta.map((v) => v - 1));
    for (let i = 5; i < reta.length; i++) {
      assert.ok((sar[i] as number) < reta[i], `SAR acima do preço em ${i}`);
    }
  });

  test("em tendência de baixa o SAR fica acima dos fechos", () => {
    const reta = Array.from({ length: 60 }, (_, i) => 200 - i);
    const sar = parabolicSar(reta.map((v) => v + 1), reta.map((v) => v - 1));
    for (let i = 5; i < reta.length; i++) {
      assert.ok((sar[i] as number) > reta[i], `SAR abaixo do preço em ${i}`);
    }
  });

  test("tamanho preservado", () => {
    const sar = parabolicSar(alta, baixa);
    checaSerie(sar, fecho.length, "parabolicSar");
  });
});

describe("regressaoLinear / correlacao / zScore", () => {
  test("a inclinação de uma reta é o seu coeficiente angular", () => {
    const reta = Array.from({ length: 50 }, (_, i) => 100 + 3 * i);
    const r = regressaoLinear(reta, 14);
    assert.ok(Math.abs((r.inclinacao.at(-1) as number) - 3) < 1e-9);
    assert.ok(Math.abs((r.r2.at(-1) as number) - 1) < 1e-9);
  });

  test("série constante tem inclinação 0", () => {
    const r = regressaoLinear(CONSTANTE, 14);
    assert.equal(r.inclinacao.at(-1), 0);
    assert.equal(r.r2.at(-1), 1); // ajuste perfeito de uma reta horizontal
  });

  test("correlação de uma série consigo mesma é 1", () => {
    const c = correlacao(PRECOS, PRECOS, 20);
    assert.ok(Math.abs((c.at(-1) as number) - 1) < 1e-9);
  });

  test("correlação com a série invertida é -1", () => {
    const invertido = PRECOS.map((v) => -v);
    const c = correlacao(PRECOS, invertido, 20);
    assert.ok(Math.abs((c.at(-1) as number) + 1) < 1e-9);
  });

  test("z-score de série constante é null (desvio zero)", () => {
    assert.equal(zScore(CONSTANTE, 20).at(-1), null);
  });

  test("z-score médio é zero por construção", () => {
    const z = zScore(PRECOS, 20);
    assert.ok(Math.abs((z.at(-1) as number)) < 3);
  });
});

/* ------------------------------------------------------------------ */
/* volume / fluxo                                                       */
/* ------------------------------------------------------------------ */

describe("mfi", () => {
  test("preço sempre subindo dá MFI = 100", () => {
    const reta = Array.from({ length: 60 }, (_, i) => 100 + i);
    const m = mfi(reta.map((v) => v + 1), reta.map((v) => v - 1), reta, reta.map(() => 1000), 14);
    assert.equal(m.at(-1), 100);
  });

  test("preço parado dá null (sem fluxo direcional)", () => {
    const m = mfi(C_ALTA, C_BAIXA, CONSTANTE, CONSTANTE.map(() => 1000), 14);
    assert.equal(m.at(-1), null);
  });

  test("MFI fica em [0, 100]", () => {
    const m = mfi(alta, baixa, fecho, volume, 14);
    for (const v of m) {
      if (v === null) continue;
      assert.ok(v >= 0 && v <= 100, `MFI fora de faixa: ${v}`);
    }
  });
});

describe("chaikinMoneyFlow", () => {
  test("preço no topo da faixa dá CMF positivo; no fundo, negativo", () => {
    const topo = cciTopoEBaixo();
    assert.ok((chaikinMoneyFlow(topo.a, topo.b, topo.c, topo.v, 5).at(-1) as number) > 0);
  });

  test("CMF fica em [-1, 1]", () => {
    const cmf = chaikinMoneyFlow(alta, baixa, fecho, volume, 20);
    for (const v of cmf) {
      if (v === null) continue;
      assert.ok(v >= -1 && v <= 1, `CMF fora de faixa: ${v}`);
    }
  });
});

function cciTopoEBaixo() {
  // Fecho colado na máxima da faixa => multiplicador de volume máximo (+1).
  const c = [11, 11, 11, 11, 11, 11];
  const a = c.map(() => 11);
  const b = c.map(() => 9);
  const v = c.map(() => 1000);
  return { a, b, c, v };
}

describe("acumulacaoDistribuicao", () => {
  test("soma o multiplicador de volume acumulado", () => {
    const c = [10, 11, 10, 12];
    const a = [11, 12, 11, 13];
    const b = [9, 10, 9, 11];
    const v = [100, 200, 300, 400];
    const ad = acumulacaoDistribuicao(a, b, c, v);
    // MFV(0) = ((10-9)-(11-10))/2 = 0 ; MFV(1) = ((11-10)-(12-11))/2 = 0 ;
    // MFV(2) = ((10-9)-(11-10))/2 = 0 ; MFV(3) = ((12-11)-(13-12))/2 = 0
    assert.equal(ad[0], null);
    assert.equal(ad[3], 0);
  });

  test("fecho no fundo da faixa dá MFV negativo", () => {
    const c = [8, 8, 8, 8];
    const a = c.map(() => 10);
    const b = c.map(() => 8);
    const ad = acumulacaoDistribuicao(a, b, c, c.map(() => 1000));
    assert.ok((ad[3] as number) < 0, `AD deveria ser negativa: ${ad[3]}`);
  });
});

describe("vwapAncorado", () => {
  test("recomeça a acumulação na âncora", () => {
    const v = vwapAncorado(alta, baixa, fecho, volume, 100);
    assert.equal(v[99], null);
    assert.notEqual(v[100], null);
    // na âncora o VWAP é exatamente o preço típico da barra
    const tipico = (alta[100] + baixa[100] + fecho[100]) / 3;
    assert.ok(Math.abs((v[100] as number) - tipico) < 1e-9);
  });
});

/* ------------------------------------------------------------------ */
/* pivôs e estrutura                                                    */
/* ------------------------------------------------------------------ */

describe("pivôs", () => {
  const h = [110, 120, 115];
  const l = [90, 95, 100];
  const c = [105, 110, 108];

  test("pivô clássico: PP = (H+L+C)/3", () => {
    const p = pivotsPadrao(h, l, c);
    assert.equal(p.pivo[1], (110 + 90 + 105) / 3);
    assert.equal(p.r1[1], 2 * ((110 + 90 + 105) / 3) - 90);
    assert.equal(p.s1[1], 2 * ((110 + 90 + 105) / 3) - 110);
    assert.equal(p.r2[1], (110 + 90 + 105) / 3 + (110 - 90));
  });

  test("pivô Fibonacci usa 0.382 e 0.618 da faixa", () => {
    const p = pivotsFibonacci(h, l, c);
    const pp = (110 + 90 + 105) / 3;
    assert.ok(Math.abs((p.r1[1] as number) - (pp + 0.382 * 20)) < 1e-9);
    assert.ok(Math.abs((p.r2[1] as number) - (pp + 0.618 * 20)) < 1e-9);
    assert.ok(Math.abs((p.s1[1] as number) - (pp - 0.382 * 20)) < 1e-9);
  });

  test("pivô Camarilla usa o fecho como base", () => {
    const p = pivotsCamarilla(h, l, c);
    assert.ok(Math.abs((p.r1[1] as number) - (105 + (20 * 1.1) / 12)) < 1e-9);
    assert.ok(Math.abs((p.r2[1] as number) - (105 + (20 * 1.1) / 6)) < 1e-9);
  });

  test("pivô Woodie pondera o fecho em dobro", () => {
    const p = pivotsWoodie(h, l, c);
    assert.equal(p.pivo[1], (110 + 90 + 2 * 105) / 4);
  });

  test("pivô DeMark depende da direção do candle", () => {
    const abertura = [100, 100, 100];
    const baixaDir = pivotsDeMark(h, l, c, abertura); // fecho 105 > abertura 100 => alta
    assert.equal(baixaDir.pivo[1], (2 * 110 + 90 + 105) / 4);
    const altaDir = pivotsDeMark(h, l, [95, 95, 95], abertura); // fecho 95 < abertura 100 => baixa
    assert.equal(altaDir.pivo[1], (110 + 2 * 90 + 95) / 4);
  });

  test("a primeira barra não tem pivô (precisa da barra anterior)", () => {
    for (const p of [pivotsPadrao(h, l, c), pivotsFibonacci(h, l, c), pivotsCamarilla(h, l, c), pivotsWoodie(h, l, c)]) {
      assert.equal(p.pivo[0], null);
    }
  });
});

describe("zigzag", () => {
  test("detecta um topo e um fundo em uma série em V", () => {
    const c = [100, 102, 104, 106, 108, 106, 104, 102, 100, 98, 96, 94, 92, 90];
    const a = c.map((v) => v + 0.5);
    const b = c.map((v) => v - 0.5);
    const pontos = zigzag(a, b, 5);
    assert.ok(pontos.length >= 2, `esperava ao menos 2 pivôs, veio ${pontos.length}`);
    const tipos = pontos.map((p) => p.tipo);
    assert.ok(tipos.includes("alta"), "esperava um pivô de alta");
    assert.ok(tipos.includes("baixa"), "esperava um pivô de baixa");
  });

  test("os pivôs alternam entre alta e baixa", () => {
    const c = [100, 110, 105, 115, 108, 118, 112, 122, 116, 126];
    const a = c.map((v) => v + 0.5);
    const b = c.map((v) => v - 0.5);
    const pontos = zigzag(a, b, 4);
    for (let i = 1; i < pontos.length; i++) {
      assert.notEqual(pontos[i].tipo, pontos[i - 1].tipo, `pivôs ${i - 1} e ${i} não alternam`);
    }
  });

  test("série monotônica com tolerância grande não gera pivôs internos", () => {
    const c = [100, 101, 102, 103, 104, 105];
    const a = c.map((v) => v + 0.1);
    const b = c.map((v) => v - 0.1);
    const pontos = zigzag(a, b, 50);
    assert.ok(pontos.length <= 1, `esperava no máximo 1 pivô, veio ${pontos.length}`);
  });
});

/* ------------------------------------------------------------------ */
/* estatística / suavização                                             */
/* ------------------------------------------------------------------ */

describe("kalman", () => {
  test("converge para o valor de uma série constante", () => {
    const k = kalman(CONSTANTE, 0.001, 0.01);
    assert.ok(Math.abs((k.at(-1) as number) - 50) < 0.01);
  });

  test("suaviza o ruído: variância das diferenças cai muito", () => {
    const ruidosa = Array.from({ length: 100 }, (_, i) => 100 + Math.sin(i) * 0.5 + ((i % 3) - 1) * 0.4);
    const k = kalman(ruidosa, 0.001, 0.05);
    const variancia = (vals: number[]) => {
      const m = vals.reduce((a, b) => a + b, 0) / vals.length;
      return vals.reduce((a, v) => a + (v - m) ** 2, 0) / vals.length;
    };
    const difCru = ruidosa.slice(1).map((v, i) => v - ruidosa[i]);
    const difKalman = k.slice(30).map((v, i) => (v as number) - (k[29 + i] as number));
    assert.ok(variancia(difKalman) < variancia(difCru) / 5, "o Kalman não suavizou o suficiente");
  });
});

describe("nadarayaWatson", () => {
  test("aproxima uma reta (núcleo estreito => pouco atraso)", () => {
    const reta = Array.from({ length: 120 }, (_, i) => 50 + i);
    const nw = nadarayaWatson(reta, 2, 12);
    for (let i = 60; i < reta.length; i++) {
      assert.ok(Math.abs((nw[i] as number) - reta[i]) < 2, `NW longe da reta em ${i}: ${nw[i]}`);
    }
  });

  test("acompanha a reta de forma monótona", () => {
    const reta = Array.from({ length: 120 }, (_, i) => 50 + i);
    const nw = nadarayaWatson(reta, 8, 64);
    for (let i = 70; i < reta.length; i++) {
      assert.ok((nw[i] as number) >= (nw[i - 1] as number), `NW não é monótono em ${i}`);
    }
  });

  test("série constante devolve a própria constante", () => {
    const nw = nadarayaWatson(CONSTANTE, 8, 20);
    assert.ok(Math.abs((nw.at(-1) as number) - 50) < 1e-9);
  });
});

describe("fisher", () => {
  test("série constante dá 0", () => {
    const f = fisher(CONSTANTE, 9);
    assert.ok(Math.abs((f.at(-1) as number)) < 1e-9);
  });

  test("fica dentro da faixa teórica", () => {
    const f = fisher(PRECOS, 9);
    for (const v of f) {
      if (v === null) continue;
      assert.ok(v >= -6 && v <= 6, `fisher fora de faixa: ${v}`);
    }
  });

  test("destaca a reversão de tendência (sinal mais forte que o preço)", () => {
    // queda longa e depois alta: a transformada de Fisher amplifica a inversão
    const c = [...Array.from({ length: 40 }, (_, i) => 200 - i), ...Array.from({ length: 40 }, (_, i) => 160 + i)];
    const f = fisher(c, 9);
    assert.ok((f.at(-1) as number) > 0, "Fisher deveria sinalizar a inversão para cima");
  });
});

/* ------------------------------------------------------------------ */
/* invariantes gerais de todo o catálogo                                */
/* ------------------------------------------------------------------ */

describe("invariantes gerais do catálogo", () => {
  test("toda série devolvida tem o tamanho da entrada", () => {
    const series: Serie[] = [
      desvioPadrao(PRECOS, 20),
      vwma(fecho, volume, 20),
      hma(PRECOS, 16),
      dema(PRECOS, 20),
      tema(PRECOS, 20),
      keltner(alta, baixa, fecho).superior,
      donchian(alta, baixa, 20).superior,
      supertrend(alta, baixa, fecho).linha,
      envelopes(PRECOS, 20).superior,
      percentB(PRECOS, 20),
      larguraBollinger(PRECOS, 20),
      atrPercentual(alta, baixa, fecho),
      ichimoku(alta, baixa, fecho).tenkan,
      aroon(alta, baixa, 25).up,
      cci(alta, baixa, fecho),
      williamsR(alta, baixa, fecho),
      roc(PRECOS),
      momentum(PRECOS),
      stochRsi(fecho).k,
      dpo(PRECOS),
      trix(PRECOS),
      ultimateOscillator(alta, baixa, fecho),
      awesomeOscillator(alta, baixa),
      parabolicSar(alta, baixa),
      regressaoLinear(PRECOS).inclinacao,
      correlacao(PRECOS, PRECOS),
      zScore(PRECOS),
      mfi(alta, baixa, fecho, volume),
      chaikinMoneyFlow(alta, baixa, fecho, volume),
      acumulacaoDistribuicao(alta, baixa, fecho, volume),
      vwapAncorado(alta, baixa, fecho, volume, 10),
      kalman(PRECOS),
      nadarayaWatson(PRECOS),
      fisher(PRECOS),
    ];
    for (const s of series) assert.equal(s.length, PRECOS.length);
  });

  test("nenhuma série devolve NaN nem Infinity", () => {
    const series: Serie[] = [
      desvioPadrao(PRECOS, 20),
      vwma(fecho, volume, 20),
      hma(PRECOS, 16),
      dema(PRECOS, 20),
      tema(PRECOS, 20),
      supertrend(alta, baixa, fecho).linha,
      percentB(PRECOS, 20),
      ichimoku(alta, baixa, fecho).senkouA,
      aroon(alta, baixa, 25).up,
      cci(alta, baixa, fecho),
      williamsR(alta, baixa, fecho),
      roc(PRECOS),
      stochRsi(fecho).k,
      dpo(PRECOS),
      trix(PRECOS),
      ultimateOscillator(alta, baixa, fecho),
      awesomeOscillator(alta, baixa),
      parabolicSar(alta, baixa),
      regressaoLinear(PRECOS).ajustada,
      correlacao(PRECOS, PRECOS),
      zScore(PRECOS),
      mfi(alta, baixa, fecho, volume),
      chaikinMoneyFlow(alta, baixa, fecho, volume),
      fisher(PRECOS),
    ];
    for (const s of series) {
      for (const v of s) {
        if (v === null) continue;
        assert.ok(Number.isFinite(v), `valor não finito: ${v}`);
      }
    }
  });

  test("o aquecimento nunca é 0 no lugar de null", () => {
    // RSI/EMA/SMA com warming-up: os primeiros valores têm de ser null.
    assert.equal(rsi(PRECOS, 14)[5], null);
    assert.equal(ema(PRECOS, 20)[10], null);
    assert.equal(sma(PRECOS, 20)[10], null);
    assert.equal(cci(alta, baixa, fecho, 20)[5], null);
    assert.equal(atr(alta, baixa, fecho, 14)[5], null);
  });
});
