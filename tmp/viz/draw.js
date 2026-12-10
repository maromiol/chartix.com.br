"use strict";
var ChartixDraw = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/scripts/draw.ts
  var draw_exports = {};
  __export(draw_exports, {
    CATALOGO_FERRAMENTAS: () => CATALOGO_FERRAMENTAS,
    Drawings: () => Drawings,
    FERRAMENTAS_NOVAS: () => FERRAMENTAS_NOVAS,
    IDS_FERRAMENTAS_NOVAS: () => IDS_FERRAMENTAS_NOVAS,
    gruposFerramentas: () => gruposFerramentas,
    rotuloFerramenta: () => rotuloFerramenta
  });

  // src/scripts/draw-extras.ts
  function bezierQuadratica(p0, p1, p2, segmentos = 48) {
    const out = [];
    const n = Math.max(2, Math.round(segmentos));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const v = 1 - u;
      out.push({
        x: v * v * p0.x + 2 * v * u * p1.x + u * u * p2.x,
        y: v * v * p0.y + 2 * v * u * p1.y + u * u * p2.y
      });
    }
    return out;
  }
  function distanciaSegmento(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  }
  function distanciaPolyline(pts, px, py) {
    if (!pts.length) return Infinity;
    if (pts.length === 1) return Math.hypot(px - pts[0].x, py - pts[0].y);
    let menor = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distanciaSegmento(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      if (d < menor) menor = d;
    }
    return menor;
  }
  function pontoNoPoligono(pts, px, py) {
    if (pts.length < 3) return false;
    let dentro = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
      const cruza = yi > py !== yj > py;
      if (cruza && px < (xj - xi) * (py - yi) / (yj - yi) + xi) dentro = !dentro;
    }
    return dentro;
  }
  function retanguloRotacionado(centro, a, b) {
    const dx = a.x - centro.x;
    const dy = a.y - centro.y;
    const ex = b.x - centro.x;
    const ey = b.y - centro.y;
    return [
      { x: centro.x, y: centro.y },
      { x: centro.x + dx, y: centro.y + dy },
      { x: centro.x + dx + ex, y: centro.y + dy + ey },
      { x: centro.x + ex, y: centro.y + ey }
    ];
  }
  function regressaoPreco(pontos) {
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
    const sst = spp - sp * sp / n;
    const ssr = spp - intercepto * sp - coeficiente * stp;
    const r2 = sst === 0 ? 1 : Math.max(0, Math.min(1, 1 - ssr / sst));
    let soma = 0;
    for (const q of pontos) {
      const res = q.p - (coeficiente * q.t + intercepto);
      soma += res * res;
    }
    return { coeficiente, intercepto, r2, desvio: Math.sqrt(soma / n) };
  }
  function precoNaRegressao(r, t) {
    return r.coeficiente * t + r.intercepto;
  }
  var FATORES_GANN = [
    { fator: 1 / 4, rotulo: "1x4" },
    { fator: 1 / 3, rotulo: "1x3" },
    { fator: 1 / 2, rotulo: "1x2" },
    { fator: 1, rotulo: "1x1" },
    { fator: 2, rotulo: "2x1" },
    { fator: 3, rotulo: "3x1" },
    { fator: 4, rotulo: "4x1" }
  ];
  function raiosGann(pivo, ref) {
    const dt = ref.t - pivo.t;
    if (dt === 0) return [];
    const base = (ref.p - pivo.p) / dt;
    return FATORES_GANN.map(({ fator, rotulo }) => ({
      fator,
      rotulo,
      inclinacao: base * fator
    }));
  }
  function niveisFibCanal(p0, p1, p2, niveis) {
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
      nivel
    }));
  }
  function distribuirVolume(amostras, pMin, pMax, faixas) {
    const n = Math.max(1, Math.round(faixas));
    const altura = pMax - pMin;
    const barras = Array.from({ length: n }, (_, i) => ({
      fracao: n === 1 ? 0 : i / (n - 1),
      volume: 0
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
  var FMT_DATA = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
  var FMT_DIA = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "2-digit"
  });
  function formatarData(t) {
    if (!Number.isFinite(t)) return "\u2014";
    const ms = t * 1e3;
    if (ms < 0) return "\u2014";
    return FMT_DATA.format(new Date(ms));
  }
  function formatarPreco(p) {
    if (!Number.isFinite(p)) return "\u2014";
    return p.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  var FERRAMENTAS_NOVAS = [
    { id: "prange", rotulo: "Faixa de pre\xE7o", pontos: 2, grupo: "Previs\xE3o e medi\xE7\xE3o" },
    { id: "daterange", rotulo: "Faixa de datas", pontos: 2, grupo: "Previs\xE3o e medi\xE7\xE3o" },
    { id: "rrlong", rotulo: "Posi\xE7\xE3o long (risco/retorno)", pontos: 3, grupo: "Previs\xE3o e medi\xE7\xE3o" },
    { id: "rrshort", rotulo: "Posi\xE7\xE3o short (risco/retorno)", pontos: 3, grupo: "Previs\xE3o e medi\xE7\xE3o" },
    { id: "regressao", rotulo: "Tend\xEAncia de regress\xE3o", pontos: 3, grupo: "Previs\xE3o e medi\xE7\xE3o" },
    { id: "vprofile", rotulo: "Perfil de volume (faixa fixa)", pontos: 2, grupo: "Previs\xE3o e medi\xE7\xE3o" },
    { id: "gannfan", rotulo: "Leque de Gann", pontos: 2, grupo: "Gann e Fibonacci" },
    { id: "fibchan", rotulo: "Canal de Fibonacci", pontos: 3, grupo: "Gann e Fibonacci" },
    { id: "fibtime", rotulo: "Zona de tempo de Fibonacci", pontos: 2, grupo: "Gann e Fibonacci" },
    { id: "rotrect", rotulo: "Ret\xE2ngulo rotacionado", pontos: 3, grupo: "Formas geom\xE9tricas" },
    { id: "bezier", rotulo: "Curva de B\xE9zier", pontos: 3, grupo: "Formas geom\xE9tricas" },
    { id: "elliott", rotulo: "Onda de Elliott (impulso)", pontos: 5, grupo: "Padr\xF5es" },
    { id: "ellcorr", rotulo: "Onda de Elliott (corre\xE7\xE3o)", pontos: 3, grupo: "Padr\xF5es" }
  ];
  var CATALOGO_FERRAMENTAS = [
    { id: "none", rotulo: "Cursor", pontos: 0, grupo: "Cursores" },
    { id: "cross", rotulo: "Cruz", pontos: 1, grupo: "Cursores" },
    { id: "trend", rotulo: "Linha de tend\xEAncia", pontos: 2, grupo: "Linhas e canais" },
    { id: "ray", rotulo: "Raio", pontos: 2, grupo: "Linhas e canais" },
    { id: "hray", rotulo: "Raio horizontal", pontos: 1, grupo: "Linhas e canais" },
    { id: "hline", rotulo: "Linha horizontal", pontos: 1, grupo: "Linhas e canais" },
    { id: "vline", rotulo: "Linha vertical", pontos: 1, grupo: "Linhas e canais" },
    { id: "channel", rotulo: "Canal paralelo", pontos: 3, grupo: "Linhas e canais" },
    { id: "pitchfork", rotulo: "Pitchfork", pontos: 3, grupo: "Linhas e canais" },
    { id: "fib", rotulo: "Retra\xE7\xE3o de Fibonacci", pontos: 2, grupo: "Gann e Fibonacci" },
    { id: "fibext", rotulo: "Extens\xE3o de Fibonacci", pontos: 2, grupo: "Gann e Fibonacci" },
    { id: "triangle", rotulo: "Tri\xE2ngulo", pontos: 3, grupo: "Padr\xF5es" },
    { id: "pos", rotulo: "Posi\xE7\xE3o (risco/retorno)", pontos: 3, grupo: "Previs\xE3o e medi\xE7\xE3o" },
    { id: "measure", rotulo: "Medir", pontos: 2, grupo: "Previs\xE3o e medi\xE7\xE3o" },
    { id: "arrow", rotulo: "Seta", pontos: 2, grupo: "Previs\xE3o e medi\xE7\xE3o" },
    { id: "rect", rotulo: "Ret\xE2ngulo", pontos: 2, grupo: "Formas geom\xE9tricas" },
    { id: "ellipse", rotulo: "Elipse", pontos: 2, grupo: "Formas geom\xE9tricas" },
    { id: "text", rotulo: "Texto", pontos: 1, grupo: "Anota\xE7\xE3o" },
    { id: "brush", rotulo: "Pincel", pontos: -1, grupo: "Anota\xE7\xE3o" },
    { id: "eraser", rotulo: "Borracha", pontos: 1, grupo: "Borracha e modos" },
    ...FERRAMENTAS_NOVAS
  ];
  var ORDEM_GRUPOS = [
    "Cursores",
    "Linhas e canais",
    "Gann e Fibonacci",
    "Padr\xF5es",
    "Previs\xE3o e medi\xE7\xE3o",
    "Formas geom\xE9tricas",
    "Anota\xE7\xE3o",
    "Borracha e modos"
  ];
  function gruposFerramentas() {
    const nomes = new Set(CATALOGO_FERRAMENTAS.map((f) => f.grupo));
    const grupos = [];
    for (const nome of ORDEM_GRUPOS) {
      if (!nomes.has(nome)) continue;
      grupos.push({
        nome,
        itens: CATALOGO_FERRAMENTAS.filter((f) => f.grupo === nome).map((f) => ({ id: f.id, rotulo: f.rotulo }))
      });
    }
    return grupos;
  }
  var IDS_FERRAMENTAS_NOVAS = new Set(FERRAMENTAS_NOVAS.map((f) => f.id));
  function rotuloFerramenta(id) {
    return CATALOGO_FERRAMENTAS.find((f) => f.id === id)?.rotulo ?? id;
  }

  // src/scripts/draw.ts
  var PONTOS = {
    trend: 2,
    ray: 2,
    hray: 1,
    hline: 1,
    vline: 1,
    cross: 1,
    channel: 3,
    pitchfork: 3,
    triangle: 3,
    rect: 2,
    ellipse: 2,
    fib: 2,
    fibext: 2,
    arrow: 2,
    text: 1,
    measure: 2,
    pos: 3,
    brush: -1,
    eraser: 1,
    /* --- ferramentas novas --- */
    prange: 2,
    daterange: 2,
    rrlong: 3,
    rrshort: 3,
    regressao: 3,
    vprofile: 2,
    gannfan: 2,
    fibchan: 3,
    fibtime: 2,
    rotrect: 3,
    bezier: 3,
    elliott: 5,
    ellcorr: 3
  };
  var FERRAMENTAS_VALIDAS = new Set(Object.keys(PONTOS));
  var FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  var FIBEXT = [0, 0.618, 1, 1.618, 2.618];
  var seq = 1;
  var Drawings = class {
    shapes = [];
    tool = "none";
    color = "#2962ff";
    selected = null;
    magnet = true;
    manterAtiva = false;
    onToolChange;
    estilo = { cor: "#2962ff", largura: 1.5, tracejado: [], opacidade: 1, direita: false, esquerda: false };
    pending = [];
    refazerPilha = [];
    undoStack = [];
    onChange;
    /**
     * Provedor de amostras (tempo, preço, volume) usado apenas pelo perfil de
     * volume de faixa fixa. É injetado por quem tem os dados do gráfico; sem ele
     * a ferramenta desenha a faixa, mas não inventa barras de volume.
     */
    provedorSerie = null;
    /** injeta o provedor de série (ex.: (t0, t1) => velas do intervalo) */
    setSerieProvedor(fn) {
      this.provedorSerie = fn;
      this.onChange?.();
    }
    static pontos(t) {
      return PONTOS[t] ?? 2;
    }
    /** quantos pontos faltam para fechar o desenho em construção */
    faltam() {
      if (this.tool === "none") return 0;
      const precisa = PONTOS[this.tool] ?? 0;
      if (precisa < 0) return 0;
      return Math.max(0, precisa - this.pending.length);
    }
    setTool(t) {
      this.tool = t;
      this.pending = [];
      if (t !== "none") this.selected = null;
    }
    /* ---------------- entrada ---------------- */
    click(x, y, g) {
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
      const pt = { t: g.timeAtX(x), p: g.priceOfY(y) };
      const precisa = PONTOS[this.tool];
      if (this.tool === "text") {
        const texto = typeof window !== "undefined" ? window.prompt("Texto do desenho:", "") : null;
        if (!texto) return;
        return this.commit({ tool: "text", pts: [pt], text: texto.slice(0, 120) });
      }
      if (this.tool === "brush") {
        this.pending.push(pt);
        return;
      }
      if (precisa === 1) {
        return this.commit({ tool: this.tool, pts: [pt] });
      }
      this.pending.push(pt);
      if (this.pending.length >= precisa) {
        this.commit({ tool: this.tool, pts: [...this.pending] });
        this.pending = [];
      }
    }
    addBrushPoint(x, y, g) {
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
    snapshot() {
      return this.shapes.map((s) => ({ ...s, pts: s.pts.map((p) => ({ ...p })) }));
    }
    commit(s) {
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
    aplicarEstilo(novo, noSelecionado) {
      this.estilo = { ...this.estilo, ...novo };
      if (noSelecionado && this.selected !== null) {
        const alvo = this.shapes.find((x) => x.id === this.selected);
        if (alvo) {
          this.undoStack.push(this.snapshot());
          alvo.estilo = { ...alvo.estilo ?? this.estilo, ...novo };
          alvo.color = alvo.estilo.cor;
          this.onChange?.();
        }
      }
    }
    listar() {
      return this.shapes.map((x) => ({ id: x.id, tool: x.tool, oculto: Boolean(x.hidden), travado: Boolean(x.locked) }));
    }
    remover(id) {
      this.undoStack.push(this.snapshot());
      this.shapes = this.shapes.filter((x) => x.id !== id);
      if (this.selected === id) this.selected = null;
      this.onChange?.();
    }
    alternar(id) {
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
      const copia = { ...s, id: seq++, pts: s.pts.map((p) => ({ t: p.t, p: p.p })) };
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
      this.shapes = this.refazerPilha.pop();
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
        bloqueado: Boolean(x.locked)
      }));
    }
    alternarVisivelPorId(id) {
      const s = this.shapes.find((x) => x.id === id);
      if (!s) return;
      s.hidden = !s.hidden;
      this.onChange?.();
    }
    alternarBloqueioPorId(id) {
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
    moveSelected(dx, dy, g) {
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
    serialize() {
      return JSON.stringify({ shapes: this.shapes, seq });
    }
    load(raw) {
      if (!raw) return;
      try {
        const d = JSON.parse(raw);
        if (Array.isArray(d.shapes)) {
          this.shapes = d.shapes.filter((s) => s && Array.isArray(s.pts) && s.pts.length > 0 && FERRAMENTAS_VALIDAS.has(s.tool));
          seq = Math.max(seq, d.seq ?? 0, ...this.shapes.map((s) => s.id + 1), 1);
        }
      } catch {
      }
    }
    /* ---------------- hit test ---------------- */
    hit(x, y, g) {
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
        const xs = s.pts.map((p) => g.xOfTime(p.t)).filter((v) => v !== null);
        if (!xs.length) continue;
        const ys = s.pts.map((p) => g.yOfPrice(p.p));
        if (x >= Math.min(...xs) - 4 && x <= Math.max(...xs) + 4 && y >= Math.min(...ys) - 4 && y <= Math.max(...ys) + 4) return s.id;
      }
      return null;
    }
    /**
     * Teste de acerto preciso das ferramentas novas: usa a geometria real
     * (distância até a curva/polilinha/linha) em vez da caixa envolvente.
     * Devolve null quando a ferramenta não tem teste próprio.
     */
    hitNovo(s, x, y, g) {
      const px = s.pts.map((p) => g.xOfTime(p.t));
      const py = s.pts.map((p) => g.yOfPrice(p.p));
      const tela = (i) => px[i] === null ? null : { x: px[i], y: py[i] };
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
          const pts = s.pts.map((_, i) => tela(i)).filter((p) => p !== null);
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
            (n) => distanciaSegmento(x, y, n.ax, n.ay, n.bx, n.by) < 6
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
          const x0 = px[0];
          const x1 = px[s.pts.length - 1];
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
          const pts = s.pts.map((_, i) => tela(i)).filter((p) => p !== null);
          if (pts.length < 3) return null;
          return distanciaPolyline(pts, x, y) < 8;
        }
        default:
          return null;
      }
    }
    /* ---------------- desenho ---------------- */
    /** amostras (tempo, preço, volume) do intervalo, quando há provedor de série */
    amostrasDaFaixa(t0, t1) {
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
    render(ctx, g) {
      for (const s of this.shapes) {
        if (s.hidden) continue;
        this.renderShape(ctx, s, g, s.id === this.selected);
      }
      if (this.pending.length) {
        this.renderShape(
          ctx,
          {
            id: -1,
            tool: this.tool === "none" ? "trend" : this.tool,
            pts: this.pending,
            color: "rgba(148,163,184,0.9)"
          },
          g,
          false
        );
      }
    }
    /** desenha as alças (ponto inicial e final) do desenho selecionado */
    desenharAncoras(ctx, s, g) {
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
    objetosEm(x, y, g) {
      let melhor = null;
      let menor = 8;
      for (const s of this.shapes) {
        if (s.hidden) continue;
        for (const p of s.pts) {
          const px = g.xOfTime(p.t);
          if (px === null) continue;
          const py = g.yOfPrice(p.p);
          const dist = Math.hypot(px - x, py - y);
          if (dist < menor) {
            menor = dist;
            melhor = s.id;
          }
        }
      }
      return melhor;
    }
    /** índice da âncora sob o cursor (para arrastar o ponto) */
    ancoraEm(x, y, g) {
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
    moverPonto(idx, x, y, g) {
      const s = this.shapes.find((sh) => sh.id === this.selected);
      if (!s || !s.pts[idx]) return;
      s.pts[idx] = { t: g.timeAtX(x), p: g.priceOfY(y) };
      this.onChange?.();
    }
    renderShape(ctx, s, g, sel) {
      const est = s.estilo ?? { cor: s.color, largura: 1.5, tracejado: [], opacidade: 1 };
      const cor = est.cor;
      const rot = (texto, px, py, c) => {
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
              if (k > 0) {
                bx += dx * k;
                by += dy * k;
              }
            }
            if (est.esquerda) {
              const k = (0 - ax) / dx;
              if (k < 0) {
                ax += dx * k;
                ay += dy * k;
              }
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
          const pct = dp / (s.pts[0].p || 1) * 100;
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
          tag(ctx, `R:R ${risco ? (ret / risco).toFixed(2) : "\u2014"}`, x[0] + 126, entrada, "#e2e8f0");
          break;
        }
        /* --- ferramentas novas: paridade com o TradingView --- */
        case "prange": {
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
          if (x[1] === null || x[2] === null) break;
          const entrada = y[0];
          const stop = y[1];
          const alvo = y[2];
          const lx = x[0];
          caixa(ctx, lx, Math.min(entrada, stop), lx + 110, Math.max(entrada, stop), "rgba(239,68,68,0.18)", "#ef4444");
          caixa(ctx, lx, Math.min(entrada, alvo), lx + 110, Math.max(entrada, alvo), "rgba(16,185,129,0.18)", "#10b981");
          const risco = Math.abs(s.pts[0].p - s.pts[1].p);
          const retorno = Math.abs(s.pts[2].p - s.pts[0].p);
          const rr = risco ? (retorno / risco).toFixed(2) : "\u2014";
          const pctRisco = (risco / (s.pts[0].p || 1) * 100).toFixed(2);
          const pctRet = (retorno / (s.pts[0].p || 1) * 100).toFixed(2);
          const lado = s.tool === "rrlong" ? "Long" : "Short";
          rot(`${lado}  R:R ${rr}`, lx + 116, entrada, "#e2e8f0");
          rot(`Stop ${formatarPreco(s.pts[1].p)} (${pctRisco}%)`, lx + 116, stop, "#ef4444");
          rot(`Alvo ${formatarPreco(s.pts[2].p)} (${pctRet}%)`, lx + 116, alvo, "#10b981");
          break;
        }
        case "regressao": {
          if (s.pts.length < 3) break;
          const r = regressaoPreco(s.pts);
          if (!r) break;
          const ultimo = s.pts.length - 1;
          if (x[ultimo] === null) break;
          const t0 = s.pts[0].t;
          const t1 = s.pts[ultimo].t;
          const y02 = g.yOfPrice(precoNaRegressao(r, t0));
          const y1 = g.yOfPrice(precoNaRegressao(r, t1));
          ctx.setLineDash([4, 3]);
          linha(ctx, x[0], g.yOfPrice(precoNaRegressao(r, t0) + r.desvio), x[ultimo], g.yOfPrice(precoNaRegressao(r, t1) + r.desvio));
          linha(ctx, x[0], g.yOfPrice(precoNaRegressao(r, t0) - r.desvio), x[ultimo], g.yOfPrice(precoNaRegressao(r, t1) - r.desvio));
          ctx.setLineDash([]);
          linha(ctx, x[0], y02, x[ultimo], y1);
          rot(`R\xB2 ${(r.r2 * 100).toFixed(0)}%`, x[ultimo] + 6, y1 - 3, cor);
          break;
        }
        case "vprofile": {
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
          linha(ctx, 0, yTopo, g.plotW, yTopo);
          linha(ctx, 0, yBase, g.plotW, yBase);
          for (let i = 1; i < faixas; i++) {
            ctx.globalAlpha = 0.28;
            linha(ctx, 0, yTopo + i * altura, g.plotW, yTopo + i * altura);
            ctx.globalAlpha = 1;
          }
          if (!amostras.length) {
            rot("Perfil de volume: sem s\xE9rie de dados", 8, (yTopo + yBase) / 2, cor);
          } else {
            const largura = Math.min(160, g.plotW * 0.28);
            barras.forEach((b, k) => {
              const yy = yTopo + k * altura;
              if (b.volume <= 0) return;
              const comp = maxVol > 0 ? b.volume / maxVol * largura : 0;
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
          if (x[1] === null || x[2] === null) break;
          const cantos = retanguloRotacionado({ x: x[0], y: y[0] }, { x: x[1], y: y[1] }, { x: x[2], y: y[2] });
          ctx.beginPath();
          cantos.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y));
          ctx.closePath();
          if (est.preenchida) {
            ctx.fillStyle = comAlfa(cor, 0.14);
            ctx.fill();
          }
          ctx.stroke();
          break;
        }
        case "bezier": {
          if (x[1] === null || x[2] === null) break;
          const curva = bezierQuadratica({ x: x[0], y: y[0] }, { x: x[1], y: y[1] }, { x: x[2], y: y[2] }, 48);
          ctx.beginPath();
          curva.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y));
          ctx.stroke();
          break;
        }
        case "elliott": {
          if (x[1] === null || x[2] === null || x[3] === null || x[4] === null) break;
          ctx.beginPath();
          for (let i = 0; i < 5; i++) {
            const xi = x[i];
            const yi = y[i];
            if (i === 0) ctx.moveTo(xi, yi);
            else ctx.lineTo(xi, yi);
          }
          ctx.stroke();
          for (let i = 0; i < 5; i++) {
            rot(String(i + 1), x[i] + 5, y[i] - 4, cor);
          }
          break;
        }
        case "ellcorr": {
          if (x[1] === null || x[2] === null) break;
          ctx.beginPath();
          for (let i = 0; i < 3; i++) {
            const xi = x[i];
            const yi = y[i];
            if (i === 0) ctx.moveTo(xi, yi);
            else ctx.lineTo(xi, yi);
          }
          ctx.stroke();
          const letras = ["A", "B", "C"];
          for (let i = 0; i < 3; i++) {
            rot(letras[i], x[i] + 5, y[i] - 4, cor);
          }
          break;
        }
        case "brush": {
          const pts = s.pts.map((p) => ({ x: g.xOfTime(p.t), y: g.yOfPrice(p.p) })).filter((p) => p.x !== null);
          ctx.beginPath();
          pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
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
  };
  function linha(ctx, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  function caixa(ctx, x1, y1, x2, y2, fill, stroke) {
    const x = Math.min(x1, x2);
    const y = Math.min(y1, y2);
    const w = Math.abs(x2 - x1);
    const h = Math.abs(y2 - y1);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    if (stroke) ctx.strokeStyle = stroke;
    ctx.strokeRect(x, y, w, h);
  }
  function tag(ctx, texto, x, y, cor) {
    ctx.save();
    ctx.font = "10px ui-monospace, monospace";
    const w = ctx.measureText(texto).width + 8;
    ctx.fillStyle = "rgba(9,11,17,0.88)";
    ctx.fillRect(x - 2, y - 11, w, 15);
    ctx.fillStyle = cor;
    ctx.fillText(texto, x + 2, y);
    ctx.restore();
  }
  function comAlfa(cor, alfa) {
    const hex = cor.replace("#", "");
    if (hex.length !== 6) return cor;
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alfa})`;
  }
  return __toCommonJS(draw_exports);
})();
