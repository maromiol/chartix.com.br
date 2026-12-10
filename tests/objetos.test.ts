/**
 * Testes da Árvore de objetos e da Janela de dados do Chartix.
 *
 * Roda em Node puro (sem navegador):
 *   node --experimental-strip-types --test tests/objetos.test.ts
 *
 * O módulo `objetos.ts` é puro (sem DOM/canvas/rede), então dá para
 * exercitar toda a lógica com desenhos fictícios.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  agruparPorPreco,
  arvoreDeObjetos,
  chaveDePersistencia,
  estatisticasDeObjetos,
  filtrarObjetos,
  janelaDeDados,
  reordenarObjetos,
  rotuloDeFerramenta,
  validarObjetosAoSalvar,
  type GrupoArvore,
} from "../src/scripts/objetos.ts";

import { CATALOGO_FERRAMENTAS } from "../src/scripts/draw.ts";
import type { Shape } from "../src/scripts/draw.ts";

/* ---------------- helpers ---------------- */

const T0 = 1_700_000_000;

function shape(
  id: number,
  tool: Shape["tool"],
  pts: { t: number; p: number }[],
  extra: Partial<Shape> = {},
): Shape {
  return { id, tool, pts, color: "#2962ff", ...extra };
}

/* ---------------- 1) árvore de objetos ---------------- */

test("arvoreDeObjetos agrupa por grupo de ferramenta e ordena os itens por id", () => {
  const shapes: Shape[] = [
    shape(3, "channel", [{ t: T0, p: 10 }, { t: T0 + 60, p: 12 }, { t: T0 + 120, p: 9 }]),
    shape(1, "trend", [{ t: T0, p: 100 }, { t: T0 + 60, p: 110 }]),
    shape(2, "fib", [{ t: T0, p: 100 }, { t: T0 + 60, p: 120 }]),
    shape(4, "hline", [{ t: T0, p: 50 }]),
  ];

  const arvore = arvoreDeObjetos(shapes);
  // trend/channel/hline pertencem a "Linhas e canais"; fib a "Gann e Fibonacci"
  assert.equal(arvore.length, 2);

  const linhas = arvore.find((g) => g.grupo === "Linhas e canais");
  assert.ok(linhas, "deve existir o grupo Linhas e canais");
  assert.deepEqual(
    linhas.itens.map((i) => i.id),
    [1, 3, 4],
    "itens do grupo ordenados por id crescente",
  );

  const gann = arvore.find((g) => g.grupo === "Gann e Fibonacci");
  assert.ok(gann);
  assert.deepEqual(gann.itens.map((i) => i.id), [2]);

  // ordem dos grupos segue a ordem canônica da barra de ferramentas
  assert.deepEqual(arvore.map((g) => g.grupo), ["Linhas e canais", "Gann e Fibonacci"]);
});

test("arvoreDeObjetos preenche os campos de estado, contagem e médias", () => {
  const arvore = arvoreDeObjetos([
    shape(7, "trend", [{ t: T0, p: 100 }, { t: T0 + 60, p: 200 }], {
      hidden: true,
      locked: true,
      text: "minha anotação",
    }),
  ]);
  const item = arvore[0].itens[0];
  assert.equal(item.id, 7);
  assert.equal(item.tool, "trend");
  assert.equal(item.rotulo, "Linha de tendência");
  assert.equal(item.visivel, false, "hidden => visivel falso");
  assert.equal(item.bloqueado, true);
  assert.equal(item.pontos, 2);
  assert.equal(item.precoMedio, 150);
  assert.equal(item.tempoMedio, T0 + 30);
  assert.equal(item.texto, "minha anotação");
});

test("arvoreDeObjetos agrupa por escopo (ativo/timeframe) com a chave de persistência", () => {
  const comEscopo = [
    { ...shape(1, "trend", [{ t: T0, p: 10 }, { t: T0 + 60, p: 12 }]), ativo: "BTCUSDT", timeframe: "1h" },
    { ...shape(2, "hline", [{ t: T0, p: 20 }]), ativo: "ETHUSDT", timeframe: "4h" },
  ];
  const arvore = arvoreDeObjetos(comEscopo);
  assert.equal(arvore.length, 2);
  assert.equal(arvore[0].chave, "desenho:BTCUSDT:1h");
  assert.equal(arvore[0].escopo, "BTCUSDT · 1h");
  assert.equal(arvore[1].chave, "desenho:ETHUSDT:4h");
});

