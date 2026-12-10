/**
 * Camada de desenho do motor Chartix — conjunto completo.
 * Cada ferramenta declara quantos pontos precisa (1 a 5 ou livre).
 * Render em canvas puro, sem biblioteca de terceiros.
 *
 * Ferramentas de paridade com o TradingView (22 medidas) implementadas aqui:
 *   Ray, HorzRay, HorzLine, TrendLine, ParallelChannel, FibRetracement,
 *   TrendBasedFibExtension, VertLine, PriceRange, RiskRewardLong,
 *   RiskRewardShort, Arrow, DateRange, BezierQuadro, Rectangle, Ellipse,
 *   FixedRangeVolumeProfile, GannFan, RegressionTrend, RotatedRectangle,
 *   ElliottImpulse, ElliottCorrection.
 *
 * A matemática pura mora em `draw-extras.ts` (sem DOM, testável em Node).
 * Rótulos e textos em PT-BR.
 */

import { padraoXABCD, lequeFibonacci } from "./ferramentas-set2.ts";
import {
  bezierQuadratica,
  distanciaPolyline,
  distanciaSegmento,
  distribuirVolume,
  formatarData,
  formatarPreco,
  niveisFibCanal,
  pontoNoPoligono,
  precoNaRegressao,
  raiosGann,
  regressaoPreco,
  retanguloRotacionado,
  type AmostraSerie,
  type Ponto2D,
  type ProvedorSerie,
} from "./draw-extras.ts";

export {
  CATALOGO_FERRAMENTAS,
  FERRAMENTAS_NOVAS,
  IDS_FERRAMENTAS_NOVAS,
  gruposFerramentas,
  rotuloFerramenta,
  type GrupoFerramentas,
  type ItemFerramenta,
} from "./draw-extras.ts";

export type Tool =
  | "none"
  | "trend"
  | "ray"
  | "hray"
  | "hline"
  | "vline"
  | "cross"
  | "channel"
  | "pitchfork"
  | "triangle"
  | "rect"
  | "ellipse"
  | "fib"
  | "fibext"
  | "arrow"
  | "text"
  | "measure"
  | "pos"
  | "brush"
  | "eraser"
  /* --- ferramentas novas (paridade com o TradingView) --- */
  | "prange"
  | "daterange"
  | "rrlong"
  | "rrshort"
  | "regressao"
  | "vprofile"
  | "gannfan"
  | "fibchan"
  | "fibtime"
  | "rotrect"
  | "bezier"
  | "elliott"
  | "ellcorr"
  | "xabcd"
  | "gannbox"
  | "fibfan";

export interface Pt {
  t: number;
  p: number;
}

export interface Estilo {
  cor: string;
  largura: number;
  tracejado: number[];
  opacidade: number;
  direita?: boolean;
  esquerda?: boolean;
  preenchida?: boolean;
  /** nº de faixas do perfil de volume (padrão 12) */
  faixas?: number;
  /** mostra rótulos/legendas junto ao desenho */
  rotulo?: boolean;
}

export interface Shape {
  id: number;
  tool: Exclude<Tool, "none">;
  pts: Pt[];
  color: string;
  text?: string;
  locked?: boolean;
  hidden?: boolean;
  estilo?: Estilo;
}

export interface Geo {
  width: number;
  plotW: number;
  plotH: number;
  xOfTime(t: number): number | null;
  yOfPrice(p: number): number;
  priceOfY(y: number): number;
  timeAtX(x: number): number;
}

const PONTOS: Record<Exclude<Tool, "none">, number> = {
  trend: 2, ray: 2, hray: 1, hline: 1, vline: 1, cross: 1,
  channel: 3, pitchfork: 3, triangle: 3,
  rect: 2, ellipse: 2, fib: 2, fibext: 2, arrow: 2,
  text: 1, measure: 2, pos: 3, brush: -1, eraser: 1,
  /* --- ferramentas novas --- */
  prange: 2, daterange: 2, rrlong: 3, rrshort: 3,
  regressao: 3, vprofile: 2,
  gannfan: 2, fibchan: 3, fibtime: 2,
  rotrect: 3, bezier: 3,
  elliott: 5, ellcorr: 3,
  xabcd: 4, gannbox: 2, fibfan: 2,
};

/** todas as ferramentas que podem virar um Shape (para validar a persistência) */
const FERRAMENTAS_VALIDAS = new Set<string>(Object.keys(PONTOS));

const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FIBEXT = [0, 0.618, 1, 1.618, 2.618];

let seq = 1;

export class Drawings {
  shapes: Shape[] = [];
  tool: Tool = "none";
  color = "#2962ff";
  selected: number | null = null;
  magnet = true;
  manterAtiva = false;
  onToolChange?: (t: Tool) => void;
  estilo: Estilo = { cor: "#2962ff", largura: 1.5, tracejado: [], opacidade: 1, direita: false, esquerda: false };
  private pending: Pt[] = [];
  private refazerPilha: Shape[][] = [];
  private undoStack: Shape[][] = [];
  onChange?: () => void;
  /**
   * Provedor de amostras (tempo, preço, volume) usado apenas pelo perfil de
   * volume de faixa fixa. É injetado por quem tem os dados do gráfico; sem ele
   * a ferramenta desenha a faixa, mas não inventa barras de volume.
   */
  private provedorSerie: ProvedorSerie | null = null;

  /** injeta o provedor de série (ex.: (t0, t1) => velas do intervalo) */
  setSerieProvedor(fn: ProvedorSerie | null) {
    this.provedorSerie = fn;
    this.onChange?.();
  }

  static pontos(t: Exclude<Tool, "none">): number {
    return PONTOS[t] ?? 2;
  }

  /** quantos pontos faltam para fechar o desenho em construção */
  faltam(): number {
    if (this.tool === "none") return 0;
    const precisa = PONTOS[this.tool as Exclude<Tool, "none">] ?? 0;
    if (precisa < 0) return 0;
    return Math.max(0, precisa - this.pending.length);
  }

  setTool(t: Tool) {
    this.tool = t;
    this.pending = [];
    if (t !== "none") this.selected = null;
  }

