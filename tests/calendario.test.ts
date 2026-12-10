/**
 * Testes da camada de calendário econômico e eventos corporativos.
 *
 * Executar com:
 *   E:/Tools/node/node.exe --experimental-strip-types --test tests/calendario.test.ts
 *
 * IMPORTANTE: todos os eventos usados aqui são SÍNTETICOS — dados de teste
 * criados para exercitar a normalização. Nenhum evento deste arquivo veio de
 * rede ou de fonte real. A função de rede (`fonteDeEventos`) é testada com
 * um `buscar` injetado, portanto o teste não toca a internet.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  CATEGORIAS,
  PALAVRAS_IMPACTO_ALTO,
  PALAVRAS_IMPACTO_MEDIO,
  RANK_IMPACTO,
  agruparPorDia,
  diferencaParaEvento,
  filtrarEventos,
  fonteDeEventos,
  impactoDeEvento,
  normalizarEvento,
  ordenarEventos,
  paraIsoUtc,
  proximosEventos,
  validarEvento,
  type Evento,
  type Impacto,
} from "../src/scripts/calendario.ts";

/* ------------------------------------------------------------------ */
/* eventos sintéticos (DADOS DE TESTE — não são eventos reais)          */
/* ------------------------------------------------------------------ */

const FOME = "forex-semana"; // nome fictício de fonte de teste

/** Evento sintético já normalizado, para não repetir o shape em todo teste. */
function evento(
  dataHora: string,
  titulo: string,
  extras: Partial<Evento> = {},
): Evento {
  return {
    id: `${FOME}:${dataHora}|${titulo}`,
    dataHora,
    titulo,
    impacto: "baixo",
    moeda: null,
    categoria: "macro",
    fonte: FOME,
    anterior: null,
    previsto: null,
    real: null,
    ...extras,
  };
}

/** Conjunto sintético base (dados de teste). */
const EVENTOS_TESTE: Evento[] = [
  evento("2026-12-10T12:00:00.000Z", "FOMC Statement", { impacto: "alto", categoria: "macro" }),
  evento("2026-12-10T13:30:00.000Z", "CPI MoM", { impacto: "alto", categoria: "macro", moeda: "USD" }),
  evento("2026-12-10T14:00:00.000Z", "Retail Sales", { impacto: "medio", categoria: "macro", moeda: "EUR" }),
  evento("2026-12-11T09:00:00.000Z", "IBM — Resultados do 4T", {
    impacto: "medio",
    categoria: "earnings",
    moeda: "USD",
  }),
  evento("2026-12-12T16:00:00.000Z", "AAPL — Dividendo (data ex)", {
    impacto: "baixo",
    categoria: "dividendo",
    moeda: "USD",
  }),
  evento("2026-12-14T18:00:00.000Z", "Notícia de mercado", {
    impacto: "baixo",
    categoria: "noticia",
  }),
];

/* ------------------------------------------------------------------ */

describe("normalizarEvento", () => {
  test("string ISO, epoch e campos em português normalizam para a mesma estrutura", () => {
    const porString = normalizarEvento("2026-12-10T12:00:00.000Z", "fonte-teste", {
      titulo: "FOMC Statement",
    });
    assert.ok(porString, "evento com string ISO deve normalizar");

    const porEpoch = normalizarEvento(1796904000, "fonte-teste", {
      titulo: "FOMC Statement",
    }); // mesmo instante, epoch em segundos
    assert.ok(porEpoch);
    assert.equal(porEpoch.dataHora, porString.dataHora);

    const porPortugues = normalizarEvento(
      {
        data: "2026-12-10T12:00:00Z",
        titulo: "FOMC Statement",
        impacto: "alto",
        moeda: "USD",
        categoria: "macro",
        anterior: "3,0%",
        previsto: "3,1%",
        real: "3,2%",
      },
      "fonte-teste",
    );
    assert.ok(porPortugues);

    for (const e of [porString, porEpoch, porPortugues]) {
      assert.equal(e.dataHora, "2026-12-10T12:00:00.000Z");
      assert.equal(typeof e.id, "string");
      assert.ok(e.id.length > 0);
      assert.equal(e.fonte, "fonte-teste");
      assert.ok(["alto", "medio", "baixo"].includes(e.impacto));
      assert.ok(CATEGORIAS.includes(e.categoria));
      assert.equal(e.titulo, "FOMC Statement");
      assert.equal(e.impacto, "alto");
      assert.equal(e.categoria, "macro");
    }
    // a moeda só existe quando a fonte a informa
    assert.equal(porString.moeda, null);
    assert.equal(porEpoch.moeda, null);
    assert.equal(porPortugues.moeda, "USD");

    // mesmos campos semânticos ⇒ mesmo id (determinístico)
    assert.equal(porString.id, porEpoch.id);
    assert.equal(porPortugues.titulo, "FOMC Statement");
    assert.equal(porPortugues.impacto, "alto");
    assert.equal(porPortugues.moeda, "USD");
    assert.equal(porPortugues.categoria, "macro");
    assert.equal(porPortugues.anterior, "3,0%");
    assert.equal(porPortugues.previsto, "3,1%");
    assert.equal(porPortugues.real, "3,2%");
  });

  test("campos em inglês (ForexFactory: date/impact/country) são normalizados", () => {
    const e = normalizarEvento(
      {
        title: "Non-Farm Payrolls",
        country: "USD",
        date: "2026-12-04T13:30:00-05:00",
        impact: "High",
        forecast: "180K",
        previous: "150K",
      },
      "forex-semana",
    );
    assert.ok(e);
    assert.equal(e.titulo, "Non-Farm Payrolls");
    assert.equal(e.impacto, "alto");
    assert.equal(e.moeda, "USD");
    assert.equal(e.dataHora, "2026-12-04T18:30:00.000Z");
    assert.equal(e.previsto, "180K");
    assert.equal(e.anterior, "150K");
    assert.equal(e.categoria, "macro");
  });

  test("evento sem data ou sem título é descartado (nada é inventado)", () => {
    assert.equal(normalizarEvento({ titulo: "Sem data" }, FOME), null);
    assert.equal(normalizarEvento({ data: "2026-12-10T12:00:00Z" }, FOME), null);
    assert.equal(normalizarEvento(null, FOME), null);
    assert.equal(normalizarEvento("data inválida", FOME), null);
    // entrada escalar sem título é descartada (não se inventa título)
    assert.equal(normalizarEvento("2026-12-10T12:00:00Z", FOME), null);
  });
});