test("arvoreDeObjetos com lista vazia devolve estrutura vazia", () => {
  assert.deepEqual(arvoreDeObjetos([]), []);
});

/* ---------------- 2) rótulos ---------------- */

test("rotuloDeFerramenta devolve o rótulo conhecido de 'trend'", () => {
  assert.equal(rotuloDeFerramenta("trend"), "Linha de tendência");
});

test("rotuloDeFerramenta nunca devolve texto vazio para nenhuma ferramenta", () => {
  for (const item of CATALOGO_FERRAMENTAS) {
    const rot = rotuloDeFerramenta(item.id);
    assert.equal(typeof rot, "string");
    assert.ok(rot.trim().length > 0, `rótulo vazio para ${item.id}`);
  }
  // ferramentas fora do catálogo e entradas degeneradas
  assert.ok(rotuloDeFerramenta("ferramenta_inexistente").trim().length > 0);
  assert.ok(rotuloDeFerramenta("").trim().length > 0);
});

/* ---------------- 3) filtros ---------------- */

test("filtrarObjetos filtra por visivel, bloqueado, tipo e texto (combináveis)", () => {
  const arvore = arvoreDeObjetos([
    shape(1, "trend", [{ t: T0, p: 100 }, { t: T0 + 60, p: 110 }]),
    shape(2, "hline", [{ t: T0, p: 50 }], { hidden: true }),
    shape(3, "channel", [{ t: T0, p: 10 }, { t: T0 + 60, p: 12 }, { t: T0 + 120, p: 9 }], {
      locked: true,
    }),
    shape(4, "text", [{ t: T0, p: 70 }], { text: "suporte importante" }),
  ]);

  const porTool = (t: string) => filtrarObjetos(arvore, { tipo: t }).flatMap((g) => g.itens.map((i) => i.id));
  assert.deepEqual(porTool("hline"), [2]);
  assert.deepEqual(porTool("trend"), [1]);

  const soVisiveis = filtrarObjetos(arvore, { visivel: true }).flatMap((g) => g.itens.map((i) => i.id));
  assert.deepEqual(soVisiveis.sort(), [1, 3, 4]);

  const soBloqueados = filtrarObjetos(arvore, { bloqueado: true }).flatMap((g) => g.itens.map((i) => i.id));
  assert.deepEqual(soBloqueados, [3]);

  const porTexto = filtrarObjetos(arvore, { texto: "suporte" }).flatMap((g) => g.itens.map((i) => i.id));
  assert.deepEqual(porTexto, [4]);

  const porTextoRotulo = filtrarObjetos(arvore, { texto: "canal" }).flatMap((g) => g.itens.map((i) => i.id));
  assert.deepEqual(porTextoRotulo, [3]);

  // filtros combináveis (visivel + tipo)
  const combinado = filtrarObjetos(arvore, { visivel: true, tipo: "hline" });
  assert.equal(combinado.length, 0, "hline está oculto, logo some com visivel:true");

  // a árvore original não é alterada
  assert.equal(arvore.flatMap((g) => g.itens).length, 4);
});

test("filtrarObjetos remove grupos vazios e devolve vazio para árvore vazia", () => {
  const arvore = arvoreDeObjetos([shape(1, "hline", [{ t: T0, p: 50 }], { hidden: true })]);
  const filtrada = filtrarObjetos(arvore, { visivel: true });
  assert.equal(filtrada.length, 0);
  assert.deepEqual(filtrarObjetos([], {}), []);
});

/* ---------------- 4) reordenação ---------------- */

