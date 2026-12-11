/**
 * Chartix Engine v1 — motor de gráfico próprio, em canvas.
 * Sem biblioteca de terceiros: desenha candles, volume, médias, eixos,
 * crosshair e faixa de preço; responde a zoom, pan e toque.
 */
import type { Candle } from "./market";
import { fmtNum } from "./market.ts";
import { Drawings, type Tool } from "./draw";
import { macd as calcMacd, stochastic as calcStoch, atr as calcAtr, vwap as calcVwap, bollinger as calcBollinger, adx as calcAdx } from "./indicadores";
import {
  supertrend as calcSupertrend, donchian as calcDonchian,
  keltner as calcKeltner, envelopes as calcEnvelopes, ichimoku as calcIchimoku,
  parabolicSar as calcSar, hma as calcHma, dema as calcDema, tema as calcTema,
  vwma as calcVwma, regressaoLinear as calcRegressao, cci as calcCci,
  mfi as calcMfi, roc as calcRoc, williamsR as calcWilliams, trix as calcTrix,
  awesomeOscillator as calcAo, ultimateOscillator as calcUltimate,
} from "./indicadores-extras";

export interface EngineOptions {
  up?: string;
  down?: string;
  grid?: string;
  text?: string;
  accent?: string;
  volume?: boolean;
  bg?: string;
  gridV?: boolean;
  gridH?: boolean;
  crosshair?: boolean;
  body?: boolean;
  border?: boolean;
  wick?: boolean;
  colorPrev?: boolean;
  log?: boolean;
  escala?: "linear" | "log" | "percent";
  barras?: number;
  barrasDireita?: number;
  larguraVela?: number;
  autoEscala?: boolean;
  legenda?: boolean;
  precision?: number;
  marginTop?: number;
  marginBottom?: number;
  watermark?: string;
  tipo?: "candle" | "barra" | "linha" | "area" | "heikin" | "vazia";
}

interface EmaSerie {
  period: number;
  color: string;
  values: (number | null)[];
}

