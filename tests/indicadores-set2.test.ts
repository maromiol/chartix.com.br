/**
 * Testes da FRENTE D2 — indicadores avançados (`src/scripts/indicadores-set2.ts`).
 *
 * Executar com:
 *   E:/Tools/node/node.exe --experimental-strip-types --test tests/indicadores-set2.test.ts
 *
 * Invariantes verificadas em TODOS os testes:
 *  - o tamanho da série devolvida é igual ao tamanho da entrada;
 *  - o aquecimento é SEMPRE `null` (nunca 0 no lugar de "sem dado");
 *  - nenhum NaN/Infinity é produzido.
 *
 * ---------------------------------------------------------------------------
 * FÓRMULA VERIFICADA EM CADA CASO (resumo por indicador)
 * ---------------------------------------------------------------------------
 * 1) supertrend(alta, baixa, fecho, periodo, multiplicador)
 *    ATR[t]   = média de Wilder do TR (TR[0] = H-L; TR[t] = max(H-L, |H-C[t-1]|, |L-C[t-1]|))
 *    upRaw[t] = (H+L)/2 - mult*ATR ; dnRaw[t] = (H+L)/2 + mult*ATR
 *    up[t]    = (C[t-1] > up[t-1]) ? max(upRaw[t], up[t-1]) : upRaw[t]
 *    dn[t]    = (C[t-1] < dn[t-1]) ? min(dnRaw[t], dn[t-1]) : dnRaw[t]
 *    tendência: +1 enquanto C[t] >= up[t-1]; vira -1 quando C[t] < up[t-1];
 *               volta a +1 quando C[t] > dn[t-1].
 *    linha    = tendência +1 ? up[t] : dn[t]
 *    REFERÊNCIA: com ATR constante `a` e candles simétricos (src = C),
 *    a linha fica exatamente a*mult ABAIXO do fechamento em alta e
 *    exatamente a*mult ACIMA do fechamento em baixa.
 *
 * 2) ichimoku(alta, baixa, fecho, conversion, base, spanB, displacement)
 *    tenkan[t]  = (max H na janela de `conversion` + min L na janela) / 2
 *    kijun[t]   = idem com a janela de `base`
 *    senkouA[t] = (tenkan[t] + kijun[t]) / 2, deslocado +`displacement` barras
 *    senkouB[t] = (max H na janela de `spanB` + min L na janela) / 2, deslocado +`displacement`
 *    chikou[t]  = fecho[t + displacement] (deslocado para TRÁS)
 *
 * 3) keltner(alta, baixa, fecho, periodo, mult, tipoMedia)
 *    media = EMA|SMA(fecho, periodo) ; ATR = Wilder(periodo)
 *    superior = media + mult*ATR ; inferior = media - mult*ATR
 *
 * 4) donchian(alta, baixa, periodo)
 *    superior = max H da janela ; inferior = min L da janela ; media = (sup+inf)/2
 *
 * 5) stochRsi(fecho, rsiPeriodo, stoPeriodo, k, d)
 *    RSI de Wilder (o do motor base: 1ª barra válida no índice rsiPeriodo)
 *    estoc[t] = 100*(RSI[t] - min)/(max - min) na janela de `stoPeriodo`
 *    %K = SMA(estoc, k) ; %D = SMA(%K, d)
 *
 * 6) mfi(alta, baixa, fecho, volume, periodo)
 *    TP = (H+L+C)/3 ; fluxo = TP*volume
 *    pos = fluxo se TP sobe, neg = fluxo se TP cai (janela de `periodo` fluxos)
 *    MFI = 100 - 100/(1 + Σpos/Σneg) ; Σneg=0 => 100 ; sem fluxo nenhum => 50
 *
 * 7) williamsR(alta, baixa, fecho, periodo)
 *    %R = -100*(HH - C)/(HH - LL) ; HH = max H da janela, LL = min L da janela
 *
 * 8) cci(alta, baixa, fecho, periodo)
 *    CCI = (TP - SMA(TP)) / (0.015 * desvio médio absoluto)
 *
 * 9) roc(fecho, periodo)   = 100*(C[t] - C[t-periodo]) / C[t-periodo]
 * 10) momentum(fecho, periodo) = C[t] - C[t-periodo]
 * 11) trix(fecho, periodo) = 100*(EMA3[t]/EMA3[t-1] - 1), EMA3 = EMA∘EMA∘EMA
 * 12) awesomeOscillator(fecho, periodo, periodoLento) = SMA(periodo) - SMA(periodoLento)
 * 13) hma = WMA(2*WMA(floor(n/2)) - WMA(n), round(sqrt(n)))
 *     dema = 2*EMA1 - EMA2 ; tema = 3*EMA1 - 3*EMA2 + EMA3
 * 14) correlacaoRolling = Pearson móvel ; regressaoLinearMediaMovel = MQO na janela
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  supertrend,
  ichimoku,
  keltner,
  donchian,
  stochRsi,
  mfi,
  williamsR,
  cci,
  roc,
  momentum,
  trix,
  awesomeOscillator,
  hma,
  dema,
  tema,
  correlacaoRolling,
  regressaoLinearMediaMovel,
} from "../src/scripts/indicadores-set2.ts";
import type { Serie } from "../src/scripts/indicadores-set2.ts";

/* ------------------------------------------------------------------ */
/* helpers de teste                                                    */
/* ------------------------------------------------------------------ */

/** Candles simétricos: H = C + amplitude, L = C - amplitude (src = fecho). */
function candles(fechos: number[], amplitude = 1): {
  alta: number[];
  baixa: number[];
  fecho: number[];
} {
  return {
    alta: fechos.map((c) => c + amplitude),
    baixa: fechos.map((c) => c - amplitude),
    fecho: fechos,
  };
}