describe("filtrarEventos", () => {
  test("janela de tempo (de/ate, inclusiva nas bordas)", () => {
    const r = filtrarEventos(EVENTOS_TESTE, {
      de: "2026-12-10T13:30:00Z",
      ate: "2026-12-12T16:00:00Z",
    });
    assert.deepEqual(
      r.map((e) => e.titulo),
      ["CPI MoM", "Retail Sales", "IBM — Resultados do 4T", "AAPL — Dividendo (data ex)"],
    );
  });

  test("impacto mínimo: 'alto' mantém só alto, 'medio' mantém alto e médio", () => {
    const alto = filtrarEventos(EVENTOS_TESTE, { impactoMinimo: "alto" });
    assert.deepEqual(
      alto.map((e) => e.titulo),
      ["FOMC Statement", "CPI MoM"],
    );
    const medio = filtrarEventos(EVENTOS_TESTE, { impactoMinimo: "medio" });
    assert.equal(medio.length, 4);
    assert.ok(medio.every((e) => e.impacto !== "baixo"));
    assert.equal(RANK_IMPACTO.alto > RANK_IMPACTO.medio, true);
  });

  test("categoria", () => {
    const r = filtrarEventos(EVENTOS_TESTE, { categoria: "earnings" });
    assert.deepEqual(
      r.map((e) => e.titulo),
      ["IBM — Resultados do 4T"],
    );
    assert.equal(filtrarEventos(EVENTOS_TESTE, { categoria: "split" }).length, 0);
  });

  test("moeda (case-insensitive)", () => {
    const r = filtrarEventos(EVENTOS_TESTE, { moeda: "usd" });
    assert.equal(r.length, 3);
    assert.ok(r.every((e) => e.moeda === "USD"));
    assert.equal(filtrarEventos(EVENTOS_TESTE, { moeda: "JPY" }).length, 0);
  });

  test("texto: sem acento e sem caixa", () => {
    const r = filtrarEventos(EVENTOS_TESTE, { texto: "DIVIDENDO" });
    assert.deepEqual(
      r.map((e) => e.titulo),
      ["AAPL — Dividendo (data ex)"],
    );
    assert.equal(filtrarEventos(EVENTOS_TESTE, { texto: "inexistente" }).length, 0);
  });

  test("filtros combinados", () => {
    const r = filtrarEventos(EVENTOS_TESTE, {
      de: "2026-12-10T00:00:00Z",
      ate: "2026-12-13T00:00:00Z",
      impactoMinimo: "medio",
      moeda: "USD",
    });
    assert.deepEqual(
      r.map((e) => e.titulo),
      ["CPI MoM", "IBM — Resultados do 4T"],
    );
  });
});

