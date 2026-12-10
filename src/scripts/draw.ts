/**
 * Camada de desenho do motor Chartix — conjunto completo.
 * Cada ferramenta declara quantos pontos precisa (1, 2, 3 ou livre).
 * Render em canvas puro, sem biblioteca de terceiros.
 */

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
  | "eraser";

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
};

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
        this.shapes = d.shapes.filter((s) => s && Array.isArray(s.pts) && s.pts.length > 0);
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

  /* ---------------- desenho ---------------- */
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

      case "brush": {
        const pts = s.pts
          .map((p) => ({ x: g.xOfTime(p.t), y: g.yOfPrice(p.p) }))
          .filter((p): p is { x: number; y: number } => p.x !== null);
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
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