/** Sequência 0..n-1. */
function ramp(n: number, inicio = 0): number[] {
  return Array.from({ length: n }, (_, i) => inicio + i);
}

/** Afirma que o valor é numericamente igual (tolerância padrão 1e-9). */
function eq(valor: number | null | undefined, esperado: number, tol = 1e-9, msg = ""): void {
  assert.ok(valor !== null && valor !== undefined, `esperado ${esperado}, veio ${valor} ${msg}`);
  assert.ok(
    Math.abs((valor as number) - esperado) <= tol,
    `esperado ${esperado}, veio ${valor} ${msg}`,
  );
}

/** Afirma que a série não contém NaN/Infinity. */
function semNaN(serie: Serie, nome: string): void {
  for (const v of serie) {
    if (v === null) continue;
    assert.ok(Number.isFinite(v as number), `${nome} contém valor não finito: ${v}`);
  }
}

/** Afirma que as posições [0, ate) são null (aquecimento). */
function aquecimento(serie: Serie, ate: number, nome: string): void {
  for (let i = 0; i < ate && i < serie.length; i++) {
    assert.equal(serie[i], null, `${nome}[${i}] deveria ser null (aquecimento)`);
  }
}

/* ------------------------------------------------------------------ */
/* 1) Supertrend                                                        */
/* ------------------------------------------------------------------ */

describe("supertrend", () => {
  // Referência manual (período 5, mult 3, ATR constante a = 2):
  //   src = (H+L)/2 = C ; upRaw = C - 3*2 = C - 6 ; dnRaw = C + 6
  //   up[4]  = max(96-6, 90) = 90 ; dn[4] = min(96+6, 102) = 102 ; tendência = +1
  //   a banda de apoio "cola" em 90 (máx entre upRaw e up anterior) até o preço
  //   fechar abaixo dela; em i=11 (C=89 < up[10]=90) a tendência vira -1 e a linha
  //   passa a ser a banda de resistência: 89 + 6 = 95.
  const fech = Array.from({ length: 12 }, (_, i) => 100 - i);
  const c = candles(fech, 1);

  test("tamanho da série e ausência de NaN", () => {
    const r = supertrend(c.alta, c.baixa, c.fecho, 5, 3);
    assert.equal(r.linha.length, fech.length);
    assert.equal(r.direcao.length, fech.length);
    semNaN(r.linha, "linha");
    semNaN(r.direcao, "direcao");
  });

  test("aquecimento: null antes do índice periodo-1 (=4)", () => {
    const r = supertrend(c.alta, c.baixa, c.fecho, 5, 3);
    aquecimento(r.linha, 4, "linha");
    aquecimento(r.direcao, 4, "direcao");
    assert.notEqual(r.linha[4], null);
  });

  test("série constante: ATR a=2 e linha exatamente C - a*mult", () => {
    const k = candles(new Array(30).fill(100), 1);
    const r = supertrend(k.alta, k.baixa, k.fecho, 5, 3);
    for (let i = 4; i < k.fecho.length; i++) {
      eq(r.linha[i], 100 - 2 * 3, 1e-9, `linha[${i}]`);
      eq(r.direcao[i], 1, 0, `direcao[${i}]`);
    }
  });

  test("série crescente: a*mult exatamente abaixo do fechamento (limite matemático)", () => {
    const k = candles(ramp(30, 100), 1);
    const r = supertrend(k.alta, k.baixa, k.fecho, 5, 3);
    for (let i = 4; i < k.fecho.length; i++) {
      eq(r.linha[i], k.fecho[i] - 2 * 3, 1e-9, `linha[${i}]`);
      eq(r.direcao[i], 1, 0, `direcao[${i}]`);
    }
  });

  test("série decrescente: caso de referência calculado à mão (troca de lado em i=11)", () => {
    const r = supertrend(c.alta, c.baixa, c.fecho, 5, 3);
    // i = 4..10: banda de apoio colada em 90, tendência ainda +1
    for (let i = 4; i <= 10; i++) {
      eq(r.linha[i], 90, 1e-9, `linha[${i}]`);
      eq(r.direcao[i], 1, 0, `direcao[${i}]`);
    }
    // i = 11: fechamento 89 < up[10] = 90 => vira baixa; linha = banda de resistência
    eq(r.direcao[11], -1, 0, "direcao[11]");
    eq(r.linha[11], 95, 1e-9, "linha[11]"); // 89 + a*mult = 89 + 6
  });

  test("em baixa a linha fica exatamente a*mult acima do fechamento", () => {
    const r = supertrend(c.alta, c.baixa, c.fecho, 5, 3);
    eq(r.linha[11], c.fecho[11] + 2 * 3, 1e-9);
    // sequência só decrescente após a virada: a banda de resistência acompanha o preço
    const d = candles(ramp(20, 100).reverse(), 1);
    const r2 = supertrend(d.alta, d.baixa, d.fecho, 5, 3);
    const virada = r2.direcao.findIndex((v) => v === -1);
    assert.ok(virada > 0, "deveria existir virada para baixa");
    eq(r2.linha[virada], d.fecho[virada] + 2 * 3, 1e-9, `linha[${virada}]`);
  });
});

/* ------------------------------------------------------------------ */
/* 2) Ichimoku                                                          */
/* ------------------------------------------------------------------ */