describe("ordenarEventos", () => {
  test("ordena por instante em UTC", () => {
    const bagunçado = [
      evento("2026-12-12T16:00:00Z", "C"),
      evento("2026-12-10T12:00:00Z", "A"),
      evento("2026-12-11T09:00:00Z", "B"),
    ];
    assert.deepEqual(
      ordenarEventos(bagunçado).map((e) => e.titulo),
      ["A", "B", "C"],
    );
  });

  test("desempate estável preserva a ordem de entrada", () => {
    const a = evento("2026-12-10T12:00:00Z", "A");
    const b = evento("2026-12-10T12:00:00Z", "B");
    const c = evento("2026-12-10T12:00:00Z", "C");
    assert.deepEqual(
      ordenarEventos([c, a, b]).map((e) => e.titulo),
      ["C", "A", "B"],
    );
  });

  test("não muta o array de entrada", () => {
    const original = [...EVENTOS_TESTE];
    ordenarEventos(EVENTOS_TESTE);
    assert.deepEqual(EVENTOS_TESTE, original);
  });
});

describe("proximosEventos", () => {
  test("retorna os n próximos a partir de agora, ordenados", () => {
    const agora = "2026-12-10T12:30:00Z";
    const r = proximosEventos(EVENTOS_TESTE, agora, 2);
    assert.deepEqual(
      r.map((e) => e.titulo),
      ["CPI MoM", "Retail Sales"],
    );
    assert.equal(proximosEventos(EVENTOS_TESTE, agora, 99).length, EVENTOS_TESTE.length - 1); // FOMC (12:00) já passou
    assert.equal(proximosEventos(EVENTOS_TESTE, "2027-01-01T00:00:00Z", 3).length, 0);
  });
});

describe("agruparPorDia", () => {
  test("agrupa pelo dia no fuso America/Sao_Paulo (UTC-3)", () => {
    // 2026-12-11T02:00:00Z é 2026-12-10 23:00 em São Paulo → dia 10.
    const eventos = [
      evento("2026-12-10T23:00:00Z", "Noite SP"),
      evento("2026-12-11T02:00:00Z", "Madrugada SP"),
      evento("2026-12-11T13:00:00Z", "Tarde SP"),
    ];
    const grupos = agruparPorDia(eventos, "America/Sao_Paulo");
    assert.equal(grupos.length, 2);
    assert.equal(grupos[0].dia, "2026-12-10");
    assert.deepEqual(
      grupos[0].eventos.map((e) => e.titulo),
      ["Noite SP", "Madrugada SP"],
    );
    assert.equal(grupos[1].dia, "2026-12-11");
    assert.deepEqual(
      grupos[1].eventos.map((e) => e.titulo),
      ["Tarde SP"],
    );
  });

  test("fuso UTC não desloca o dia", () => {
    const grupos = agruparPorDia(EVENTOS_TESTE, "UTC");
    assert.equal(grupos[0].dia, "2026-12-10");
    assert.equal(grupos[0].eventos.length, 3);
  });

  test("lista vazia devolve lista vazia", () => {
    assert.deepEqual(agruparPorDia([], "UTC"), []);
  });
});

describe("impactoDeEvento", () => {
  test('"FOMC Statement" → alto (regra padrão por palavra-chave)', () => {
    assert.equal(impactoDeEvento({ titulo: "FOMC Statement" }), "alto");
    assert.equal(impactoDeEvento({ titulo: "U.S. CPI MoM" }), "alto");
    assert.equal(impactoDeEvento({ titulo: "Non-Farm Payrolls" }), "alto");
    assert.equal(impactoDeEvento({ titulo: "Decisão de juros do Fed" }), "alto");
  });

  test('"Earnings" → baixo com regra injetada (determinístico)', () => {
    const regra = (_titulo: string): Impacto => "baixo";
    assert.equal(impactoDeEvento({ titulo: "Earnings" }, regra), "baixo");
    assert.equal(impactoDeEvento({ titulo: "Earnings" }, { alto: [], medio: [] }), "baixo");
  });

  test("impacto médio por palavra-chave e resto em baixo", () => {
    assert.equal(impactoDeEvento({ titulo: "Produção Industrial" }), "medio");
    assert.equal(impactoDeEvento({ titulo: "Vendas no Varejo" }), "medio");
    assert.equal(impactoDeEvento({ titulo: "PMI do setor privado" }), "medio");
    assert.equal(impactoDeEvento({ titulo: "Boletim anual da Empresa X" }), "baixo");
  });

  test("palavras-chave do padrão estão documentadas e em uso", () => {
    assert.ok(PALAVRAS_IMPACTO_ALTO.includes("fomc"));
    assert.ok(PALAVRAS_IMPACTO_ALTO.includes("cpi"));
    assert.ok(PALAVRAS_IMPACTO_MEDIO.includes("pmi"));
  });
});

describe("diferencaParaEvento", () => {
  test("evento futuro: segundos e dias positivos", () => {
    const agora = "2026-12-10T12:00:00Z";
    const d = diferencaParaEvento({ dataHora: "2026-12-12T12:00:00Z" }, agora);
    assert.equal(d.segundos, 172800);
    assert.equal(d.dias, 2);
    assert.equal(d.passou, false);
    assert.ok(d.segundos > 0);
  });

  test("evento passado: segundos negativos", () => {
    const d = diferencaParaEvento({ dataHora: "2026-12-09T12:00:00Z" }, "2026-12-10T12:00:00Z");
    assert.equal(d.segundos, -86400);
    assert.equal(d.passou, true);
  });
});

