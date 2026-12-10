import test from "node:test";
import assert from "node:assert/strict";
import {
  tamanhoPosicao,
  stopEAlvo,
  trailingStop,
  rmultiple,
  expectancy,
  payoff,
  sharpe,
  sortino,
  recoveryFactor,
  drawdownMaximo,
  drawdownMedio,
  exposicaoAoMercado,
  duracaoMedia,
  curvaDeCapital,
  maxDeslocamentoTemporal,
  type OperacaoRisco,
} from "../src/scripts/gestao-risco.ts";

const operacoes = (rs: number[]): OperacaoRisco[] =>
  rs.map((resultadoR, indice) => ({
    entrada: 100,
    saida: 100 + resultadoR,
    direcao: "long",
    resultadoR,
    duracaoBarras: indice + 1,
    inicioPeriodo: indice,
    fimPeriodo: indice + 1,
  }));

test("tamanhoPosicao usa risco total e arredonda para baixo", () => {
  // Risco: 10.000 * 1% = 100. Risco por unidade: 100 - 95 = 5.
  // Quantidade: 100 / 5 = 20 unidades (inteiras).
  assert.equal(tamanhoPosicao(10_000, 1, 100, 95), 20);
  // Quantidade fracionária 20,5 é truncada para 20, preservando o teto de risco.
  assert.equal(tamanhoPosicao(10_000, 1.025, 100, 95), 20);
  assert.equal(tamanhoPosicao(10_000, 0, 100, 95), 0);
  assert.equal(tamanhoPosicao(10_000, 1, 100, 100), 0);
});

test("stopEAlvo aceita apenas níveis coerentes com a direção", () => {
  assert.deepEqual(stopEAlvo({ entrada: 100, stop: 95, alvo: 110, direcao: "long" }), {
    entrada: 100,
    stop: 95,
    alvo: 110,
    direcao: "long",
  });
  assert.equal(stopEAlvo({ entrada: 100, stop: 105, alvo: 90, direcao: "long" }), null);
  assert.deepEqual(stopEAlvo({ entrada: 100, stop: 105, alvo: 90, direcao: "short" }), {
    entrada: 100,
    stop: 105,
    alvo: 90,
    direcao: "short",
  });
});

test("trailingStop acompanha pico em long e vale em short", () => {
  // Long: 120 * (1 - 5%) = 114.
  assert.equal(trailingStop(120, 120, 5, "long"), 114);
  // Short: 80 * (1 + 5%) = 84.
  assert.equal(trailingStop(80, 80, 5, "short"), 84);
  assert.equal(trailingStop(120, 120, 0, "long"), null);
  assert.equal(trailingStop(120, 120, -1, "long"), null);
});

test("sharpe usa desvio amostral e fator anual informed pelo chamador", () => {
  // Retornos: 1%, 2%, -1%. Média = 2/3%.
  // Desvio amostral = sqrt(((1/300)^2 + (13/300)^2 + (-1/60)^2) / 2) = sqrt(7/30000) ≈ 1,527525%.
  const retornos = [0.01, 0.02, -0.01];
  const esperado = (0.02 / 3 / Math.sqrt(7 / 30000)) * Math.sqrt(252);
  assert.ok(Math.abs((sharpe(retornos, 0, 252) ?? Number.NaN) - esperado) < 1e-12);
  assert.equal(sharpe([], 0, 252), null);
});

test("sortino usa desvio downsides e anualiza", () => {
  // Retornos: 2%, -1%, 0%. Downside = sqrt((0^2 + 1^2 + 0^2) / 3) = 0,57735%.
  // Razão: (1/3%) / 0,57735% * sqrt(12).
  const esperado = (0.01 / 3 / Math.sqrt(1 / 30000)) * Math.sqrt(12);
  assert.ok(Math.abs((sortino([0.02, -0.01, 0], 0, 12) ?? Number.NaN) - esperado) < 1e-12);
});

test("drawdown máximo e médio medem recuos contra o pico anterior", () => {
  // Pico 120; vale 80: 80/120 - 1 = -1/3.
  assert.ok(Math.abs(drawdownMaximo([100, 120, 90, 110, 80, 130]) - -1 / 3) < 1e-12);
  // Drawdowns: -25% (90/120), -1/12 (110/120), -1/3 (80/120).
  // Média = (-1/4 - 1/9 - 1/3) / 3 = -2/9.
  assert.ok(Math.abs(drawdownMedio([100, 120, 90, 110, 80, 130]) - -2 / 9) < 1e-12);
});

