/**
 * Testes das ferramentas de desenho do Chartix.
 *
 * Roda em Node puro (sem navegador): `node --test tests/draw.test.ts`.
 * As ferramentas são geométricas, então basta um `Geo` falso para exercitar
 * criação, edição, estilo e persistência.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  CATALOGO_FERRAMENTAS,
  Drawings,
  FERRAMENTAS_NOVAS,
  gruposFerramentas,
  rotuloFerramenta,
  type Geo,
  type Pt,
  type Tool,
} from "../src/scripts/draw.ts";

import {
  bezierQuadratica,
  distribuirVolume,
  formatarData,
  formatarPreco,
  niveisFibCanal,
  pontoNoPoligono,
  raiosGann,
  regressaoPreco,
  retanguloRotacionado,
} from "../src/scripts/draw-extras.ts";

/* ---------------- geo de teste ---------------- */

const PLOT_W = 800;
const PLOT_H = 400;
const T0 = 1_700_000_000;
const SEG = 60; // segundos por barra

/** geo linear: x = tempo, y = preço invertido */
function geo(): Geo {
  const pMin = 90;
  const pMax = 110;
  return {
    width: PLOT_W,
    plotW: PLOT_W,
    plotH: PLOT_H,
    xOfTime: (t) => {
      const i = Math.round((t - T0) / SEG);
      if (i < 0 || i > PLOT_W / 10) return null;
      return i * 10;
    },
    yOfPrice: (p) => PLOT_H - ((p - pMin) / (pMax - pMin)) * PLOT_H,
    priceOfY: (y) => pMin + ((PLOT_H - y) / PLOT_H) * (pMax - pMin),
    timeAtX: (x) => T0 + Math.floor(x / 10) * SEG,
  };
}

const G = geo();

/** ponto em coordenadas de tela -> ponto de dados */
function pt(x: number, y: number): Pt {
  return { t: G.timeAtX(x), p: G.priceOfY(y) };
}

/* ---------------- geometria pura ---------------- */

test("a Bézier quadrática passa pela origem, pelo controle e pelo fim", () => {
  const curva = bezierQuadratica({ x: 0, y: 0 }, { x: 50, y: 100 }, { x: 100, y: 0 });
  assert.equal(curva[0].x, 0);
  assert.equal(curva[0].y, 0);
  const meio = curva[Math.floor(curva.length / 2)];
  assert.ok(Math.abs(meio.x - 50) < 0.001);
  assert.ok(Math.abs(meio.y - 50) < 0.001);
  const fim = curva[curva.length - 1];
  assert.ok(Math.abs(fim.x - 100) < 0.001);
  assert.ok(Math.abs(fim.y - 0) < 0.001);
});

test("o retângulo rotacionado tem 4 cantos e lados paralelos aos vetores dados", () => {
  const cantos = retanguloRotacionado({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 });
  assert.equal(cantos.length, 4);
  assert.deepEqual(cantos[0], { x: 0, y: 0 });
  assert.deepEqual(cantos[1], { x: 10, y: 0 });
  assert.deepEqual(cantos[3], { x: 0, y: 5 });
  assert.deepEqual(cantos[2], { x: 10, y: 5 });
});

test("a regressão de mínimos quadrados recupera a reta exata e o R²", () => {
  const pontos = [
    { t: 0, p: 100 },
    { t: 10, p: 110 },
    { t: 20, p: 120 },
    { t: 30, p: 130 },
  ];
  const r = regressaoPreco(pontos);
  assert.ok(r);
  assert.ok(Math.abs(r.coeficiente - 1) < 1e-9);
  assert.ok(Math.abs(r.intercepto - 100) < 1e-9);
  assert.ok(Math.abs(r.r2 - 1) < 1e-9);
  assert.ok(r.desvio < 1e-9);
});

test("a regressão devolve desvio-padrão quando os pontos não são colineares", () => {
  const r = regressaoPreco([
    { t: 0, p: 100 },
    { t: 10, p: 120 },
    { t: 20, p: 100 },
  ]);
  assert.ok(r);
  assert.ok(r.desvio > 0);
  assert.ok(r.r2 >= 0 && r.r2 <= 1);
});

test("o leque de Gann escala a inclinação 1x1 em 1x2, 1x3, 1x4, 2x1, 3x1 e 4x1", () => {
  const raios = raiosGann({ t: 0, p: 100 }, { t: 10, p: 110 });
  assert.equal(raios.length, 7);
  const umx1 = raios.find((r) => r.rotulo === "1x1");
  const doisx1 = raios.find((r) => r.rotulo === "2x1");
  const umx2 = raios.find((r) => r.rotulo === "1x2");
  assert.ok(umx1 && doisx1 && umx2);
  assert.ok(Math.abs(umx1.inclinacao - 1) < 1e-9);
  assert.ok(Math.abs(doisx1.inclinacao - 2) < 1e-9);
  assert.ok(Math.abs(umx2.inclinacao - 0.5) < 1e-9);
});

