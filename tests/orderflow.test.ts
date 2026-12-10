/**
 * Testes do módulo de order flow e perfil de volume
 * (`src/scripts/orderflow.ts`).
 *
 * Executar com:
 *   E:/Tools/node/node.exe --experimental-strip-types --test tests/orderflow.test.ts
 *
 * IMPORTANTE — os trades usados aqui são DADOS SINTÉTICOS DE TESTE
 * (construídos à mão para conferir as contas), NÃO dados de mercado e NÃO
 * capturas da API da Binance. As velas também são sintéticas.
 *
 * Invariantes verificadas:
 *  - o volume do perfil soma exatamente o volume das velas consideradas;
 *  - o POC é a faixa de maior volume;
 *  - nada é inventado: sem campo de agressor, a função devolve dados
 *    ausentes + motivo, jamais um número estimado.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import type { Candle } from "../src/scripts/market.ts";

import {
  volumeProfile,
  fixedRangeVolumeProfile,
  deltaDeVela,
  cumulativeDelta,
  deltaPorFaixaDePreco,
  footprintDeVela,
  imbalance,
  heatmapDeLiquidez,
  normalizarTrade,
} from "../src/scripts/orderflow.ts";
import type { FaixaDelta, PerfilDelta } from "../src/scripts/orderflow.ts";

/* ------------------------------------------------------------------ *
 * Dados SINTÉTICOS DE TESTE (não são dados de mercado)
 * ------------------------------------------------------------------ */

/** vela sintética de teste */
function vela(
  time: number,
  open: number,
  high: number,
  low: number,
  close: number,
  volume: number,
): Candle {
  return { time: time as Candle["time"], open, high, low, close, volume };
}

/**
 * Velas sintéticas de teste: quatro faixas de 5 em 5 cobrindo 100..120.
 *  A: [100,102] volume 10  -> faixa [100,105)
 *  B: [106,108] volume 20  -> faixa [105,110)
 *  C: [116,120] volume 40  -> faixa [115,120]
 */
const VELAS_SINTETICAS: Candle[] = [
  vela(1700000000, 100, 102, 100, 101, 10),
  vela(1700003600, 106, 108, 106, 107, 20),
  vela(1700007200, 118, 120, 116, 119, 40),
];

/** trades sintéticos de teste (formato Binance aggTrades: p, q, m) */
const TRADES_SINTETICOS = [
  { p: 100, q: 10, m: 1 },
  { p: 104, q: 5, m: -2 },
  { p: 106, q: 8, m: 1 },
  { p: 110, q: 3, m: -2 },
];

const TOLERANCIA = 1e-9;

/* ------------------------------------------------------------------ *
 * 1) volumeProfile
 * ------------------------------------------------------------------ */

describe("volumeProfile", () => {
  test("soma das faixas = soma dos volumes das velas (invariante)", () => {
    const perfil = volumeProfile(VELAS_SINTETICAS, 4);
    const somaVolumes = VELAS_SINTETICAS.reduce((a, v) => a + v.volume, 0);
    const somaFaixas = perfil.faixas.reduce((a, f) => a + f.volume, 0);
    assert.equal(perfil.faixas.length, 4);
    assert.ok(Math.abs(somaFaixas - somaVolumes) < TOLERANCIA);
    assert.ok(Math.abs(perfil.volumeTotal - somaVolumes) < TOLERANCIA);
  });

  test("POC é a faixa de maior volume", () => {
    const perfil = volumeProfile(VELAS_SINTETICAS, 4);
    const poc = perfil.pontoDeControle;
    assert.ok(poc !== null);
    const maior = Math.max(...perfil.faixas.map((f) => f.volume));
    assert.ok(Math.abs(poc.volume - maior) < TOLERANCIA);
    // a vela de volume 40 vive em [115,120] -> última faixa
    assert.ok(Math.abs(poc.precoMin - 115) < TOLERANCIA);
    assert.ok(Math.abs(poc.precoMax - 120) < TOLERANCIA);
    assert.ok(Math.abs(poc.volume - 40) < TOLERANCIA);
  });

  test("volume por faixa: cada vela cheia cai na sua faixa", () => {
    const perfil = volumeProfile(VELAS_SINTETICAS, 4);
    assert.ok(Math.abs(perfil.faixas[0]!.volume - 10) < TOLERANCIA);
    assert.ok(Math.abs(perfil.faixas[1]!.volume - 20) < TOLERANCIA);
    assert.ok(Math.abs(perfil.faixas[2]!.volume - 0) < TOLERANCIA);
    assert.ok(Math.abs(perfil.faixas[3]!.volume - 40) < TOLERANCIA);
  });

  test("faixas são contíguas e cobrir o range das velas", () => {
    const perfil = volumeProfile(VELAS_SINTETICAS, 4);
    assert.ok(Math.abs(perfil.faixas[0]!.precoMin - 100) < TOLERANCIA);
    assert.ok(Math.abs(perfil.faixas[3]!.precoMax - 120) < TOLERANCIA);
    for (let i = 1; i < perfil.faixas.length; i++) {
      assert.ok(Math.abs(perfil.faixas[i]!.precoMin - perfil.faixas[i - 1]!.precoMax) < TOLERANCIA);
    }
    // central é o ponto médio
    for (const f of perfil.faixas) {
      assert.ok(Math.abs(f.central - (f.precoMin + f.precoMax) / 2) < TOLERANCIA);
    }
  });

  test("entrada vazia devolve estrutura vazia, sem NaN", () => {
    const perfil = volumeProfile([], 10);
    assert.equal(perfil.faixas.length, 0);
    assert.deepEqual([...perfil.faixas], []);
    assert.equal(perfil.pontoDeControle, null);
    assert.equal(perfil.volumeTotal, 0);
  });

  test("numeroNiveis inválido é rejeitado", () => {
    assert.throws(() => volumeProfile(VELAS_SINTETICAS, 0), RangeError);
    assert.throws(() => volumeProfile(VELAS_SINTETICAS, 2.5), RangeError);
  });
});

