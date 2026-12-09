/**
 * Chartix Terminal — workspace de gráficos no navegador.
 * Referências de superfície: terminais web de análise (Vela/LuxAlgo, OpenMarket).
 * Toda a lógica roda no cliente; a única fonte externa é a API pública da Binance.
 */
import {
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import {
  API,
  WS,
  ema,
  fetchCandles,
  fetchTicker,
  fmtCompact,
  fmtPct,
  fmtPrice,
  rsi,
  type Candle,
} from "./market";

type TF = "1m" | "5m" | "15m" | "1h" | "4h" | "1d";
type ChartType = "candles" | "line" | "area";
type Osc = "none" | "rsi" | "macd";
type Tool = "none" | "trend" | "ray" | "hline" | "rect" | "fib";

interface Anchor {
  time: number;
  price: number;
}
interface Shape {
  tool: Exclude<Tool, "none">;
  a: Anchor;
  b?: Anchor;
}

const CATALOG: { id: string; name: string }[] = [
  { id: "BTCUSDT", name: "Bitcoin" },
  { id: "ETHUSDT", name: "Ethereum" },
  { id: "SOLUSDT", name: "Solana" },
  { id: "BNBUSDT", name: "BNB" },
  { id: "XRPUSDT", name: "XRP" },
  { id: "DOGEUSDT", name: "Dogecoin" },
  { id: "ADAUSDT", name: "Cardano" },
  { id: "AVAXUSDT", name: "Avalanche" },
  { id: "LINKUSDT", name: "Chainlink" },
  { id: "DOTUSDT", name: "Polkadot" },
  { id: "LTCUSDT", name: "Litecoin" },
  { id: "TRXUSDT", name: "TRON" },
  { id: "TONUSDT", name: "Toncoin" },
  { id: "NEARUSDT", name: "NEAR" },
  { id: "ATOMUSDT", name: "Cosmos" },
  { id: "APTUSDT", name: "Aptos" },
  { id: "ARBUSDT", name: "Arbitrum" },
  { id: "OPUSDT", name: "Optimism" },
  { id: "SUIUSDT", name: "Sui" },
  { id: "PEPEUSDT", name: "Pepe" },
];

const STORE_KEY = "chartix.terminal.v1";

interface Saved {
  symbol: string;
  tf: TF;
  type: ChartType;
  osc: Osc;
  ind: { ema: boolean; bb: boolean; vwap: boolean };
  watch: string[];
  alerts: { id: number; symbol: string; price: number }[];
}

const defaults: Saved = {
  symbol: "BTCUSDT",
  tf: "1h",
  type: "candles",
  osc: "none",
  ind: { ema: false, bb: false, vwap: false },
  watch: ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT", "DOGEUSDT", "ADAUSDT", "LINKUSDT"],
  alerts: [],
};

function loadState(): Saved {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return structuredClone(defaults);
    return { ...structuredClone(defaults), ...JSON.parse(raw) };
  } catch {
    return structuredClone(defaults);
  }
}

const st = loadState();

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as T | null;

const stage = $("t-chart");
const oscEl = $("t-osc");
const overlay = $<SVGSVGElement>("t-overlay");

let mainChart: IChartApi | null = null;
let oscChart: IChartApi | null = null;
let priceSeries: ISeriesApi<"Candlestick"> | ISeriesApi<"Line"> | ISeriesApi<"Area"> | null = null;
let volSeries: ISeriesApi<"Histogram"> | null = null;
let emaFast: ISeriesApi<"Line"> | null = null;
let emaMid: ISeriesApi<"Line"> | null = null;
let emaSlow: ISeriesApi<"Line"> | null = null;
let bbUp: ISeriesApi<"Line"> | null = null;
let bbLow: ISeriesApi<"Line"> | null = null;
let vwapLine: ISeriesApi<"Line"> | null = null;
let oscLineA: ISeriesApi<"Line"> | ISeriesApi<"Histogram"> | null = null;
let oscLineB: ISeriesApi<"Line"> | null = null;

let candles: Candle[] = [];
let lastPrice = 0;
let tool: Tool = "none";
let pending: Anchor | null = null;
let shapes: Shape[] = [];
let magnet = true;
let ws: WebSocket | null = null;
let replay = { on: false, index: 0, timer: 0, speed: 1 };

/* ---------------- persistência ---------------- */
function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({
      symbol: st.symbol, tf: st.tf, type: st.type, osc: st.osc,
      ind: st.ind, watch: st.watch, alerts: st.alerts,
    }));
  } catch { /* modo privado: segue sem persistir */ }
}