describe("ichimoku", () => {
  // Base manual (conversion=3, base=5, spanB=8, displacement=2, 10 barras):
  //   H = 10..19, L = 5..14, C = 8..17
  //   tenkan[i] = (H[i] + L[i-2])/2 = 6.5 + i        (i >= 2)
  //   kijun[i]  = (H[i] + L[i-4])/2 = 5.5 + i        (i >= 4)
  //   senkouA[j] = (tenkan[j-2] + kijun[j-2])/2 = 4 + (j-2) = j + 2 (j >= 6)
  //   senkouB[j] = (H[j-2] + L[j-9])/2 = 4 + (j-2) = j + 2 (j >= 9)
  //   chikou[i] = C[i+2] = 10 + i                     (i <= 7)
  const H = ramp(10, 10);
  const L = ramp(10, 5);
  const C = ramp(10, 8);

  test("tamanho e ausência de NaN", () => {
    const r = ichimoku(H, L, C, 3, 5, 8, 2);
    for (const s of [r.tenkan, r.kijun, r.senkouA, r.senkouB, r.chikou]) {
      assert.equal(s.length, 10);
      semNaN(s, "ichimoku");
    }
  });

  test("aquecimento: tenkan a partir de conversion-1, kijun a partir de base-1", () => {
    const r = ichimoku(H, L, C, 3, 5, 8, 2);
    aquecimento(r.tenkan, 2, "tenkan");
    aquecimento(r.kijun, 4, "kijun");
    assert.notEqual(r.tenkan[2], null);
    assert.notEqual(r.kijun[4], null);
  });

  test("série constante: todos os valores = 100", () => {
    const n = 40;
    const k = new Array(n).fill(100);
    const r = ichimoku(k, k, k, 9, 26, 52, 26);
    for (let i = 8; i < n; i++) eq(r.tenkan[i], 100, 1e-9, `tenkan[${i}]`);
    for (let i = 25; i < n; i++) eq(r.kijun[i], 100, 1e-9, `kijun[${i}]`);
    for (let i = 51; i < n; i++) {
      eq(r.senkouA[i], 100, 1e-9, `senkouA[${i}]`);
      eq(r.senkouB[i], 100, 1e-9, `senkouB[${i}]`);
    }
    for (let i = 0; i < n - 26; i++) eq(r.chikou[i], 100, 1e-9, `chikou[${i}]`);
    assert.equal(r.chikou[n - 1], null);
  });

  test("caso manual: tenkan, kijun, senkou e chikou com os deslocamentos", () => {
    const r = ichimoku(H, L, C, 3, 5, 8, 2);
    for (let i = 2; i < 10; i++) eq(r.tenkan[i], 6.5 + i, 1e-9, `tenkan[${i}]`);
    for (let i = 4; i < 10; i++) eq(r.kijun[i], 5.5 + i, 1e-9, `kijun[${i}]`);
    // senkouA[j] com j = i + displacement: (6.5+i + 5.5+i)/2 = 6+i = j+4
    for (let i = 6; i < 10; i++) eq(r.senkouA[i], i + 4, 1e-9, `senkouA[${i}]`);
    // senkouB[j] = raw[i] = (H[i] + L[i-7])/2 = (10+i + i-2)/2 = 4+i = j+2
    for (let i = 9; i < 10; i++) eq(r.senkouB[i], i + 2, 1e-9, `senkouB[${i}]`);
    for (let i = 0; i <= 7; i++) eq(r.chikou[i], 10 + i, 1e-9, `chikou[${i}]`);
    assert.equal(r.chikou[8], null);
    assert.equal(r.chikou[9], null);
  });

  test("série crescente: tenkan e kijun crescem monotonicamente", () => {
    const n = 60;
    const h = ramp(n, 10);
    const l = ramp(n, 5);
    const c = ramp(n, 8);
    const r = ichimoku(h, l, c, 9, 26, 52, 26);
    for (let i = 26; i < n; i++) {
      assert.ok((r.kijun[i] as number) > (r.kijun[i - 1] as number), `kijun[${i}]`);
    }
    // janela de 9 barras terminando em 8: max H = H[8] = 18 ; min L = L[0] = 5
    eq(r.tenkan[8], (18 + 5) / 2, 1e-9, "tenkan[8]");
  });
});

/* ------------------------------------------------------------------ */
/* 3) Keltner                                                           */
/* ------------------------------------------------------------------ */

describe("keltner", () => {
  test("tamanho, aquecimento e série constante", () => {
    const k = candles(new Array(40).fill(100), 1);
    const r = keltner(k.alta, k.baixa, k.fecho, 5, 2);
    assert.equal(r.media.length, 40);
    aquecimento(r.media, 4, "media");
    aquecimento(r.superior, 4, "superior");
    aquecimento(r.inferior, 4, "inferior");
    // ATR constante = 2 (TR = max(H-L, |H-C|, |L-C|) = 2), EMA(5) de constante = 100
    for (let i = 4; i < 40; i++) {
      eq(r.media[i], 100, 1e-9, `media[${i}]`);
      eq(r.superior[i], 100 + 2 * 2, 1e-9, `superior[${i}]`);
      eq(r.inferior[i], 100 - 2 * 2, 1e-9, `inferior[${i}]`);
    }
  });

  test("tipoMedia 'sma' e 'ema' diferem em série não constante", () => {
    const k = candles(ramp(40, 100), 1);
    const ema = keltner(k.alta, k.baixa, k.fecho, 5, 2, "ema");
    const sma = keltner(k.alta, k.baixa, k.fecho, 5, 2, "sma");
    eq(sma.media[4], (100 + 101 + 102 + 103 + 104) / 5, 1e-9, "sma.media[4]");
    eq(ema.media[4], (100 + 101 + 102 + 103 + 104) / 5, 1e-9, "ema.media[4]");
    assert.notEqual(ema.media[5], sma.media[5]);
  });

  test("canais: superior - media = mult * ATR (caso manual)", () => {
    const k = candles(ramp(30, 100), 1);
    const r = keltner(k.alta, k.baixa, k.fecho, 5, 3, "sma");
    // ATR = 2 constante; media = SMA(5)
    for (let i = 4; i < 30; i++) {
      const m = (100 + i - 4 + 100 + i - 3 + 100 + i - 2 + 100 + i - 1 + 100 + i) / 5;
      eq(r.media[i], m, 1e-9, `media[${i}]`);
      eq(r.superior[i], m + 3 * 2, 1e-9, `superior[${i}]`);
      eq(r.inferior[i], m - 3 * 2, 1e-9, `inferior[${i}]`);
    }
  });

  test("série decrescente: canal inferior acompanha a queda", () => {
    const n = 30;
    const k = candles(ramp(n, 200).reverse(), 1);
    const r = keltner(k.alta, k.baixa, k.fecho, 5, 2, "ema");
    for (let i = 5; i < n; i++) {
      assert.ok((r.media[i] as number) < (r.media[i - 1] as number), `media[${i}]`);
      assert.ok((r.inferior[i] as number) < (r.inferior[i - 1] as number), `inferior[${i}]`);
    }
  });
});