describe("validarEvento", () => {
  test("evento bem formado é válido", () => {
    const r = validarEvento(EVENTOS_TESTE[0]);
    assert.equal(r.ok, true);
    assert.deepEqual(r.erros, []);
  });

  test("invariantes quebrados são apontados", () => {
    const semData = validarEvento({ ...EVENTOS_TESTE[0], dataHora: "data-invalida" });
    assert.equal(semData.ok, false);
    assert.ok(semData.erros.includes("data_hora_invalida"));

    const semTitulo = validarEvento({ ...EVENTOS_TESTE[0], titulo: "  " });
    assert.equal(semTitulo.ok, false);
    assert.ok(semTitulo.erros.includes("titulo_vazio"));

    const categoriaRuim = validarEvento({
      ...EVENTOS_TESTE[0],
      categoria: "inexistente" as Evento["categoria"],
    });
    assert.equal(categoriaRuim.ok, false);
    assert.ok(categoriaRuim.erros.includes("categoria_invalida"));
  });
});

describe("paraIsoUtc", () => {
  test("aceita Date, epoch (s e ms) e string ISO; inválido vira null", () => {
    assert.equal(paraIsoUtc(new Date(Date.UTC(2026, 11, 10, 12, 0, 0))), "2026-12-10T12:00:00.000Z");
    assert.equal(paraIsoUtc(1796904000), "2026-12-10T12:00:00.000Z");
    assert.equal(paraIsoUtc(1796904000000), "2026-12-10T12:00:00.000Z");
    assert.equal(paraIsoUtc("2026-12-10T12:00:00Z"), "2026-12-10T12:00:00.000Z");
    assert.equal(paraIsoUtc("lixo"), null);
    assert.equal(paraIsoUtc(null), null);
  });
});

describe("fonteDeEventos", () => {
  test("com buscar injetado: eventos normalizados a partir de payload conhecido", async () => {
    // Payload sintético no formato ForexFactory (dados de teste).
    const payload = [
      {
        title: "FOMC Statement",
        country: "USD",
        date: "2026-12-10T14:00:00-05:00",
        impact: "High",
        forecast: "3,1%",
        previous: "3,0%",
      },
      {
        title: "Retail Sales MoM",
        country: "EUR",
        date: "2026-12-11T05:00:00-05:00",
        impact: "Medium",
        forecast: "0,2%",
        previous: "0,1%",
      },
    ];

    const r = await fonteDeEventos({
      fontes: ["forexfactory-semanal"],
      buscar: async () => ({
        ok: true,
        status: 200,
        text: async () => JSON.stringify(payload),
      }),
    });

    assert.deepEqual(r.erros, []);
    assert.equal(r.fonte, "forexfactory-semanal");
    assert.equal(r.eventos.length, 2);
    assert.equal(r.eventos[0].titulo, "FOMC Statement");
    assert.equal(r.eventos[0].impacto, "alto");
    assert.equal(r.eventos[0].moeda, "USD");
    assert.equal(r.eventos[0].dataHora, "2026-12-10T19:00:00.000Z");
    assert.equal(r.eventos[1].impacto, "medio");
    assert.equal(r.eventos[1].categoria, "macro");
    assert.ok(validarEvento(r.eventos[0]).ok);
    assert.ok(!Number.isNaN(Date.parse(r.fetchedAt)));
  });

  test("com buscar que rejeita: nenhum evento inventado, erros registrados", async () => {
    const r = await fonteDeEventos({
      fontes: ["forexfactory-semanal", "yahoo-rss"],
      buscar: async () => {
        throw new Error("rede indisponível (simulado)");
      },
    });

    assert.deepEqual(r.eventos, []);
    assert.equal(r.fonte, "");
    assert.equal(r.erros.length, 2);
    assert.ok(r.erros.every((e) => e.mensagem.includes("rede indisponível")));
    assert.ok(r.erros.some((e) => e.fonte === "forexfactory-semanal"));
    assert.ok(r.erros.some((e) => e.fonte === "yahoo-rss"));
  });

  test("resposta HTTP não-2xx vira erro, sem evento", async () => {
    const r = await fonteDeEventos({
      fontes: ["forexfactory-semanal"],
      buscar: async () => ({ ok: false, status: 429, text: async () => "Rate Limited" }),
    });

    assert.deepEqual(r.eventos, []);
    assert.equal(r.erros.length, 1);
    assert.equal(r.erros[0].status, 429);
    assert.ok(r.erros[0].mensagem.includes("429"));
  });
});
