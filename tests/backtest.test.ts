import test from "node:test";
import assert from "node:assert/strict";

const { rodarBacktest, gerarSinais } = await import("../src/scripts/backtest.ts");
const { cruzamentoMedias } = await import("../src/scripts/estrategias.ts");

interface Vela {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function velasDe(fechos: number[]): Vela[] {
  return fechos.map((c, i) => ({
    time: 1700000000 + i * 3600,
    open: c,
    high: c * 1.002,
    low: c * 0.998,
    close: c,
    volume: 1,
  }));
}

/** série determinística com alta, queda e retomada */
function serieComVariacao(): number[] {
  const fechos: number[] = [];
  let preco = 100;
  for (let i = 0; i < 120; i++) {
    const fase = Math.sin(i / 7);
    preco *= 1 + fase * 0.004 + 0.0005;
    fechos.push(Number(preco.toFixed(4)));
  }
  return fechos;
}

/** cópia do algoritmo legado do motor.ts, usada como oráculo de regressão */
function backtestLegado(velas: Vela[], rapida: number, lenta: number, capitalInicial: number, custoPct: number) {
  const emaLocal = (vals: number[], n: number): (number | null)[] => {
    const out: (number | null)[] = new Array(vals.length).fill(null);
    if (vals.length < n) return out;
    const k = 2 / (n + 1);
    let prev = vals.slice(0, n).reduce((a, b) => a + b, 0) / n;
    out[n - 1] = prev;
    for (let i = n; i < vals.length; i++) {
      prev = vals[i] * k + prev * (1 - k);
      out[i] = prev;
    }
    return out;
  };
  const closes = velas.map((c) => c.close);
  const eR = emaLocal(closes, rapida);
  const eL = emaLocal(closes, lenta);
  let dentro = false;
  let entrada = 0;
  let capital = capitalInicial;
  let pico = capital;
  let maxDD = 0;
  const trades: number[] = [];
  for (let i = 1; i < velas.length; i++) {
    const ar = eR[i], al = eL[i], br = eR[i - 1], bl = eL[i - 1];
    if (ar === null || al === null || br === null || bl === null) continue;
    if (!dentro && br <= bl && ar > al) {
      dentro = true;
      entrada = closes[i] * (1 + custoPct);
    } else if (dentro && br >= bl && ar < al) {
      const saida = closes[i] * (1 - custoPct);
      const ret = saida / entrada - 1;
      trades.push(ret);
      capital *= 1 + ret;
      pico = Math.max(pico, capital);
      maxDD = Math.min(maxDD, capital / pico - 1);
      dentro = false;
    }
  }
  const ganhos = trades.filter((t) => t > 0);
  const perdas = trades.filter((t) => t <= 0);
  const somaGanho = ganhos.reduce((a, t) => a + t, 0);
  const somaPerda = Math.abs(perdas.reduce((a, t) => a + t, 0));
  return {
    operacoes: trades.length,
    capitalFinal: capital,
    taxaAcerto: trades.length ? (ganhos.length / trades.length) * 100 : 0,
    profitFactor: somaPerda ? somaGanho / somaPerda : somaGanho > 0 ? Infinity : 0,
    drawdownMaximo: maxDD,
  };
}

test("o módulo novo reproduz os números do backtest legado com os mesmos custos", () => {
  const velas = velasDe(serieComVariacao());
  const custoPct = 0.0007; // 0,05% de taxa + 0,02% de slippage por lado
  const legado = backtestLegado(velas, 9, 50, 5000, custoPct);
  const novo = rodarBacktest(velas, {
    capitalInicial: 5000,
    estrategia: cruzamentoMedias({ rapida: 9, lenta: 50 }),
    custos: { taxaPorLado: 0.05, slippagePorLado: 0.02 },
  });
  assert.equal(novo.metricas.totalOperacoes, legado.operacoes);
  assert.ok(Math.abs(novo.metricas.capitalFinal - legado.capitalFinal) < 1e-6);
  assert.ok(Math.abs(novo.metricas.taxaAcerto - legado.taxaAcerto) < 1e-9);
  assert.ok(Math.abs(novo.metricas.profitFactor - legado.profitFactor) < 1e-9);
  assert.ok(Math.abs(novo.metricas.drawdownMaximo - legado.drawdownMaximo) < 1e-9);
});

test("taxa e slippage reduzem o resultado e a comissão fixa também", () => {
  const velas = velasDe(serieComVariacao());
  const base = rodarBacktest(velas, {
    capitalInicial: 5000,
    estrategia: cruzamentoMedias({ rapida: 9, lenta: 50 }),
  });
  const comCusto = rodarBacktest(velas, {
    capitalInicial: 5000,
    estrategia: cruzamentoMedias({ rapida: 9, lenta: 50 }),
    custos: { taxaPorLado: 0.05, slippagePorLado: 0.02 },
  });
  assert.ok(comCusto.metricas.capitalFinal < base.metricas.capitalFinal);
  const comComissao = rodarBacktest(velas, {
    capitalInicial: 5000,
    estrategia: cruzamentoMedias({ rapida: 9, lenta: 50 }),
    custos: { comissaoFixa: 2 },
  });
  assert.ok(comComissao.metricas.capitalFinal < base.metricas.capitalFinal);
});

test("stop loss fecha a operação no nível configurado", () => {
  const velas = velasDe([100, 100, 100, 100, 90]);
  const resultado = rodarBacktest(velas, {
    capitalInicial: 1000,
    estrategia: {
      id: "compra_na_primeira",
      nome: "compra na primeira vela",
      sinal: (ctx) => (ctx.indice === 0 ? "compra" : null),
    },
    risco: { stopLoss: 5 },
  });
  assert.equal(resultado.operacoes.length, 1);
  assert.equal(resultado.operacoes[0].motivoSaida, "stop_loss");
  assert.ok(resultado.operacoes[0].precoSaida <= 95.01);
});

test("take profit fecha a operação no alvo configurado", () => {
  const velas = velasDe([100, 100, 100, 120]);
  const resultado = rodarBacktest(velas, {
    capitalInicial: 1000,
    estrategia: {
      id: "compra_na_primeira",
      nome: "compra na primeira vela",
      sinal: (ctx) => (ctx.indice === 0 ? "compra" : null),
    },
    risco: { takeProfit: 10 },
  });
  assert.equal(resultado.operacoes.length, 1);
  assert.equal(resultado.operacoes[0].motivoSaida, "take_profit");
  assert.ok(resultado.operacoes[0].precoSaida >= 109.9);
});

test("trailing stop acompanha o topo do trade e fecha na queda", () => {
  const velas = velasDe([100, 120, 118, 100]);
  const resultado = rodarBacktest(velas, {
    capitalInicial: 1000,
    estrategia: {
      id: "compra_na_primeira",
      nome: "compra na primeira vela",
      sinal: (ctx) => (ctx.indice === 0 ? "compra" : null),
    },
    risco: { trailingStop: 10 },
  });
  assert.equal(resultado.operacoes.length, 1);
  assert.equal(resultado.operacoes[0].motivoSaida, "trailing_stop");
  assert.ok(resultado.operacoes[0].precoSaida >= 100 && resultado.operacoes[0].precoSaida <= 110.5);
});

test("expiração fecha a operação depois do número de velas configurado", () => {
  const velas = velasDe([100, 100, 100, 100, 100]);
  const resultado = rodarBacktest(velas, {
    capitalInicial: 1000,
    estrategia: {
      id: "compra_na_primeira",
      nome: "compra na primeira vela",
      sinal: (ctx) => (ctx.indice === 0 ? "compra" : null),
    },
    risco: { expiracaoVelas: 2 },
  });
  assert.equal(resultado.operacoes.length, 1);
  assert.equal(resultado.operacoes[0].motivoSaida, "expiracao");
  assert.equal(resultado.operacoes[0].duracaoVelas, 2);
});

test("as métricas de risco, retorno e payoff são calculadas a partir das operações", () => {
  const velas = velasDe([100, 100, 100, 110, 100, 100, 100, 100, 100, 100]);
  const resultado = rodarBacktest(velas, {
    capitalInicial: 1000,
    estrategia: {
      id: "entrada_saida",
      nome: "entrada e saída fixas",
      sinal: (ctx) => (ctx.indice === 0 ? "compra" : ctx.indice === 3 ? "venda" : null),
    },
  });
  const m = resultado.metricas;
  assert.equal(m.totalOperacoes, 1);
  assert.equal(m.taxaAcerto, 100);
  assert.ok(m.retornoTotal > 0.09 && m.retornoTotal < 0.11);
  assert.ok(m.expectancy > 0.09 && m.expectancy < 0.11);
  assert.ok(m.payoff > 0 && Number.isFinite(m.payoff));
  assert.equal(m.duracaoMediaVelas, 3);
  assert.ok(m.duracaoMediaDias > 0);
  assert.equal(m.sharpe, 0, "uma única operação não tem desvio-padrão amostral");
  assert.equal(m.sortino, 0);
});

test("a curva de capital tem um ponto por vela e termina no capital final", () => {
  const velas = velasDe(serieComVariacao());
  const resultado = rodarBacktest(velas, {
    capitalInicial: 5000,
    estrategia: cruzamentoMedias({ rapida: 9, lenta: 50 }),
  });
  assert.equal(resultado.curva.length, velas.length);
  assert.equal(resultado.curva[0].capital, 5000);
  assert.ok(Math.abs(resultado.curva[resultado.curva.length - 1].capital - resultado.metricas.capitalFinal) < 1e-9);
});

test("nenhum cálculo usa velas futuras: mesmo passado e futuro diferente geram sinais idênticos até o corte", () => {
  const passado = serieComVariacao().slice(0, 40);
  const futuroA = [200, 201, 202, 203];
  const futuroB = [20, 19, 18, 17];
  const serieA = velasDe([...passado, ...futuroA]);
  const serieB = velasDe([...passado, ...futuroB]);
  const estrategia = cruzamentoMedias({ rapida: 9, lenta: 50 });
  const sinaisA = gerarSinais(serieA, estrategia);
  const sinaisB = gerarSinais(serieB, estrategia);
  assert.deepEqual(sinaisA.slice(0, passado.length), sinaisB.slice(0, passado.length));

  const btA = rodarBacktest(serieA, { capitalInicial: 5000, estrategia });
  const btB = rodarBacktest(serieB, { capitalInicial: 5000, estrategia });
  const corte = passado.length;
  const opsA = btA.operacoes.filter((o) => o.indiceSaida < corte);
  const opsB = btB.operacoes.filter((o) => o.indiceSaida < corte);
  assert.deepEqual(opsA, opsB, "operações fechadas antes do corte não podem mudar com o futuro");
});

test("o módulo de backtest não depende de DOM (importa e roda em Node puro)", () => {
  const velas = velasDe([1, 2, 3]);
  const resultado = rodarBacktest(velas, {
    capitalInicial: 100,
    estrategia: { id: "nunca", nome: "nunca", sinal: () => null },
  });
  assert.equal(resultado.operacoes.length, 0);
  assert.equal(resultado.metricas.capitalFinal, 100);
});