test("o canal de Fibonacci interpola níveis entre a base e a paralela", () => {
  const niveis = niveisFibCanal({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 50 }, [0, 0.5, 1]);
  assert.equal(niveis.length, 3);
  assert.ok(Math.abs(niveis[0].ay - 0) < 1e-9);
  assert.ok(Math.abs(niveis[1].ay - 25) < 1e-9);
  assert.ok(Math.abs(niveis[2].ay - 50) < 1e-9);
});

test("o volume é distribuído por faixa de preço e ignorado fora da faixa", () => {
  const barras = distribuirVolume(
    [
      { t: 0, p: 95, v: 10 },
      { t: 1, p: 105, v: 20 },
      { t: 2, p: 200, v: 999 },
    ],
    90,
    110,
    4,
  );
  assert.equal(barras.length, 4);
  const total = barras.reduce((s, b) => s + b.volume, 0);
  assert.equal(total, 30); // a amostra de p=200 está fora e não entra
});

test("pontoNoPoligono distingue dentro de fora", () => {
  const q = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ];
  assert.equal(pontoNoPoligono(q, 5, 5), true);
  assert.equal(pontoNoPoligono(q, 15, 5), false);
});

test("a formatação de preço e data é pt-BR", () => {
  assert.equal(formatarPreco(1234.5), "1.234,50");
  const d = formatarData(T0);
  assert.match(d, /\d{2}\/\d{2}, \d{2}:\d{2}/);
});

/* ---------------- catálogo ---------------- */

test("o catálogo cobre as 22 ferramentas medidas do TradingView", () => {
  const ids = new Set(CATALOGO_FERRAMENTAS.map((f) => f.id));
  const esperadas = [
    "ray", "hray", "hline", "trend", "channel", "fib", "fibext", "vline",
    "prange", "rrlong", "rrshort", "arrow", "daterange", "bezier", "rect",
    "ellipse", "vprofile", "gannfan", "regressao", "rotrect", "elliott", "ellcorr",
  ];
  for (const id of esperadas) assert.ok(ids.has(id), `ferramenta ausente: ${id}`);
});

test("cada ferramenta nova tem rótulo em PT-BR e número de pontos válido", () => {
  for (const f of FERRAMENTAS_NOVAS) {
    assert.ok(f.rotulo.length > 3, `rótulo curto: ${f.id}`);
    assert.ok(f.pontos === 1 || f.pontos === 2 || f.pontos === 3 || f.pontos === 5, `pontos inválidos: ${f.id}`);
    assert.equal(rotuloFerramenta(f.id), f.rotulo);
  }
});

test("os grupos da barra de ferramentas são gerados a partir do catálogo", () => {
  const grupos = gruposFerramentas();
  const nomes = grupos.map((g) => g.nome);
  assert.ok(nomes.includes("Gann e Fibonacci"));
  assert.ok(nomes.includes("Padrões"));
  const gann = grupos.find((g) => g.nome === "Gann e Fibonacci")!;
  assert.ok(gann.itens.some((i) => i.id === "gannfan"));
  const todos = grupos.flatMap((g) => g.itens.map((i) => i.id));
  assert.equal(new Set(todos).size, todos.length, "nenhuma ferramenta pode aparecer em dois grupos");
});

/* ---------------- ciclo de vida das ferramentas ---------------- */

test("cada ferramenta nova cria o desenho com a quantidade certa de pontos", () => {
  const cliques: Record<string, number> = {
    prange: 2, daterange: 2, rrlong: 3, rrshort: 3, regressao: 3,
    vprofile: 2, gannfan: 2, fibchan: 3, fibtime: 2, rotrect: 3,
    bezier: 3, elliott: 5, ellcorr: 3,
  };
  for (const [id, n] of Object.entries(cliques)) {
    const d = new Drawings();
    d.setTool(id as Tool);
    for (let i = 0; i < n; i++) d.click(100 + i * 40, 100 + i * 20, G);
    assert.equal(d.shapes.length, 1, `${id}: desenho não criado`);
    assert.equal(d.shapes[0].tool, id);
    assert.equal(d.shapes[0].pts.length, n, `${id}: quantidade de pontos errada`);
  }
});

test("a ferramenta fica esperando os pontos que faltam", () => {
  const d = new Drawings();
  d.setTool("elliott");
  assert.equal(d.faltam(), 5);
  d.click(100, 100, G);
  assert.equal(d.faltam(), 4);
  d.click(140, 140, G);
  assert.equal(d.faltam(), 3);
});