/* ---------------- utilidades de indicador ---------------- */
function bollinger(vals: number[], period = 20, mult = 2) {
  const upper: (number | null)[] = new Array(vals.length).fill(null);
  const lower: (number | null)[] = new Array(vals.length).fill(null);
  const basis: (number | null)[] = new Array(vals.length).fill(null);
  for (let i = period - 1; i < vals.length; i++) {
    const win = vals.slice(i - period + 1, i + 1);
    const mean = win.reduce((a, b) => a + b, 0) / period;
    const sd = Math.sqrt(win.reduce((a, b) => a + (b - mean) ** 2, 0) / period);
    basis[i] = mean;
    upper[i] = mean + mult * sd;
    lower[i] = mean - mult * sd;
  }
  return { upper, lower, basis };
}

function vwapSeries(cs: Candle[]) {
  let cumPV = 0;
  let cumV = 0;
  const out: (number | null)[] = [];
  for (const c of cs) {
    const typical = (c.high + c.low + c.close) / 3;
    cumPV += typical * c.volume;
    cumV += c.volume;
    out.push(cumV > 0 ? cumPV / cumV : null);
  }
  return out;
}

function macd(vals: number[], fast = 12, slow = 26, signal = 9) {
  const ef = vals.map((v) => v);
  const eFast = ema(ef, fast);
  const eSlow = ema(vals, slow);
  const line = vals.map((_, i) =>
    eFast[i] !== null && eSlow[i] !== null ? (eFast[i] as number) - (eSlow[i] as number) : null,
  );
  const compact = line.filter((v): v is number => v !== null);
  const sig = ema(compact, signal);
  const offset = line.findIndex((v) => v !== null);
  const signalAligned: (number | null)[] = new Array(vals.length).fill(null);
  sig.forEach((v, i) => {
    if (v !== null && offset >= 0 && offset + i < signalAligned.length) signalAligned[offset + i] = v;
  });
  const hist = line.map((v, i) =>
    v !== null && signalAligned[i] !== null ? v - (signalAligned[i] as number) : null,
  );
  return { line, signalAligned, hist };
}


/* ---------------- gráficos ---------------- */
function baseOptions(w: number, h: number) {
  return {
    width: w,
    height: h,
    layout: { background: { color: "transparent" }, textColor: "#94a3b8", fontSize: 11 },
    grid: {
      vertLines: { color: "rgba(43, 51, 75, 0.35)" },
      horzLines: { color: "rgba(43, 51, 75, 0.35)" },
    },
    rightPriceScale: { borderColor: "rgba(43, 51, 75, 0.6)" },
    timeScale: { borderColor: "rgba(43, 51, 75, 0.6)", timeVisible: true, secondsVisible: false },
    crosshair: { mode: 0 as const },
    localization: { locale: "pt-BR" },
  };
}

function buildMain() {
  if (!stage || mainChart) return;
  mainChart = createChart(stage, baseOptions(stage.clientWidth, stage.clientHeight));
  mainChart.subscribeCrosshairMove((param) => {
    const data = param.seriesData.get(priceSeries as ISeriesApi<"Candlestick">) as
      | { open: number; high: number; low: number; close: number; time: number }
      | undefined;
    const lg = $("t-lg-ohlc");
    if (!lg) return;
    if (!data) {
      lg.textContent = "—";
      return;
    }
    const chg = lastPrice ? ((data.close - lastPrice) / lastPrice) * 100 : 0;
    lg.textContent =
      `A ${fmtPrice(data.open)}  M ${fmtPrice(data.high)}  m ${fmtPrice(data.low)}  F ${fmtPrice(data.close)}  ${fmtPct(chg)}`;
  });

  const ro = new ResizeObserver(() => {
    if (mainChart && stage) mainChart.applyOptions({ width: stage.clientWidth, height: stage.clientHeight });
    if (oscChart && oscEl) oscChart.applyOptions({ width: oscEl.clientWidth, height: oscEl.clientHeight });
    drawShapes();
  });
  ro.observe(stage);
  if (oscEl) ro.observe(oscEl);
}

function clearSeries() {
  for (const s of [priceSeries, volSeries, emaFast, emaMid, emaSlow, bbUp, bbLow, vwapLine]) {
    if (s && mainChart) mainChart.removeSeries(s as never);
  }
  priceSeries = volSeries = emaFast = emaMid = emaSlow = bbUp = bbLow = vwapLine = null;
}