/* ------------------------------------------------------------------ *
 * 2) fixedRangeVolumeProfile
 * ------------------------------------------------------------------ */

describe("fixedRangeVolumeProfile", () => {
  test("velas parcialmente fora da faixa são excluídas", () => {
    // faixa [105,110]: só a vela B ([106,108]) cabe inteira
    const perfil = fixedRangeVolumeProfile(VELAS_SINTETICAS, 105, 110, 2);
    assert.equal(perfil.faixas.length, 2);
    const soma = perfil.faixas.reduce((a, f) => a + f.volume, 0);
    assert.ok(Math.abs(soma - 20) < TOLERANCIA);
    assert.ok(Math.abs(perfil.volumeTotal - 20) < TOLERANCIA);
  });

  test("faixa fixa define os limites das faixas", () => {
    const perfil = fixedRangeVolumeProfile(VELAS_SINTETICAS, 105, 110, 2);
    assert.ok(Math.abs(perfil.faixas[0]!.precoMin - 105) < TOLERANCIA);
    assert.ok(Math.abs(perfil.faixas[0]!.precoMax - 107.5) < TOLERANCIA);
    assert.ok(Math.abs(perfil.faixas[1]!.precoMin - 107.5) < TOLERANCIA);
    assert.ok(Math.abs(perfil.faixas[1]!.precoMax - 110) < TOLERANCIA);
  });

  test("caso vazio devolve estrutura vazia sem NaN", () => {
    const perfil = fixedRangeVolumeProfile(VELAS_SINTETICAS, 500, 600, 4);
    assert.equal(perfil.faixas.length, 0);
    assert.deepEqual([...perfil.faixas], []);
    assert.equal(perfil.pontoDeControle, null);
    assert.equal(perfil.volumeTotal, 0);
    for (const f of perfil.faixas) {
      assert.ok(Number.isFinite(f.central));
      assert.ok(Number.isFinite(f.volume));
    }
  });

  test("faixa invertida não produz NaN", () => {
    const perfil = fixedRangeVolumeProfile(VELAS_SINTETICAS, 600, 500, 4);
    assert.equal(perfil.faixas.length, 0);
    assert.deepEqual([...perfil.faixas], []);
    assert.equal(perfil.pontoDeControle, null);
  });
});

/* ------------------------------------------------------------------ *
 * 3) e 4) deltaDeVela / cumulativeDelta
 * ------------------------------------------------------------------ */

describe("deltaDeVela", () => {
  test("delta aproximado = (fechamento - abertura) * volume", () => {
    const v = vela(1700000000, 100, 110, 95, 105, 8);
    const d = deltaDeVela(v);
    assert.ok(Math.abs(d.delta - (105 - 100) * 8) < TOLERANCIA);
    assert.equal(d.sinal, 1);
    assert.equal(d.metodo, "aproximado-por-vela");
    assert.ok(d.aviso.includes("APROXIMAÇÃO"));
  });

  test("vela de queda tem sinal negativo", () => {
    const d = deltaDeVela(vela(1700000000, 100, 101, 90, 95, 4));
    assert.ok(Math.abs(d.delta - (95 - 100) * 4) < TOLERANCIA);
    assert.equal(d.sinal, -1);
  });

  test("vela neutra tem sinal zero", () => {
    const d = deltaDeVela(vela(1700000000, 100, 105, 95, 100, 4));
    assert.ok(Math.abs(d.delta) < TOLERANCIA);
    assert.equal(d.sinal, 0);
  });
});

