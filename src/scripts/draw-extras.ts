/**
 * Utilitários geométricos puros das ferramentas de desenho do Chartix.
 *
 * Regras deste módulo:
 *  - sem DOM, sem `window`, sem canvas: tudo é matemática pura e testável;
 *  - sem dados de mercado: as ferramentas são geométricas (as séries que o
 *    Volume Profile e a Regressão precisam chegam por um "provedor" injetado);
 *  - textos e rótulos em PT-BR.
 *
 * `draw.ts` importa daqui; este arquivo nunca importa `draw.ts` (evita ciclo).
 */

/* ---------------- tipos básicos ---------------- */

export interface Ponto2D {
  x: number;
  y: number;
}

export interface Segmento {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export interface AmostraSerie {
  /** tempo em segundos (epoch) */
  t: number;
  /** preço */
  p: number;
  /** volume (0 quando desconhecido) */
  v: number;
}

/**
 * Provedor de série usado pelas ferramentas que dependem de dados
 * (Volume Profile de faixa fixa e Tendência de regressão).
 * Deve devolver as amostras do gráfico dentro da janela pedida.
 */
export type ProvedorSerie = (t0: number, t1: number) => AmostraSerie[];

/* ---------------- geometria ---------------- */

/** curva de Bézier quadrática (p0 → p1 controle → p2) */
export function bezierQuadratica(p0: Ponto2D, p1: Ponto2D, p2: Ponto2D, segmentos = 48): Ponto2D[] {
  const out: Ponto2D[] = [];
  const n = Math.max(2, Math.round(segmentos));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const v = 1 - u;
    out.push({
      x: v * v * p0.x + 2 * v * u * p1.x + u * u * p2.x,
      y: v * v * p0.y + 2 * v * u * p1.y + u * u * p2.y,
    });
  }
  return out;
}