function createPriceSeries() {
  if (!mainChart) return;
  clearSeries();
  const common = { priceLineVisible: false, lastValueVisible: false } as const;
  if (st.type === "candles") {
    priceSeries = mainChart.addCandlestickSeries({
      upColor: "#10b981", downColor: "#ef4444",
      borderUpColor: "#10b981", borderDownColor: "#ef4444",
      wickUpColor: "#10b981", wickDownColor: "#ef4444",
    });
  } else if (st.type === "line") {
    priceSeries = mainChart.addLineSeries({ color: "#2962ff", lineWidth: 2, ...common });
  } else {
    priceSeries = mainChart.addAreaSeries({
      lineColor: "#2962ff", topColor: "rgba(41,98,255,0.35)", bottomColor: "rgba(41,98,255,0.02)",
      lineWidth: 2, ...common,
    });
  }

  volSeries = mainChart.addHistogramSeries({
    priceScaleId: "vol",
    priceFormat: { type: "volume" },
    priceLineVisible: false,
    lastValueVisible: false,
  });
  mainChart.priceScale("vol").applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });

  emaFast = mainChart.addLineSeries({ color: "#2962ff", lineWidth: 1, ...common });
  emaMid = mainChart.addLineSeries({ color: "#f5b942", lineWidth: 1, ...common });
  emaSlow = mainChart.addLineSeries({ color: "#a78bfa", lineWidth: 1, ...common });
  bbUp = mainChart.addLineSeries({ color: "rgba(148,163,184,0.55)", lineWidth: 1, lineStyle: 2, ...common });
  bbLow = mainChart.addLineSeries({ color: "rgba(148,163,184,0.55)", lineWidth: 1, lineStyle: 2, ...common });
  vwapLine = mainChart.addLineSeries({ color: "#e879f9", lineWidth: 1, lineStyle: 1, ...common });
}

function buildOsc() {
  if (!oscEl || oscChart) return;
  oscChart = createChart(oscEl, baseOptions(oscEl.clientWidth, oscEl.clientHeight));
  oscLineA = null;
  oscLineB = null;
}

function render() {
  if (!mainChart) return;
  const toLine = (vals: (number | null)[]) =>
    candles
      .map((c, i) => ({ time: c.time as UTCTimestamp, value: vals[i] }))
      .filter((p): p is { time: UTCTimestamp; value: number } => p.value !== null);

  if (!priceSeries) createPriceSeries();

  const visible = replay.on ? candles.slice(0, replay.index) : candles;
  if (st.type === "candles") {
    (priceSeries as ISeriesApi<"Candlestick">).setData(
      visible.map((c) => ({ time: c.time as UTCTimestamp, open: c.open, high: c.high, low: c.low, close: c.close })),
    );
  } else if (st.type === "line") {
    (priceSeries as ISeriesApi<"Line">).setData(visible.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })));
  } else {
    (priceSeries as ISeriesApi<"Area">).setData(visible.map((c) => ({ time: c.time as UTCTimestamp, value: c.close })));
  }

  volSeries?.setData(
    visible.map((c) => ({
      time: c.time as UTCTimestamp,
      value: c.volume,
      color: c.close >= c.open ? "rgba(16,185,129,0.35)" : "rgba(239,68,68,0.35)",
    })),
  );

  const closes = candles.map((c) => c.close);
  emaFast?.setData(st.ind.ema ? toLine(ema(closes, 20)) : []);
  emaMid?.setData(st.ind.ema ? toLine(ema(closes, 50)) : []);
  emaSlow?.setData(st.ind.ema ? toLine(ema(closes, 200)) : []);

  if (st.ind.bb) {
    const bb = bollinger(closes, 20, 2);
    bbUp?.setData(toLine(bb.upper));
    bbLow?.setData(toLine(bb.lower));
  } else {
    bbUp?.setData([]);
    bbLow?.setData([]);
  }

  vwapLine?.setData(st.ind.vwap ? toLine(vwapSeries(candles)) : []);

  renderOsc();
  drawShapes();
}

function renderOsc() {
  if (!oscChart || !oscEl) return;
  if (st.osc === "none") {
    oscEl.hidden = true;
    return;
  }
  oscEl.hidden = false;
  if (!oscLineA) {
    oscLineA =
      st.osc === "macd"
        ? oscChart.addHistogramSeries({ priceLineVisible: false, lastValueVisible: false })
        : oscChart.addLineSeries({ color: "#a78bfa", lineWidth: 1, priceLineVisible: false, lastValueVisible: false });
    oscLineB = oscChart.addLineSeries({ color: "#f5b942", lineWidth: 1, priceLineVisible: false, lastValueVisible: false });
  }

  const closes = candles.map((c) => c.close);
  const toLine = (vals: (number | null)[]) =>
    candles
      .map((c, i) => ({ time: c.time as UTCTimestamp, value: vals[i] }))
      .filter((p): p is { time: UTCTimestamp; value: number } => p.value !== null);

  if (st.osc === "rsi") {
    const vals = rsi(closes, 14);
    (oscLineA as ISeriesApi<"Line">).setData(toLine(vals));
    oscLineB?.setData([]);
  } else {
    const m = macd(closes);
    const histData = candles
      .map((c, i) => {
        const v = m.hist[i];
        return v === null
          ? null
          : {
              time: c.time as UTCTimestamp,
              value: v,
              color: v >= 0 ? "rgba(16,185,129,0.5)" : "rgba(239,68,68,0.5)",
            };
      })
      .filter((p): p is { time: UTCTimestamp; value: number; color: string } => p !== null);
    (oscLineA as ISeriesApi<"Histogram">).setData(histData);
    oscLineB?.setData(toLine(m.line));
  }
  const r = mainChart?.timeScale().getVisibleLogicalRange();
  if (r) oscChart.timeScale().setVisibleLogicalRange(r);
}