/* ------------------------------------------------------------------ */
/* 4) Donchian                                                          */
/* ------------------------------------------------------------------ */

describe("donchian", () => {
  test("tamanho, aquecimento e série constante", () => {
    const n = 30;
    const k = new Array(n).fill(100);
    const r = donchian(k, k, 10);
    assert.equal(r.superior.length, n);
    aquecimento(r.superior, 9, "superior");
    aquecimento(r.inferior, 9, "inferior");
    aquecimento(r.media, 9, "media");
    for (let i = 9; i < n; i++) {
      eq(r.superior[i], 100, 1e-9, `superior[${i}]`);
      eq(r.inferior[i], 100, 1e-9, `inferior[${i}]`);
      eq(r.media[i], 100, 1e-9, `media[${i}]`);
    }
  });

  test("caso manual: janela de 3 barras", () => {
    const h = [10, 14, 12, 20, 18];
    const l = [5, 8, 6, 15, 11];
    const r = donchian(h, l, 3);
    // i=2: max(10,14,12)=14 ; min(5,8,6)=5 ; media=9.5
    eq(r.superior[2], 14, 1e-9, "superior[2]");
    eq(r.inferior[2], 5, 1e-9, "inferior[2]");
    eq(r.media[2], 9.5, 1e-9, "media[2]");
    // i=3: max(14,12,20)=20 ; min(8,6,15)=6 ; media=13
    eq(r.superior[3], 20, 1e-9, "superior[3]");
    eq(r.inferior[3], 6, 1e-9, "inferior[3]");
    eq(r.media[3], 13, 1e-9, "media[3]");
  });

  test("série crescente: superior = máxima da janela (limite matemático)", () => {
    const n = 40;
    const h = ramp(n, 100);
    const l = ramp(n, 90);
    const r = donchian(h, l, 5);
    for (let i = 4; i < n; i++) {
      eq(r.superior[i], 100 + i, 1e-9, `superior[${i}]`);
      eq(r.inferior[i], 90 + i - 4, 1e-9, `inferior[${i}]`);
    }
  });

  test("série decrescente: inferior = mínima da janela", () => {
    const n = 40;
    const h = ramp(n, 200).reverse();
    const l = ramp(n, 190).reverse();
    const r = donchian(h, l, 5);
    // série decrescente: l = ramp(40,190).reverse() => l[i] = 190 + (n-1-i);
    // o mínimo da janela (que termina em i) é a ÚLTIMA barra, l[i]
    for (let i = 4; i < n; i++) {
      eq(r.inferior[i], 190 + (n - 1 - i), 1e-9, `inferior[${i}]`);
    }
  });
});

/* ------------------------------------------------------------------ */
/* 5) Stochastic RSI                                                     */
/* ------------------------------------------------------------------ */

describe("stochRsi", () => {
  // Caso manual: fechos [10, 11, 12, 11, 10, 11, 12], rsiPeriodo=2, stoPeriodo=3, k=2, d=2
  //   RSI[2] = 100 (só ganhos) ; RSI[3] = 50 ; RSI[4] = 25 ; RSI[5] = 62.5 ; RSI[6] = 81.25
  //   estoc[4] = 0 (é o mínimo) ; estoc[5] = 100 ; estoc[6] = 100
  //   %K[5] = (0 + 100)/2 = 50 ; %K[6] = (100 + 100)/2 = 100 ; %D[6] = (50 + 100)/2 = 75
  const fechos = [10, 11, 12, 11, 10, 11, 12];

  test("tamanho e ausência de NaN", () => {
    const r = stochRsi(fechos, 2, 3, 2, 2);
    assert.equal(r.k.length, fechos.length);
    assert.equal(r.d.length, fechos.length);
    semNaN(r.k, "k");
    semNaN(r.d, "d");
  });

  test("aquecimento: %K começa em rsiPeriodo+stoPeriodo-1+k-1 (=5) e %D em 6", () => {
    const r = stochRsi(fechos, 2, 3, 2, 2);
    aquecimento(r.k, 5, "k");
    aquecimento(r.d, 6, "d");
    assert.notEqual(r.k[5], null);
    assert.notEqual(r.d[6], null);
  });

  test("caso manual: %K e %D calculados à mão", () => {
    const r = stochRsi(fechos, 2, 3, 2, 2);
    eq(r.k[5], 50, 1e-9, "k[5]");
    eq(r.k[6], 100, 1e-9, "k[6]");
    eq(r.d[6], 75, 1e-9, "d[6]");
  });

  test("série constante: RSI = 100 constante => estocástico degenerado = 50", () => {
    const k = new Array(60).fill(100);
    const r = stochRsi(k, 14, 14, 3, 3);
    // 1ª barra válida do %K: rsiPeriodo(14) + stoPeriodo(14) - 1 + k(3) - 1 = 29
    // 1ª barra válida do %D: 29 + d(3) - 1 = 31
    aquecimento(r.k, 29, "k");
    aquecimento(r.d, 31, "d");
    for (let i = 29; i < k.length; i++) eq(r.k[i], 50, 1e-9, `k[${i}]`);
    for (let i = 31; i < k.length; i++) eq(r.d[i], 50, 1e-9, `d[${i}]`);
  });

  test("série crescente: RSI = 100 => %K e %D = 50 (limite matemático)", () => {
    const k = ramp(60, 100);
    const r = stochRsi(k, 14, 14, 3, 3);
    for (let i = 29; i < k.length; i++) eq(r.k[i], 50, 1e-9, `k[${i}]`);
    for (let i = 31; i < k.length; i++) eq(r.d[i], 50, 1e-9, `d[${i}]`);
  });
});