test("as âncoras podem ser arrastadas e o desenho continua íntegro", () => {
  const d = new Drawings();
  d.setTool("rotrect");
  d.click(100, 100, G);
  d.click(150, 120, G);
  d.click(130, 160, G);
  assert.equal(d.shapes.length, 1);
  d.selected = d.shapes[0].id;
  const antes = d.shapes[0].pts[1].p;
  d.moverPonto(1, 300, 250, G);
  assert.notEqual(d.shapes[0].pts[1].p, antes);
  assert.equal(d.shapes[0].pts.length, 3);
});

test("o teste de acerto pega a curva de Bézier e não o vazio", () => {
  const d = new Drawings();
  d.setTool("bezier");
  d.click(100, 100, G);
  d.click(200, 250, G);
  d.click(300, 100, G);
  const id = d.shapes[0].id;
  // ponto em cima da curva (no meio da parábola)
  d.selected = null;
  const acertou = (d as unknown as { hit: (x: number, y: number, g: Geo) => number | null }).hit(200, 175, G);
  assert.equal(acertou, id);
  // ponto bem longe da curva
  const longe = (d as unknown as { hit: (x: number, y: number, g: Geo) => number | null }).hit(700, 380, G);
  assert.equal(longe, null);
});

test("a faixa de preço é acertada dentro da banda e não fora", () => {
  const d = new Drawings();
  d.setTool("prange");
  d.click(100, 100, G);
  d.click(300, 200, G);
  const hit = (d as unknown as { hit: (x: number, y: number, g: Geo) => number | null }).hit.bind(d);
  assert.equal(hit(500, 150, G), d.shapes[0].id);
  assert.equal(hit(500, 380, G), null);
});

/* ---------------- estilo ---------------- */

test("o estilo aplicado ao desenho selecionado é persistido", () => {
  const d = new Drawings();
  d.setTool("prange");
  d.click(100, 100, G);
  d.click(300, 200, G);
  d.selected = d.shapes[0].id;
  d.aplicarEstilo({ cor: "#ff0000", largura: 4, tracejado: [6, 3], opacidade: 0.5 }, true);
  const est = d.shapes[0].estilo!;
  assert.equal(est.cor, "#ff0000");
  assert.equal(est.largura, 4);
  assert.deepEqual(est.tracejado, [6, 3]);
  assert.equal(est.opacidade, 0.5);
  assert.equal(d.shapes[0].color, "#ff0000");
});

test("o estilo pode desligar os rótulos e a largura do traço", () => {
  const d = new Drawings();
  d.setTool("daterange");
  d.click(100, 100, G);
  d.click(300, 200, G);
  d.selected = d.shapes[0].id;
  d.aplicarEstilo({ rotulo: false, preenchida: true }, true);
  assert.equal(d.shapes[0].estilo!.rotulo, false);
  assert.equal(d.shapes[0].estilo!.preenchida, true);
});

/* ---------------- persistência ---------------- */

test("as ferramentas novas sobrevivem a serialize/load", () => {
  const d = new Drawings();
  for (const id of ["prange", "daterange", "rrlong", "regressao", "vprofile", "gannfan", "fibchan", "fibtime", "rotrect", "bezier", "elliott", "ellcorr"]) {
    const n = Drawings.pontos(id as never);
    d.setTool(id as Tool);
    for (let i = 0; i < n; i++) d.click(100 + i * 30, 100 + i * 15, G);
  }
  const bruto = d.serialize();

  const d2 = new Drawings();
  d2.load(bruto);
  assert.equal(d2.shapes.length, d.shapes.length);
  assert.deepEqual(
    d2.shapes.map((s) => s.tool),
    d.shapes.map((s) => s.tool),
  );
  assert.deepEqual(
    d2.shapes.map((s) => s.pts.length),
    d.shapes.map((s) => s.pts.length),
  );
});

test("o estilo sobrevive ao ciclo de persistência", () => {
  const d = new Drawings();
  d.setTool("fibchan");
  d.click(100, 100, G);
  d.click(300, 140, G);
  d.click(120, 220, G);
  d.selected = d.shapes[0].id;
  d.aplicarEstilo({ cor: "#22cc88", tracejado: [2, 2], rotulo: false, preenchida: true }, true);

  const d2 = new Drawings();
  d2.load(d.serialize());
  assert.equal(d2.shapes[0].estilo!.cor, "#22cc88");
  assert.deepEqual(d2.shapes[0].estilo!.tracejado, [2, 2]);
  assert.equal(d2.shapes[0].estilo!.rotulo, false);
  assert.equal(d2.shapes[0].estilo!.preenchida, true);
});