/* ---------------- desenhos ---------------- */
function priceToY(price: number): number | null {
  const s = priceSeries as ISeriesApi<"Candlestick">;
  const y = s?.priceToCoordinate(price);
  return y === null || y === undefined ? null : y;
}

function timeToX(time: number): number | null {
  const x = mainChart?.timeScale().timeToCoordinate(time as UTCTimestamp);
  return x === null || x === undefined ? null : x;
}

function drawShapes() {
  if (!overlay || !mainChart || !stage) return;
  overlay.setAttribute("viewBox", `0 0 ${stage.clientWidth} ${stage.clientHeight}`);
  overlay.innerHTML = "";
  const add = (tag: string, attrs: Record<string, string | number>) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    overlay.appendChild(el);
    return el;
  };

  for (const s of shapes) {
    const x1 = timeToX(s.a.time);
    const y1 = priceToY(s.a.price);
    if (x1 === null || y1 === null) continue;
    const color = "#2962ff";
    if (s.tool === "hline") {
      add("line", { x1: 0, y1, x2: stage.clientWidth, y2: y1, stroke: color, "stroke-width": 1, "stroke-dasharray": "4 3" });
      continue;
    }
    if (!s.b) continue;
    const x2 = timeToX(s.b.time);
    const y2 = priceToY(s.b.price);
    if (x2 === null || y2 === null) continue;

    if (s.tool === "trend" || s.tool === "ray") {
      add("line", { x1, y1, x2, y2, stroke: color, "stroke-width": 1.6 });
      add("circle", { cx: x1, cy: y1, r: 3, fill: color });
      add("circle", { cx: x2, cy: y2, r: 3, fill: color });
    } else if (s.tool === "rect") {
      add("rect", {
        x: Math.min(x1, x2), y: Math.min(y1, y2),
        width: Math.abs(x2 - x1), height: Math.abs(y2 - y1),
        fill: "rgba(41,98,255,0.10)", stroke: color, "stroke-width": 1,
      });
    } else if (s.tool === "fib") {
      const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
      for (const lv of levels) {
        const y = y1 + (y2 - y1) * lv;
        add("line", {
          x1: Math.min(x1, x2), y1: y, x2: Math.max(x1, x2), y2: y,
          stroke: lv === 0.5 ? "#f5b942" : "rgba(41,98,255,0.75)", "stroke-width": 1,
        });
        add("text", {
          x: Math.max(x1, x2) + 4, y: y - 3, fill: "#94a3b8", "font-size": 10,
        }).textContent = `${(lv * 100).toFixed(1)}%`;
      }
      add("rect", {
        x: Math.min(x1, x2), y: Math.min(y1, y2),
        width: Math.abs(x2 - x1), height: Math.abs(y2 - y1),
        fill: "rgba(41,98,255,0.06)", stroke: "none",
      });
    }
  }
}

function overlayClick(ev: MouseEvent) {
  if (tool === "none" || !mainChart || !priceSeries) return;
  const rect = overlay!.getBoundingClientRect();
  const x = ev.clientX - rect.left;
  const y = ev.clientY - rect.top;
  const time = mainChart.timeScale().coordinateToTime(x as never) as unknown as number | null;
  let price = Number((priceSeries as ISeriesApi<"Candlestick">).coordinateToPrice(y));
  if (time === null || price === null) return;

  if (magnet) {
    let best: number = price;
    let bestDist = Infinity;
    for (const c of candles) {
      const cy = priceToY(c.close);
      if (cy === null) continue;
      const d = Math.abs(cy - y);
      if (d < bestDist) {
        bestDist = d;
        best = c.close;
      }
    }
    if (bestDist < 10) price = best;
  }

  const anchor: Anchor = { time: Number(time), price: Number(price) };
  if (tool === "hline" || !pending) {
    shapes.push({ tool: tool === "hline" ? "hline" : (tool as Shape["tool"]), a: anchor });
    pending = tool === "hline" ? null : anchor;
    drawShapes();
    return;
  }
  shapes[shapes.length - 1].b = anchor;
  pending = null;
  drawShapes();
}

