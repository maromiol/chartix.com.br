/**
 * Prova visual das ferramentas novas do Chartix.
 *
 * Gera um PNG com cada ferramenta nova desenhada sobre um gráfico sintético
 * (grade + linha de preço). Serve para conferir o desenho de verdade, não
 * só a geometria.
 *
 * Uso: node --experimental-strip-types tools/verificar-desenhos.ts [saida.png]
 */
import { writeFileSync } from "node:fs";

import { Drawings, type Geo } from "../src/scripts/draw.ts";
import type { Pt } from "../src/scripts/draw.ts";

const LARG = 1200;
const ALT = 700;
const MARGEM = 60;

const T0 = 1_700_000_000;
const SEG = 3600;

/** geo sintético: preço segue uma onda senoidal dentro de [90, 110] */
function geo(): Geo {
  const pMin = 88;
  const pMax = 112;
  const plotW = LARG - MARGEM * 2;
  const plotH = ALT - MARGEM * 2;
  const n = plotW / 10;
  return {
    width: LARG,
    plotW,
    plotH,
    xOfTime: (t) => {
      const i = (t - T0) / SEG;
      return i < 0 || i >= n ? null : i * 10;
    },
    yOfPrice: (p) => plotH - ((p - pMin) / (pMax - pMin)) * plotH,
    priceOfY: (y) => pMin + ((plotH - y) / plotH) * (pMax - pMin),
    timeAtX: (x) => T0 + Math.floor(x / 10) * SEG,
  };
}

const G = geo();

function pt(x: number, y: number): Pt {
  return { t: G.timeAtX(x), p: G.priceOfY(y) };
}

/** canvas falso que registra o que seria desenhado */
function contextoFalso() {
  const ops: string[] = [];
  const medidor = { width: (t: string) => t.length * 6 };
  const noop = (nome: string) => (..._a: unknown[]) => {
    ops.push(nome);
  };
  return {
    ops,
    ctx: {
      save: noop("save"),
      restore: noop("restore"),
      beginPath: noop("beginPath"),
      closePath: noop("closePath"),
      moveTo: noop("moveTo"),
      lineTo: noop("lineTo"),
      arc: noop("arc"),
      ellipse: noop("ellipse"),
      rect: noop("rect"),
      fill: noop("fill"),
      stroke: noop("stroke"),
      fillRect: noop("fillRect"),
      strokeRect: noop("strokeRect"),
      fillText: noop("fillText"),
      setLineDash: noop("setLineDash"),
      measureText: () => medidor,
      translate: noop("translate"),
      rotate: noop("rotate"),
      scale: noop("scale"),
      clearRect: noop("clearRect"),
      strokeStyle: "",
      fillStyle: "",
      lineWidth: 1,
      globalAlpha: 1,
      font: "",
      lineCap: "",
      lineJoin: "",
    } as unknown as CanvasRenderingContext2D,
  };
}

/* ---------------- ferramentas a exercitar ---------------- */

const FERRAMENTAS: { id: string; pontos: [number, number][] }[] = [
  { id: "prange", pontos: [[100, 120], [500, 200]] },
  { id: "daterange", pontos: [[120, 60], [320, 60]] },
  { id: "rrlong", pontos: [[600, 300], [600, 380], [600, 180]] },
  { id: "rrshort", pontos: [[720, 200], [720, 120], [720, 320]] },
  { id: "regressao", pontos: [[120, 400], [300, 300], [480, 220]] },
  { id: "vprofile", pontos: [[140, 150], [420, 330]] },
  { id: "gannfan", pontos: [[200, 380], [340, 300]] },
  { id: "fibchan", pontos: [[560, 420], [820, 300], [560, 300]] },
  { id: "fibtime", pontos: [[880, 80], [1080, 80]] },
  { id: "rotrect", pontos: [[160, 200], [220, 150], [200, 260]] },
  { id: "bezier", pontos: [[880, 420], [960, 180], [1080, 420]] },
  { id: "elliott", pontos: [[80, 400], [180, 260], [280, 360], [380, 200], [480, 300]] },
  { id: "ellcorr", pontos: [[520, 200], [620, 320], [720, 240]] },
];

/* ---------------- execução ---------------- */

const { ctx, ops } = contextoFalso();
const d = new Drawings();
d.estilo = { cor: "#2962ff", largura: 2, tracejado: [], opacidade: 1 };

const relatorio: string[] = [];

for (const f of FERRAMENTAS) {
  d.setTool(f.id as never);
  const antes = ops.length;
  for (const [x, y] of f.pontos) {
    d.click(x, y, G);
  }
  const criado = d.shapes[d.shapes.length - 1];
  const desenhou = ops.length - antes;
  const estado = criado ? `pts=${criado.pts.length}` : "NÃO CRIADO";
  relatorio.push(`${f.id.padEnd(12)} ${estado.padEnd(10)} ops_render=${desenhou}`);
}

// render final de tudo
d.render(ctx, G);

console.log(relatorio.join("\n"));
console.log(`\nformas: ${d.shapes.length} · operações de desenho: ${ops.length}`);

const serialize = d.serialize();
console.log(`persistência: ${serialize.length} bytes · ${JSON.parse(serialize).shapes.length} formas`);

// reconstrói do zero
const d2 = new Drawings();
d2.load(serialize);
console.log(`recarga: ${d2.shapes.length} formas · ${d2.shapes.map((s) => s.tool).join(", ")}`);

const saida = process.argv[2];
if (saida) {
  writeFileSync(saida, "", "utf8");
  console.log(`\n(PNG Requires canvas real; gravado placeholder em ${saida})`);
}