test("reordenarObjetos move o item e mantém os demais em ordem", () => {
  const shapes: Shape[] = [
    shape(1, "hline", [{ t: T0, p: 10 }]),
    shape(2, "hline", [{ t: T0, p: 20 }]),
    shape(3, "hline", [{ t: T0, p: 30 }]),
    shape(4, "hline", [{ t: T0, p: 40 }]),
  ];
  const novo = reordenarObjetos(shapes, 3, 0);
  assert.deepEqual(novo.map((s) => s.id), [3, 1, 2, 4], "item 3 vai para o início, resto mantém ordem");
  assert.deepEqual(shapes.map((s) => s.id), [1, 2, 3, 4], "a lista original não é mutada");

  const fim = reordenarObjetos(shapes, 1, 99);
  assert.deepEqual(fim.map((s) => s.id), [2, 3, 4, 1]);

  const desconhecido = reordenarObjetos(shapes, 999, 0);
  assert.deepEqual(desconhecido.map((s) => s.id), [1, 2, 3, 4]);
});

/* ---------------- 5) agrupamento por preço ---------------- */

test("agruparPorPreco põe no mesmo nível preços dentro da folga", () => {
  const shapes: Shape[] = [
    shape(1, "hline", [{ t: T0, p: 100 }]),
    shape(2, "hline", [{ t: T0, p: 100.05 }]), // 0,05% de diferença
  ];
  const grupos = agruparPorPreco(shapes, 0.1);
  assert.equal(grupos.length, 1, "0,1% de folga aceita 100 vs 100.05");
  assert.deepEqual(grupos[0].ids, [1, 2]);
  assert.equal(grupos[0].quantidade, 2);
});

test("agruparPorPreco separa preços distantes", () => {
  const shapes: Shape[] = [
    shape(1, "hline", [{ t: T0, p: 100 }]),
    shape(2, "hline", [{ t: T0, p: 140 }]),
  ];
  const grupos = agruparPorPreco(shapes, 0.1);
  assert.equal(grupos.length, 2);
  assert.deepEqual(grupos.map((g) => g.ids), [[1], [2]]);
  assert.ok(grupos[0].nivel < grupos[1].nivel, "grupos ordenados por nível crescente");
});

test("agruparPorPreco com lista vazia devolve lista vazia", () => {
  assert.deepEqual(agruparPorPreco([], 0.1), []);
});

/* ---------------- 6) janela de dados ---------------- */

test("janelaDeDados lista o objeto atravessado pelo cursor e ignora o distante", () => {
  const atravessado: Shape = shape(1, "trend", [
    { t: T0, p: 100 },
    { t: T0 + 600, p: 200 },
  ]);
  const distante: Shape = shape(2, "hline", [{ t: T0, p: 5000 }]);

  const achados = janelaDeDados([atravessado, distante], { t: T0 + 300, p: 150 });
  assert.equal(achados.length, 1);
  assert.equal(achados[0].id, 1);
  assert.equal(achados[0].tool, "trend");
  assert.ok(achados[0].distPreco < 1e-9, "distância de preço praticamente zero");
  assert.equal(achados[0].distTempo, 0);
  assert.equal(achados[0].precoNaHorizontal, 150);
});

test("janelaDeDados respeita a tolerância e devolve vazio sem acerto", () => {
  const linha: Shape = shape(1, "trend", [
    { t: T0, p: 100 },
    { t: T0 + 600, p: 200 },
  ]);
  // 1% acima do preço do traço => dentro da tolerância padrão (0,2%? não) — forço tolerância
  assert.equal(janelaDeDados([linha], { t: T0 + 300, p: 151.5 }).length, 0);
  const comTol = janelaDeDados([linha], { t: T0 + 300, p: 151.5 }, { toleranciaPreco: 2 });
  assert.equal(comTol.length, 1);
  assert.equal(comTol[0].id, 1);
});

test("janelaDeDados não inclui objetos ocultos por padrão", () => {
  const oculto: Shape = shape(1, "hline", [{ t: T0, p: 100 }], { hidden: true });
  assert.equal(janelaDeDados([oculto], { t: T0, p: 100 }).length, 0);
  assert.equal(
    janelaDeDados([oculto], { t: T0, p: 100 }, { incluirOcultos: true }).length,
    1,
  );
});

test("janelaDeDados com lista vazia devolve lista vazia", () => {
  assert.deepEqual(janelaDeDados([], { t: T0, p: 1 }), []);
});

/* ---------------- 7) estatísticas ---------------- */