describe("cumulativeDelta", () => {
  test("soma acumulada confere com a soma manual", () => {
    const velas = [
      vela(1700000000, 100, 110, 95, 105, 8),
      vela(1700003600, 105, 115, 100, 110, 3),
      vela(1700007200, 110, 112, 90, 92, 5),
    ];
    const manual = velas.reduce((a, v) => a + (v.close - v.open) * v.volume, 0);
    const cvd = cumulativeDelta(velas);
    assert.ok(Math.abs(cvd.acumuladoFinal - manual) < TOLERANCIA);
    assert.equal(cvd.pontos.length, velas.length);

    let acumulado = 0;
    for (const ponto of cvd.pontos) {
      acumulado += ponto.delta;
      assert.ok(Math.abs(ponto.acumulado - acumulado) < TOLERANCIA);
      assert.ok(Number.isFinite(ponto.acumulado));
    }
    assert.ok(Math.abs(cvd.pontos[2]!.acumulado - manual) < TOLERANCIA);
  });

  test("série é serializável (JSON) e mantém o tamanho da entrada", () => {
    const cvd = cumulativeDelta(VELAS_SINTETICAS);
    const json = JSON.parse(JSON.stringify(cvd)) as typeof cvd;
    assert.equal(json.pontos.length, VELAS_SINTETICAS.length);
    assert.equal(typeof json.pontos[0]!.tempo, "number");
    assert.ok(Number.isFinite(json.acumuladoFinal));
  });
});

/* ------------------------------------------------------------------ *
 * 5) deltaPorFaixaDePreco (exige trades individuais)
 * ------------------------------------------------------------------ */

describe("deltaPorFaixaDePreco", () => {
  test("volumes de compra/venda por faixa conferem exatamente", () => {
    const r = deltaPorFaixaDePreco(TRADES_SINTETICOS, 2);
    assert.ok(r.dados !== null);
    const dados = r.dados as PerfilDelta;
    assert.equal(dados.faixas.length, 2);

    const f0 = dados.faixas[0] as FaixaDelta;
    const f1 = dados.faixas[1] as FaixaDelta;

    // faixa [100,105): compra 10 @100, venda 5 @104
    assert.ok(Math.abs(f0.volumeCompra - 10) < TOLERANCIA);
    assert.ok(Math.abs(f0.volumeVenda - 5) < TOLERANCIA);
    assert.ok(Math.abs(f0.delta - 5) < TOLERANCIA);
    assert.ok(Math.abs(f0.volume - 15) < TOLERANCIA);

    // faixa [105,110]: compra 8 @106, venda 3 @110
    assert.ok(Math.abs(f1.volumeCompra - 8) < TOLERANCIA);
    assert.ok(Math.abs(f1.volumeVenda - 3) < TOLERANCIA);
    assert.ok(Math.abs(f1.delta - 5) < TOLERANCIA);
    assert.ok(Math.abs(f1.volume - 11) < TOLERANCIA);

    assert.ok(Math.abs(dados.volumeTotal - 26) < TOLERANCIA);
    assert.ok(Math.abs(dados.deltaTotal - 10) < TOLERANCIA);
    assert.equal(dados.quantidadeTrades, 4);
    assert.equal(r.motivo, null);
  });

  test("sem campo de agressor: devolve dados ausentes, não valor inventado", () => {
    // velas OHLCV "enroladas" como trades: não têm campo 'm'
    const semAgressor = VELAS_SINTETICAS.map((v) => ({
      p: v.close,
      q: v.volume,
    })) as Array<{ p: number; q: number }>;
    const r = deltaPorFaixaDePreco(semAgressor, 4);
    assert.equal(r.dados, null);
    assert.ok(r.motivo !== null);
    assert.ok(r.motivo.includes("requer trades individuais"));
  });

  test("lista vazia devolve motivo explícito", () => {
    const r = deltaPorFaixaDePreco([], 4);
    assert.equal(r.dados, null);
    assert.ok(r.motivo !== null);
    assert.ok(r.motivo.includes("requer trades individuais"));
  });
});

/* ------------------------------------------------------------------ *
 * 6) footprintDeVela (exige trades individuais)
 * ------------------------------------------------------------------ */

