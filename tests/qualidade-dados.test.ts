/**
 * Testes da camada de qualidade e integridade de dados de mercado.
 *
 * Executar com:
 *   E:/Tools/node/node.exe --experimental-strip-types --test tests/qualidade-dados.test.ts
 *
 * Casos patológicos cobertos:
 *   - candle com OHLC inconsistente (high < close);
 *   - timestamp repetido (a Binance reenvia a vela em formação);
 *   - série fora de ordem cronológica;
 *   - buraco de uma vela entre 10:00 e 12:00 (intervalo de 1h);
 *   - dado atrasado, em tempo real e histórico;
 *   - normalização de uma série suja;
 *   - série vazia.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  ERROS_VELA,
  validarCandle,
  validarSerie,
  detectarDuplicatas,
  detectarDesordem,
  ordenarPorTempo,
  removerDuplicatas,
  detectarLacunas,
  medirAtraso,
  normalizarCandles,
  resumoQualidade,
  type Vela,
} from "../src/scripts/qualidade-dados.ts";
import type { Candle } from "../src/scripts/market.ts";

/**
 * Compatibilidade de tipos: o `Candle` do motor (market.ts) usa `UTCTimestamp`
 * (número nominal), que é atribuível a `number` — logo `Candle[]` pode ser
 * passada diretamente para esta camada, sem cast.
 */
const candlesDoMotor: Candle[] = [];
const velasCompativeis: Vela[] = candlesDoMotor;
void velasCompativeis;

/* ------------------------------------------------------------------ */
/* utilidades                                                          */
/* ------------------------------------------------------------------ */

/** Cria uma vela válida com tempo em segundos. */
function vela(time: number, extra: Partial<Vela> = {}): Vela {
  return {
    time,
    open: 100,
    high: 110,
    low: 90,
    close: 105,
    volume: 10,
    ...extra,
  };
}

/** 10:00 UTC em segundos (epoch). */
const T10H = Math.floor(Date.UTC(2024, 0, 1, 10, 0, 0) / 1000);
const T11H = T10H + 3600;
const T12H = T10H + 7200;
const T13H = T10H + 10800;

/* ------------------------------------------------------------------ */

describe("validarCandle", () => {
  test("candle válido não gera erro", () => {
    const r = validarCandle(vela(T10H));
    assert.equal(r.ok, true);
    assert.deepEqual(r.erros, []);
  });

  test("high menor que close é inválido e nomeado", () => {
    const r = validarCandle(
      vela(T10H, { open: 100, high: 101, low: 95, close: 120 }),
    );
    assert.equal(r.ok, false);
    assert.ok(r.erros.includes(ERROS_VELA.HIGH_MENOR_QUE_CLOSE));
    assert.equal(r.erros.length, 1);
  });

  test("high menor que open é inválido", () => {
    const r = validarCandle(vela(T10H, { open: 120, high: 110, close: 105 }));
    assert.equal(r.ok, false);
    assert.ok(r.erros.includes(ERROS_VELA.HIGH_MENOR_QUE_OPEN));
  });

  test("low acima do close é inválido", () => {
    const r = validarCandle(vela(T10H, { low: 130, close: 105 }));
    assert.equal(r.ok, false);
    assert.ok(r.erros.includes(ERROS_VELA.LOW_MAIOR_QUE_CLOSE));
  });

  test("low acima de high é inválido", () => {
    const r = validarCandle(vela(T10H, { high: 100, low: 110 }));
    assert.equal(r.ok, false);
    assert.ok(r.erros.includes(ERROS_VELA.LOW_MAIOR_QUE_HIGH));
  });

  test("volume negativo é inválido", () => {
    const r = validarCandle(vela(T10H, { volume: -1 }));
    assert.equal(r.ok, false);
    assert.ok(r.erros.includes(ERROS_VELA.VOLUME_NEGATIVO));
  });

  test("timestamp não inteiro ou não positivo é inválido", () => {
    assert.ok(
      validarCandle(vela(1.5)).erros.includes(ERROS_VELA.TIMESTAMP_NAO_INTEIRO),
    );
    assert.ok(
      validarCandle(vela(0)).erros.includes(ERROS_VELA.TIMESTAMP_NAO_POSITIVO),
    );
    assert.ok(
      validarCandle(vela(-10)).erros.includes(ERROS_VELA.TIMESTAMP_NAO_POSITIVO),
    );
  });

  test("comparação com a vela anterior exige tempo crescente", () => {
    const anterior = vela(T10H);
    const r = validarCandle(vela(T10H), anterior);
    assert.equal(r.ok, false);
    assert.ok(r.erros.includes(ERROS_VELA.TIMESTAMP_NAO_CRESCENTE));
  });
});