export class ChartEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private data: Candle[] = [];
  private emas: EmaSerie[] = [];
  private offset = 0; // índice da primeira vela visível
  private bars = 0; // velas visíveis
  private width = 0;
  private height = 0;
  private dpr = 1;
  private mouse: { x: number; y: number } | null = null;
  private dragging = false;
  private ancoraAtiva: number | null = null;
  private ponteiros = new Map<number, { x: number; y: number }>();
  private pinch: { dist0: number; barras0: number; centro: number[] } | null = null;
  public aoMudarJanela?: () => void;
  public aoDuploClique?: (idObjeto: number | null) => void;
  private dragX = 0;
  private dragOffset = 0;
  private opt: Required<EngineOptions>;
  private ro: ResizeObserver;
  readonly drawings = new Drawings();
  private rsiOn = false;
  private sub: "none" | "rsi" | "macd" | "stoch" | "atr" | "adx" | "cci" | "mfi" | "roc" | "williams" | "trix" | "ao" | "ultimate" = "none";
  private basePct = 1;
  private escalaFixa: { min: number; max: number } | null = null;
  private rotuloSimbolo = "";
  private overlayIds: string[] = [];
  private overlaySeries: { id: string; rotulo: string; cor: string; valores: (number | null)[] }[] = [];
  private rotuloTf = "";
  private limite: number | null = null;
  private emaPeriodos: number[] = [20, 50];
  private rsiPeriodo = 14;
  private rsiVals: (number | null)[] = [];

  constructor(canvas: HTMLCanvasElement, options: EngineOptions = {}) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas 2d indisponível");
    this.ctx = ctx;
    this.opt = {
      up: options.up ?? "#10b981",
      down: options.down ?? "#ef4444",
      grid: options.grid ?? "rgba(43,51,75,0.45)",
      text: options.text ?? "#94a3b8",
      accent: options.accent ?? "#2962ff",
      volume: options.volume ?? true,
      bg: options.bg ?? "transparent",
      gridV: options.gridV ?? true,
      gridH: options.gridH ?? true,
      crosshair: options.crosshair ?? true,
      body: options.body ?? true,
      border: options.border ?? true,
      wick: options.wick ?? true,
      colorPrev: options.colorPrev ?? false,
      log: options.log ?? false,
      escala: options.escala ?? (options.log ? "log" : "linear"),
      barras: options.barras ?? 0,
      barrasDireita: options.barrasDireita ?? 8,
      larguraVela: options.larguraVela ?? 0.62,
      autoEscala: options.autoEscala ?? true,
      legenda: options.legenda ?? true,
      precision: options.precision ?? 2,
      marginTop: options.marginTop ?? 10,
      marginBottom: options.marginBottom ?? 24,
      watermark: options.watermark ?? "",
      tipo: options.tipo ?? "candle",
    };
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    this.bind();
  }

  /* ---------------- dados ---------------- */
  /** atualização ao vivo: substitui a vela em formação ou acrescenta a nova */
  atualizarVela(c: Candle) {
    const ult = this.data[this.data.length - 1];
    if (!ult) {
      this.setData([c]);
      return;
    }
    const noFim = this.offset + this.bars >= this.data.length - 1;
    if (c.time === ult.time) {
      this.data[this.data.length - 1] = c;
    } else if (c.time > ult.time) {
      this.data.push(c);
      if (noFim) this.offset = Math.max(0, this.data.length - this.bars);
    } else {
      const i = this.idxOfTime(c.time);
      if (i < 0) return;
      this.data[i] = c;
    }
    this.calcularHeikin();
    this.recalcularIndicadores();
    this.draw();
  }

  setData(data: Candle[]) {
    this.data = data;
    // o perfil de volume e a regressão usam a série real visível
    this.drawings.setSerieProvedor((t0: number, t1: number) =>
      this.data
        .filter((c) => c.time >= t0 && c.time <= t1)
        .map((c) => ({ t: c.time, p: c.close, v: c.volume })),
    );
    this.bars = Math.min(data.length, Math.max(40, Math.round(data.length * 0.55)));
    this.offset = Math.max(0, Math.min(data.length - this.bars, this.maxOffset()));
    this.calcularHeikin();
    this.recalcularIndicadores();
    this.draw();
  }

  setEma(periods: { period: number; color: string }[]) {
    const closes = this.data.map((c) => c.close);
    this.emas = periods.map(({ period, color }) => ({ period, color, values: ema(closes, period) }));
    this.emaPeriodos = periods.map((p) => p.period);
    this.draw();
  }

  /** troca os períodos das médias mantendo as cores */
  setEmaPeriodos(periodos: number[]) {
    const cores = ["#2962ff", "#f5b942", "#a78bfa", "#10b981"];
    this.setEma(periodos.map((period, i) => ({ period, color: cores[i % cores.length] })));
  }

  /** legenda de indicadores (janela de dados) para o índice informado */
  legenda(indice?: number): { nome: string; valor: string; cor: string }[] {
    const i = indice ?? this.data.length - 1;
    const out: { nome: string; valor: string; cor: string }[] = [];
    const fmtV = (v: number | null | undefined) => (v === null || v === undefined ? "∅" : fmt(v));
    for (const serie of this.emas) {
      const v = serie.values[i];
      out.push({ nome: `EMA ${serie.period}`, valor: fmtV(v), cor: serie.color });
    }
    if (this.sub === "rsi") {
      out.push({ nome: `RSI ${this.rsiPeriodo}`, valor: fmtV(this.rsiVals[i]), cor: "#a78bfa" });
    }
    for (const ov of this.overlaySeries) {
      out.push({ nome: ov.rotulo, valor: fmtV(ov.valores[i]), cor: ov.cor });
    }
    const candle = this.data[i];
    if (candle) {
      out.push({ nome: "Volume", valor: candle.volume >= 1000 ? `${fmtNum(candle.volume / 1000)} K` : fmtNum(candle.volume), cor: "#64748b" });
    }
    return out;
  }

  /** caixa (em px de CSS) do desenho selecionado, para a barra flutuante */
  caixaSelecao(): { x: number; y: number; w: number; h: number } | null {
    const d = this.drawings;
    if (d.selected === null) return null;
    const s = d.shapes.find((x) => x.id === d.selected);
    if (!s || !s.pts.length) return null;
    const g = this.geo();
    const xs = s.pts.map((p) => g.xOfTime(p.t)).filter((v): v is number => v !== null);
    const ys = s.pts.map((p) => g.yOfPrice(p.p));
    if (!xs.length) return null;
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };
  }

  /** vela sob a coordenada x (para o cabeçalho OHLC) */
  velaEm(x: number): Candle | null {
    const cw = this.plotW / Math.max(1, this.bars + (this.opt.barrasDireita || 0));
    const i = Math.floor(x / cw);
    if (i < 0) return null;
    return this.data[this.offset + i] ?? null;
  }

  get ponteiro() {
    return this.mouse;
  }

  redesenhar() {
    this.draw();
  }

  get barrasVisiveis() {
    return this.bars;
  }

  get deslocamento() {
    return this.offset;
  }

  /** alinha a janela (offset/barras) de outro painel */
  definirJanela(offset: number, barras: number) {
    this.bars = clamp(barras, 20, Math.max(20, this.data.length));
    this.offset = clamp(offset, 0, Math.max(0, this.data.length - this.bars));
    this.draw();
  }

  setOverlays(ids: string[]) {
    this.overlayIds = ids;
    this.recalcularIndicadores();
    this.draw();
  }

  setRotulos(simbolo: string, timeframe: string) {
    this.rotuloSimbolo = simbolo;
    this.rotuloTf = timeframe;
    this.draw();
  }

  setEscala(modo: "linear" | "log" | "percent") {
    this.opt.escala = modo;
    this.opt.log = modo === "log";
    this.draw();
  }

  setBarras(n: number) {
    this.opt.barras = Math.max(0, Math.round(n));
    this.bars = this.opt.barras > 0
      ? Math.min(this.data.length, this.opt.barras)
      : Math.min(this.data.length, Math.max(40, Math.round(this.data.length * 0.55)));
    this.offset = Math.max(0, Math.min(this.offset, Math.max(0, this.data.length - this.bars)));
    this.draw();
  }

  setBarrasDireita(n: number) {
    this.opt.barrasDireita = Math.max(0, Math.round(n));
    this.draw();
  }

  setLarguraVela(f: number) {
    this.opt.larguraVela = Math.min(0.95, Math.max(0.1, f));
    this.draw();
  }

  setAutoEscala(ligada: boolean) {
    this.opt.autoEscala = ligada;
    this.escalaFixa = ligada ? null : this.priceRange();
    this.draw();
  }

  setSubIndicador(nome: "none" | "rsi" | "macd" | "stoch" | "atr" | "adx" | "cci" | "mfi" | "roc" | "williams" | "trix" | "ao" | "ultimate") {
    this.sub = nome;
    this.rsiOn = nome === "rsi";
    if (nome === "rsi") this.rsiVals = rsi(this.data.map((c) => c.close), this.rsiPeriodo);
    this.draw();
  }

  setRsiPeriodo(n: number) {
    this.rsiPeriodo = Math.max(2, Math.min(200, Math.round(n)));
    if (this.rsiOn) this.rsiVals = rsi(this.data.map((c) => c.close), this.rsiPeriodo);
    this.draw();
  }

  setOptions(o: Partial<EngineOptions>) {
    this.opt = { ...this.opt, ...o } as Required<EngineOptions>;
    this.draw();
  }

  /** lista de objetos desenhados (para a árvore de objetos) */
  listarObjetos() {
    return this.drawings.listar();
  }

  removerObjeto(id: number) {
    this.drawings.remover(id);
  }

  alternarVisibilidade(id: number) {
    this.drawings.alternar(id);
  }

  /** aparência do gráfico */
  setChartOptions(o: { up?: string; down?: string; grid?: string; volume?: boolean }) {
    if (o.up) this.opt.up = o.up;
    if (o.down) this.opt.down = o.down;
    if (o.grid) this.opt.grid = o.grid;
    if (typeof o.volume === "boolean") this.opt.volume = o.volume;
    this.draw();
  }

  private calcularHeikin() {
    const ha: Candle[] = [];
    for (let i = 0; i < this.data.length; i++) {
      const c = this.data[i];
      const fecho = (c.open + c.high + c.low + c.close) / 4;
      const abertura = i === 0 ? (c.open + c.close) / 2 : (ha[i - 1].open + ha[i - 1].close) / 2;
      ha.push({ ...c, open: abertura, close: fecho, high: Math.max(c.high, abertura, fecho), low: Math.min(c.low, abertura, fecho) });
    }
    (this as unknown as { _ha: Candle[] })._ha = ha;
  }

  get opcoes() {
    return { ...this.opt, emaPeriodos: [...this.emaPeriodos], rsiPeriodo: this.rsiPeriodo, magnet: this.drawings.magnet };
  }

  /** replay: mostra somente até o índice n (null = ao vivo) */
  setReplay(n: number | null) {
    this.limite = n === null ? null : Math.max(2, Math.min(this.data.length, n));
    if (this.limite !== null) {
      this.offset = Math.max(0, Math.min(this.offset, this.maxOffset()));
    }
    this.draw();
  }

  get total() {
    return this.data.length;
  }

  indiceDeTempo(t: number): number {
    return this.idxOfTime(t);
  }

  tempoDoIndice(i: number): number {
    return this.data[Math.max(0, Math.min(this.data.length - 1, i))]?.time ?? 0;
  }

  setTool(t: Tool) {
    this.drawings.setTool(t);
    this.canvas.style.cursor = t === "none" ? "crosshair" : "cell";
    this.draw();
  }

  clearDrawings() {
    this.drawings.clear();
    this.draw();
  }

  undoDrawing() {
    this.drawings.undo();
    this.draw();
  }

  removeSelectedDrawing() {
    this.drawings.removeSelected();
    this.draw();
  }

  loadDrawings(raw: string | null) {
    this.drawings.load(raw);
    this.draw();
  }

  setRsi(on: boolean) {
    this.rsiOn = on;
    this.rsiVals = on ? rsi(this.data.map((c) => c.close), this.rsiPeriodo) : [];
    this.draw();
  }

  reset() {
    this.escalaFixa = null;
    this.opt.autoEscala = true;
    this.bars = this.opt.barras > 0 ? Math.min(this.data.length, this.opt.barras) : Math.min(this.data.length, Math.max(40, Math.round(this.data.length * 0.55)));
    this.offset = Math.max(0, Math.min(this.data.length - this.bars, this.maxOffset()));
    this.draw();
  }

  destroy() {
    this.ro.disconnect();
    this.canvas.onpointerdown = null;
    this.canvas.onpointermove = null;
    this.canvas.onpointerup = null;
    this.canvas.onpointercancel = null;
    this.ponteiros.clear();
    this.pinch = null;
    this.canvas.onpointerleave = null;
    this.canvas.onwheel = null;
    this.canvas.ondblclick = null;
  }

  /* ---------------- geometria ---------------- */
  private get padR() { return 64; }
  private get padB() { return 22; }
  private get plotW() { return this.width - this.padR; }
  private get plotH() { return this.height - this.padB; }
  private get volH() { return this.opt.volume ? Math.round(this.plotH * 0.16) : 0; }
  private get rsiH() { return this.sub !== "none" ? Math.round(this.plotH * 0.2) : 0; }
  private get priceH() { return this.plotH - this.volH - this.rsiH; }
  /** borda superior da área de preço (margem) */
  private get topoPreco() { return (this.opt.marginTop / 100) * this.priceH; }
  /** borda inferior da área de preço (margem) */
  private get basePreco() { return this.priceH - (this.opt.marginBottom / 100) * this.priceH; }

  /** maior deslocamento permitido (respeita o limite do replay) */
  private maxOffset(): number {
    const fim = this.limite ?? this.data.length;
    return Math.max(0, fim - this.bars);
  }

  /** mantém médias e RSI em sincronia com os dados atuais */
  /** painel de oscilador genérico (0–100 ou escala automática) */
  private painelGenerico(): { rotulo: string; valores: (number | null)[]; escala: "pct" | "auto" } | null {
    const a = this.data.map((x) => x.high);
    const b = this.data.map((x) => x.low);
    const c = this.data.map((x) => x.close);
    const v = this.data.map((x) => x.volume);
    switch (this.sub) {
      case "adx": return { rotulo: "ADX 14", valores: calcAdx(a, b, c, 14), escala: "pct" };
      case "cci": return { rotulo: "CCI 20", valores: calcCci(a, b, c, 20), escala: "auto" };
      case "mfi": return { rotulo: "MFI 14", valores: calcMfi(a, b, c, v), escala: "pct" };
      case "roc": return { rotulo: "ROC 10", valores: calcRoc(c, 10), escala: "auto" };
      case "williams": return { rotulo: "Williams %R 14", valores: calcWilliams(a, b, c, 14), escala: "pct" };
      case "trix": return { rotulo: "TRIX 15", valores: calcTrix(c, 15), escala: "auto" };
      case "ao": return { rotulo: "AO 5/34", valores: calcAo(a, b, 5, 34), escala: "auto" };
      case "ultimate": return { rotulo: "Ultimate 7/14/28", valores: calcUltimate(a, b, c, 7, 14, 28), escala: "pct" };
      default: return null;
    }
  }

  private recalcularOverlays() {
    const c = this.data.map((x) => x.close);
    const a = this.data.map((x) => x.high);
    const b = this.data.map((x) => x.low);
    const v = this.data.map((x) => x.volume);
    const out: { id: string; rotulo: string; cor: string; valores: (number | null)[] }[] = [];
    const add = (id: string, rotulo: string, cor: string, valores: (number | null)[]) => out.push({ id, rotulo, cor, valores });

    for (const id of this.overlayIds) {
      if (id === "bollinger") {
        const bb = calcBollinger(c, 20, 2);
        add("bb.sup", "BB superior", "#2962ff", bb.sup);
        add("bb.inf", "BB inferior", "#2962ff", bb.inf);
        add("bb.media", "BB média 20", "#f5b942", bb.media);
      } else if (id === "vwap") {
        add("vwap", "VWAP", "#10b981", calcVwap(a, b, c, v));
      } else if (id === "supertrend") {
        add("st", "Supertrend 10/3", "#e879f9", calcSupertrend(a, b, c, 10, 3).linha);
      } else if (id === "donchian") {
        const d = calcDonchian(a, b, 20);
        add("dc.sup", "Donchian sup", "#38bdf8", d.superior);
        add("dc.inf", "Donchian inf", "#38bdf8", d.inferior);
      } else if (id === "keltner") {
        const k = calcKeltner(a, b, c, 20, 2);
        add("kc.sup", "Keltner sup", "#fb923c", k.superior);
        add("kc.inf", "Keltner inf", "#fb923c", k.inferior);
      } else if (id === "envelopes") {
        const en = calcEnvelopes(c, 20, 2.5);
        add("env.sup", "Envelope sup", "#94a3b8", en.superior);
        add("env.inf", "Envelope inf", "#94a3b8", en.inferior);
      } else if (id === "ichimoku") {
        const ic = calcIchimoku(a, b, c);
        add("tenkan", "Tenkan 9", "#22d3ee", ic.tenkan);
        add("kijun", "Kijun 26", "#f472b6", ic.kijun);
        add("senkouA", "Senkou A", "#a3e635", ic.senkouA);
        add("senkouB", "Senkou B", "#facc15", ic.senkouB);
      } else if (id === "sar") {
        add("sar", "Parabolic SAR", "#fb7185", calcSar(a, b));
      } else if (id === "hma") {
        add("hma", "HMA 16", "#c084fc", calcHma(c, 16));
      } else if (id === "dema") {
        add("dema", "DEMA 20", "#2dd4bf", calcDema(c, 20));
      } else if (id === "tema") {
        add("tema", "TEMA 20", "#60a5fa", calcTema(c, 20));
      } else if (id === "vwma") {
        add("vwma", "VWMA 20", "#facc15", calcVwma(c, v, 20));
      } else if (id === "regressao") {
        const rg = calcRegressao(c, 14) as { linha?: (number | null)[] };
        add("reg", "Regressão 14", "#e2e8f0", rg.linha ?? []);
      }
    }
    this.overlaySeries = out;
  }

  private recalcularIndicadores() {
    const closes = this.data.map((c) => c.close);
    for (const serie of this.emas) serie.values = ema(closes, serie.period);
    this.rsiVals = this.rsiOn ? rsi(closes, this.rsiPeriodo) : [];
    this.recalcularOverlays();
  }

  private visible(): Candle[] {
    const fim = this.limite ?? this.data.length;
    return this.data.slice(this.offset, Math.min(this.offset + this.bars, fim));
  }

  private priceRange(): { min: number; max: number } {
    const vis = this.visible();
    if (!vis.length) return { min: 0, max: 1 };
    let min = Infinity;
    let max = -Infinity;
    for (const c of vis) {
      if (c.low < min) min = c.low;
      if (c.high > max) max = c.high;
    }
    const padv = (max - min) * 0.06 || max * 0.01 || 1;
    return { min: min - padv, max: max + padv };
  }

  private xOf(i: number): number {
    const cw = this.plotW / Math.max(1, this.bars + (this.opt.barrasDireita || 0));
    return (i + 0.5) * cw;
  }

  /** posição relativa do preço na escala (0 = mínimo, 1 = máximo) */
  private tOf(price: number, r: { min: number; max: number }): number {
    if (this.opt.escala === "percent" && this.basePct > 0) {
      const lo = r.min / this.basePct - 1;
      const hi = r.max / this.basePct - 1;
      return (price / this.basePct - 1 - lo) / (hi - lo || 1);
    }
    if (this.opt.escala === "log" && r.min > 0 && price > 0) {
      const lo = Math.log(r.min);
      const hi = Math.log(r.max);
      return (Math.log(price) - lo) / (hi - lo || 1);
    }
    return (price - r.min) / (r.max - r.min || 1);
  }

  private yOf(price: number, r: { min: number; max: number }): number {
    const t = this.tOf(price, r);
    const topo = this.topoPreco;
    const base = this.basePreco;
    return base - t * (base - topo);
  }

  /** preço correspondente a uma coordenada y (inverso de yOf) */
  private priceOfY(y: number, r: { min: number; max: number }): number {
    const topo = this.topoPreco;
    const base = this.basePreco;
    const span = base - topo;
    const t = span ? (base - y) / span : 0;
    if (this.opt.escala === "percent" && this.basePct > 0) {
      const lo = r.min / this.basePct - 1;
      const hi = r.max / this.basePct - 1;
      return this.basePct * (1 + lo + t * (hi - lo));
    }
    if (this.opt.escala === "log" && r.min > 0) {
      return Math.exp(Math.log(r.min) + t * (Math.log(r.max) - Math.log(r.min)));
    }
    return r.min + t * (r.max - r.min);
  }

  /** preço do i-ésimo traço da grade (de cima para baixo) */
  private precoDaGrade(i: number, r: { min: number; max: number }): number {
    const t = i / 4;
    if (this.opt.escala === "log" && r.min > 0) {
      return Math.exp(Math.log(r.max) + (Math.log(r.min) - Math.log(r.max)) * t);
    }
    return r.max - (r.max - r.min) * t;
  }

  /* ---------------- desenho ---------------- */
  private resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = Math.max(320, Math.round(rect.width));
    this.height = Math.max(220, Math.round(rect.height));
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.draw();
  }

  private draw() {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.width, this.height);
    if (this.opt.bg && this.opt.bg !== "transparent") {
      ctx.fillStyle = this.opt.bg;
      ctx.fillRect(0, 0, this.width, this.height);
    }
    if (!this.data.length) {
      ctx.fillStyle = this.opt.text;
      ctx.font = "13px ui-monospace, monospace";
      ctx.fillText("sem dados", 16, 28);
      return;
    }

    const vis = this.visible();
    this.basePct = vis.length ? vis[0].close : 1;
    const r = this.opt.autoEscala || !this.escalaFixa ? this.priceRange() : this.escalaFixa;
    const cw = this.plotW / Math.max(1, this.bars + (this.opt.barrasDireita || 0));

    // legenda do painel (símbolo, médias, oscilador)
    if (this.opt.legenda !== false) {
      ctx.save();
      ctx.textAlign = "left";
      ctx.font = "11px ui-monospace, monospace";
      const linhas: string[] = [];
      const ult = vis[vis.length - 1];
      if (ult) {
        linhas.push(`${this.rotuloSimbolo ?? ""} ${this.rotuloTf ?? ""}`.trim());
        const partes: string[] = [];
        for (const serie of this.emas) {
          const v = serie.values[this.data.length - 1];
          if (v === null || v === undefined) continue;
          partes.push(`EMA ${serie.period} ${fmtNum(v, this.opt.precision)}`);
        }
        if (partes.length) linhas.push(partes.join("  "));
        if (this.sub === "rsi") {
          const v = this.rsiVals[this.data.length - 1];
          if (v !== null && v !== undefined) linhas.push(`RSI ${this.rsiPeriodo} ${fmtNum(v)}`);
        } else if (this.sub === "macd") {
          linhas.push("MACD 12 26 9");
        } else if (this.sub === "stoch") {
          linhas.push("Estocástico 14 3");
        } else if (this.sub === "atr") {
          linhas.push("ATR 14");
        }
      }
      linhas.forEach((linha, i) => {
        ctx.fillStyle = i === 0 ? "#e2e8f0" : this.opt.text;
        ctx.fillText(linha, 8, 16 + i * 14);
      });
      ctx.restore();
    }

    // grade + eixo de preço
    ctx.strokeStyle = this.opt.grid;
    ctx.lineWidth = 1;
    ctx.fillStyle = this.opt.text;
    ctx.font = "11px ui-monospace, monospace";
    ctx.textAlign = "left";
    for (let i = 0; i <= 4; i++) {
      const preco = this.precoDaGrade(i, r);
      const y = this.yOf(preco, r);
      if (this.opt.gridH) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(this.plotW, y);
        ctx.stroke();
      }
      const rotulo =
        this.opt.escala === "percent" && this.basePct > 0
          ? `${fmtNum((preco / this.basePct - 1) * 100)}%`
          : fmtNum(preco, this.opt.precision);
      ctx.fillText(rotulo, this.plotW + 6, y + 4);
    }

    if (this.opt.gridV) {
      const passoV = Math.max(1, Math.floor(this.bars / 6));
      for (let i = 0; i < vis.length; i += passoV) {
        const xv = this.xOf(i);
        ctx.beginPath();
        ctx.moveTo(xv, 0);
        ctx.lineTo(xv, this.plotH);
        ctx.stroke();
      }
    }

    // volume
    if (this.volH) {
      let maxVol = 0;
      for (const c of vis) maxVol = Math.max(maxVol, c.volume);
      const base = this.priceH + this.volH;
      for (let i = 0; i < vis.length; i++) {
        const c = vis[i];
        const h = maxVol ? (c.volume / maxVol) * (this.volH - 4) : 0;
        ctx.fillStyle = c.close >= c.open ? "rgba(16,185,129,0.35)" : "rgba(239,68,68,0.35)";
        ctx.fillRect(this.xOf(i) - cw * 0.32, base - h, cw * 0.64, h);
      }
      ctx.strokeStyle = this.opt.grid;
      ctx.beginPath();
      ctx.moveTo(0, base);
      ctx.lineTo(this.plotW, base);
      ctx.stroke();
    }

    // painel inferior (RSI, MACD, Estocástico ou ATR)
    if (this.sub !== "none" && this.rsiH) {
      const top = this.priceH + this.volH;
      const h = this.rsiH;
      const fechos = this.data.map((c) => c.close);
      const altas = this.data.map((c) => c.high);
      const baixas = this.data.map((c) => c.low);

      ctx.strokeStyle = this.opt.grid;
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(this.plotW, top);
      ctx.stroke();
      ctx.fillStyle = this.opt.text;
      ctx.font = "10px ui-monospace, monospace";

      if (this.sub === "rsi") {
        for (const nivel of [30, 70]) {
          const y = top + h - (nivel / 100) * h;
          ctx.strokeStyle = nivel === 70 ? "rgba(239,68,68,0.35)" : "rgba(16,185,129,0.35)";
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(this.plotW, y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.strokeStyle = "#a78bfa";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < vis.length; i++) {
          const v = this.rsiVals[this.offset + i];
          if (v === null || v === undefined) continue;
          const x = this.xOf(i);
          const y = top + h - (v / 100) * h;
          if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.fillText(`RSI ${this.rsiPeriodo}`, 6, top + 12);
      } else if (this.sub === "macd") {
        const m = calcMacd(fechos, 12, 26, 9);
        let maxAbs = 0;
        for (let i = 0; i < vis.length; i++) {
          const v = m.hist[this.offset + i];
          if (v !== null) maxAbs = Math.max(maxAbs, Math.abs(v));
        }
        maxAbs = maxAbs || 1;
        const meio = top + h / 2;
        for (let i = 0; i < vis.length; i++) {
          const v = m.hist[this.offset + i];
          if (v === null) continue;
          const y = meio - (v / maxAbs) * (h / 2 - 3);
          ctx.fillStyle = v >= 0 ? "rgba(16,185,129,0.55)" : "rgba(239,68,68,0.55)";
          const x = this.xOf(i);
          ctx.fillRect(x - 1.2, Math.min(y, meio), 2.4, Math.abs(meio - y));
        }
        const linha = (serie: (number | null)[], cor: string) => {
          ctx.strokeStyle = cor;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          let comecou = false;
          for (let i = 0; i < vis.length; i++) {
            const v = serie[this.offset + i];
            if (v === null) continue;
            const y = meio - (v / maxAbs) * (h / 2 - 3);
            const x = this.xOf(i);
            if (!comecou) { ctx.moveTo(x, y); comecou = true; } else ctx.lineTo(x, y);
          }
          ctx.stroke();
        };
        linha(m.linha, "#2962ff");
        linha(m.sinal, "#f5b942");
        ctx.lineWidth = 1;
        ctx.fillText("MACD 12/26/9", 6, top + 12);
      } else if (this.sub === "stoch") {
        const st = calcStoch(altas, baixas, fechos, 14, 3);
        for (const nivel of [20, 80]) {
          const y = top + h - (nivel / 100) * h;
          ctx.strokeStyle = "rgba(148,163,184,0.25)";
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(this.plotW, y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        const traco = (serie: (number | null)[], cor: string) => {
          ctx.strokeStyle = cor;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          let comecou = false;
          for (let i = 0; i < vis.length; i++) {
            const v = serie[this.offset + i];
            if (v === null) continue;
            const y = top + h - (v / 100) * h;
            const x = this.xOf(i);
            if (!comecou) { ctx.moveTo(x, y); comecou = true; } else ctx.lineTo(x, y);
          }
          ctx.stroke();
        };
        traco(st.k, "#2962ff");
        traco(st.d, "#f5b942");
        ctx.lineWidth = 1;
        ctx.fillText("Estocástico 14/3", 6, top + 12);
      } else if (this.sub === "atr") {
        const a = calcAtr(altas, baixas, fechos, 14);
        let maior = 0;
        for (let i = 0; i < vis.length; i++) {
          const v = a[this.offset + i];
          if (v !== null) maior = Math.max(maior, v);
        }
        maior = maior || 1;
        ctx.strokeStyle = "#10b981";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        let comecou = false;
        for (let i = 0; i < vis.length; i++) {
          const v = a[this.offset + i];
          if (v === null) continue;
          const y = top + h - (v / maior) * (h - 6);
          const x = this.xOf(i);
          if (!comecou) { ctx.moveTo(x, y); comecou = true; } else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.fillText("ATR 14", 6, top + 12);
      } else {
        const g = this.painelGenerico();
        if (g) {
          let min = Infinity;
          let max = -Infinity;
          for (let i = 0; i < vis.length; i++) {
            const val = g.valores[this.offset + i];
            if (val === null || val === undefined) continue;
            min = Math.min(min, val);
            max = Math.max(max, val);
          }
          if (Number.isFinite(min) && Number.isFinite(max)) {
            const base = g.escala === "pct" ? 0 : Math.min(0, min);
            const topo = g.escala === "pct" ? 100 : Math.max(0, max);
            const faixa = topo - base || 1;
            ctx.strokeStyle = "#a78bfa";
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            let comecou = false;
            for (let i = 0; i < vis.length; i++) {
              const val = g.valores[this.offset + i];
              if (val === null || val === undefined) continue;
              const x = this.xOf(i);
              const y = top + h - ((val - base) / faixa) * (h - 6);
              if (!comecou) { ctx.moveTo(x, y); comecou = true; } else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.lineWidth = 1;
            if (g.escala === "auto" && min < 0) {
              const yZero = top + h - ((0 - base) / faixa) * (h - 6);
              ctx.strokeStyle = "rgba(148,163,184,0.4)";
              ctx.setLineDash([3, 3]);
              ctx.beginPath();
              ctx.moveTo(0, yZero);
              ctx.lineTo(this.plotW, yZero);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            ctx.fillStyle = this.opt.text;
            ctx.fillText(g.rotulo, 6, top + 12);
          }
        }
      }
    }

    // sobreposições de indicadores
    for (const ov of this.overlaySeries) {
      ctx.save();
      ctx.strokeStyle = ov.cor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      let comecou = false;
      for (let i = 0; i < vis.length; i++) {
        const v = ov.valores[this.offset + i];
        if (v === null || v === undefined || !Number.isFinite(v)) continue;
        const x = this.xOf(i);
        const y = this.yOf(v, r);
        if (!comecou) { ctx.moveTo(x, y); comecou = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // série desenhada conforme o tipo escolhido
    const bodyW = Math.max(1, cw * (this.opt.larguraVela || 0.62));
    if (this.opt.tipo === "linha" || this.opt.tipo === "area") {
      ctx.strokeStyle = this.opt.accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      let comecou = false;
      for (let i = 0; i < vis.length; i++) {
        const y = this.yOf(vis[i].close, r);
        const x = this.xOf(i);
        if (!comecou) {
          ctx.moveTo(x, y);
          comecou = true;
        } else ctx.lineTo(x, y);
      }
      ctx.stroke();
      if (this.opt.tipo === "area" && vis.length) {
        ctx.lineTo(this.xOf(vis.length - 1), this.priceH);
        ctx.lineTo(this.xOf(0), this.priceH);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, 0, 0, this.priceH);
        grad.addColorStop(0, "rgba(41,98,255,0.28)");
        grad.addColorStop(1, "rgba(41,98,255,0.02)");
        ctx.fillStyle = grad;
        ctx.fill();
      }
      ctx.lineWidth = 1;
    } else if (this.opt.tipo === "barra") {
      for (let i = 0; i < vis.length; i++) {
        const c = vis[i];
        const x = this.xOf(i);
        const yO = this.yOf(c.open, r);
        const yC = this.yOf(c.close, r);
        const up = c.close >= c.open;
        ctx.strokeStyle = up ? this.opt.up : this.opt.down;
        ctx.beginPath();
        ctx.moveTo(x, this.yOf(c.high, r));
        ctx.lineTo(x, this.yOf(c.low, r));
        ctx.moveTo(x - bodyW / 2, yO);
        ctx.lineTo(x, yO);
        ctx.moveTo(x, yC);
        ctx.lineTo(x + bodyW / 2, yC);
        ctx.stroke();
      }
    } else for (let i = 0; i < vis.length; i++) {
      let c = vis[i];
      if (this.opt.tipo === "heikin" && i > 0) {
        const ant = (this as unknown as { _ha: Candle[] })._ha?.[this.offset + i - 1];
        if (ant) {
          const fecho = (c.open + c.high + c.low + c.close) / 4;
          const abertura = (ant.open + ant.close) / 2;
          c = { ...c, open: abertura, close: fecho, high: Math.max(c.high, abertura, fecho), low: Math.min(c.low, abertura, fecho) };
        }
      }
      const x = this.xOf(i);
      const yO = this.yOf(c.open, r);
      const yC = this.yOf(c.close, r);
      const yH = this.yOf(c.high, r);
      const yL = this.yOf(c.low, r);
      const anterior = i > 0 ? vis[i - 1].close : c.open;
      const up = this.opt.colorPrev ? c.close >= anterior : c.close >= c.open;
      ctx.strokeStyle = up ? this.opt.up : this.opt.down;
      ctx.fillStyle = ctx.strokeStyle;
      if (this.opt.wick) {
        ctx.beginPath();
        ctx.moveTo(x, yH);
        ctx.lineTo(x, yL);
        ctx.stroke();
      }
      const top = Math.min(yO, yC);
      const h = Math.max(1, Math.abs(yC - yO));
      if (this.opt.tipo === "vazia") {
        ctx.strokeRect(x - bodyW / 2, top, bodyW, h);
        if (c.close < c.open) {
          const g = ctx.globalAlpha;
          ctx.globalAlpha = g * 0.25;
          ctx.fillRect(x - bodyW / 2, top, bodyW, h);
          ctx.globalAlpha = g;
        }
      } else if (this.opt.body) {
        ctx.fillRect(x - bodyW / 2, top, bodyW, h);
        if (this.opt.border) ctx.strokeRect(x - bodyW / 2, top, bodyW, h);
      } else if (this.opt.border) {
        ctx.strokeRect(x - bodyW / 2, top, bodyW, h);
      }
    }

    // médias
    for (const serie of this.emas) {
      ctx.strokeStyle = serie.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < vis.length; i++) {
        const idx = this.offset + i;
        const v = serie.values[idx];
        if (v === null || v === undefined) continue;
        const x = this.xOf(i);
        const y = this.yOf(v, r);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.lineWidth = 1;

    // último preço
    const last = vis[vis.length - 1];
    if (last) {
      const yLast = this.yOf(last.close, r);
      const cor = last.close >= last.open ? this.opt.up : this.opt.down;
      ctx.strokeStyle = cor;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(0, yLast);
      ctx.lineTo(this.plotW, yLast);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = cor;
      const tag = fmtNum(last.close, last.close >= 100 ? 2 : 4);
      const wTag = ctx.measureText(tag).width + 10;
      ctx.fillRect(this.plotW + 2, yLast - 8, wTag, 16);
      ctx.fillStyle = "#06101f";
      ctx.fillText(tag, this.plotW + 7, yLast + 4);
    }

    // eixo de tempo
    ctx.fillStyle = this.opt.text;
    ctx.textAlign = "center";
    const passo = Math.max(1, Math.floor(this.bars / 6));
    for (let i = 0; i < vis.length; i += passo) {
      const d = new Date(vis[i].time * 1000);
      const label = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
      ctx.fillText(label, this.xOf(i), this.height - 6);
    }
    ctx.textAlign = "left";

    // marca d'água
    if (this.opt.watermark) {
      ctx.save();
      ctx.globalAlpha = 0.07;
      ctx.fillStyle = "#e2e8f0";
      ctx.font = `700 ${Math.round(this.width / 14)}px ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.fillText(this.opt.watermark, this.plotW / 2, this.priceH / 2);
      ctx.restore();
      ctx.textAlign = "left";
    }

    // desenhos do usuário
    this.drawings.render(ctx, this.geo());

    // crosshair + OHLC
    if (this.opt.crosshair && this.mouse && this.mouse.x < this.plotW) {
      const { x, y } = this.mouse;
      ctx.strokeStyle = "rgba(148,163,184,0.45)";
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.plotH);
      ctx.moveTo(0, y);
      ctx.lineTo(this.plotW, y);
      ctx.stroke();

      const i = Math.floor(x / cw);
      const c = vis[Math.min(Math.max(i, 0), vis.length - 1)];
      if (c) {
        const price = this.priceOfY(y, r);
        ctx.fillStyle = "#0b1220";
        ctx.fillRect(8, 8, 258, 22);
        ctx.fillStyle = "#e2e8f0";
        ctx.font = "11px ui-monospace, monospace";
        ctx.fillText(
          `A ${fmt(c.open)}  M ${fmt(c.high)}  m ${fmt(c.low)}  F ${fmt(c.close)}  ${fmt(price)}`,
          14,
          23,
        );
      }
    }
  }

  /* ---------------- coordenadas do desenho ---------------- */
  private idxOfTime(t: number): number {
    let lo = 0;
    let hi = this.data.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.data[mid].time < t) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  private geo() {
    const r = this.priceRange();
    const cw = this.plotW / Math.max(1, this.bars);
    return {
      width: this.width,
      plotW: this.plotW,
      plotH: this.plotH,
      xOfTime: (t: number) => {
        const i = this.idxOfTime(t) - this.offset;
        if (i < 0 || i >= this.bars) return null;
        return this.xOf(i);
      },
      yOfPrice: (price: number) => this.yOf(price, r),
      priceOfY: (y: number) => this.priceOfY(y, r),
      timeAtX: (x: number) => {
        const i = Math.min(this.bars - 1, Math.max(0, Math.floor(x / cw)));
        return this.data[Math.min(this.data.length - 1, this.offset + i)]?.time ?? 0;
      },
    };
  }

  /* ---------------- interação ---------------- */
  private bind() {
    const c = this.canvas;
    c.style.touchAction = "none";
    c.tabIndex = 0;

    c.onkeydown = (ev) => {
      const passo = Math.max(1, Math.round(this.bars / 12));
      if (ev.key === "ArrowLeft") {
        this.offset = clamp(this.offset - passo, 0, this.maxOffset());
        this.draw();
        ev.preventDefault();
      } else if (ev.key === "ArrowRight") {
        this.offset = clamp(this.offset + passo, 0, this.maxOffset());
        this.draw();
        ev.preventDefault();
      } else if (ev.key === "+" || ev.key === "=") {
        this.bars = clamp(Math.round(this.bars * 0.85), 20, this.data.length);
        this.draw();
        ev.preventDefault();
      } else if (ev.key === "-") {
        this.bars = clamp(Math.round(this.bars * 1.15), 20, this.data.length);
        this.draw();
        ev.preventDefault();
      } else if (ev.key === "0" || ev.key.toLowerCase() === "a") {
        this.reset();
        ev.preventDefault();
      }
    };

    c.ondblclick = (ev) => {
      const rect = c.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      const alvo = this.drawings.objetosEm(x, y, this.geo());
      this.aoDuploClique?.(alvo);
    };

    c.onpointerdown = (ev) => {
      const rect = c.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      this.ponteiros.set(ev.pointerId, { x, y });

      // dois dedos: modo pinçar (zoom) — cancela arraste e entra no zoom
      if (this.ponteiros.size >= 2) {
        const ps = [...this.ponteiros.values()];
        const dist0 = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
        const centro = [(ps[0].x + ps[1].x) / 2, (ps[0].y + ps[1].y) / 2];
        this.pinch = { dist0: Math.max(1, dist0), barras0: this.bars, centro };
        this.dragging = false;
        this.ancoraAtiva = null;
        try { c.setPointerCapture(ev.pointerId); } catch { /* já capturado */ }
        return;
      }

      if (this.drawings.tool !== "none") {
        this.drawings.click(x, y, this.geo());
        this.draw();
        return;
      }
      // sem ferramenta: seleciona desenho ou inicia pan
      this.drawings.click(x, y, this.geo());
      const idx = this.drawings.ancoraEm(x, y, this.geo());
      if (idx !== null) {
        this.ancoraAtiva = idx;
        c.setPointerCapture(ev.pointerId);
        return;
      }
      if (this.drawings.selected !== null) {
        this.dragging = true;
        this.dragX = ev.clientX;
        this.dragOffset = this.offset;
        c.setPointerCapture(ev.pointerId);
        return;
      }
      this.dragging = true;
      this.dragX = ev.clientX;
      this.dragOffset = this.offset;
      c.setPointerCapture(ev.pointerId);
    };

    c.onpointermove = (ev) => {
      const rect = c.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      this.mouse = { x, y };

      if (this.drawings.tool === "brush" && ev.buttons === 1) {
        this.drawings.addBrushPoint(x, y, this.geo());
        this.draw();
        return;
      }

      if (this.ponteiros.has(ev.pointerId)) {
        this.ponteiros.set(ev.pointerId, { x, y });
      }

      if (this.pinch && this.ponteiros.size >= 2) {
        const ps = [...this.ponteiros.values()];
        const dist = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
        const centro = (ps[0].x + ps[1].x) / 2;

        // âncora: a vela que estava sob o centro antes do zoom
        const cwAntes = this.plotW / Math.max(1, this.bars + (this.opt.barrasDireita || 0));
        const idxAncora = this.offset + centro / cwAntes;

        const fator = dist > 0 ? this.pinch.dist0 / dist : 1;
        const novasBarras = clamp(Math.round(this.pinch.barras0 * fator), 20, this.data.length || 20);
        this.bars = novasBarras;

        const cwDepois = this.plotW / Math.max(1, this.bars + (this.opt.barrasDireita || 0));
        this.offset = clamp(Math.round(idxAncora - centro / cwDepois), 0, this.maxOffset());
        this.draw();
        return;
      }

      if (this.ancoraAtiva !== null) {
        this.drawings.moverPonto(this.ancoraAtiva, x, y, this.geo());
        this.draw();
        return;
      }

      if (this.dragging) {
        if (this.drawings.selected !== null && this.drawings.tool === "none") {
          this.drawings.moveSelected(ev.movementX, ev.movementY, this.geo());
        } else {
          const cw = this.plotW / Math.max(1, this.bars);
          const delta = Math.round((this.dragX - ev.clientX) / cw);
          this.offset = clamp(this.dragOffset + delta, 0, this.maxOffset());
        }
      }
      this.draw();
    };

    const soltarPonteiro = (ev: PointerEvent) => {
      this.ponteiros.delete(ev.pointerId);
      if (this.ponteiros.size < 2) this.pinch = null;
      if (this.drawings.tool === "brush") this.drawings.finishBrush();
      this.dragging = false;
      this.ancoraAtiva = null;
      try { c.releasePointerCapture(ev.pointerId); } catch { /* já liberado */ }
    };
    c.onpointerup = soltarPonteiro;
    c.onpointercancel = soltarPonteiro;

    c.onpointerleave = () => {
      this.mouse = null;
      this.dragging = false;
      this.draw();
    };

    c.onwheel = (ev) => {
      ev.preventDefault();
      const fator = ev.deltaY > 0 ? 1.15 : 0.87;
      const novo = clamp(Math.round(this.bars * fator), 20, this.data.length);
      const ancora = (this.mouse?.x ?? this.plotW / 2) / this.plotW;
      const idxAncora = this.offset + Math.round(ancora * this.bars);
      this.bars = novo;
      this.offset = clamp(Math.round(idxAncora - ancora * novo), 0, this.maxOffset());
      this.draw();
    };

    c.ondblclick = () => this.reset();
  }
}

/* ---------------- utilidades ---------------- */
function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

function fmt(v: number) {
  return v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function ema(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function rsi(values: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = values[i] - values[i - 1];
    if (d >= 0) gain += d; else loss -= d;
  }
  gain /= period;
  loss /= period;
  out[period] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  for (let i = period + 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    gain = (gain * (period - 1) + Math.max(d, 0)) / period;
    loss = (loss * (period - 1) + Math.max(-d, 0)) / period;
    out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }
  return out;
}