/* ---------------- dados ---------------- */
function setStatus(text: string, live = true) {
  const el = $("f-status");
  if (el) el.textContent = text;
  $("f-live")?.classList.toggle("off", !live);
}

async function loadData() {
  setStatus("carregando " + st.symbol + "…", false);
  try {
    candles = await fetchCandles(st.symbol, st.tf as never, 700);
    lastPrice = candles.at(-1)?.close ?? 0;
    render();
    applyRange("1m");
    setStatus(`${st.symbol} · ${st.tf} · ${candles.length} candles`);
    subscribe();
  } catch (err) {
    setStatus("fonte indisponível — sem dado estimado", false);
    console.warn("[terminal] falha ao carregar:", err);
  }
}

function subscribe() {
  ws?.close();
  try {
    ws = new WebSocket(`${WS}/${st.symbol.toLowerCase()}@kline_${st.tf}`);
    ws.onmessage = (ev) => {
      if (replay.on) return;
      const d = JSON.parse(ev.data as string) as { k?: Record<string, string> & { t: number } };
      if (!d.k) return;
      const k = d.k;
      const c: Candle = {
        time: Math.floor(k.t / 1000) as UTCTimestamp,
        open: Number(k.o), high: Number(k.h), low: Number(k.l), close: Number(k.c), volume: Number(k.v),
      };
      const last = candles.at(-1);
      if (last && last.time === c.time) candles[candles.length - 1] = c;
      else candles.push(c);
      checkAlerts(lastPrice, c.close);
      lastPrice = c.close;
      if (st.type === "candles") (priceSeries as ISeriesApi<"Candlestick">).update({ ...c, time: c.time as UTCTimestamp });
      else if (st.type === "line") (priceSeries as ISeriesApi<"Line">).update({ time: c.time as UTCTimestamp, value: c.close });
      else (priceSeries as ISeriesApi<"Area">).update({ time: c.time as UTCTimestamp, value: c.close });
      volSeries?.update({ time: c.time as UTCTimestamp, value: c.volume, color: c.close >= c.open ? "rgba(16,185,129,0.35)" : "rgba(239,68,68,0.35)" });
      paintAsset(c.close, Number.NaN);
      const lg = $("f-last");
      if (lg) lg.textContent = `último ${fmtPrice(c.close)}`;
    };
    ws.onerror = () => setStatus("ao vivo indisponível (snapshot válido)", false);
  } catch {
    setStatus("ao vivo indisponível", false);
  }
}

/* ---------------- ativo / lista ---------------- */
function paintAsset(price: number, pct: number) {
  const set = (id: string, v: string) => {
    const el = $(id);
    if (el) el.textContent = v;
  };
  set("a-sym", st.symbol);
  set("a-price", `US$ ${fmtPrice(price)}`);
  set("t-lg-sym", st.symbol);
  set("t-lg-tf", st.tf);
  if (Number.isFinite(pct)) {
    const el = $("a-chg");
    if (el) {
      el.textContent = fmtPct(pct);
      el.className = `chg ${pct > 0 ? "up" : pct < 0 ? "down" : "flat"}`;
    }
  }
}

async function paintSummary() {
  try {
    const t = await fetchTicker(st.symbol);
    paintAsset(t.last, t.changePercent);
    const set = (id: string, v: string) => {
      const el = $(id);
      if (el) el.textContent = v;
    };
    set("a-open", `US$ ${fmtPrice(lastPrice || t.last)}`);
    set("a-high", `US$ ${fmtPrice(t.high)}`);
    set("a-low", `US$ ${fmtPrice(t.low)}`);
    set("a-vol", `US$ ${fmtCompact(t.quoteVolume)}`);
    const pos = t.high > t.low ? ((t.last - t.low) / (t.high - t.low)) * 100 : 50;
    const bar = $("a-range");
    if (bar) bar.style.width = `${Math.max(2, Math.min(100, pos))}%`;
    set("a-range-txt", `a ${pos.toFixed(0)}% do intervalo de 24h`);
  } catch {
    setStatus("resumo do ativo indisponível", false);
  }
}