  /* ---------------- entrada ---------------- */
  click(x: number, y: number, g: Geo) {
    if (this.tool === "eraser") {
      const alvo = this.objetosEm(x, y, g);
      if (alvo !== null) {
        this.undoStack.push(this.snapshot());
        this.shapes = this.shapes.filter((s) => s.id !== alvo);
        this.selected = null;
        this.onChange?.();
      }
      return;
    }
    if (this.tool === "none") {
      this.selected = this.hit(x, y, g);
      return;
    }
    if (x > g.plotW) return;

    const pt: Pt = { t: g.timeAtX(x), p: g.priceOfY(y) };
    const precisa = PONTOS[this.tool as Exclude<Tool, "none">];

    if (this.tool === "text") {
      const texto = typeof window !== "undefined" ? window.prompt("Texto do desenho:", "") : null;
      if (!texto) return;
      return this.commit({ tool: "text", pts: [pt], text: texto.slice(0, 120) });
    }

    if (this.tool === "brush") {
      this.pending.push(pt);
      return; // fecha no mouseup
    }

    if (precisa === 1) {
      return this.commit({ tool: this.tool as Shape["tool"], pts: [pt] });
    }

    this.pending.push(pt);
    if (this.pending.length >= precisa) {
      this.commit({ tool: this.tool as Shape["tool"], pts: [...this.pending] });
      this.pending = [];
    }
  }

  addBrushPoint(x: number, y: number, g: Geo) {
    if (this.tool !== "brush" || x > g.plotW) return;
    this.pending.push({ t: g.timeAtX(x), p: g.priceOfY(y) });
  }

  finishBrush() {
    if (this.tool === "brush" && this.pending.length > 1) {
      this.commit({ tool: "brush", pts: [...this.pending] });
    }
    this.pending = [];
  }

  cancel() {
    this.pending = [];
    this.tool = "none";
    this.selected = null;
  }

  /* ---------------- estado ---------------- */
  private snapshot(): Shape[] {
    return this.shapes.map((s) => ({ ...s, pts: s.pts.map((p) => ({ ...p })) }));
  }

  private commit(s: Omit<Shape, "id" | "color">) {
    this.undoStack.push(this.snapshot());
    this.refazerPilha = [];
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.shapes.push({ id: seq++, color: this.estilo.cor, estilo: { ...this.estilo }, ...s });
    this.onChange?.();
    if (!this.manterAtiva) {
      this.tool = "none";
      this.pending = [];
      this.onToolChange?.("none");
    }
  }

  undo() {
    const anterior = this.undoStack.pop();
    if (!anterior) return;
    // guarda o estado atual para o "refazer" funcionar depois de desfazer
    this.refazerPilha.push(this.snapshot());
    if (this.refazerPilha.length > 60) this.refazerPilha.shift();
    this.shapes = anterior;
    this.selected = null;
    this.onChange?.();
  }

  removeSelected() {
    if (this.selected === null) return;
    this.undoStack.push(this.snapshot());
    this.shapes = this.shapes.filter((s) => s.id !== this.selected);
    this.selected = null;
    this.onChange?.();
  }

  toggleLock() {
    const s = this.shapes.find((x) => x.id === this.selected);
    if (!s) return;
    s.locked = !s.locked;
    this.onChange?.();
  }

  toggleHidden() {
    const s = this.shapes.find((x) => x.id === this.selected);
    if (!s) return;
    s.hidden = !s.hidden;
    this.onChange?.();
  }

  aplicarEstilo(novo: Partial<Estilo>, noSelecionado: boolean) {
    this.estilo = { ...this.estilo, ...novo };
    if (noSelecionado && this.selected !== null) {
      const alvo = this.shapes.find((x) => x.id === this.selected);
      if (alvo) {
        this.undoStack.push(this.snapshot());
        alvo.estilo = { ...(alvo.estilo ?? this.estilo), ...novo };
        alvo.color = alvo.estilo.cor;
        this.onChange?.();
      }
    }
  }

  listar() {
    return this.shapes.map((x) => ({ id: x.id, tool: x.tool, oculto: Boolean(x.hidden), travado: Boolean(x.locked) }));
  }

  remover(id: number) {
    this.undoStack.push(this.snapshot());
    this.shapes = this.shapes.filter((x) => x.id !== id);
    if (this.selected === id) this.selected = null;
    this.onChange?.();
  }

  alternar(id: number) {
    const alvo = this.shapes.find((x) => x.id === id);
    if (!alvo) return;
    this.undoStack.push(this.snapshot());
    alvo.hidden = !alvo.hidden;
    this.onChange?.();
  }

  apagarSelecionado() {
    if (this.selected === null) return;
    this.undoStack.push(this.snapshot());
    this.shapes = this.shapes.filter((s) => s.id !== this.selected);
    this.selected = null;
    this.onChange?.();
  }

  duplicarSelecionado() {
    const s = this.shapes.find((x) => x.id === this.selected);
    if (!s) return;
    this.undoStack.push(this.snapshot());
    const copia: Shape = { ...s, id: seq++, pts: s.pts.map((p) => ({ t: p.t, p: p.p })) };
    this.shapes.push(copia);
    this.selected = copia.id;
    this.onChange?.();
  }

  alternarBloqueio() {
    const s = this.shapes.find((x) => x.id === this.selected);
    if (!s) return;
    s.locked = !s.locked;
    this.onChange?.();
  }

  alternarOculto() {
    const s = this.shapes.find((x) => x.id === this.selected);
    if (!s) return;
    s.hidden = !s.hidden;
    this.selected = s.hidden ? null : s.id;
    this.onChange?.();
  }

  trazerParaFrente() {
    const s = this.shapes.find((x) => x.id === this.selected);
    if (!s) return;
    this.shapes = [...this.shapes.filter((x) => x.id !== s.id), s];
    this.onChange?.();
  }

  refazer() {
    if (!this.refazerPilha.length) return;
    this.undoStack.push(this.snapshot());
    this.shapes = this.refazerPilha.pop()!;
    this.selected = null;
    this.onChange?.();
  }

  /** lista pública para a árvore de objetos */
  get objetos() {
    return this.shapes.map((x) => ({
      id: x.id,
      tool: x.tool,
      pontos: x.pts.length,
      oculto: Boolean(x.hidden),
      bloqueado: Boolean(x.locked),
    }));
  }