/* ------------------------------------------------------------------ */
/* 6) MFI                                                               */
/* ------------------------------------------------------------------ */

describe("mfi", () => {
  // Caso manual: H = L = C = [10,11,12,11,10], volume 100, periodo 2
  //   TP = C ; pos[1]=1100, pos[2]=1200 ; neg[3]=1100, neg[4]=1000
  //   i=2: janela pos=2300, neg=0   => MFI = 100
  //   i=3: janela pos=1200, neg=1100 => 100 - 100/(1 + 1200/1100) = 52.173913...
  //   i=4: janela pos=0, neg=2100    => MFI = 0
  const C = [10, 11, 12, 11, 10];
  const V = [100, 100, 100, 100, 100];

  test("tamanho, aquecimento e ausência de NaN", () => {
    const r = mfi(C, C, C, V, 2);
    assert.equal(r.length, 5);
    aquecimento(r, 2, "mfi");
    semNaN(r, "mfi");
  });

  test("caso manual: MFI calculado à mão", () => {
    const r = mfi(C, C, C, V, 2);
    eq(r[2], 100, 1e-9, "mfi[2]");
    eq(r[3], 100 - 100 / (1 + 1200 / 1100), 1e-9, "mfi[3]");
    eq(r[4], 0, 1e-9, "mfi[4]");
  });

  test("série constante: sem fluxo direcional => 50 (neutro)", () => {
    const n = 40;
    const k = new Array(n).fill(100);
    const v = new Array(n).fill(500);
    const r = mfi(k, k, k, v, 14);
    aquecimento(r, 14, "mfi");
    for (let i = 14; i < n; i++) eq(r[i], 50, 1e-9, `mfi[${i}]`);
  });

  test("série crescente: só fluxo positivo => MFI = 100 (limite matemático)", () => {
    const n = 40;
    const k = ramp(n, 100);
    const v = new Array(n).fill(10);
    const r = mfi(k, k, k, v, 14);
    for (let i = 14; i < n; i++) eq(r[i], 100, 1e-9, `mfi[${i}]`);
  });

  test("série decrescente: só fluxo negativo => MFI = 0", () => {
    const n = 40;
    const k = ramp(n, 200).reverse();
    const v = new Array(n).fill(10);
    const r = mfi(k, k, k, v, 14);
    for (let i = 14; i < n; i++) eq(r[i], 0, 1e-9, `mfi[${i}]`);
  });
});

/* ------------------------------------------------------------------ */
/* 7) Williams %R                                                       */
/* ------------------------------------------------------------------ */

describe("williamsR", () => {
  test("tamanho, aquecimento e série constante (sem faixa => -50)", () => {
    const n = 30;
    const k = new Array(n).fill(100);
    const r = williamsR(k, k, k, 14);
    assert.equal(r.length, n);
    aquecimento(r, 13, "williamsR");
    for (let i = 13; i < n; i++) eq(r[i], -50, 1e-9, `williamsR[${i}]`);
  });

  test("caso manual: janela de 3 barras", () => {
    const h = [10, 14, 12, 20];
    const l = [5, 8, 6, 15];
    const c = [7, 13, 9, 19];
    const r = williamsR(h, l, c, 3);
    // i=2: HH=14, LL=5, C=9  => -100*(14-9)/(14-5) = -55.555...
    eq(r[2], (-100 * (14 - 9)) / (14 - 5), 1e-9, "williamsR[2]");
    // i=3: HH=20, LL=6, C=19 => -100*(20-19)/(20-6) = -7.142857...
    eq(r[3], (-100 * (20 - 19)) / (20 - 6), 1e-9, "williamsR[3]");
  });

  test("fecho na máxima da janela => 0 (limite superior)", () => {
    // série CRESCENTE: o máximo da janela é a última barra, então fechar nela
    // significa C == HH => %R = 0
    const n = 30;
    const h = ramp(n, 110);
    const l = ramp(n, 90);
    const c = h.slice(); // fechamento = H[i] = máxima da janela
    const r = williamsR(h, l, c, 14);
    for (let i = 13; i < n; i++) eq(r[i], 0, 1e-9, `williamsR[${i}]`);
  });

  test("fecho na mínima da janela => -100 (limite inferior)", () => {
    // série DECRESCENTE: o mínimo da janela é a última barra, então fechar nela
    // significa C == LL => %R = -100*(HH-LL)/(HH-LL) = -100
    const n = 30;
    const h = ramp(n, 200).reverse();
    const l = ramp(n, 190).reverse();
    const c = l.slice(); // fechamento = L[i] = mínima da janela
    const r = williamsR(h, l, c, 14);
    for (let i = 13; i < n; i++) eq(r[i], -100, 1e-9, `williamsR[${i}]`);
  });
});

/* ------------------------------------------------------------------ */
/* 8) CCI                                                               */
/* ------------------------------------------------------------------ */

