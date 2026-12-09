/**
 * Camada de desenho do motor Chartix.
 * Registro de ferramentas + estado (pontos, seleção) + desenho em canvas.
 * A conversão de coordenadas vem do gráfico (callbacks), então esta camada
 * não depende de como o preço/tempo são desenhados.
 */

export type Tool =
  | "none"
  | "trend"
  | "ray"
  | "hline"
  | "vline"
  | "rect"
  | "ellipse"
  | "fib"
  | "fibext"
  | "arrow"
  | "text"
  | "measure"
  | "brush";

export interface Pt {
  t: number; // tempo em segundos
  p: number; // preço
}

export interface Shape {
  id: number;
  tool: Exclude<Tool, "none">;
  pts: Pt[];
  color: string;
  text?: string;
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

const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FIBEXT = [0, 0.618, 1, 1.618, 2.618];

let seq = 1;

export class Drawings {
  shapes: Shape[] = [];
  tool: Tool = "none";
  color = "#2962ff";
  selected: number | null = null;
  private pending: Pt[] = [];
  private undoStack: Shape[][] = [];
  onChange?: () => void;

  setTool(t: Tool) {
    this.tool = t;
    this.pending = [];
    if (t !== "none") this.selected = null;
  }

  /* ---------------- entrada ---------------- */
  click(x: number, y: number, g: Geo) {
    if (this.tool === "none") {
      this.selected = this.hit(x, y, g);
      return;
    }
    if (x > g.plotW) return;

    const pt: Pt = { t: g.timeAtX(x), p: g.priceOfY(y) };

    if (this.tool === "hline") return this.commit({ tool: "hline", pts: [pt] });
    if (this.tool === "vline") return this.commit({ tool: "vline", pts: [pt] });
    if (this.tool === "text") {
      const texto = typeof window !== "undefined" ? window.prompt("Texto do desenho:", "") : null;
      if (!texto) return;
      return this.commit({ tool: "text", pts: [pt], text: texto.slice(0, 120) });
    }

    if (this.tool === "brush") {
      if (!this.pending.length) this.pending.push(pt);
      else this.pending.push(pt);
      return; // fecha no mouseup (finishBrush)
    }

    this.pending.push(pt);
    if (this.pending.length === 2) {
      const tool = this.tool as Exclude<Tool, "none">;
      this.commit({ tool, pts: [...this.pending] });
      this.pending = [];
    }
  }

  /** usado pelo traço à mão: adiciona ponto sem fechar */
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
  private commit(s: Omit<Shape, "id" | "color">) {
    this.undoStack.push(this.shapes.map((x) => ({ ...x, pts: [...x.pts] })));
    if (this.undoStack.length > 40) this.undoStack.shift();
    this.shapes.push({ id: seq++, color: this.color, ...s });
    this.onChange?.();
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
    this.undoStack.push(this.shapes.map((x) => ({ ...x, pts: [...x.pts] })));
    this.shapes = this.shapes.filter((s) => s.id !== this.selected);
    this.selected = null;
    this.onChange?.();
  }

  clear() {
    if (!this.shapes.length) return;
    this.undoStack.push(this.shapes.map((x) => ({ ...x, pts: [...x.pts] })));
    this.shapes = [];
    this.selected = null;
    this.onChange?.();
  }

  moveSelected(dx: number, dy: number, g: Geo) {
    if (this.selected === null) return;
    const s = this.shapes.find((x) => x.id === this.selected);
    if (!s) return;
    const dt = g.timeAtX(0) - g.timeAtX(Math.abs(dx) + 1);
    const dp = g.priceOfY(0) - g.priceOfY(Math.abs(dy) + 1);
    for (const p of s.pts) {
      p.p += Math.sign(dy) * -dp;
      p.t += Math.sign(dx) * -dt;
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
        this.shapes = d.shapes.filter((s) => s && Array.isArray(s.pts));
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
        if (xv !== null && Math.abs(xv - x) < 40 && Math.abs(yv - y) < 12) return s.id;
        continue;
      }
      if (s.pts.length < 2) continue;
      const x1 = g.xOfTime(s.pts[0].t);
      const x2 = g.xOfTime(s.pts[1].t);
      if (x1 === null || x2 === null) continue;
      const y1 = g.yOfPrice(s.pts[0].p);
      const y2 = g.yOfPrice(s.pts[1].p);
      const dentro =
        x >= Math.min(x1, x2) - 4 && x <= Math.max(x1, x2) + 4 &&
        y >= Math.min(y1, y2) - 4 && y <= Math.max(y1, y2) + 4;
      if (dentro) return s.id;
    }
    return null;
  }

