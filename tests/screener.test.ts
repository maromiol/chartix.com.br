import test from "node:test";
import assert from "node:assert/strict";

import {
  combinarFiltros,
  descreverFiltros,
  executarScreener,
  filtrarUniverso,
} from "../src/scripts/screener.ts";

import type {
  AtivoScreener,
  ConfiguracaoFiltros,
  Filtro,
} from "../src/scripts/screener.ts";

function candles(fechos: number[]): NonNullable<AtivoScreener["candles"]> {
  return fechos.map((close, i) => ({
    time: 1700000000 + i * 3600,
    open: close,
    high: close + 1,
    low: close - 1,
    close,
    volume: 1000,
  }));
}

function ativo(
  symbol: string,
  variacao: number,
  extras: Partial<AtivoScreener> = {},
): AtivoScreener {
  return {
    symbol,
    preco: 100,
    variacao,
    volume: 1_000_000,
    quoteVolume: 100_000_000,
    ...extras,
  };
}

test("filtro de variação mantém somente os ativos dentro do intervalo", async (t) => {
  const casos = [
    { variacao: -4, passa: false },
    { variacao: 0, passa: true },
    { variacao: 2.5, passa: true },
    { variacao: 5, passa: true },
    { variacao: 9, passa: false },
  ];

  for (const caso of casos) {
    await t.test(`${caso.variacao}% => ${caso.passa ? "passa" : "descarta"}`, () => {
      const config: ConfiguracaoFiltros = {
        filtros: [{ tipo: "variacao", minimo: 0, maximo: 5 }],
      };
      const saida = filtrarUniverso([ativo("ATIVO", caso.variacao)], config);
      assert.equal(saida.length, caso.passa ? 1 : 0);
    });
  }
});

test("RSI acima e abaixo filtra pela série de candles", () => {
  const subindo = ativo("SUBIU", 0, { candles: candles([...Array(20)].map((_, i) => 100 + i)) });
  const descendo = ativo("CAIU", 0, { candles: candles([...Array(20)].map((_, i) => 100 - i)) });

  const acima = filtrarUniverso([subindo, descendo], {
    filtros: [{ tipo: "rsi", minimo: 70 }],
  });
  const abaixo = filtrarUniverso([subindo, descendo], {
    filtros: [{ tipo: "rsi", maximo: 30 }],
  });

  assert.deepEqual(acima.map((a) => a.symbol), ["SUBIU"]);
  assert.deepEqual(abaixo.map((a) => a.symbol), ["CAIU"]);
});

test("detecta cruzamento de SMA para cima usando valor atual e anterior", () => {
  const cruza = ativo("CRUZOU", 0, { candles: candles([10, 8, 8, 10]) });

  const incluido = filtrarUniverso([cruza], {
    filtros: [{ tipo: "sma", periodo: 2, posicao: "cruzamentoAcima" }],
  });
  const excluido = filtrarUniverso([cruza], {
    filtros: [{ tipo: "sma", periodo: 2, posicao: "cruzamentoAbaixo" }],
  });

  assert.equal(incluido.length, 1);
  assert.equal(excluido.length, 0);
});

test("filtra preço dentro e fora das bandas de Bollinger", () => {
  const dentro = ativo("DENTRO", 0, { candles: candles([...Array(20)].map(() => 10)) });
  const fora = ativo("FORA", 0, { candles: candles([...Array(19)].map(() => 10).concat(20)) });

  assert.deepEqual(
    filtrarUniverso([dentro, fora], { filtros: [{ tipo: "bollinger", posicao: "dentro" }] }).map((a) => a.symbol),
    ["DENTRO"],
  );
  assert.deepEqual(
    filtrarUniverso([dentro, fora], { filtros: [{ tipo: "bollinger", posicao: "fora" }] }).map((a) => a.symbol),
    ["FORA"],
  );
});

test("combinação E exclui quem passa só um filtro; combinação OU inclui", () => {
  const passaVariacao = ativo("PARCIAL", 5);
  const filtros: Filtro[] = [
    { tipo: "variacao", minimo: 1 },
    { tipo: "preco", minimo: 200 },
  ];

  const todos = filtrarUniverso([passaVariacao], { filtros, combinacao: "todos" });
  const qualquer = filtrarUniverso([passaVariacao], { filtros, combinacao: "qualquer" });

  assert.equal(todos.length, 0);
  assert.equal(qualquer.length, 1);
});

test("ordena o universo por variação decrescente", () => {
  const saida = filtrarUniverso(
    [ativo("BAIXO", 1), ativo("ALTO", 8), ativo("MEDIO", 4)],
    { filtros: [], ordenacao: "variacao" },
  );
  assert.deepEqual(saida.map((a) => a.symbol), ["ALTO", "MEDIO", "BAIXO"]);
});

test("executor respeita limite de requisições e marca universo truncado", async () => {
  let chamadas = 0;
  const universo = [1, 2, 3, 4, 5].map((n) => ativo(`A${n}`, 1));
  const resultado = await executarScreener({
    filtros: [{ tipo: "rsi", minimo: 0 }],
    universo,
    limiteRequisicoes: 2,
    delayEntreRequisicoesMs: 0,
    buscarKlines: async () => {
      chamadas++;
      return candles([...Array(20)].map((_, i) => 100 + i));
    },
  });

  assert.equal(chamadas, 2);
  assert.equal(resultado.truncado, true);
  assert.equal(resultado.resultados.length, 2);
  assert.equal(resultado.descartados, 0);
});

test("campos ausentes no ticker não produzem NaN", () => {
  const incompleto: AtivoScreener = {
    symbol: "INCOMPLETO",
    preco: Number.NaN,
    variacao: Number.NaN,
    volume: Number.NaN,
    quoteVolume: Number.NaN,
  };
  const saida = filtrarUniverso([incompleto], {
    filtros: [
      { tipo: "preco", minimo: 0 },
      { tipo: "variacao", minimo: -100 },
      { tipo: "volume", minimo: 0 },
      { tipo: "liquidez", minimo: 0 },
    ],
  });

  assert.equal(saida.length, 1);
  for (const valor of Object.values(saida[0])) {
    if (typeof valor === "number") assert.ok(Number.isFinite(valor));
  }
});

test("descreverFiltros inclui nome e valor de cada filtro", () => {
  const texto = descreverFiltros({
    filtros: [
      { tipo: "variacao", minimo: 2, maximo: 8 },
      { tipo: "rsi", minimo: 65 },
    ],
  });

  assert.match(texto, /Variação/i);
  assert.match(texto, /2/);
  assert.match(texto, /8/);
  assert.match(texto, /RSI/i);
  assert.match(texto, /65/);
});

test("executarScreener isola falhas sem perder os demais resultados", async () => {
  const resultado = await executarScreener({
    filtros: [{ tipo: "rsi", minimo: 50 }],
    universo: [ativo("OK", 1), ativo("ERRO", 2)],
    limiteRequisicoes: 10,
    delayEntreRequisicoesMs: 0,
    buscarKlines: async (symbol) => {
      if (symbol === "ERRO") throw new Error("indisponível");
      return candles([...Array(20)].map((_, i) => 100 + i));
    },
  });

  assert.equal(resultado.resultados.length, 1);
  assert.equal(resultado.resultados[0].symbol, "OK");
  assert.equal(resultado.erros.length, 1);
  assert.match(resultado.erros[0].erro, /indisponível/);
});

test("combinarFiltros sem filtros não exclui o ativo", () => {
  assert.equal(combinarFiltros(ativo("NEUTRO", 0), { filtros: [] }), true);
});
