import test from "node:test";
import assert from "node:assert/strict";

const { rodarBacktest } = await import("../src/scripts/backtest.ts");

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
    high: c,
    low: c,
    close: c,
    volume: 1,
  }));
}

/** estratégia determinística: compra/venda em índices fixos */
function estrategiaEm(indices: Record<number, "compra" | "venda">) {
  return {
    id: "indices_fixos",
    nome: "índices fixos",
    sinal: (ctx: { indice: number }) => indices[ctx.indice] ?? null,
  };
}

test("Sharpe, Sortino, expectancy e payoff saem das operações da série", () => {
  const velas = velasDe([100, 100, 110, 110, 90, 90, 90, 90, 90, 100]);
  const resultado = rodarBacktest(velas, {
    capitalInicial: 1000,
    estrategia: estrategiaEm({ 0: "compra", 2: "venda", 3: "compra", 5: "venda", 6: "compra", 9: "venda" }),
  });
  assert.equal(resultado.operacoes.length, 3);

  const retornos = resultado.operacoes.map((o) => o.retorno);
  assert.ok(Math.abs(retornos[0] - 0.1) < 1e-12);
  assert.ok(Math.abs(retornos[1] - (90 / 110 - 1)) < 1e-12);
  assert.ok(Math.abs(retornos[2] - (100 / 90 - 1)) < 1e-12);

  // cálculo independente das métricas
  const n = retornos.length;
  const media = retornos.reduce((a, r) => a + r, 0) / n;
  const variancia = retornos.reduce((a, r) => a + (r - media) ** 2, 0) / (n - 1);
  const desvios = retornos.map((r) => Math.min(0, r));
  const varDownside = desvios.reduce((a, r) => a + r * r, 0) / n;

  assert.ok(Math.abs(resultado.metricas.expectancy - media) < 1e-12);
  assert.ok(Math.abs(resultado.metricas.sharpe - media / Math.sqrt(variancia)) < 1e-12);
  assert.ok(Math.abs(resultado.metricas.sortino - media / Math.sqrt(varDownside)) < 1e-12);
  const ganhos = retornos.filter((r) => r > 0);
  const perdas = retornos.filter((r) => r <= 0);
  const mediaGanho = ganhos.reduce((a, r) => a + r, 0) / ganhos.length;
  const mediaPerda = Math.abs(perdas.reduce((a, r) => a + r, 0) / perdas.length);
  assert.ok(
    Math.abs(resultado.metricas.payoff - mediaGanho / mediaPerda) < 1e-12,
    "payoff = média dos ganhos / média das perdas",
  );
});

test("o drawdown máximo é a maior queda da curva de capital", () => {
  const velas = velasDe([100, 100, 110, 110, 90, 90, 90, 90, 90, 100]);
  const resultado = rodarBacktest(velas, {
    capitalInicial: 1000,
    estrategia: estrategiaEm({ 0: "compra", 2: "venda", 3: "compra", 5: "venda", 6: "compra", 9: "venda" }),
  });
  // capital: 1000 → 1100 → 900 → 1000; maior queda = 900/1100 - 1
  assert.ok(Math.abs(resultado.metricas.drawdownMaximo - (900 / 1100 - 1)) < 1e-12);
  assert.ok(Math.abs(resultado.metricas.capitalFinal - 1000) < 1e-9);
  assert.ok(Math.abs(resultado.metricas.retornoTotal) < 1e-12);
  assert.ok(Math.abs(resultado.metricas.taxaAcerto - (2 / 3) * 100) < 1e-12);
});
