/**
 * Testes do motor de alertas de indicador e de condições compostas.
 *
 * Executar com:
 *   E:/Tools/node/node.exe --experimental-strip-types --test tests/alertas-indicador.test.ts
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  avaliarAlertas,
  descreverAlerta,
  normalizarAlerta,
  criarHistorico,
} from "../src/scripts/alertas-indicador.ts";

import type { AlertaIndicador, ContextoAlerta } from "../src/scripts/alertas-indicador.ts";

function contexto(extra: Partial<ContextoAlerta> = {}): ContextoAlerta {
  return { preco: 100, valores: {}, linhas: {}, ...extra };
}

describe("alertas de indicador", () => {
  test("RSI 71 com nível 70 dispara 'acima' e RSI 69 não dispara", () => {
    const alerta: AlertaIndicador = {
      id: "a1",
      simbolo: "PETR4",
      tipo: "rsi_nivel",
      indicador: "rsi",
      nivel: 70,
      direcao: "acima",
    };

    const acima = avaliarAlertas([alerta], contexto({ valores: { rsi: { atual: 71, anterior: 69 } } }));
    assert.equal(acima.length, 1);
    assert.equal(acima[0].condicao, "acima");
    assert.equal(acima[0].valor, 71);
    assert.equal(acima[0].simbolo, "PETR4");
    assert.match(acima[0].descricao, /RSI/i);
    assert.match(acima[0].descricao, /70/);

    const abaixo = avaliarAlertas(
      [{ ...alerta }],
      contexto({ valores: { rsi: { atual: 69, anterior: 71 } } }),
    );
    assert.equal(abaixo.length, 0);
  });

  test("RSI cruzando 70 (69 -> 71) dispara cruzamento", () => {
    const alerta: AlertaIndicador = {
      id: "a2",
      simbolo: "PETR4",
      tipo: "rsi_cruzamento",
      indicador: "rsi",
      nivel: 70,
      direcao: "acima",
    };

    const disparos = avaliarAlertas([alerta], contexto({ valores: { rsi: { atual: 71, anterior: 69 } } }));
    assert.equal(disparos.length, 1);
    assert.equal(disparos[0].condicao, "cruzamento");
    assert.equal(disparos[0].valor, 71);
    assert.match(descreverAlerta(alerta), /cruz/i);

    const semCruzamento = avaliarAlertas(
      [{ ...alerta }],
      contexto({ valores: { rsi: { atual: 75, anterior: 73 } } }),
    );
    assert.equal(semCruzamento.length, 0);
  });

  test("histerese: não dispara de novo enquanto a condição continua verdadeira; rearma ao voltar a falso", () => {
    const alerta: AlertaIndicador = {
      id: "a3",
      simbolo: "PETR4",
      tipo: "rsi_nivel",
      indicador: "rsi",
      nivel: 70,
      direcao: "acima",
    };

    const ctxAcima = contexto({ valores: { rsi: { atual: 71, anterior: 69 } } });
    const ctxAbaixo = contexto({ valores: { rsi: { atual: 69, anterior: 71 } } });

    const primeira = avaliarAlertas([alerta], ctxAcima);
    assert.equal(primeira.length, 1);

    // Condição continua verdadeira: não pode duplicar.
    const segunda = avaliarAlertas([alerta], ctxAcima);
    assert.equal(segunda.length, 0);

    // Condição volta a ser falsa: rearma.
    const rearmando = avaliarAlertas([alerta], ctxAbaixo);
    assert.equal(rearmando.length, 0);
    assert.equal(alerta.estado, "armado");

    // Cruza de novo: dispara novamente.
    const terceira = avaliarAlertas([alerta], ctxAcima);
    assert.equal(terceira.length, 1);
    assert.equal((alerta.historico ?? []).length, 2);
  });

  test("MACD cruzando a linha de sinal dispara", () => {
    const alerta: AlertaIndicador = {
      id: "a4",
      simbolo: "PETR4",
      tipo: "macd_cruzamento",
      indicador: "macd",
      direcao: "acima",
    };

    const cruza = avaliarAlertas(
      [alerta],
      contexto({
        valores: {
          macd: { atual: 0.5, anterior: -0.2 },
          macd_sinal: { atual: 0.3, anterior: 0.1 },
        },
      }),
    );
    assert.equal(cruza.length, 1);
    assert.equal(cruza[0].condicao, "cruzamento");
    assert.equal(cruza[0].valor, 0.5);

    const naoCruza = avaliarAlertas(
      [{ ...alerta }],
      contexto({
        valores: {
          macd: { atual: 0.5, anterior: 0.4 },
          macd_sinal: { atual: 0.3, anterior: 0.2 },
        },
      }),
    );
    assert.equal(naoCruza.length, 0);
  });

  test("cruzamento de médias EMA9 vs EMA50 dispara na virada e não dispara sem mudança de ordem", () => {
    const alerta: AlertaIndicador = {
      id: "a5",
      simbolo: "PETR4",
      tipo: "cruzamento_medias",
      mediaRapida: "ema9",
      mediaLenta: "ema50",
      direcao: "acima",
    };

    const virada = avaliarAlertas(
      [{ ...alerta }],
      contexto({
        valores: {
          ema9: { atual: 101, anterior: 99 },
          ema50: { atual: 100, anterior: 100 },
        },
      }),
    );
    assert.equal(virada.length, 1);
    assert.equal(virada[0].condicao, "cruzamento");
    assert.equal(virada[0].valor, 101);

    const semVirada = avaliarAlertas(
      [{ ...alerta }],
      contexto({
        valores: {
          ema9: { atual: 99, anterior: 98 },
          ema50: { atual: 100, anterior: 100 },
        },
      }),
    );
    assert.equal(semVirada.length, 0);
  });

  test("condição composta E/OU", () => {
    const rsiAcima: AlertaIndicador = {
      tipo: "rsi_nivel",
      indicador: "rsi",
      nivel: 70,
      direcao: "acima",
    };
    const adxAcima: AlertaIndicador = {
      tipo: "adx_nivel",
      indicador: "adx",
      nivel: 25,
      direcao: "acima",
    };

    const ctxRsiForte = contexto({
      valores: { rsi: { atual: 71, anterior: 69 }, adx: { atual: 20, anterior: 18 } },
    });
    const ctxForte = contexto({
      valores: { rsi: { atual: 71, anterior: 69 }, adx: { atual: 30, anterior: 26 } },
    });
    const ctxSemRsi = contexto({
      valores: { rsi: { atual: 60, anterior: 62 }, adx: { atual: 30, anterior: 26 } },
    });

    const e = avaliarAlertas([{ ...rsiAcima, ...{ tipo: "composta" as const, operador: "E" as const, condicoes: [rsiAcima, adxAcima] } }], ctxRsiForte);
    assert.equal(e.length, 0);

    const eOk = avaliarAlertas([{ ...rsiAcima, ...{ tipo: "composta" as const, operador: "E" as const, condicoes: [rsiAcima, adxAcima] } }], ctxForte);
    assert.equal(eOk.length, 1);

    const ou = avaliarAlertas([{ ...rsiAcima, ...{ tipo: "composta" as const, operador: "OU" as const, condicoes: [rsiAcima, adxAcima] } }], ctxSemRsi);
    assert.equal(ou.length, 1);
  });

  test("ADX e ATR acima de nível e preço cruzando linha", () => {
    const adx = avaliarAlertas(
      [{ tipo: "adx_nivel", indicador: "adx", nivel: 25, direcao: "acima", simbolo: "PETR4" }],
      contexto({ valores: { adx: { atual: 30, anterior: 22 } } }),
    );
    assert.equal(adx.length, 1);
    assert.equal(adx[0].valor, 30);

    const atr = avaliarAlertas(
      [{ tipo: "atr_nivel", indicador: "atr", nivel: 2, direcao: "acima", simbolo: "PETR4" }],
      contexto({ valores: { atr: { atual: 1.5, anterior: 1.2 } } }),
    );
    assert.equal(atr.length, 0);

    const linha = avaliarAlertas(
      [{ tipo: "preco_linha", linha: "suporte", direcao: "acima", simbolo: "PETR4" }],
      contexto({
        preco: 105,
        precoAnterior: 99,
        linhas: { suporte: { atual: 100, anterior: 101 } },
      }),
    );
    assert.equal(linha.length, 1);
    assert.equal(linha[0].condicao, "cruzamento");
    assert.equal(linha[0].valor, 105);
  });

  test("normalizarAlerta rejeita indicador desconhecido e nível não numérico", () => {
    const indicadorInvalido = normalizarAlerta({
      simbolo: "PETR4",
      tipo: "rsi_nivel",
      indicador: "bollinger",
      nivel: 70,
      direcao: "acima",
    });
    assert.equal(indicadorInvalido.ok, false);
    if (!indicadorInvalido.ok) assert.match(indicadorInvalido.erro, /indicador/i);

    const nivelInvalido = normalizarAlerta({
      simbolo: "PETR4",
      tipo: "rsi_nivel",
      indicador: "rsi",
      nivel: "70",
      direcao: "acima",
    });
    assert.equal(nivelInvalido.ok, false);
    if (!nivelInvalido.ok) assert.match(nivelInvalido.erro, /nível|nivel/i);

    const valido = normalizarAlerta({
      simbolo: "PETR4",
      tipo: "rsi_nivel",
      indicador: "rsi",
      nivel: 70,
      direcao: "acima",
    });
    assert.equal(valido.ok, true);
    if (valido.ok) {
      assert.equal(valido.valor.tipo, "rsi_nivel");
      assert.equal(valido.valor.nivel, 70);
    }

    const historico = criarHistorico([
      { alertaId: "a1", simbolo: "PETR4", tipo: "rsi_nivel", condicao: "acima", valor: 71, descricao: "RSI acima de 70", timestamp: 123 },
    ]);
    assert.equal(historico.length, 1);
    assert.equal(historico[0].valor, 71);
    assert.equal(historico[0].simbolo, "PETR4");
    assert.equal(historico[0].timestamp, 123);
  });
});