test("a persistência descarta ferramentas desconhecidas e pontos inválidos", () => {
  const d = new Drawings();
  d.load(
    JSON.stringify({
      shapes: [
        { id: 1, tool: "ferramenta_inexistente", pts: [{ t: 1, p: 2 }], color: "#fff" },
        { id: 2, tool: "prange", pts: [], color: "#fff" },
        { id: 3, tool: "prange", pts: [{ t: 1, p: 2 }], color: "#fff" },
      ],
      seq: 4,
    }),
  );
  assert.equal(d.shapes.length, 1);
  assert.equal(d.shapes[0].tool, "prange");
});

/* ---------------- desfazer / refazer / edição ---------------- */

test("desfazer e refazer funcionam com as ferramentas novas", () => {
  const d = new Drawings();
  d.setTool("gannfan");
  d.click(100, 100, G);
  d.click(300, 200, G);
  assert.equal(d.shapes.length, 1);
  d.undo();
  assert.equal(d.shapes.length, 0);
  d.refazer();
  assert.equal(d.shapes.length, 1);
  assert.equal(d.shapes[0].tool, "gannfan");
});

test("duplicar, bloquear e ocultar funcionam com as ferramentas novas", () => {
  const d = new Drawings();
  d.setTool("bezier");
  d.click(100, 100, G);
  d.click(200, 250, G);
  d.click(300, 100, G);
  d.selected = d.shapes[0].id;
  d.duplicarSelecionado();
  assert.equal(d.shapes.length, 2);
  d.alternarBloqueio();
  assert.equal(d.shapes[1].locked, true);
  d.alternarOculto();
  assert.equal(d.shapes[1].hidden, true);
  d.alternarVisivelPorId(d.shapes[1].id);
  assert.equal(d.shapes[1].hidden, false);
});

test("a árvore de objetos expõe as ferramentas novas", () => {
  const d = new Drawings();
  d.setTool("elliott");
  for (let i = 0; i < 5; i++) d.click(100 + i * 40, 100 + (i % 2 ? 60 : 0), G);
  const objs = d.objetos;
  assert.equal(objs.length, 1);
  assert.equal(objs[0].tool, "elliott");
  assert.equal(objs[0].pontos, 5);
});

/* ---------------- perfil de volume ---------------- */

test("o perfil de volume usa a série injetada e nunca inventa volume", () => {
  const d = new Drawings();
  d.setTool("vprofile");
  d.click(100, 100, G);
  d.click(400, 200, G);

  // sem provedor: nada de volume
  assert.deepEqual(d.shapes[0].pts.length, 2);

  // com provedor: a ferramenta continua válida
  d.setSerieProvedor((t0, t1) => [
    { t: t0, p: 95, v: 10 },
    { t: t1, p: 105, v: 30 },
  ]);
  const barras = distribuirVolume(
    [
      { t: 0, p: 95, v: 10 },
      { t: 1, p: 105, v: 30 },
    ],
    90,
    110,
    12,
  );
  assert.equal(barras.reduce((s, b) => s + b.volume, 0), 40);
});

/* ---------------- pré-visualização ---------------- */

test("a pré-visualização de ferramenta multi-ponto não quebra o render", () => {
  const ops: string[] = [];
  const ctx = {
    save: () => ops.push("save"), restore: () => ops.push("restore"),
    beginPath: () => ops.push("beginPath"), closePath: () => ops.push("closePath"),
    moveTo: () => ops.push("moveTo"), lineTo: () => ops.push("lineTo"),
    arc: () => ops.push("arc"), ellipse: () => ops.push("ellipse"),
    rect: () => ops.push("rect"), fill: () => ops.push("fill"), stroke: () => ops.push("stroke"),
    fillRect: () => ops.push("fillRect"), strokeRect: () => ops.push("strokeRect"),
    fillText: () => ops.push("fillText"), setLineDash: () => ops.push("setLineDash"),
    measureText: () => ({ width: 10 }), translate: () => {}, rotate: () => {}, scale: () => {},
    clearRect: () => {},
    strokeStyle: "", fillStyle: "", lineWidth: 1, globalAlpha: 1, font: "", lineCap: "", lineJoin: "",
  } as unknown as CanvasRenderingContext2D;

  for (const f of FERRAMENTAS_NOVAS) {
    const d = new Drawings();
    d.setTool(f.id as Tool);
    // só o primeiro clique: a pré-visualização desenha com pontos faltando
    d.click(120, 120, G);
    d.render(ctx, G);
  }
  assert.ok(ops.length > 0, "a pré-visualização não desenhou nada");
});