let watchTimer = 0;
async function paintWatch() {
  try {
    const symbols = st.watch;
    const url = `${API}/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(symbols))}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = (await res.json()) as { symbol: string; lastPrice: string; priceChangePercent: string; quoteVolume: string }[];
    const map = new Map(rows.map((r) => [r.symbol, r]));
    const body = $("wl-body");
    if (!body) return;
    body.innerHTML = "";
    const list = st.watch
      .map((s) => ({ s, r: map.get(s) }))
      .filter((x) => x.r)
      .sort((a, b) => {
        if (sortKey === "chg") return Number(b.r!.priceChangePercent) - Number(a.r!.priceChangePercent);
        if (sortKey === "vol") return Number(b.r!.quoteVolume) - Number(a.r!.quoteVolume);
        return a.s.localeCompare(b.s);
      });

    for (const { s, r } of list) {
      const pct = Number(r!.priceChangePercent);
      const btn = document.createElement("button");
      btn.className = "wl-row";
      btn.type = "button";
      btn.innerHTML = `
        <span><b>${s.replace("USDT", "")}</b><small> /USDT</small></span>
        <span class="wl-px">${fmtPrice(Number(r!.lastPrice))}</span>
        <span></span>
        <span class="wl-px chg ${pct > 0 ? "up" : pct < 0 ? "down" : "flat"}">${fmtPct(pct)}</span>`;
      btn.addEventListener("click", () => selectSymbol(s));
      body.appendChild(btn);
    }
  } catch (err) {
    console.warn("[terminal] lista indisponível:", err);
  }
}

let sortKey: "sym" | "chg" | "vol" = "sym";

/* ---------------- alertas ---------------- */
function paintAlerts() {
  const box = $("al-list");
  if (!box) return;
  box.innerHTML = "";
  if (!st.alerts.length) {
    box.innerHTML = `<p style="font-size:.75rem;color:var(--text-dim)">Nenhum alerta. Defina um preço acima.</p>`;
    return;
  }
  for (const a of st.alerts) {
    const row = document.createElement("div");
    row.className = "alert-row";
    row.innerHTML = `<span>${a.symbol.replace("USDT", "")} @ ${fmtPrice(a.price)}</span>`;
    const del = document.createElement("button");
    del.type = "button";
    del.textContent = "×";
    del.setAttribute("aria-label", `Remover alerta ${a.symbol} ${a.price}`);
    del.addEventListener("click", () => {
      st.alerts = st.alerts.filter((x) => x.id !== a.id);
      save();
      paintAlerts();
    });
    row.appendChild(del);
    box.appendChild(row);
  }
}

function checkAlerts(prev: number, now: number) {
  if (!prev || !Number.isFinite(now)) return;
  for (const a of [...st.alerts]) {
    if (a.symbol !== st.symbol) continue;
    if ((prev < a.price && now >= a.price) || (prev > a.price && now <= a.price)) {
      toast(`${a.symbol.replace("USDT", "")} cruzou ${fmtPrice(a.price)} (agora ${fmtPrice(now)})`);
      st.alerts = st.alerts.filter((x) => x.id !== a.id);
      save();
      paintAlerts();
    }
  }
}


/* ---------------- derivativos (futuros Binance, público) ---------------- */
const FUT = "https://fapi.binance.com";

async function paintDeriv() {
  const set = (id: string, v: string) => {
    const el = $(id);
    if (el) el.textContent = v;
  };
  const sym = st.symbol;
  try {
    const [pi, oi, ls, tk] = await Promise.all([
      fetch(`${FUT}/fapi/v1/premiumIndex?symbol=${sym}`).then((r) => r.json()),
      fetch(`${FUT}/fapi/v1/openInterest?symbol=${sym}`).then((r) => r.json()),
      fetch(`${FUT}/futures/data/globalLongShortAccountRatio?symbol=${sym}&period=1h&limit=1`).then((r) => r.json()),
      fetch(`${FUT}/futures/data/takerlongshortRatio?symbol=${sym}&period=1h&limit=1`).then((r) => r.json()),
    ]);

    const fr = Number(pi?.lastFundingRate) * 100;
    set("dv-funding", Number.isFinite(fr) ? `${fr.toFixed(4)}%` : "—");
    const nf = Number(pi?.nextFundingTime);
    set("dv-next", Number.isFinite(nf) ? `${new Date(nf).toISOString().slice(11, 16)} UTC` : "—");
    const oiv = Number(oi?.openInterest);
    set("dv-oi", Number.isFinite(oiv) ? `${fmtCompact(oiv)} ${sym.replace("USDT", "")}` : "—");

    const row = Array.isArray(ls) && ls.length ? ls[0] : null;
    const l = Number(row?.longAccount) * 100;
    const sh = Number(row?.shortAccount) * 100;
    set("dv-ls", Number.isFinite(l) ? `${l.toFixed(1)}% / ${sh.toFixed(1)}%` : "—");

    const tr = Array.isArray(tk) && tk.length ? Number(tk[0]?.buySellRatio) : NaN;
    set("dv-taker", Number.isFinite(tr) ? tr.toFixed(2) : "—");
  } catch {
    set("dv-funding", "indisponível");
    set("dv-next", "—");
    set("dv-oi", "—");
    set("dv-ls", "—");
    set("dv-taker", "—");
  }
}

function toast(msg: string) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 6000);
}

/* ---------------- replay ---------------- */
function toggleReplay() {
  replay.on = !replay.on;
  const btn = $("t-replay");
  btn?.setAttribute("aria-pressed", String(replay.on));
  if (replay.on) {
    replay.index = Math.max(40, Math.floor(candles.length * 0.55));
    replay.timer = window.setInterval(stepReplay, 900 / replay.speed);
    setStatus("replay: espaço = play/pausa, seta = passo", false);
  } else {
    clearInterval(replay.timer);
    replay.timer = 0;
    setStatus(`${st.symbol} · ${st.tf} · ao vivo`);
    subscribe();
  }
  render();
}

function stepReplay() {
  if (!replay.on) return;
  if (replay.index < candles.length) replay.index++;
  else {
    clearInterval(replay.timer);
    replay.timer = 0;
  }
  render();
}

/* ---------------- busca / seleção ---------------- */
function renderResults(q: string) {
  const box = $("t-results");
  if (!box) return;
  const term = q.trim().toUpperCase();
  const list = CATALOG.filter((c) => c.id.includes(term) || c.name.toUpperCase().includes(term)).slice(0, 8);
  box.innerHTML = "";
  if (!term || !list.length) {
    box.classList.remove("open");
    return;
  }
  for (const c of list) {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `<span>${c.id.replace("USDT", "")} <small>/USDT</small></span><small>${c.name}</small>`;
    b.addEventListener("click", () => {
      selectSymbol(c.id);
      box.classList.remove("open");
      const input = $<HTMLInputElement>("t-symbol-input");
      if (input) input.value = "";
    });
    box.appendChild(b);
  }
  box.classList.add("open");
}

function selectSymbol(sym: string) {
  st.symbol = sym;
  save();
  paintAsset(lastPrice, Number.NaN);
  paintSummary();
  loadData();
}

/* ---------------- períodos ---------------- */
const TF_MS: Record<TF, number> = { "1m": 60e3, "5m": 300e3, "15m": 900e3, "1h": 3600e3, "4h": 14400e3, "1d": 86400e3 };
const RANGE_MS: Record<string, number> = { "1d": 864e5, "7d": 6048e5, "1m": 2592e6, "3m": 7776e6, "1a": 31536e6 };

function applyRange(key: string) {
  if (!mainChart || !candles.length) return;
  if (key === "all") {
    mainChart.timeScale().fitContent();
    oscChart?.timeScale().fitContent();
    return;
  }
  const ms = RANGE_MS[key] ?? RANGE_MS["1m"];
  const bars = Math.max(20, Math.min(candles.length, Math.round(ms / TF_MS[st.tf])));
  const from = candles.length - bars;
  mainChart.timeScale().setVisibleLogicalRange({ from, to: candles.length + 2 });
  oscChart?.timeScale().setVisibleLogicalRange({ from, to: candles.length + 2 });
}

/* ---------------- fio de ligação ---------------- */
function bind() {
  buildMain();
  buildOsc();

  document.querySelectorAll<HTMLButtonElement>("[data-tf]").forEach((b) => {
    b.addEventListener("click", () => {
      st.tf = b.dataset.tf as TF;
      document.querySelectorAll<HTMLButtonElement>("[data-tf]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      save();
      loadData();
    });
  });

  $("t-type")?.addEventListener("click", () => {
    const order: ChartType[] = ["candles", "line", "area"];
    st.type = order[(order.indexOf(st.type) + 1) % order.length];
    const el = $("t-type");
    if (el) el.textContent = st.type === "candles" ? "Candles" : st.type === "line" ? "Linha" : "Área";
    save();
    render();
  });

  document.querySelectorAll<HTMLButtonElement>("[data-ind]").forEach((b) => {
    const k = b.dataset.ind as "ema" | "bb" | "vwap";
    b.addEventListener("click", () => {
      st.ind[k] = !st.ind[k];
      b.setAttribute("aria-pressed", String(st.ind[k]));
      save();
      render();
    });
  });

  $("t-osc-btn")?.addEventListener("click", () => {
    const order: Osc[] = ["none", "rsi", "macd"];
    st.osc = order[(order.indexOf(st.osc) + 1) % order.length];
    const el = $("t-osc-btn");
    if (el) {
      el.textContent = st.osc === "none" ? "RSI" : st.osc === "rsi" ? "RSI" : "MACD";
      el.setAttribute("aria-pressed", String(st.osc !== "none"));
    }
    save();
    if (st.osc !== "none" && oscEl) {
      buildOsc();
      oscEl.hidden = false;
    }
    render();
  });

  document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => {
    b.addEventListener("click", () => {
      tool = b.dataset.tool as Tool;
      pending = null;
      document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      overlay?.classList.toggle("armed", tool !== "none");
    });
  });

  $("t-clear")?.addEventListener("click", () => {
    shapes = [];
    pending = null;
    drawShapes();
  });

  $("t-magnet")?.addEventListener("click", () => {
    magnet = !magnet;
    const b = $("t-magnet");
    b?.setAttribute("aria-pressed", String(magnet));
  });

  overlay?.addEventListener("click", overlayClick);

  $("t-replay")?.addEventListener("click", toggleReplay);

  $("t-full")?.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => toast("Tela cheia bloqueada pelo navegador."));
  });

  document.querySelectorAll<HTMLButtonElement>("[data-pane]").forEach((b) => {
    b.addEventListener("click", () => {
      const pane = b.dataset.pane!;
      document.querySelectorAll<HTMLButtonElement>("[data-pane]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      for (const p of ["asset", "watch", "alerts", "deriv"]) {
        const el = $(`pane-${p}`);
        if (el) el.hidden = p !== pane;
      }
      if (pane === "watch") paintWatch();
      if (pane === "alerts") paintAlerts();
      if (pane === "deriv") paintDeriv();
    });
  });

  document.querySelectorAll<HTMLButtonElement>("[data-sort]").forEach((b) => {
    b.addEventListener("click", () => {
      sortKey = b.dataset.sort as typeof sortKey;
      document.querySelectorAll<HTMLButtonElement>("[data-sort]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      paintWatch();
    });
  });

  document.querySelectorAll<HTMLButtonElement>("[data-range]").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll<HTMLButtonElement>("[data-range]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      applyRange(b.dataset.range!);
    });
  });

  const input = $<HTMLInputElement>("t-symbol-input");
  input?.addEventListener("input", () => renderResults(input.value));
  input?.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter") return;
    const v = input.value.trim().toUpperCase();
    if (/^[A-Z0-9]{3,12}$/.test(v)) {
      selectSymbol(v.endsWith("USDT") ? v : `${v}USDT`);
      input.value = "";
      $("t-results")?.classList.remove("open");
    }
  });
  document.addEventListener("click", (ev) => {
    if (!(ev.target as HTMLElement).closest(".t-search")) $("t-results")?.classList.remove("open");
  });

  const priceInput = $<HTMLInputElement>("al-price");
  $("al-add")?.addEventListener("click", () => {
    const v = Number(priceInput?.value);
    if (!Number.isFinite(v) || v <= 0) {
      toast("Informe um preço válido para o alerta.");
      return;
    }
    st.alerts.push({ id: Date.now(), symbol: st.symbol, price: v });
    save();
    paintAlerts();
    if (priceInput) priceInput.value = "";
    toast(`Alerta criado: ${st.symbol.replace("USDT", "")} @ ${fmtPrice(v)}`);
  });

  mainChart?.timeScale().subscribeVisibleLogicalRangeChange(() => {
    const r = mainChart?.timeScale().getVisibleLogicalRange();
    if (r) oscChart?.timeScale().setVisibleLogicalRange(r);
    drawShapes();
  });

  document.addEventListener("keydown", (ev) => {
    if ((ev.target as HTMLElement)?.tagName === "INPUT") return;
    if (ev.key === " " && replay.on) {
      ev.preventDefault();
      if (replay.timer) {
        clearInterval(replay.timer);
        replay.timer = 0;
      } else {
        replay.timer = window.setInterval(stepReplay, 900 / replay.speed);
      }
    }
    if (ev.key === "ArrowRight" && replay.on) stepReplay();
    if (ev.key === "Escape") {
      tool = "none";
      document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.tool === "none")));
      overlay?.classList.remove("armed");
    }
  });

  setInterval(() => {
    const el = $("f-clock");
    if (el) el.textContent = new Date().toISOString().slice(11, 19) + " UTC";
  }, 1000);

  watchTimer = window.setInterval(paintWatch, 20000);
  window.setInterval(paintDeriv, 30000);
}

function init() {
  bind();
  // reflete o estado salvo nos controles
  document.querySelectorAll<HTMLButtonElement>("[data-tf]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tf === st.tf)));
  const typeBtn = $("t-type");
  if (typeBtn) typeBtn.textContent = st.type === "candles" ? "Candles" : st.type === "line" ? "Linha" : "Área";
  document.querySelectorAll<HTMLButtonElement>("[data-ind]").forEach((b) => b.setAttribute("aria-pressed", String(st.ind[b.dataset.ind as "ema"])));
  const oscBtn = $("t-osc-btn");
  if (oscBtn && st.osc !== "none") {
    oscBtn.textContent = st.osc === "macd" ? "MACD" : "RSI";
    oscBtn.setAttribute("aria-pressed", "true");
  }
  paintAlerts();
  paintWatch();
  loadData();
  paintSummary();
}

init();

window.addEventListener("beforeunload", () => {
  clearInterval(watchTimer);
  clearInterval(replay.timer);
  ws?.close();
});