describe("footprintDeVela", () => {
  test("compra, venda e delta por faixa conferem exatamente", () => {
    // trades sintéticos de UMA vela: 100 (compra 2), 101 (venda 1), 109 (compra 4)
    const tradesDaVela = [
      { p: 100, q: 2, m: 1 },
      { p: 101, q: 1, m: -2 },
      { p: 109, q: 4, m: 1 },
    ];
    const r = footprintDeVela(tradesDaVela, 2);
    assert.ok(r.dados !== null);
    const dados = r.dados!;
    assert.equal(dados.faixas.length, 2);

    const f0 = dados.faixas[0]!;
    const f1 = dados.faixas[1]!;
    assert.ok(Math.abs(f0.volumeCompra - 2) < TOLERANCIA);
    assert.ok(Math.abs(f0.volumeVenda - 1) < TOLERANCIA);
    assert.ok(Math.abs(f0.delta - 1) < TOLERANCIA);

    assert.ok(Math.abs(f1.volumeCompra - 4) < TOLERANCIA);
    assert.ok(Math.abs(f1.volumeVenda - 0) < TOLERANCIA);
    assert.ok(Math.abs(f1.delta - 4) < TOLERANCIA);

    assert.ok(Math.abs(dados.volumeTotal - 7) < TOLERANCIA);
    assert.ok(Math.abs(dados.deltaTotal - 5) < TOLERANCIA);
    assert.equal(dados.quantidadeTrades, 3);
  });

  test("sem agressor: devolve dados ausentes com aviso", () => {
    const r = footprintDeVela([{ p: 100, q: 2 }], 4);
    assert.equal(r.dados, null);
    assert.ok(r.motivo !== null);
    assert.ok(r.motivo.includes("requer trades individuais"));
  });
});

/* ------------------------------------------------------------------ *
 * 7) imbalance
 * ------------------------------------------------------------------ */

describe("imbalance", () => {
  const faixas: FaixaDelta[] = [
    { precoMin: 100, precoMax: 105, central: 102.5, volumeCompra: 10, volumeVenda: 2, delta: 8, volume: 12 },
    { precoMin: 105, precoMax: 110, central: 107.5, volumeCompra: 4, volumeVenda: 2, delta: 2, volume: 6 },
  ];

  test("limiar aplicado corretamente (1.5 marca, 3 não marca)", () => {
    const comLimiar15 = imbalance(faixas, 1.5);
    assert.equal(comLimiar15.limiar, 1.5);
    // compra 10 vs 4 -> razão 2.5 >= 1.5 ; venda 2 vs 2 -> razão 1 < 1.5
    assert.equal(comLimiar15.desequilibrios.length, 1);
    const d = comLimiar15.desequilibrios[0]!;
    assert.equal(d.tipo, "compra");
    assert.equal(d.faixa, 0);
    assert.equal(d.vizinha, 1);
    assert.ok(Math.abs(d.razao - 2.5) < TOLERANCIA);

    const comLimiar3 = imbalance(faixas, 3);
    assert.equal(comLimiar3.desequilibrios.length, 0);
  });

  test("limiar padrão é 1.5", () => {
    assert.equal(imbalance(faixas).limiar, 1.5);
  });

  test("aceita o envelope devolvido por deltaPorFaixaDePreco", () => {
    const r = deltaPorFaixaDePreco(TRADES_SINTETICOS, 2);
    const rel = imbalance(r);
    assert.equal(rel.limiar, 1.5);
    assert.ok(Array.isArray(rel.desequilibrios));
  });

  test("perfil ausente devolve relatório vazio, sem exceção", () => {
    const rel = imbalance(null);
    assert.deepEqual(rel.desequilibrios, []);
  });

  test("limiar inválido é rejeitado", () => {
    assert.throws(() => imbalance(faixas, 0.5), RangeError);
  });
});

/* ------------------------------------------------------------------ *
 * 8) heatmapDeLiquidez + normalizarTrade
 * ------------------------------------------------------------------ */

describe("heatmapDeLiquidez", () => {
  test("série temporal com uma linha por vela e grade fixa", () => {
    const heat = heatmapDeLiquidez(VELAS_SINTETICAS, 4);
    assert.equal(heat.faixas.length, 4);
    assert.equal(heat.serie.length, VELAS_SINTETICAS.length);
    for (const ponto of heat.serie) {
      assert.equal(ponto.volumePorFaixa.length, 4);
      const soma = ponto.volumePorFaixa.reduce((a, b) => a + b, 0);
      assert.ok(Math.abs(soma - ponto.volumeTotal) < TOLERANCIA);
      assert.ok(Number.isFinite(ponto.volumeTotal));
    }
    assert.ok(Math.abs(heat.serie[2]!.volumeTotal - 40) < TOLERANCIA);
  });
});

describe("normalizarTrade", () => {
  test("aceita m = 1 (compra) e m = -2 (venda)", () => {
    assert.deepEqual(normalizarTrade({ p: 100, q: 2, m: 1 }), {
      preco: 100,
      quantidade: 2,
      agressor: 1,
    });
    assert.deepEqual(normalizarTrade({ p: "100.5", q: "2.5", m: -2 }), {
      preco: 100.5,
      quantidade: 2.5,
      agressor: -2,
    });
  });

  test("sem campo de agressor devolve null (não estima)", () => {
    assert.equal(normalizarTrade({ p: 100, q: 2 }), null);
  });
});