describe("cci", () => {
  test("tamanho, aquecimento e série constante => CCI = 0", () => {
    const n = 40;
    const k = new Array(n).fill(100);
    const r = cci(k, k, k, 20);
    assert.equal(r.length, n);
    aquecimento(r, 19, "cci");
    for (let i = 19; i < n; i++) eq(r[i], 0, 1e-9, `cci[${i}]`);
  });

  test("caso manual: rampa linear de passo 1 => CCI = 100", () => {
    const c = [1, 2, 3, 4, 5];
    const r = cci(c, c, c, 3);
    // i=2: SMA = 2 ; desvio médio = (1+0+1)/3 = 2/3 ; CCI = (3-2)/(0.015*2/3) = 100
    eq(r[2], 100, 1e-9, "cci[2]");
    eq(r[3], 100, 1e-9, "cci[3]");
    eq(r[4], 100, 1e-9, "cci[4]");
  });

  test("série crescente: CCI positivo; decrescente: CCI negativo", () => {
    const n = 40;
    const up = ramp(n, 100);
    const down = ramp(n, 200).reverse();
    const rUp = cci(up, up, up, 20);
    const rDown = cci(down, down, down, 20);
    for (let i = 19; i < n; i++) {
      assert.ok((rUp[i] as number) > 0, `cci up[${i}]`);
      assert.ok((rDown[i] as number) < 0, `cci down[${i}]`);
    }
  });

  test("caso manual com faixa: TP = (H+L+C)/3 entra no cálculo", () => {
    const h = [10, 20];
    const l = [0, 10];
    const c = [5, 15];
    const r = cci(h, l, c, 2);
    // TP = [5, 15] ; SMA = 10 ; desvio = (5+5)/2 = 5 ; CCI = (15-10)/(0.015*5) = 66.666...
    eq(r[1], (15 - 10) / (0.015 * 5), 1e-9, "cci[1]");
  });
});

/* ------------------------------------------------------------------ */
/* 9) ROC                                                               */
/* ------------------------------------------------------------------ */

describe("roc", () => {
  test("tamanho, aquecimento e série constante => 0", () => {
    const n = 30;
    const k = new Array(n).fill(100);
    const r = roc(k, 9);
    assert.equal(r.length, n);
    aquecimento(r, 9, "roc");
    for (let i = 9; i < n; i++) eq(r[i], 0, 1e-9, `roc[${i}]`);
  });

  test("caso manual: ROC[2] = 100*(12-10)/10 = 20%", () => {
    const c = [10, 11, 12, 13, 14];
    const r = roc(c, 2);
    eq(r[2], 20, 1e-9, "roc[2]");
    eq(r[3], (100 * (13 - 11)) / 11, 1e-9, "roc[3]");
    eq(r[4], (100 * (14 - 12)) / 12, 1e-9, "roc[4]");
  });

  test("série crescente: ROC positivo e decrescente de forma consistente", () => {
    const n = 30;
    const c = ramp(n, 100);
    const r = roc(c, 9);
    for (let i = 9; i < n; i++) {
      assert.ok((r[i] as number) > 0, `roc[${i}]`);
      eq(r[i], (100 * 9) / c[i - 9], 1e-9, `roc[${i}]`);
    }
  });

  test("série decrescente: ROC negativo", () => {
    const n = 30;
    const c = ramp(n, 200).reverse();
    const r = roc(c, 9);
    for (let i = 9; i < n; i++) assert.ok((r[i] as number) < 0, `roc[${i}]`);
  });
});

/* ------------------------------------------------------------------ */
/* 10) Momentum                                                          */
/* ------------------------------------------------------------------ */

describe("momentum", () => {
  test("tamanho, aquecimento e série constante => 0", () => {
    const n = 30;
    const k = new Array(n).fill(100);
    const r = momentum(k, 10);
    assert.equal(r.length, n);
    aquecimento(r, 10, "momentum");
    for (let i = 10; i < n; i++) eq(r[i], 0, 1e-9, `momentum[${i}]`);
  });

  test("caso manual: MOM = C[t] - C[t-periodo]", () => {
    const c = [10, 11, 12, 13, 14];
    const r = momentum(c, 2);
    eq(r[2], 2, 1e-9, "momentum[2]");
    eq(r[3], 2, 1e-9, "momentum[3]");
    eq(r[4], 2, 1e-9, "momentum[4]");
  });

  test("série crescente: momento constante = passo * periodo", () => {
    const n = 30;
    const c = ramp(n, 100);
    const r = momentum(c, 10);
    for (let i = 10; i < n; i++) eq(r[i], 10, 1e-9, `momentum[${i}]`);
  });

  test("série decrescente: momento negativo", () => {
    const n = 30;
    const c = ramp(n, 200).reverse();
    const r = momentum(c, 10);
    for (let i = 10; i < n; i++) eq(r[i], -10, 1e-9, `momentum[${i}]`);
  });
});

/* ------------------------------------------------------------------ */
/* 11) TRIX                                                             */
/* ------------------------------------------------------------------ */

describe("trix", () => {
  // Caso manual: fechos [10,12,14,16,18], periodo 2
  //   EMA1: semente (10+12)/2 = 11 ; k = 2/3 => 13, 15, 17
  //   EMA2: semente (11+13)/2 = 12 (índice 2) => 14 (índice 3), 16 (índice 4)
  //   EMA3: semente (12+14)/2 = 13 (índice 3) => 15 (índice 4)
  //   TRIX[4] = 100*(15/13 - 1) = 200/13 = 15.3846...
  const c = [10, 12, 14, 16, 18];

  test("tamanho, aquecimento e ausência de NaN", () => {
    const r = trix(c, 2);
    assert.equal(r.length, 5);
    aquecimento(r, 4, "trix");
    semNaN(r, "trix");
  });

  test("caso manual: TRIX = 100*(EMA3[t]/EMA3[t-1] - 1)", () => {
    const r = trix(c, 2);
    eq(r[4], (100 * (15 - 13)) / 13, 1e-9, "trix[4]");
  });

  test("série constante => 0 (EMA3 constante => razão 1)", () => {
    const k = new Array(80).fill(100);
    const r = trix(k, 15);
    // aquecimento até 3*periodo-2 = 43
    aquecimento(r, 43, "trix");
    for (let i = 43; i < k.length; i++) eq(r[i], 0, 1e-9, `trix[${i}]`);
  });

  test("série crescente: TRIX positivo", () => {
    const n = 60;
    const k = ramp(n, 100);
    const r = trix(k, 15);
    for (let i = 43; i < n; i++) assert.ok((r[i] as number) > 0, `trix[${i}]`);
  });

  test("série decrescente: TRIX negativo", () => {
    const n = 60;
    const k = ramp(n, 300).reverse();
    const r = trix(k, 15);
    for (let i = 43; i < n; i++) assert.ok((r[i] as number) < 0, `trix[${i}]`);
  });
});