describe("validarSerie", () => {
  test("série válida: ok, zero invalidas, primeiraInvalida nulo", () => {
    const r = validarSerie([vela(T10H), vela(T11H), vela(T12H)]);
    assert.equal(r.ok, true);
    assert.equal(r.totalInvalidas, 0);
    assert.deepEqual(r.invalidas, []);
    assert.equal(r.primeiraInvalida, null);
  });

  test("série inválida aponta o índice da primeira", () => {
    const r = validarSerie([
      vela(T10H),
      vela(T11H, { high: 1, low: 1 }),
      vela(T12H),
    ]);
    assert.equal(r.ok, false);
    assert.equal(r.totalInvalidas, 1);
    assert.equal(r.primeiraInvalida, 1);
    assert.equal(r.invalidas[0]?.indice, 1);
    assert.ok(r.invalidas[0]?.erros.length > 0);
  });

  test("com validarOrdem, vela fora de ordem é marcada", () => {
    const r = validarSerie([vela(T12H), vela(T10H)], { validarOrdem: true });
    assert.equal(r.ok, false);
    assert.equal(r.totalInvalidas, 1);
    assert.equal(r.primeiraInvalida, 1);
    assert.ok(
      r.invalidas[0]?.erros.includes(ERROS_VELA.TIMESTAMP_NAO_CRESCENTE),
    );
  });

  test("sem validarOrdem, ordem não contamina a contagem de inválidas", () => {
    const r = validarSerie([vela(T12H), vela(T10H)]);
    assert.equal(r.ok, true);
    assert.equal(r.totalInvalidas, 0);
  });

  test("série vazia é válida sem invalidas", () => {
    const r = validarSerie([]);
    assert.equal(r.ok, true);
    assert.equal(r.totalInvalidas, 0);
    assert.equal(r.primeiraInvalida, null);
  });
});

describe("duplicatas", () => {
  test("timestamp repetido é detectado (1 duplicata)", () => {
    const velas = [vela(T10H), vela(T11H), vela(T11H)];
    const r = detectarDuplicatas(velas);
    assert.equal(r.total, 1);
    assert.deepEqual(r.indices, [2]);
    assert.deepEqual(r.timestamps, [T11H]);
  });

  test("removerDuplicatas mantém a última ocorrência", () => {
    const velas = [
      vela(T10H, { volume: 5 }),
      vela(T11H, { volume: 1 }),
      vela(T11H, { volume: 9 }),
    ];
    const r = removerDuplicatas(velas);
    assert.equal(r.length, 2);
    assert.equal(r[0]?.time, T10H);
    assert.equal(r[1]?.time, T11H);
    assert.equal(r[1]?.volume, 9);
  });

  test("série sem duplicatas: zero", () => {
    const r = detectarDuplicatas([vela(T10H), vela(T11H)]);
    assert.equal(r.total, 0);
    assert.deepEqual(r.indices, []);
  });
});

describe("ordem cronológica", () => {
  test("timestamps [3,1,2] são detectados como fora de ordem", () => {
    const velas = [vela(T12H), vela(T10H), vela(T11H)];
    const r = detectarDesordem(velas);
    assert.ok(r.total > 0);
    assert.ok(r.indices.includes(1));
  });

  test("ordenarPorTempo devolve ordem crescente sem perder velas", () => {
    const velas = [vela(T12H), vela(T10H), vela(T11H)];
    const ordenadas = ordenarPorTempo(velas);
    assert.equal(ordenadas.length, velas.length);
    assert.deepEqual(
      ordenadas.map((v) => v.time),
      [T10H, T11H, T12H],
    );
  });

  test("série já ordenada não reporta desordem", () => {
    const r = detectarDesordem([vela(T10H), vela(T11H), vela(T12H)]);
    assert.equal(r.total, 0);
    assert.deepEqual(r.indices, []);
  });
});

describe("lacunas", () => {
  test("vela faltando entre 10:00 e 12:00 (intervalo 1h)", () => {
    const velas = [vela(T10H), vela(T12H)];
    const r = detectarLacunas(velas, 3600);
    assert.equal(r.total, 1);
    assert.equal(r.lacunas[0]?.faltantes, 1);
    assert.equal(r.lacunas[0]?.segundos, 7200);
    assert.deepEqual(r.lacunas[0]?.timestampsFaltantes, [T11H]);
    assert.equal(r.velasFaltantes, 1);
  });

  test("lacuna nunca inventa vela", () => {
    const velas = [vela(T10H), vela(T12H)];
    const r = detectarLacunas(velas, 3600);
    assert.equal(velas.length, 2);
    assert.equal(r.lacunas.length, 1);
  });

  test("mercado fechado (semana) é reportado pelo padrão, não como erro", () => {
    const inicio = Math.floor(Date.UTC(2024, 0, 5, 10, 0, 0) / 1000); // sexta
    const fim = inicio + 7 * 86400; // sexta seguinte
    const r = detectarLacunas([vela(inicio), vela(fim)], 3600);
    assert.equal(r.total, 1);
    assert.equal(r.lacunas[0]?.padrao, "semana");
  });

  test("série contínua não tem lacuna", () => {
    const r = detectarLacunas([vela(T10H), vela(T11H), vela(T12H)], 3600);
    assert.equal(r.total, 0);
    assert.equal(r.velasFaltantes, 0);
    assert.equal(r.padrao, null);
  });

  test("série vazia: zero lacunas", () => {
    const r = detectarLacunas([], 3600);
    assert.equal(r.total, 0);
    assert.equal(r.velasFaltantes, 0);
  });
});