/** distância de um ponto até um segmento */
export function distanciaSegmento(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

/** menor distância de um ponto até uma polilinha */
export function distanciaPolyline(pts: Ponto2D[], px: number, py: number): number {
  if (!pts.length) return Infinity;
  if (pts.length === 1) return Math.hypot(px - pts[0].x, py - pts[0].y);
  let menor = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distanciaSegmento(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    if (d < menor) menor = d;
  }
  return menor;
}

/** ponto dentro de um polígono (ray casting) */
export function pontoNoPoligono(pts: Ponto2D[], px: number, py: number): boolean {
  if (pts.length < 3) return false;
  let dentro = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
    const cruza = yi > py !== yj > py;
    if (cruza && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

/**
 * Retângulo rotacionado a partir de 3 pontos: centro, um canto e o canto
 * adjacente. Devolve os 4 cantos em ordem.
 */
export function retanguloRotacionado(centro: Ponto2D, a: Ponto2D, b: Ponto2D): Ponto2D[] {
  const dx = a.x - centro.x;
  const dy = a.y - centro.y;
  const ex = b.x - centro.x;
  const ey = b.y - centro.y;
  return [
    { x: centro.x, y: centro.y },
    { x: centro.x + dx, y: centro.y + dy },
    { x: centro.x + dx + ex, y: centro.y + dy + ey },
    { x: centro.x + ex, y: centro.y + ey },
  ];
}

/** retângulo (4 cantos) a partir de dois cantos opostos */
export function retanguloEntre(a: Ponto2D, b: Ponto2D): Ponto2D[] {
  return [
    { x: a.x, y: a.y },
    { x: b.x, y: a.y },
    { x: b.x, y: b.y },
    { x: a.x, y: b.y },
  ];
}

/* ---------------- regressão (espaço de preço) ---------------- */

export interface PontoSerie {
  /** tempo em segundos (epoch) */
  t: number;
  /** preço */
  p: number;
}

export interface Regressao {
  /** preço por segundo */
  coeficiente: number;
  intercepto: number;
  /** qualidade do ajuste (0..1) */
  r2: number;
  /** desvio-padrão dos resíduos (em preço) */
  desvio: number;
}

/** mínimos quadrados de p em função de t */
export function regressaoPreco(pontos: PontoSerie[]): Regressao | null {
  const n = pontos.length;
  if (n < 2) return null;
  let st = 0, sp = 0, stp = 0, stt = 0, spp = 0;
  for (const q of pontos) {
    st += q.t;
    sp += q.p;
    stp += q.t * q.p;
    stt += q.t * q.t;
    spp += q.p * q.p;
  }
  const den = n * stt - st * st;
  if (den === 0) return null;
  const coeficiente = (n * stp - st * sp) / den;
  const intercepto = (sp - coeficiente * st) / n;
  const sst = spp - (sp * sp) / n;
  const ssr = spp - intercepto * sp - coeficiente * stp;
  const r2 = sst === 0 ? 1 : Math.max(0, Math.min(1, 1 - ssr / sst));
  let soma = 0;
  for (const q of pontos) {
    const res = q.p - (coeficiente * q.t + intercepto);
    soma += res * res;
  }
  return { coeficiente, intercepto, r2, desvio: Math.sqrt(soma / n) };
}

/** preço previsto pela regressão em um tempo */
export function precoNaRegressao(r: Regressao, t: number): number {
  return r.coeficiente * t + r.intercepto;
}

/* ---------------- leque de Gann ---------------- */

export interface RaioGann {
  /** multiplicador da inclinação 1x1 */
  fator: number;
  /** rótulo do raio (1x1, 2x1, ...) */
  rotulo: string;
  /** inclinação do raio (preço por segundo) */
  inclinacao: number;
}

/** fatores e rótulos do leque de Gann */
export const FATORES_GANN: { fator: number; rotulo: string }[] = [
  { fator: 1 / 4, rotulo: "1x4" },
  { fator: 1 / 3, rotulo: "1x3" },
  { fator: 1 / 2, rotulo: "1x2" },
  { fator: 1, rotulo: "1x1" },
  { fator: 2, rotulo: "2x1" },
  { fator: 3, rotulo: "3x1" },
  { fator: 4, rotulo: "4x1" },
];

/**
 * Leque de Gann: o primeiro ponto é o pivô, o segundo define a inclinação da
 * linha 1x1 (preço por segundo). Os demais raios escalam essa inclinação,
 * preservando a proporção de preço (não de pixel).
 */
export function raiosGann(pivo: PontoSerie, ref: PontoSerie): RaioGann[] {
  const dt = ref.t - pivo.t;
  if (dt === 0) return [];
  const base = (ref.p - pivo.p) / dt;
  return FATORES_GANN.map(({ fator, rotulo }) => ({
    fator,
    rotulo,
    inclinacao: base * fator,
  }));
}

/* ---------------- canal de Fibonacci ---------------- */

export interface NivelFib extends Segmento {
  /** fração do nível (0.236, 0.5, ...) */
  nivel: number;
}

/**
 * Canal de Fibonacci: p0→p1 define a linha de base, p2 define a linha
 * paralela (nível 100%). Os níveis são traçados entre as duas paralelas.
 */
export function niveisFibCanal(p0: Ponto2D, p1: Ponto2D, p2: Ponto2D, niveis: number[]): NivelFib[] {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return [];
  const ux = dx / len2;
  const uy = dy / len2;
  const wx = p2.x - p0.x;
  const wy = p2.y - p0.y;
  const u0 = wx * ux + wy * uy;
  const ox = wx - dx * u0;
  const oy = wy - dy * u0;
  return niveis.map((nivel) => ({
    ax: p0.x + ox * nivel,
    ay: p0.y + oy * nivel,
    bx: p1.x + ox * nivel,
    by: p1.y + oy * nivel,
    nivel,
  }));
}

/* ---------------- volume profile de faixa fixa ---------------- */

export interface BarraVolume {
  /** fração da faixa (0 = base, 1 = topo) */
  fracao: number;
  /** volume acumulado na faixa */
  volume: number;
}

/**
 * Distribui o volume por faixas de preço dentro de [pMin, pMax].
 * Geometricamente puro: quem fornece as amostras é o provedor de série.
 */
export function distribuirVolume(amostras: AmostraSerie[], pMin: number, pMax: number, faixas: number): BarraVolume[] {
  const n = Math.max(1, Math.round(faixas));
  const altura = pMax - pMin;
  const barras: BarraVolume[] = Array.from({ length: n }, (_, i) => ({
    fracao: n === 1 ? 0 : i / (n - 1),
    volume: 0,
  }));
  if (altura <= 0) return barras;
  for (const a of amostras) {
    const f = (a.p - pMin) / altura;
    if (f < 0 || f > 1) continue;
    const idx = Math.min(n - 1, Math.max(0, Math.floor(f * n)));
    barras[idx].volume += Math.max(0, a.v);
  }
  return barras;
}

/* ---------------- formatação PT-BR ---------------- */

const FMT_DATA = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const FMT_DIA = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
});

/** data/hora (UTC) a partir do tempo em segundos */
export function formatarData(t: number): string {
  if (!Number.isFinite(t)) return "—";
  const ms = t * 1000;
  if (ms < 0) return "—";
  return FMT_DATA.format(new Date(ms));
}

/** apenas dia/mês/ano (UTC) */
export function formatarDia(t: number): string {
  if (!Number.isFinite(t)) return "—";
  const ms = t * 1000;
  if (ms < 0) return "—";
  return FMT_DIA.format(new Date(ms));
}

/** preço com 2 casas, em pt-BR */
export function formatarPreco(p: number): string {
  if (!Number.isFinite(p)) return "—";
  return p.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** percentual com 1 casa */
export function formatarPercentual(v: number): string {
  if (!Number.isFinite(v)) return "—";
  return `${v.toFixed(1)}%`;
}

/* ---------------- catálogo de ferramentas ---------------- */

export interface ItemFerramenta {
  /** identificador usado em Shape.tool */
  id: string;
  /** rótulo em PT-BR */
  rotulo: string;
  /** número de pontos necessários (1, 2, 3, 5 ou -1 para livre) */
  pontos: number;
  /** grupo da barra de ferramentas */
  grupo: string;
}

/** ferramentas novas (as que o TradingView tem e o Chartix não tinha) */
export const FERRAMENTAS_NOVAS: ItemFerramenta[] = [
  { id: "prange", rotulo: "Faixa de preço", pontos: 2, grupo: "Previsão e medição" },
  { id: "daterange", rotulo: "Faixa de datas", pontos: 2, grupo: "Previsão e medição" },
  { id: "rrlong", rotulo: "Posição long (risco/retorno)", pontos: 3, grupo: "Previsão e medição" },
  { id: "rrshort", rotulo: "Posição short (risco/retorno)", pontos: 3, grupo: "Previsão e medição" },
  { id: "regressao", rotulo: "Tendência de regressão", pontos: 3, grupo: "Previsão e medição" },
  { id: "vprofile", rotulo: "Perfil de volume (faixa fixa)", pontos: 2, grupo: "Previsão e medição" },
  { id: "gannfan", rotulo: "Leque de Gann", pontos: 2, grupo: "Gann e Fibonacci" },
  { id: "gannbox", rotulo: "Caixa de Gann", pontos: 2, grupo: "Gann e Fibonacci" },
  { id: "fibfan", rotulo: "Leque de Fibonacci", pontos: 2, grupo: "Gann e Fibonacci" },
  { id: "fibchan", rotulo: "Canal de Fibonacci", pontos: 3, grupo: "Gann e Fibonacci" },
  { id: "fibtime", rotulo: "Zona de tempo de Fibonacci", pontos: 2, grupo: "Gann e Fibonacci" },
  { id: "rotrect", rotulo: "Retângulo rotacionado", pontos: 3, grupo: "Formas geométricas" },
  { id: "bezier", rotulo: "Curva de Bézier", pontos: 3, grupo: "Formas geométricas" },
  { id: "elliott", rotulo: "Onda de Elliott (impulso)", pontos: 5, grupo: "Padrões" },
  { id: "xabcd", rotulo: "Padrão XABCD", pontos: 4, grupo: "Padrões" },
  { id: "ellcorr", rotulo: "Onda de Elliott (correção)", pontos: 3, grupo: "Padrões" },
];

/** catálogo completo de ferramentas (antigas + novas), para a interface */
export const CATALOGO_FERRAMENTAS: ItemFerramenta[] = [
  { id: "none", rotulo: "Cursor", pontos: 0, grupo: "Cursores" },
  { id: "cross", rotulo: "Cruz", pontos: 1, grupo: "Cursores" },
  { id: "trend", rotulo: "Linha de tendência", pontos: 2, grupo: "Linhas e canais" },
  { id: "ray", rotulo: "Raio", pontos: 2, grupo: "Linhas e canais" },
  { id: "hray", rotulo: "Raio horizontal", pontos: 1, grupo: "Linhas e canais" },
  { id: "hline", rotulo: "Linha horizontal", pontos: 1, grupo: "Linhas e canais" },
  { id: "vline", rotulo: "Linha vertical", pontos: 1, grupo: "Linhas e canais" },
  { id: "channel", rotulo: "Canal paralelo", pontos: 3, grupo: "Linhas e canais" },
  { id: "pitchfork", rotulo: "Pitchfork", pontos: 3, grupo: "Linhas e canais" },
  { id: "fib", rotulo: "Retração de Fibonacci", pontos: 2, grupo: "Gann e Fibonacci" },
  { id: "fibext", rotulo: "Extensão de Fibonacci", pontos: 2, grupo: "Gann e Fibonacci" },
  { id: "triangle", rotulo: "Triângulo", pontos: 3, grupo: "Padrões" },
  { id: "pos", rotulo: "Posição (risco/retorno)", pontos: 3, grupo: "Previsão e medição" },
  { id: "measure", rotulo: "Medir", pontos: 2, grupo: "Previsão e medição" },
  { id: "arrow", rotulo: "Seta", pontos: 2, grupo: "Previsão e medição" },
  { id: "rect", rotulo: "Retângulo", pontos: 2, grupo: "Formas geométricas" },
  { id: "ellipse", rotulo: "Elipse", pontos: 2, grupo: "Formas geométricas" },
  { id: "text", rotulo: "Texto", pontos: 1, grupo: "Anotação" },
  { id: "brush", rotulo: "Pincel", pontos: -1, grupo: "Anotação" },
  { id: "eraser", rotulo: "Borracha", pontos: 1, grupo: "Borracha e modos" },
  ...FERRAMENTAS_NOVAS,
];

/** grupo de ferramentas da barra (mesma divisão do TradingView) */
export interface GrupoFerramentas {
  nome: string;
  itens: { id: string; rotulo: string }[];
}

const ORDEM_GRUPOS = [
  "Cursores",
  "Linhas e canais",
  "Gann e Fibonacci",
  "Padrões",
  "Previsão e medição",
  "Formas geométricas",
  "Anotação",
  "Borracha e modos",
];

/**
 * Barra de ferramentas montada a partir do catálogo: é o contrato que o
 * terminal (motor.ts) consome para listar as ferramentas em PT-BR.
 */
export function gruposFerramentas(): GrupoFerramentas[] {
  const nomes = new Set(CATALOGO_FERRAMENTAS.map((f) => f.grupo));
  const grupos: GrupoFerramentas[] = [];
  for (const nome of ORDEM_GRUPOS) {
    if (!nomes.has(nome)) continue;
    grupos.push({
      nome,
      itens: CATALOGO_FERRAMENTAS.filter((f) => f.grupo === nome).map((f) => ({ id: f.id, rotulo: f.rotulo })),
    });
  }
  return grupos;
}

/** conjunto com os ids das ferramentas novas (usado no teste de acerto e na validação) */
export const IDS_FERRAMENTAS_NOVAS = new Set(FERRAMENTAS_NOVAS.map((f) => f.id));

/** rótulo PT-BR de qualquer ferramenta (antiga ou nova) */
export function rotuloFerramenta(id: string): string {
  return CATALOGO_FERRAMENTAS.find((f) => f.id === id)?.rotulo ?? id;
}