/* ------------------------------------------------------------------ */
/* 12) Awesome Oscillator                                               */
/* ------------------------------------------------------------------ */

describe("awesomeOscillator", () => {
  test("tamanho, aquecimento e série constante => 0", () => {
    const n = 60;
    const k = new Array(n).fill(100);
    const r = awesomeOscillator(k, 5, 34);
    assert.equal(r.length, n);
    aquecimento(r, 33, "ao");
    for (let i = 33; i < n; i++) eq(r[i], 0, 1e-9, `ao[${i}]`);
  });

  test("caso manual: SMA(3) - SMA(6) numa rampa de passo 1", () => {
    const c = ramp(20, 1);
    const r = awesomeOscillator(c, 3, 6);
    // SMA3 no índice i = i ; SMA6 no índice i = i - 1.5 => AO = 1.5
    for (let i = 5; i < 20; i++) eq(r[i], 1.5, 1e-9, `ao[${i}]`);
  });

  test("série crescente: AO positivo e constante = (lento-rapido)/2", () => {
    const n = 80;
    const c = ramp(n, 1);
    const r = awesomeOscillator(c, 5, 34);
    aquecimento(r, 33, "ao");
    for (let i = 33; i < n; i++) eq(r[i], (34 - 5) / 2, 1e-9, `ao[${i}]`);
  });

  test("série decrescente: AO negativo", () => {
    const n = 80;
    const c = ramp(n, 200).reverse();
    const r = awesomeOscillator(c, 5, 34);
    for (let i = 33; i < n; i++) eq(r[i], -(34 - 5) / 2, 1e-9, `ao[${i}]`);
  });
});

/* ------------------------------------------------------------------ */
/* 13) HMA / DEMA / TEMA                                                 */
/* ------------------------------------------------------------------ */

describe("hma", () => {
  // Caso manual: rampa 1..8, periodo 4 => meio = 2, final = round(sqrt(4)) = 2
  //   WMA2[i] = (2*x[i] + x[i-1])/3 ; WMA4[i] = (4*x[i]+3*x[i-1]+2*x[i-2]+x[i-3])/10
  //   dif = 2*WMA2 - WMA4 ; HMA = WMA2(dif) => para rampa, HMA[i] = x[i] (i >= 4)
  const c = ramp(8, 1);

  test("tamanho, aquecimento e ausência de NaN", () => {
    const r = hma(c, 4);
    assert.equal(r.length, 8);
    aquecimento(r, 4, "hma");
    semNaN(r, "hma");
  });

  test("série constante: HMA reproduz o valor constante", () => {
    const n = 60;
    const k = new Array(n).fill(100);
    const r = hma(k, 16);
    // aquecimento: n-1 + round(sqrt(16)) - 1 = 15 + 4 - 1 = 18
    aquecimento(r, 18, "hma");
    for (let i = 18; i < n; i++) eq(r[i], 100, 1e-9, `hma[${i}]`);
  });

  test("caso manual: HMA de uma rampa linear reproduz a rampa", () => {
    const r = hma(c, 4);
    for (let i = 4; i < 8; i++) eq(r[i], c[i], 1e-9, `hma[${i}]`);
  });

  test("rampa com passo 2: HMA acompanha o valor da rampa", () => {
    const k = ramp(20, 1).map((v) => v * 2);
    const r = hma(k, 4);
    for (let i = 4; i < 20; i++) eq(r[i], k[i], 1e-9, `hma[${i}]`);
  });
});

describe("dema", () => {
  // Caso manual: fechos [10,12,14,16,18], periodo 2
  //   EMA1: 11 (idx1), 13, 15, 17 ; EMA2: 12 (idx2), 14, 16
  //   DEMA[2] = 2*13-12 = 14 ; DEMA[3] = 2*15-14 = 16 ; DEMA[4] = 2*17-16 = 18
  const c = [10, 12, 14, 16, 18];

  test("tamanho, aquecimento e ausência de NaN", () => {
    const r = dema(c, 2);
    assert.equal(r.length, 5);
    aquecimento(r, 2, "dema");
    semNaN(r, "dema");
  });

  test("caso manual: DEMA = 2*EMA1 - EMA2", () => {
    const r = dema(c, 2);
    eq(r[2], 14, 1e-9, "dema[2]");
    eq(r[3], 16, 1e-9, "dema[3]");
    eq(r[4], 18, 1e-9, "dema[4]");
  });

  test("série constante: DEMA reproduz o valor constante", () => {
    const n = 60;
    const k = new Array(n).fill(100);
    const r = dema(k, 20);
    aquecimento(r, 38, "dema");
    for (let i = 38; i < n; i++) eq(r[i], 100, 1e-9, `dema[${i}]`);
  });

  test("rampa linear: DEMA reproduz a rampa (DEMA não tem atraso em tendência)", () => {
    const k = ramp(30, 10);
    const r = dema(k, 5);
    for (let i = 8; i < 30; i++) eq(r[i], k[i], 1e-9, `dema[${i}]`);
  });
});