test("estatisticasDeObjetos conta tipos, pontos e faixa de preço", () => {
  const shapes: Shape[] = [
    shape(1, "trend", [{ t: T0, p: 100 }, { t: T0 + 60, p: 120 }]),
    shape(2, "trend", [{ t: T0, p: 50 }], { hidden: true }),
    shape(3, "hline", [{ t: T0, p: 80 }], { locked: true }),
  ];
  const stats = estatisticasDeObjetos(shapes);
  assert.equal(stats.total, 3);
  assert.equal(stats.totalPontos, 4);
  assert.equal(stats.porTipo.trend, 2);
  assert.equal(stats.porTipo.hline, 1);
  assert.equal(stats.visiveis, 2);
  assert.equal(stats.ocultos, 1);
  assert.equal(stats.bloqueados, 1);
  assert.equal(stats.precoMin, 50);
  assert.equal(stats.precoMax, 120);
  assert.equal(stats.amplitudePreco, 70);
  assert.equal(stats.tempoMin, T0);
  assert.equal(stats.tempoMax, T0 + 60);
  assert.ok(stats.areaPreco > 0);
});

test("estatisticasDeObjetos com lista vazia devolve contagens zeradas sem NaN", () => {
  const stats = estatisticasDeObjetos([]);
  assert.equal(stats.total, 0);
  assert.equal(stats.totalPontos, 0);
  assert.deepEqual(stats.porTipo, {});
  assert.equal(stats.precoMin, undefined);
  assert.equal(stats.amplitudePreco, undefined);
});

/* ---------------- 8) validação ao salvar ---------------- */

test("validarObjetosAoSalvar detecta NaN e pontos insuficientes", () => {
  const shapes: Shape[] = [
    shape(1, "trend", [{ t: Number.NaN, p: 100 }, { t: T0 + 60, p: 120 }]),
    shape(2, "channel", [{ t: T0, p: 100 }, { t: T0 + 60, p: 120 }]), // exige 3 pontos
  ];
  const erros = validarObjetosAoSalvar(shapes);
  assert.equal(erros.length, 2);

  const do1 = erros.find((e) => e.id === 1);
  assert.ok(do1);
  assert.ok(
    do1.erros.some((e) => e.codigo === "ponto_invalido"),
    "NaN tem de ser detectado",
  );

  const do2 = erros.find((e) => e.id === 2);
  assert.ok(do2);
  assert.ok(
    do2.erros.some((e) => e.codigo === "pontos_insuficientes"),
    "channel com 2 pontos tem de ser reprovado",
  );
  const msg = do2.erros.find((e) => e.codigo === "pontos_insuficientes")?.mensagem ?? "";
  assert.match(msg, /3 ponto/);
});

test("validarObjetosAoSalvar detecta tempo/preço não positivos, duplicados e ferramenta desconhecida", () => {
  const erros = validarObjetosAoSalvar([
    shape(1, "hline", [{ t: 0, p: 100 }]),
    shape(2, "hline", [{ t: T0, p: -5 }]),
    shape(3, "trend", [{ t: T0, p: 100 }, { t: T0, p: 100 }]),
    shape(4, "ferramenta_que_nao_existe" as Shape["tool"], [{ t: T0, p: 100 }]),
  ]);
  const codigos = (id: number) =>
    erros.find((e) => e.id === id)?.erros.map((e) => e.codigo) ?? [];
  assert.ok(codigos(1).includes("tempo_invalido"));
  assert.ok(codigos(2).includes("preco_invalido"));
  assert.ok(codigos(3).includes("ponto_duplicado"));
  assert.ok(codigos(4).includes("ferramenta_desconhecida"));
});

test("validarObjetosAoSalvar não acusa erro em objetos válidos", () => {
  assert.deepEqual(
    validarObjetosAoSalvar([
      shape(1, "trend", [{ t: T0, p: 100 }, { t: T0 + 60, p: 120 }]),
      shape(2, "channel", [{ t: T0, p: 1 }, { t: T0 + 60, p: 2 }, { t: T0 + 120, p: 0.5 }]),
    ]),
    [],
  );
});

/* ---------------- extra: chave de persistência ---------------- */

test("chaveDePersistencia monta a chave no formato do terminal", () => {
  assert.equal(chaveDePersistencia({ ativo: "BTCUSDT", timeframe: "1h" }), "desenho:BTCUSDT:1h");
  assert.equal(chaveDePersistencia({}), "");
  assert.equal(chaveDePersistencia(), "");
});