describe("medirAtraso", () => {
  test("dado de 5 minutos atrás é atrasado, não tempo real", () => {
    const agora = 1_700_000_000;
    const r = medirAtraso([vela(agora - 300)], agora);
    assert.equal(r.atrasoSegundos, 300);
    assert.equal(r.emTempoReal, false);
    assert.equal(r.rotulo, "atrasado");
    assert.equal(r.tempoDoDado, agora - 300);
  });

  test("dado com timestamp agora é tempo real", () => {
    const agora = 1_700_000_000;
    const r = medirAtraso([vela(agora)], agora);
    assert.equal(r.atrasoSegundos, 0);
    assert.equal(r.emTempoReal, true);
    assert.equal(r.rotulo, "tempo real");
  });

  test("dado antigo é histórico", () => {
    const agora = 1_700_000_000;
    const r = medirAtraso([vela(agora - 10 * 86400)], agora);
    assert.equal(r.rotulo, "histórico");
    assert.equal(r.emTempoReal, false);
    assert.equal(r.atrasoSegundos, 10 * 86400);
  });

  test("sem dado: indisponível e sem NaN", () => {
    const r = medirAtraso([], 1_700_000_000);
    assert.equal(r.rotulo, "indisponível");
    assert.equal(r.emTempoReal, false);
    assert.equal(r.atrasoSegundos, null);
    assert.equal(r.tempoDoDado, null);
  });
});

describe("normalizarCandles", () => {
  test("série suja: relatório com contagens coerentes", () => {
    const velas = [
      vela(T12H, { volume: 1 }), // fora de ordem (vem antes de T10H)
      vela(T10H),
      vela(T11H, { high: 1, low: 1 }), // inválida (OHLC quebrado)
      vela(T13H, { volume: 3 }), // duplicata (a última vence)
      vela(T13H, { volume: 7 }),
    ];
    const agora = T13H + 60;
    const r = normalizarCandles(velas, {
      intervaloSegundos: 3600,
      agoraSegundos: agora,
    });

    assert.equal(r.relatorio.totalRecebido, 5);
    assert.equal(r.relatorio.invalidasRemovidas, 1);
    assert.equal(r.relatorio.duplicadasRemovidas, 1);
    assert.equal(r.relatorio.foraOrdemCorrigidas, 1);
    assert.equal(r.relatorio.reordenado, true);
    assert.equal(r.relatorio.totalFinal, r.velas.length);

    // a duplicata foi resolvida pela ocorrência mais recente
    const t13 = r.velas.filter((v) => v.time === T13H);
    assert.equal(t13.length, 1);
    assert.equal(t13[0]?.volume, 7);

    // a vela inválida removida virou lacuna sinalizada — nunca inventada
    assert.equal(r.relatorio.lacunas, 1);
    assert.equal(r.relatorio.velasFaltantes, 1);

    // total recebido = final + inválidas removidas + duplicadas removidas
    assert.equal(
      r.relatorio.totalRecebido,
      r.relatorio.totalFinal +
        r.relatorio.invalidasRemovidas +
        r.relatorio.duplicadasRemovidas,
    );

    // nenhuma vela inventada: tempos distintos e ordenados
    const tempos = r.velas.map((v) => v.time);
    assert.deepEqual(tempos, [...tempos].sort((a, b) => a - b));
    assert.equal(new Set(tempos).size, tempos.length);
  });

  test("série vazia: contagens zero, sem erro", () => {
    const r = normalizarCandles([], { intervaloSegundos: 3600 });
    assert.deepEqual(r.velas, []);
    assert.equal(r.relatorio.totalRecebido, 0);
    assert.equal(r.relatorio.totalFinal, 0);
    assert.equal(r.relatorio.invalidasRemovidas, 0);
    assert.equal(r.relatorio.duplicadasRemovidas, 0);
    assert.equal(r.relatorio.lacunas, 0);
    assert.equal(r.relatorio.disponivel, false);
    assert.equal(r.relatorio.rotulo, "indisponível");
    assert.equal(r.relatorio.atrasoSegundos, null);
  });
});

describe("resumoQualidade", () => {
  test("série limpa: contagens zero, confiança alta", () => {
    const velas = [vela(T10H), vela(T11H), vela(T12H)];
    const r = resumoQualidade(velas, 3600, { agoraSegundos: T12H + 10 });
    assert.equal(r.total, 3);
    assert.equal(r.invalidas, 0);
    assert.equal(r.duplicadas, 0);
    assert.equal(r.foraOrdem, 0);
    assert.equal(r.lacunas, 0);
    assert.equal(r.confianca, "alta");
    assert.equal(r.emTempoReal, true);
    assert.equal(r.rotulo, "tempo real");
  });

  test("série vazia: contagens zero e indisponível", () => {
    const r = resumoQualidade([], 3600, { agoraSegundos: 1_700_000_000 });
    assert.equal(r.total, 0);
    assert.equal(r.rotulo, "indisponível");
    assert.equal(r.emTempoReal, false);
    assert.equal(r.atrasoSegundos, null);
    assert.equal(r.flags.disponivel, false);
  });
});