test("payoff e expectancy usam resultados em R", () => {
  // Ganhos: 2R e 1R => média 1,5R. Perdas: -1R e -1R => média de perdas 1R.
  // Payoff = 1,5 / 1 = 1,5. Expectancy = (2 - 1 + 1 - 1) / 4 = 0,25R.
  const ops = operacoes([2, -1, 1, -1]);
  assert.equal(payoff(ops), 1.5);
  assert.equal(expectancy(ops), 0.25);
  assert.equal(expectancy([]), null);
});

test("rmultiple aceita risco por unidade explicito", () => {
  // Risco por unidade 5: (109,89 - 100,10) / 5 = 1,958R.
  assert.ok(Math.abs((rmultiple(100, 110, "long", { taxaPorLado: 0.1, riscoPorUnidade: 5 }) ?? 0) - 1.958) < 1e-12);
});

test("rmultiple desconta custos por lado", () => {
  // Entrada líquida: 100 * 1,001 = 100,10. Saída líquida: 110 * 0,999 = 109,89.
  // Lucro por unidade: 9,79. Risco por unidade: 5 (stop em 95).
  // R líquido = 9,79 / 5 = 1,958R.
  assert.ok(Math.abs((rmultiple(100, 110, "long", { taxaPorLado: 0.1, riscoPorUnidade: 5 }) ?? Number.NaN) - 1.958) < 1e-12);
  assert.equal(rmultiple(100, 110, "long", { taxaPorLado: 0.1, riscoPorUnidade: 0 }), null);
});

test("recoveryFactor e exposição ao mercado usam casos manuais", () => {
  // Retorno total 20%; drawdown máximo 10% => 20/10 = 2.
  assert.equal(recoveryFactor(0.2, 0.1), 2);
  assert.equal(recoveryFactor(0.2, 0), null);
  // Períodos posicionados: 2 + 3 = 5; total 10 => 50%.
  const ops: OperacaoRisco[] = [
    { entrada: 100, saida: 101, direcao: "long", resultadoR: 1, duracaoBarras: 2, inicioPeriodo: 0, fimPeriodo: 2 },
    { entrada: 100, saida: 99, direcao: "long", resultadoR: -1, duracaoBarras: 3, inicioPeriodo: 5, fimPeriodo: 8 },
  ];
  assert.equal(exposicaoAoMercado(ops, 10), 0.5);
  assert.equal(exposicaoAoMercado([], 10), 0);
});

test("duracaoMedia e curvaDeCapital refletem operações e patrimônio", () => {
  const ops = operacoes([1, -1, 2]);
  assert.equal(duracaoMedia(ops), 2);
  const curva = curvaDeCapital(ops, 1000);
  assert.deepEqual(curva.map((ponto) => ponto.equity), [1000, 1010, 999.9, 1019.898]);
  // Pela convenção padrão, 1R = 1% do capital: 1000 -> 1010 -> 999,9 -> 1019,898.
  const curvaComR = curvaDeCapital(
    [{ entrada: 100, saida: 101, direcao: "long", resultadoR: 0.1, duracaoBarras: 1, inicioPeriodo: 0, fimPeriodo: 1 }],
    1000,
  );
  assert.ok(Math.abs(curvaComR[1].equity - 1001) < 1e-9);
  assert.ok(Math.abs(curvaComR[1].pico - 1001) < 1e-9);
  assert.equal(curvaComR[1].vale, 1000);
});

test("maxDeslocamentoTemporal separa excursion favorável e adversa", () => {
  // Long: máximo favorável = 110/100 - 1 = 10%; máximo adverso = 1 - 95/100 = 5%.
  const long = maxDeslocamentoTemporal([100, 110, 95, 105], 100, "long");
  assert.ok(Math.abs(long.favoravel - 0.1) < 1e-12);
  assert.ok(Math.abs(long.adverso - 0.05) < 1e-12);
  // Short: 100 -> 95 é +5% favorável; 100 -> 110 é -10% adverso.
  const short = maxDeslocamentoTemporal([100, 95, 110], 100, "short");
  assert.ok(Math.abs(short.favoravel - 0.05) < 1e-12);
  assert.ok(Math.abs(short.adverso - 0.1) < 1e-12);
});