describe("tema", () => {
  // Caso manual: fechos [10,12,14,16,18], periodo 2
  //   EMA1: 11, 13, 15, 17 ; EMA2: 12 (idx2), 14 (idx3), 16 (idx4)
  //   EMA3: 13 (idx3), 15 (idx4)
  //   TEMA[3] = 3*15 - 3*14 + 13 = 16 ; TEMA[4] = 3*17 - 3*16 + 15 = 18
  const c = [10, 12, 14, 16, 18];

  test("tamanho, aquecimento e ausência de NaN", () => {
    const r = tema(c, 2);
    assert.equal(r.length, 5);
    aquecimento(r, 3, "tema");
    semNaN(r, "tema");
  });

  test("caso manual: TEMA = 3*EMA1 - 3*EMA2 + EMA3", () => {
    const r = tema(c, 2);
    eq(r[3], 16, 1e-9, "tema[3]");
    eq(r[4], 18, 1e-9, "tema[4]");
  });

  test("série constante: TEMA reproduz o valor constante", () => {
    const n = 80;
    const k = new Array(n).fill(100);
    const r = tema(k, 20);
    aquecimento(r, 57, "tema");
    for (let i = 57; i < n; i++) eq(r[i], 100, 1e-9, `tema[${i}]`);
  });

  test("rampa linear: TEMA reproduz a rampa", () => {
    const k = ramp(30, 10);
    const r = tema(k, 5);
    for (let i = 12; i < 30; i++) eq(r[i], k[i], 1e-9, `tema[${i}]`);
  });
});

/* ------------------------------------------------------------------ */
/* 14) Correlação e Regressão                                            */
/* ------------------------------------------------------------------ */

describe("correlacaoRolling", () => {
  test("tamanho, aquecimento e ausência de NaN", () => {
    const a = ramp(30, 1);
    const b = ramp(30, 100);
    const r = correlacaoRolling(a, b, 10);
    assert.equal(r.length, 30);
    aquecimento(r, 9, "correlacao");
    semNaN(r, "correlacao");
  });

  test("séries idênticas => correlação 1 (limite matemático)", () => {
    const a = ramp(30, 1);
    const r = correlacaoRolling(a, a, 10);
    for (let i = 9; i < 30; i++) eq(r[i], 1, 1e-9, `correlacao[${i}]`);
  });

  test("séries inversamente proporcionais => correlação -1", () => {
    const a = ramp(30, 1);
    const b = a.map((v) => -v);
    const r = correlacaoRolling(a, b, 10);
    for (let i = 9; i < 30; i++) eq(r[i], -1, 1e-9, `correlacao[${i}]`);
  });

  test("caso manual: Pearson da janela [1,2,3,4,5] x [2,4,6,8,10] = 1", () => {
    const a = [1, 2, 3, 4, 5];
    const b = [2, 4, 6, 8, 10];
    const r = correlacaoRolling(a, b, 5);
    eq(r[4], 1, 1e-9, "correlacao[4]");
  });

  test("série sem variância => correlação indefinida (null)", () => {
    const a = new Array(20).fill(5);
    const b = ramp(20, 1);
    const r = correlacaoRolling(a, b, 5);
    for (let i = 4; i < 20; i++) assert.equal(r[i], null, `correlacao[${i}]`);
  });
});

describe("regressaoLinearMediaMovel", () => {
  test("tamanho, aquecimento e ausência de NaN", () => {
    const v = ramp(30, 1);
    const r = regressaoLinearMediaMovel(v, 10);
    assert.equal(r.inclinacao.length, 30);
    assert.equal(r.intercepto.length, 30);
    assert.equal(r.r2.length, 30);
    assert.equal(r.ajustada.length, 30);
    aquecimento(r.inclinacao, 9, "inclinacao");
    semNaN(r.ajustada, "ajustada");
  });

  test("caso manual: reta y = 2x + 3 => inclinação 2, R² = 1, ajustada = y(t)", () => {
    const v = Array.from({ length: 20 }, (_, i) => 2 * i + 3);
    const r = regressaoLinearMediaMovel(v, 10);
    for (let i = 9; i < 20; i++) {
      eq(r.inclinacao[i], 2, 1e-9, `inclinacao[${i}]`);
      eq(r.r2[i], 1, 1e-9, `r2[${i}]`);
      eq(r.ajustada[i], v[i], 1e-9, `ajustada[${i}]`);
    }
  });

  test("série constante: inclinação 0, R² = 1, ajustada = constante", () => {
    const n = 30;
    const v = new Array(n).fill(77);
    const r = regressaoLinearMediaMovel(v, 10);
    aquecimento(r.inclinacao, 9, "inclinacao");
    for (let i = 9; i < n; i++) {
      eq(r.inclinacao[i], 0, 1e-9, `inclinacao[${i}]`);
      eq(r.r2[i], 1, 1e-9, `r2[${i}]`);
      eq(r.ajustada[i], 77, 1e-9, `ajustada[${i}]`);
    }
  });

  test("série decrescente: inclinação negativa", () => {
    const n = 30;
    const v = ramp(n, 100).reverse();
    const r = regressaoLinearMediaMovel(v, 10);
    for (let i = 9; i < n; i++) {
      assert.ok((r.inclinacao[i] as number) < 0, `inclinacao[${i}]`);
      assert.ok((r.r2[i] as number) > 0.99, `r2[${i}]`);
    }
  });

  test("intercepto referencia o início da janela", () => {
    const v = Array.from({ length: 20 }, (_, i) => 2 * i + 3);
    const r = regressaoLinearMediaMovel(v, 10);
    for (let i = 9; i < 20; i++) {
      eq(r.intercepto[i], v[i - 9], 1e-9, `intercepto[${i}]`);
    }
  });
});