  alternarVisivelPorId(id: number) {
    const s = this.shapes.find((x) => x.id === id);
    if (!s) return;
    s.hidden = !s.hidden;
    this.onChange?.();
  }

  alternarBloqueioPorId(id: number) {
    const s = this.shapes.find((x) => x.id === id);
    if (!s) return;
    s.locked = !s.locked;
    this.onChange?.();
  }

  clear() {
    if (!this.shapes.length) return;
    this.undoStack.push(this.snapshot());
    this.shapes = [];
    this.selected = null;
    this.onChange?.();
  }

  moveSelected(dx: number, dy: number, g: Geo) {
    if (this.selected === null) return;
    const s = this.shapes.find((x) => x.id === this.selected);
    if (!s || s.locked) return;
    const dt = Math.abs(g.timeAtX(0) - g.timeAtX(Math.abs(dx) + 1)) * Math.sign(dx || 1);
    const dp = Math.abs(g.priceOfY(0) - g.priceOfY(Math.abs(dy) + 1)) * Math.sign(dy || 1);
    for (const p of s.pts) {
      p.t -= dt;
      p.p += dp;
    }
  }

  serialize(): string {
    return JSON.stringify({ shapes: this.shapes, seq });
  }

  load(raw: string | null) {
    if (!raw) return;
    try {
      const d = JSON.parse(raw) as { shapes: Shape[]; seq?: number };
      if (Array.isArray(d.shapes)) {
        this.shapes = d.shapes.filter((s) => s && Array.isArray(s.pts) && s.pts.length > 0 && FERRAMENTAS_VALIDAS.has(s.tool));
        seq = Math.max(seq, d.seq ?? 0, ...this.shapes.map((s) => s.id + 1), 1);
      }
    } catch {
      /* dado inválido: começa vazio */
    }
  }

  /* ---------------- hit test ---------------- */
  private hit(x: number, y: number, g: Geo): number | null {
    for (let i = this.shapes.length - 1; i >= 0; i--) {
      const s = this.shapes[i];
      if (s.hidden || s.locked) continue;
      const p0 = s.pts[0];
      if (s.tool === "hline") {
        if (Math.abs(g.yOfPrice(p0.p) - y) < 6) return s.id;
        continue;
      }
      if (s.tool === "vline") {
        const xv = g.xOfTime(p0.t);
        if (xv !== null && Math.abs(xv - x) < 6) return s.id;
        continue;
      }
      if (s.tool === "text") {
        const xv = g.xOfTime(p0.t);
        const yv = g.yOfPrice(p0.p);
        if (xv !== null && Math.abs(xv - x) < 60 && Math.abs(yv - y) < 14) return s.id;
        continue;
      }
      const preciso = this.hitNovo(s, x, y, g);
      if (preciso !== null) {
        if (preciso) return s.id;
        continue;
      }
      const xs = s.pts.map((p) => g.xOfTime(p.t)).filter((v): v is number => v !== null);
      if (!xs.length) continue;
      const ys = s.pts.map((p) => g.yOfPrice(p.p));
      if (
        x >= Math.min(...xs) - 4 && x <= Math.max(...xs) + 4 &&
        y >= Math.min(...ys) - 4 && y <= Math.max(...ys) + 4
      ) return s.id;
    }
    return null;
  }