  /* ---------------- desenho ---------------- */
  render(ctx: CanvasRenderingContext2D, g: Geo) {
    for (const s of this.shapes) this.renderShape(ctx, s, g, s.id === this.selected);
    if (this.pending.length) {
      this.renderShape(
        ctx,
        { id: -1, tool: this.tool === "none" ? "trend" : (this.tool as Shape["tool"]), pts: this.pending, color: "rgba(148,163,184,0.9)" },
        g,
        false,
      );
    }
  }

  private renderShape(ctx: CanvasRenderingContext2D, s: Shape, g: Geo, sel: boolean) {
    const cor = s.color;
    ctx.save();
    ctx.strokeStyle = cor;
    ctx.fillStyle = cor;
    ctx.lineWidth = sel ? 2.4 : 1.5;
    const p0 = s.pts[0];
    const y0 = g.yOfPrice(p0.p);

    if (s.tool === "hline") {
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(g.plotW, y0);
      ctx.stroke();
      label(ctx, `${p0.p.toFixed(2)}`, g.plotW - 56, y0 - 4, cor);
      ctx.restore();
      return;
    }

    if (s.tool === "vline") {
      const x0 = g.xOfTime(p0.t);
      if (x0 !== null) {
        ctx.beginPath();
        ctx.moveTo(x0, 0);
        ctx.lineTo(x0, g.plotH);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (s.tool === "text") {
      const x0 = g.xOfTime(p0.t);
      if (x0 !== null) label(ctx, s.text || "texto", x0, y0, cor);
      ctx.restore();
      return;
    }

    if (s.pts.length < 2) {
      ctx.restore();
      return;
    }

    const x1 = g.xOfTime(s.pts[0].t);
    const x2 = g.xOfTime(s.pts[1].t);
    if (x1 === null || x2 === null) {
      ctx.restore();
      return;
    }
    const y1 = g.yOfPrice(s.pts[0].p);
    const y2 = g.yOfPrice(s.pts[1].p);

    switch (s.tool) {
      case "trend":
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        break;

      case "ray": {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const k = dx === 0 ? 0 : (g.plotW - x1) / dx;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 + dx * k, y1 + dy * k);
        ctx.stroke();
        break;
      }

      case "arrow": {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        const ang = Math.atan2(y2 - y1, x2 - x1);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - 10 * Math.cos(ang - 0.4), y2 - 10 * Math.sin(ang - 0.4));
        ctx.lineTo(x2 - 10 * Math.cos(ang + 0.4), y2 - 10 * Math.sin(ang + 0.4));
        ctx.closePath();
        ctx.fill();
        break;
      }

      case "rect":
        ctx.fillStyle = "rgba(41,98,255,0.10)";
        ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
        ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
        break;

      case "ellipse": {
        const cx = (x1 + x2) / 2;
        const cy = (y1 + y2) / 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case "fib":
      case "fibext": {
        const niveis = s.tool === "fib" ? FIB : FIBEXT;
        const dir = s.tool === "fib" ? 1 : 1;
        for (const lv of niveis) {
          const y = y1 + (y2 - y1) * lv * dir;
          ctx.globalAlpha = lv === 0.5 ? 1 : 0.75;
          ctx.beginPath();
          ctx.moveTo(Math.min(x1, x2), y);
          ctx.lineTo(Math.max(x1, x2), y);
          ctx.stroke();
          label(ctx, `${(lv * 100).toFixed(1)}%  ${g.priceOfY(y).toFixed(2)}`, Math.max(x1, x2) + 6, y - 3, cor);
        }
        ctx.globalAlpha = 1;
        break;
      }

      case "measure": {
        const dp = s.pts[1].p - s.pts[0].p;
        const pct = (dp / (s.pts[0].p || 1)) * 100;
        ctx.fillStyle = dp >= 0 ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)";
        ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
        ctx.strokeStyle = dp >= 0 ? "#10b981" : "#ef4444";
        ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
        label(ctx, `${dp >= 0 ? "+" : ""}${dp.toFixed(2)} (${pct.toFixed(2)}%)`, Math.min(x1, x2) + 6, Math.min(y1, y2) - 6, ctx.strokeStyle as string);
        break;
      }

      case "brush": {
        ctx.beginPath();
        const pts = s.pts
          .map((p) => ({ x: g.xOfTime(p.t), y: g.yOfPrice(p.p) }))
          .filter((p): p is { x: number; y: number } => p.x !== null);
        pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
        break;
      }

      default:
        break;
    }

    if (sel) {
      for (const p of s.pts) {
        const x = g.xOfTime(p.t);
        if (x === null) continue;
        const y = g.yOfPrice(p.p);
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = "#0b1220";
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function label(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, cor: string) {
  ctx.save();
  ctx.font = "10px ui-monospace, monospace";
  const w = ctx.measureText(texto).width + 8;
  ctx.fillStyle = "rgba(9,11,17,0.85)";
  ctx.fillRect(x - 2, y - 10, w, 14);
  ctx.fillStyle = cor;
  ctx.fillText(texto, x + 2, y);
  ctx.restore();
}