  /**
   * Teste de acerto preciso das ferramentas novas: usa a geometria real
   * (distância até a curva/polilinha/linha) em vez da caixa envolvente.
   * Devolve null quando a ferramenta não tem teste próprio.
   */
  private hitNovo(s: Shape, x: number, y: number, g: Geo): boolean | null {
    const px = s.pts.map((p) => g.xOfTime(p.t));
    const py = s.pts.map((p) => g.yOfPrice(p.p));
    const tela = (i: number): Ponto2D | null => (px[i] === null ? null : { x: px[i] as number, y: py[i] });

    switch (s.tool) {
      case "prange": {
        const a = tela(0), b = tela(1);
        if (!a || !b) return null;
        const topo = Math.min(a.y, b.y);
        const base = Math.max(a.y, b.y);
        return y >= topo - 4 && y <= base + 4;
      }

      case "daterange": {
        const a = tela(0), b = tela(1);
        if (!a || !b) return null;
        const esq = Math.min(a.x, b.x);
        const dir = Math.max(a.x, b.x);
        return x >= esq - 4 && x <= dir + 4;
      }

      case "bezier": {
        const a = tela(0), c = tela(1), d = tela(2);
        if (!a || !c || !d) return null;
        return distanciaPolyline(bezierQuadratica(a, c, d, 40), x, y) < 7;
      }

      case "elliott":
      case "ellcorr": {
        const pts = s.pts.map((_, i) => tela(i)).filter((p): p is Ponto2D => p !== null);
        if (pts.length < 2) return null;
        return distanciaPolyline(pts, x, y) < 7;
      }

      case "fibtime": {
        const a = tela(0), b = tela(1);
        if (!a || !b) return null;
        const t0 = Math.min(s.pts[0].t, s.pts[1].t);
        const t1 = Math.max(s.pts[0].t, s.pts[1].t);
        return FIB.some((lv) => {
          const t = t0 + (t1 - t0) * lv;
          const xv = g.xOfTime(t);
          return xv !== null && Math.abs(xv - x) < 6;
        });
      }

      case "fibchan": {
        const a = tela(0), b = tela(1), c = tela(2);
        if (!a || !b || !c) return null;
        return niveisFibCanal(a, b, c, FIB).some(
          (n) => distanciaSegmento(x, y, n.ax, n.ay, n.bx, n.by) < 6,
        );
      }

      case "gannfan": {
        const a = tela(0), b = tela(1);
        if (!a || !b) return null;
        const raios = raiosGann(s.pts[0], s.pts[1]);
        if (!raios.length) return null;
        const tFim = g.timeAtX(g.plotW);
        return raios.some((r) => {
          const pFim = s.pts[0].p + r.inclinacao * (tFim - s.pts[0].t);
          const yFim = g.yOfPrice(pFim);
          return distanciaSegmento(x, y, a.x, a.y, g.plotW, yFim) < 6;
        });
      }

      case "rotrect": {
        const a = tela(0), b = tela(1), c = tela(2);
        if (!a || !b || !c) return null;
        const cantos = retanguloRotacionado(a, b, c);
        if (pontoNoPoligono(cantos, x, y)) return true;
        return distanciaPolyline([...cantos, cantos[0]], x, y) < 6;
      }

      case "regressao": {
        if (s.pts.length < 2) return null;
        const r = regressaoPreco(s.pts);
        if (!r) return null;
        const t0 = s.pts[0].t;
        const t1 = s.pts[s.pts.length - 1].t;
        const x0 = px[0] as number;
        const x1 = px[s.pts.length - 1] as number;
        const y0 = g.yOfPrice(precoNaRegressao(r, t0));
        const y1 = g.yOfPrice(precoNaRegressao(r, t1));
        return distanciaSegmento(x, y, x0, y0, x1, y1) < 7;
      }

      case "vprofile": {
        const a = tela(0), b = tela(1);
        if (!a || !b) return null;
        const topo = Math.min(a.y, b.y);
        const base = Math.max(a.y, b.y);
        const esq = Math.min(a.x, b.x);
        const dir = Math.max(a.x, b.x);
        return x >= esq - 4 && x <= dir + 4 && y >= topo - 4 && y <= base + 4;
      }

      case "rrlong":
      case "rrshort": {
        const pts = s.pts.map((_, i) => tela(i)).filter((p): p is Ponto2D => p !== null);
        if (pts.length < 3) return null;
        return distanciaPolyline(pts, x, y) < 8;
      }

      case "xabcd": {
        if (s.pts.length < 4) return null;
        const padrao = padraoXABCD(s.pts.map((p) => ({ t: p.t, p: p.p })));
        if (!padrao) return null;
        const pontos = [padrao.X, padrao.A, padrao.B, padrao.C, padrao.D].map((a) => {
          const px = g.xOfTime(a.t);
          return px === null ? null : { x: px, y: g.yOfPrice(a.p) };
        });
        if (pontos.some((p) => p === null)) return null;
        return distanciaPolyline(pontos as Ponto2D[], x, y) < 7;
      }

      case "fibfan": {
        const a = tela(0), b = tela(1);
        if (!a || !b) return null;
        const linhas = lequeFibonacci({ t: s.pts[0].t, p: s.pts[0].p }, { t: s.pts[1].t, p: s.pts[1].p });
        const tFim = g.timeAtX(g.plotW);
        return linhas.some((ln) => {
          const pFim = s.pts[0].p + ln.inclinacao * (tFim - s.pts[0].t);
          const yFim = g.yOfPrice(pFim);
          return distanciaSegmento(x, y, a.x, a.y, g.plotW, yFim) < 6;
        });
      }

      case "gannbox": {
        const a = tela(0), b = tela(1);
        if (!a || !b) return null;
        const c1 = { x: b.x, y: a.y };
        const c2 = { x: b.x, y: b.y };
        const c3 = { x: a.x, y: b.y };
        return (
          distanciaSegmento(x, y, a.x, a.y, c1.x, c1.y) < 6 ||
          distanciaSegmento(x, y, c1.x, c1.y, c2.x, c2.y) < 6 ||
          distanciaSegmento(x, y, c2.x, c2.y, c3.x, c3.y) < 6 ||
          distanciaSegmento(x, y, c3.x, c3.y, a.x, a.y) < 6
        );
      }

      default:
        return null;
    }
  }

  /* ---------------- desenho ---------------- */

  /** amostras (tempo, preço, volume) do intervalo, quando há provedor de série */
  private amostrasDaFaixa(t0: number, t1: number): AmostraSerie[] {
    if (!this.provedorSerie) return [];
    const a = Math.min(t0, t1);
    const b = Math.max(t0, t1);
    try {
      const lista = this.provedorSerie(a, b);
      return Array.isArray(lista) ? lista : [];
    } catch {
      return [];
    }
  }

  render(ctx: CanvasRenderingContext2D, g: Geo) {
    for (const s of this.shapes) {
      if (s.hidden) continue;
      this.renderShape(ctx, s, g, s.id === this.selected);
    }
    if (this.pending.length) {
      this.renderShape(
        ctx,
        {
          id: -1,
          tool: (this.tool === "none" ? "trend" : this.tool) as Shape["tool"],
          pts: this.pending,
          color: "rgba(148,163,184,0.9)",
        },
        g,
        false,
      );
    }
  }

  /** desenha as alças (ponto inicial e final) do desenho selecionado */
  private desenharAncoras(ctx: CanvasRenderingContext2D, s: Shape, g: Geo) {
    ctx.save();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    for (let i = 0; i < s.pts.length; i++) {
      const px = g.xOfTime(s.pts[i].t);
      if (px === null) continue;
      const py = g.yOfPrice(s.pts[i].p);
      const inicial = i === 0;
      ctx.beginPath();
      ctx.arc(px, py, inicial ? 5.5 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = inicial ? "#2962ff" : "#0b0e15";
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = "#e2e8f0";
      ctx.stroke();
    }
    // alça central (mover o objeto inteiro)
    if (s.pts.length >= 2) {
      const a = s.pts[0];
      const b = s.pts[s.pts.length - 1];
      const mx = g.xOfTime((a.t + b.t) / 2);
      const my = g.yOfPrice((a.p + b.p) / 2);
      if (mx !== null) {
        ctx.beginPath();
        ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = "#94a3b8";
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /** id do objeto sob o cursor (borracha) */
  objetosEm(x: number, y: number, g: Geo): number | null {
    let melhor: number | null = null;
    let menor = 8;
    for (const s of this.shapes) {
      if (s.hidden) continue;
      for (const p of s.pts) {
        const px = g.xOfTime(p.t);
        if (px === null) continue;
        const py = g.yOfPrice(p.p);
        const dist = Math.hypot(px - x, py - y);
        if (dist < menor) { menor = dist; melhor = s.id; }
      }
    }
    return melhor;
  }

  /** índice da âncora sob o cursor (para arrastar o ponto) */
  ancoraEm(x: number, y: number, g: Geo): number | null {
    if (this.selected === null) return null;
    const s = this.shapes.find((sh) => sh.id === this.selected);
    if (!s) return null;
    for (let i = 0; i < s.pts.length; i++) {
      const px = g.xOfTime(s.pts[i].t);
      if (px === null) continue;
      const py = g.yOfPrice(s.pts[i].p);
      if (Math.hypot(px - x, py - y) <= 8) return i;
    }
    return null;
  }

  /** move uma âncora do desenho selecionado */
  moverPonto(idx: number, x: number, y: number, g: Geo) {
    const s = this.shapes.find((sh) => sh.id === this.selected);
    if (!s || !s.pts[idx]) return;
    s.pts[idx] = { t: g.timeAtX(x), p: g.priceOfY(y) };
    this.onChange?.();
  }

  private renderShape(ctx: CanvasRenderingContext2D, s: Shape, g: Geo, sel: boolean) {
    const est = s.estilo ?? { cor: s.color, largura: 1.5, tracejado: [], opacidade: 1 };
    const cor = est.cor;
    /** rótulo de texto (some quando o estilo pede para não mostrar) */
    const rot = (texto: string, px: number, py: number, c: string) => {
      if (est.rotulo === false) return;
      tag(ctx, texto, px, py, c);
    };
    ctx.save();
    ctx.strokeStyle = cor;
    ctx.fillStyle = cor;
    ctx.lineWidth = sel ? est.largura + 0.9 : est.largura;
    ctx.globalAlpha = est.opacidade;
    ctx.setLineDash(est.tracejado);

    const p0 = s.pts[0];
    const y0 = g.yOfPrice(p0.p);

    if (s.tool === "hline") {
      linha(ctx, 0, y0, g.plotW, y0);
      tag(ctx, p0.p.toFixed(2), g.plotW - 58, y0 - 4, cor);
      ctx.restore();
      return;
    }

    if (s.tool === "vline") {
      const x0 = g.xOfTime(p0.t);
      if (x0 !== null) linha(ctx, x0, 0, x0, g.plotH);
      ctx.restore();
      return;
    }

    if (s.tool === "cross") {
      const x0 = g.xOfTime(p0.t);
      if (x0 !== null) {
        ctx.setLineDash([4, 3]);
        linha(ctx, 0, y0, g.plotW, y0);
        linha(ctx, x0, 0, x0, g.plotH);
        ctx.setLineDash([]);
      }
      ctx.restore();
      return;
    }

    if (s.tool === "text") {
      const x0 = g.xOfTime(p0.t);
      if (x0 !== null) tag(ctx, s.text || "texto", x0, y0, cor);
      ctx.restore();
      return;
    }

    const x = s.pts.map((p) => g.xOfTime(p.t));
    const y = s.pts.map((p) => g.yOfPrice(p.p));
    // completa com null os pontos que a ferramenta ainda exige (pré-visualização)
    const precisa = PONTOS[s.tool] ?? 2;
    while (x.length < precisa) {
      x.push(null);
      y.push(0);
    }
    if (x[0] === null) {
      ctx.restore();
      return;
    }

    switch (s.tool) {
      case "trend": {
        if (x[1] === null) break;
        let ax = x[0];
        let ay = y[0];
        let bx = x[1];
        let by = y[1];
        const dx = bx - ax;
        const dy = by - ay;
        if (dx !== 0) {
          if (est.direita) {
            const k = (g.plotW - bx) / dx;
            if (k > 0) { bx += dx * k; by += dy * k; }
          }
          if (est.esquerda) {
            const k = (0 - ax) / dx;
            if (k < 0) { ax += dx * k; ay += dy * k; }
          }
        }
        linha(ctx, ax, ay, bx, by);
        break;
      }

      case "ray": {
        if (x[1] === null) break;
        const dx = x[1] - x[0];
        const dy = y[1] - y[0];
        const k = dx === 0 ? 0 : (g.plotW - x[0]) / dx;
        linha(ctx, x[0], y[0], x[0] + dx * k, y[0] + dy * k);
        break;
      }

      case "hray": {
        const yy = g.yOfPrice(s.pts[0].p);
        linha(ctx, x[0], yy, g.plotW, yy);
        tag(ctx, s.pts[0].p.toFixed(2), g.plotW - 58, yy - 4, cor);
        break;
      }

      case "arrow": {
        if (x[1] === null) break;
        linha(ctx, x[0], y[0], x[1], y[1]);
        const ang = Math.atan2(y[1] - y[0], x[1] - x[0]);
        ctx.beginPath();
        ctx.moveTo(x[1], y[1]);
        ctx.lineTo(x[1] - 10 * Math.cos(ang - 0.4), y[1] - 10 * Math.sin(ang - 0.4));
        ctx.lineTo(x[1] - 10 * Math.cos(ang + 0.4), y[1] - 10 * Math.sin(ang + 0.4));
        ctx.closePath();
        ctx.fill();
        break;
      }

      case "rect":
        if (x[1] === null) break;
        caixa(ctx, x[0], y[0], x[1], y[1], est.preenchida ? comAlfa(cor, 0.14) : "transparent");
        break;

      case "ellipse": {
        if (x[1] === null) break;
        ctx.beginPath();
        ctx.ellipse((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, Math.abs(x[1] - x[0]) / 2, Math.abs(y[1] - y[0]) / 2, 0, 0, Math.PI * 2);
        if (est.preenchida) {
          ctx.fillStyle = comAlfa(cor, 0.14);
          ctx.fill();
        }
        ctx.stroke();
        break;
      }

      case "triangle": {
        if (x[1] === null || x[2] === null) break;
        ctx.beginPath();
        ctx.moveTo(x[0], y[0]);
        ctx.lineTo(x[1], y[1]);
        ctx.lineTo(x[2], y[2]);
        ctx.closePath();
        if (est.preenchida) {
          ctx.fillStyle = comAlfa(cor, 0.14);
          ctx.fill();
        }
        ctx.stroke();
        break;
      }

      case "channel": {
        if (x[1] === null || x[2] === null) break;
        const dx = x[1] - x[0];
        const dy = y[1] - y[0];
        const inclinacao = dx === 0 ? 0 : dy / dx;
        const off = y[2] - (y[0] + (x[2] - x[0]) * inclinacao);
        linha(ctx, x[0], y[0], x[1], y[1]);
        linha(ctx, x[0], y[0] + off, x[1], y[1] + off);
        ctx.setLineDash([4, 3]);
        linha(ctx, x[0], y[0], x[0], y[0] + off);
        linha(ctx, x[1], y[1], x[1], y[1] + off);
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(41,98,255,0.06)";
        ctx.beginPath();
        ctx.moveTo(x[0], y[0]);
        ctx.lineTo(x[1], y[1]);
        ctx.lineTo(x[1], y[1] + off);
        ctx.lineTo(x[0], y[0] + off);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case "pitchfork": {
        if (x[1] === null || x[2] === null) break;
        const mx = (x[1] + x[2]) / 2;
        const my = (y[1] + y[2]) / 2;
        linha(ctx, x[0], y[0], mx, my);
        const k = (g.plotW - x[0]) / Math.max(1, mx - x[0]);
        ctx.setLineDash([5, 4]);
        linha(ctx, x[1], y[1], x[1] + (mx - x[0]) * k, y[1] + (my - y[0]) * k);
        linha(ctx, x[2], y[2], x[2] + (mx - x[0]) * k, y[2] + (my - y[0]) * k);
        ctx.setLineDash([]);
        break;
      }

      case "fib":
      case "fibext": {
        if (x[1] === null) break;
        const niveis = s.tool === "fib" ? FIB : FIBEXT;
        for (const lv of niveis) {
          const yy = y[0] + (y[1] - y[0]) * lv;
          ctx.globalAlpha = lv === 0.5 ? 1 : 0.75;
          linha(ctx, Math.min(x[0], x[1]), yy, Math.max(x[0], x[1]), yy);
          tag(ctx, `${(lv * 100).toFixed(1)}%  ${g.priceOfY(yy).toFixed(2)}`, Math.max(x[0], x[1]) + 6, yy - 3, cor);
        }
        ctx.globalAlpha = 1;
        break;
      }

      case "measure": {
        if (x[1] === null) break;
        const dp = s.pts[1].p - s.pts[0].p;
        const pct = (dp / (s.pts[0].p || 1)) * 100;
        const corM = dp >= 0 ? "#10b981" : "#ef4444";
        caixa(ctx, x[0], y[0], x[1], y[1], dp >= 0 ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)", corM);
        tag(ctx, `${dp >= 0 ? "+" : ""}${dp.toFixed(2)} (${pct.toFixed(2)}%)`, Math.min(x[0], x[1]) + 6, Math.min(y[0], y[1]) - 6, corM);
        break;
      }

      case "pos": {
        if (x[1] === null || x[2] === null) break;
        const entrada = y[0];
        const stop = y[1];
        const alvo = y[2];
        caixa(ctx, x[0], Math.min(entrada, stop), x[0] + 120, Math.max(entrada, stop), "rgba(239,68,68,0.18)", "#ef4444");
        caixa(ctx, x[0], Math.min(entrada, alvo), x[0] + 120, Math.max(entrada, alvo), "rgba(16,185,129,0.18)", "#10b981");
        const risco = Math.abs(s.pts[0].p - s.pts[1].p);
        const ret = Math.abs(s.pts[2].p - s.pts[0].p);
        tag(ctx, `R:R ${risco ? (ret / risco).toFixed(2) : "—"}`, x[0] + 126, entrada, "#e2e8f0");
        break;
      }

      /* --- ferramentas novas: paridade com o TradingView --- */

      case "prange": {
        // Faixa de preço: banda horizontal entre dois níveis, com rótulo de preço
        if (x[1] === null) break;
        const topo = Math.min(y[0], y[1]);
        const base = Math.max(y[0], y[1]);
        ctx.fillStyle = comAlfa(cor, est.preenchida ? 0.22 : 0.1);
        ctx.fillRect(0, topo, g.plotW, base - topo);
        linha(ctx, 0, topo, g.plotW, topo);
        linha(ctx, 0, base, g.plotW, base);
        rot(formatarPreco(g.priceOfY(topo)), g.plotW - 66, topo - 3, cor);
        rot(formatarPreco(g.priceOfY(base)), g.plotW - 66, base + 11, cor);
        break;
      }

      case "daterange": {
        // Faixa de datas: banda vertical entre dois instantes
        if (x[1] === null) break;
        const esq = Math.min(x[0], x[1]);
        const dir = Math.max(x[0], x[1]);
        ctx.fillStyle = comAlfa(cor, est.preenchida ? 0.2 : 0.1);
        ctx.fillRect(esq, 0, dir - esq, g.plotH);
        linha(ctx, esq, 0, esq, g.plotH);
        linha(ctx, dir, 0, dir, g.plotH);
        const t0 = Math.min(s.pts[0].t, s.pts[1].t);
        const t1 = Math.max(s.pts[0].t, s.pts[1].t);
        rot(formatarData(t0), esq + 4, g.plotH - 8, cor);
        rot(formatarData(t1), Math.max(esq + 4, dir - 66), g.plotH - 8, cor);
        break;
      }

      case "rrlong":
      case "rrshort": {
        // Posição long/short: entrada, stop e alvo
        if (x[1] === null || x[2] === null) break;
        const entrada = y[0];
        const stop = y[1];
        const alvo = y[2];
        const lx = x[0];
        caixa(ctx, lx, Math.min(entrada, stop), lx + 110, Math.max(entrada, stop), "rgba(239,68,68,0.18)", "#ef4444");
        caixa(ctx, lx, Math.min(entrada, alvo), lx + 110, Math.max(entrada, alvo), "rgba(16,185,129,0.18)", "#10b981");
        const risco = Math.abs(s.pts[0].p - s.pts[1].p);
        const retorno = Math.abs(s.pts[2].p - s.pts[0].p);
        const rr = risco ? (retorno / risco).toFixed(2) : "—";
        const pctRisco = ((risco / (s.pts[0].p || 1)) * 100).toFixed(2);
        const pctRet = ((retorno / (s.pts[0].p || 1)) * 100).toFixed(2);
        const lado = s.tool === "rrlong" ? "Long" : "Short";
        rot(`${lado}  R:R ${rr}`, lx + 116, entrada, "#e2e8f0");
        rot(`Stop ${formatarPreco(s.pts[1].p)} (${pctRisco}%)`, lx + 116, stop, "#ef4444");
        rot(`Alvo ${formatarPreco(s.pts[2].p)} (${pctRet}%)`, lx + 116, alvo, "#10b981");
        break;
      }

      case "regressao": {
        // Tendência de regressão: mínimos quadrados sobre os pontos marcados
        if (s.pts.length < 3) break;
        const r = regressaoPreco(s.pts);
        if (!r) break;
        const ultimo = s.pts.length - 1;
        if (x[ultimo] === null) break;
        const t0 = s.pts[0].t;
        const t1 = s.pts[ultimo].t;
        const y0 = g.yOfPrice(precoNaRegressao(r, t0));
        const y1 = g.yOfPrice(precoNaRegressao(r, t1));
        // canal de ±1 desvio-padrão
        ctx.setLineDash([4, 3]);
        linha(ctx, x[0], g.yOfPrice(precoNaRegressao(r, t0) + r.desvio), x[ultimo], g.yOfPrice(precoNaRegressao(r, t1) + r.desvio));
        linha(ctx, x[0], g.yOfPrice(precoNaRegressao(r, t0) - r.desvio), x[ultimo], g.yOfPrice(precoNaRegressao(r, t1) - r.desvio));
        ctx.setLineDash([]);
        linha(ctx, x[0], y0, x[ultimo], y1);
        rot(`R² ${(r.r2 * 100).toFixed(0)}%`, x[ultimo] + 6, y1 - 3, cor);
        break;
      }

      case "vprofile": {
        // Perfil de volume de faixa fixa: faixa de preço dividida em faixas.
        // As barras só aparecem quando há uma série real injetada — nunca há
        // volume inventado.
        if (x[1] === null) break;
        const pMax = Math.max(s.pts[0].p, s.pts[1].p);
        const pMin = Math.min(s.pts[0].p, s.pts[1].p);
        const faixas = Math.max(2, Math.min(60, est.faixas ?? 12));
        const amostras = this.amostrasDaFaixa(s.pts[0].t, s.pts[1].t);
        const barras = distribuirVolume(amostras, pMin, pMax, faixas);
        const maxVol = barras.reduce((m, b) => Math.max(m, b.volume), 0);
        const yTopo = g.yOfPrice(pMax);
        const yBase = g.yOfPrice(pMin);
        const altura = (yBase - yTopo) / faixas;
        // moldura e divisórias da faixa
        linha(ctx, 0, yTopo, g.plotW, yTopo);
        linha(ctx, 0, yBase, g.plotW, yBase);
        for (let i = 1; i < faixas; i++) {
          ctx.globalAlpha = 0.28;
          linha(ctx, 0, yTopo + i * altura, g.plotW, yTopo + i * altura);
          ctx.globalAlpha = 1;
        }
        if (!amostras.length) {
          rot("Perfil de volume: sem série de dados", 8, (yTopo + yBase) / 2, cor);
        } else {
          const largura = Math.min(160, g.plotW * 0.28);
          barras.forEach((b, k) => {
            const yy = yTopo + k * altura;
            if (b.volume <= 0) return;
            const comp = maxVol > 0 ? (b.volume / maxVol) * largura : 0;
            ctx.fillStyle = comAlfa(cor, 0.55);
            ctx.fillRect(0, yy + 1, comp, Math.max(1, altura - 2));
            rot(b.volume.toFixed(0), comp + 4, yy + altura / 2 + 3, cor);
          });
        }
        rot(formatarPreco(pMax), g.plotW - 66, yTopo - 3, cor);
        rot(formatarPreco(pMin), g.plotW - 66, yBase + 11, cor);
        break;
      }

      case "gannfan": {
        // Leque de Gann: raios a partir do pivô com inclinações 1x1..4x1
        if (x[1] === null) break;
        const raios = raiosGann(s.pts[0], s.pts[1]);
        if (!raios.length) break;
        const tFim = g.timeAtX(g.plotW);
        const alvoX = s.pts[1].t >= s.pts[0].t ? g.plotW : 0;
        for (const raio of raios) {
          const pFim = s.pts[0].p + raio.inclinacao * (tFim - s.pts[0].t);
          const yFim = g.yOfPrice(pFim);
          linha(ctx, x[0], y[0], alvoX, yFim);
          rot(raio.rotulo, alvoX - 26, yFim - 3, cor);
        }
        break;
      }

      case "fibchan": {
        // Canal de Fibonacci: linha de base + paralela, com níveis entre elas
        if (x[1] === null || x[2] === null) break;
        const niveis = niveisFibCanal({ x: x[0], y: y[0] }, { x: x[1], y: y[1] }, { x: x[2], y: y[2] }, FIB);
        for (const nv of niveis) {
          ctx.globalAlpha = nv.nivel === 0.5 ? 1 : 0.75;
          linha(ctx, nv.ax, nv.ay, nv.bx, nv.by);
          rot(`${(nv.nivel * 100).toFixed(1)}%`, Math.max(nv.ax, nv.bx) + 6, nv.ay - 3, cor);
        }
        ctx.globalAlpha = 1;
        break;
      }

      case "fibtime": {
        // Zona de tempo de Fibonacci: linhas verticais em frações do intervalo
        if (x[1] === null) break;
        const t0 = Math.min(s.pts[0].t, s.pts[1].t);
        const t1 = Math.max(s.pts[0].t, s.pts[1].t);
        for (const lv of FIB) {
          const t = t0 + (t1 - t0) * lv;
          const xv = g.xOfTime(t);
          if (xv === null) continue;
          ctx.globalAlpha = lv === 0 || lv === 1 ? 0.9 : 0.6;
          linha(ctx, xv, 0, xv, g.plotH);
          ctx.globalAlpha = 1;
          rot(`${(lv * 100).toFixed(1)}%  ${formatarData(t)}`, xv + 4, 12, cor);
        }
        break;
      }

      case "rotrect": {
        // Retângulo rotacionado: centro + dois cantos
        if (x[1] === null || x[2] === null) break;
        const cantos = retanguloRotacionado({ x: x[0], y: y[0] }, { x: x[1], y: y[1] }, { x: x[2], y: y[2] });
        ctx.beginPath();
        cantos.forEach((c, i) => (i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)));
        ctx.closePath();
        if (est.preenchida) {
          ctx.fillStyle = comAlfa(cor, 0.14);
          ctx.fill();
        }
        ctx.stroke();
        break;
      }

      case "bezier": {
        // Curva de Bézier quadrática: início, controle e fim
        if (x[1] === null || x[2] === null) break;
        const curva = bezierQuadratica({ x: x[0], y: y[0] }, { x: x[1], y: y[1] }, { x: x[2], y: y[2] }, 48);
        ctx.beginPath();
        curva.forEach((c, i) => (i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)));
        ctx.stroke();
        break;
      }

      case "elliott": {
        // Onda de Elliott de impulso: 5 pontos numerados
        if (x[1] === null || x[2] === null || x[3] === null || x[4] === null) break;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const xi = x[i] as number;
          const yi = y[i];
          if (i === 0) ctx.moveTo(xi, yi);
          else ctx.lineTo(xi, yi);
        }
        ctx.stroke();
        for (let i = 0; i < 5; i++) {
          rot(String(i + 1), (x[i] as number) + 5, y[i] - 4, cor);
        }
        break;
      }

      case "ellcorr": {
        // Onda de Elliott corretiva: 3 pontos (A, B, C)
        if (x[1] === null || x[2] === null) break;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const xi = x[i] as number;
          const yi = y[i];
          if (i === 0) ctx.moveTo(xi, yi);
          else ctx.lineTo(xi, yi);
        }
        ctx.stroke();
        const letras = ["A", "B", "C"];
        for (let i = 0; i < 3; i++) {
          rot(letras[i], (x[i] as number) + 5, y[i] - 4, cor);
        }
        break;
      }

      case "brush": {
        const pts = s.pts
          .map((p) => ({ x: g.xOfTime(p.t), y: g.yOfPrice(p.p) }))
          .filter((p): p is { x: number; y: number } => p.x !== null);
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
        break;
      }

      case "xabcd": {
        if (s.pts.length < 4) break;
        const padrao = padraoXABCD(s.pts.map((p) => ({ t: p.t, p: p.p })));
        if (!padrao) break;
        const tela = (a: { t: number; p: number }) => ({ x: g.xOfTime(a.t), y: g.yOfPrice(a.p) });
        const pontos = [padrao.X, padrao.A, padrao.B, padrao.C, padrao.D].map(tela);
        if (pontos.some((p) => p.x === null)) break;
        ctx.beginPath();
        pontos.forEach((p, i) => (i ? ctx.lineTo(p.x as number, p.y) : ctx.moveTo(p.x as number, p.y)));
        ctx.stroke();
        ["X", "A", "B", "C", "D"].forEach((rot, i) => {
          const p = pontos[i];
          tag(ctx, rot, (p.x as number) + 6, p.y - 6, cor);
        });
        tag(ctx, `razão AB/BC ${padrao.razao.toFixed(3)}`, pontos[0].x as number, pontos[0].y - 18, cor);
        break;
      }

      case "fibfan": {
        if (x[1] === null) break;
        const base = { t: s.pts[0].t, p: s.pts[0].p };
        const angulo = { t: s.pts[1].t, p: s.pts[1].p };
        const linhas = lequeFibonacci(base, angulo);
        const tFim = g.timeAtX(g.plotW);
        for (const ln of linhas) {
          const pFim = base.p + ln.inclinacao * (tFim - base.t);
          const yFim = g.yOfPrice(pFim);
          ctx.beginPath();
          ctx.moveTo(x[0] as number, y0);
          ctx.lineTo(g.plotW, yFim);
          ctx.stroke();
          tag(ctx, `${(ln.nivel * 100).toFixed(1)}%`, g.plotW - 58, yFim - 4, cor);
        }
        break;
      }

      case "gannbox": {
        if (x[1] === null) break;
        const t0 = s.pts[0].t;
        const t1 = s.pts[1].t;
        const p0 = s.pts[0].p;
        const p1 = s.pts[1].p;
        const canto = (t: number, p: number) => ({ x: g.xOfTime(t), y: g.yOfPrice(p) });
        const c1 = canto(t1, p0);
        const c2 = canto(t1, p1);
        const c3 = canto(t0, p1);
        if ([c1.x, c2.x, c3.x].some((v) => v === null)) break;
        ctx.beginPath();
        ctx.moveTo(x[0] as number, y0);
        ctx.lineTo(c1.x as number, c1.y);
        ctx.lineTo(c2.x as number, c2.y);
        ctx.lineTo(c3.x as number, c3.y);
        ctx.closePath();
        ctx.stroke();
        break;
      }

      default:
        break;
    }

    if (sel) {
      for (const p of s.pts) {
        const px = g.xOfTime(p.t);
        if (px === null) continue;
        ctx.beginPath();
        ctx.arc(px, g.yOfPrice(p.p), 3.5, 0, Math.PI * 2);
        ctx.fillStyle = "#0b1220";
        ctx.fill();
        ctx.stroke();
      }
    }
    if (sel) this.desenharAncoras(ctx, s, g);
    ctx.restore();
  }
}

/* ---------------- utilidades ---------------- */
function linha(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function caixa(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, fill: string, stroke?: string) {
  const x = Math.min(x1, x2);
  const y = Math.min(y1, y2);
  const w = Math.abs(x2 - x1);
  const h = Math.abs(y2 - y1);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  if (stroke) ctx.strokeStyle = stroke;
  ctx.strokeRect(x, y, w, h);
}

function tag(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, cor: string) {
  ctx.save();
  ctx.font = "10px ui-monospace, monospace";
  const w = ctx.measureText(texto).width + 8;
  ctx.fillStyle = "rgba(9,11,17,0.88)";
  ctx.fillRect(x - 2, y - 11, w, 15);
  ctx.fillStyle = cor;
  ctx.fillText(texto, x + 2, y);
  ctx.restore();
}

/** converte #rrggbb em rgba com transparência */
function comAlfa(cor: string, alfa: number): string {
  const hex = cor.replace("#", "");
  if (hex.length !== 6) return cor;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alfa})`;
}
