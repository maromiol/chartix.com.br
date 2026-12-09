import {
  WS,
  fetchCandles,
  fetchTicker,
  fmtPct,
  fmtPrice,
  rsi,
  ema,
  TIMEFRAMES,
  type Candle,
  type Timeframe,
} from "./market";
import { createChart, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";

const state = {
  symbol: "BTCUSDT",
  timeframe: "1h" as Timeframe,
  ema20: true,
  ema50: true,
  rsiPane: true,
};

const priceEl = document.getElementById("d-price");
const chgEl = document.getElementById("d-chg");
const pairEl = document.getElementById("d-pair");
const tfEl = document.getElementById("d-tf");
const msgEl = document.getElementById("d-msg");

const chartEl = document.getElementById("chart");
const rsiEl = document.getElementById("rsi-pane");

let main: IChartApi | null = null;
let rsiChart: IChartApi | null = null;
let candlesSeries: ISeriesApi<"Candlestick"> | null = null;
let ema20Series: ISeriesApi<"Line"> | null = null;
let ema50Series: ISeriesApi<"Line"> | null = null;
let rsiSeries: ISeriesApi<"Line"> | null = null;
let ws: WebSocket | null = null;
let loadToken = 0;
let lastCandles: Candle[] = [];

const baseOptions = {
  layout: { background: { color: "transparent" }, textColor: "#94a3b8", fontSize: 11 },
  grid: {
    vertLines: { color: "rgba(43, 51, 75, 0.35)" },
    horzLines: { color: "rgba(43, 51, 75, 0.35)" },
  },
  rightPriceScale: { borderColor: "rgba(43, 51, 75, 0.6)" },
  timeScale: { borderColor: "rgba(43, 51, 75, 0.6)", timeVisible: true, secondsVisible: false },
  crosshair: { mode: 0 as const },
};

function setMsg(text: string, isError = false) {
  if (!msgEl) return;
  msgEl.textContent = text;
  msgEl.classList.toggle("err", isError);
}

function paintHeader(last: number, changePercent: number) {
  if (priceEl) priceEl.textContent = `US$ ${fmtPrice(last)}`;
  if (chgEl && Number.isFinite(changePercent)) {
    chgEl.textContent = fmtPct(changePercent);
    chgEl.className = `chg ${changePercent > 0 ? "up" : changePercent < 0 ? "down" : "flat"}`;
  }
}

function buildCharts() {
  if (!chartEl || main) return;
  main = createChart(chartEl, { ...baseOptions, width: chartEl.clientWidth });
  main.applyOptions({ height: chartEl.clientHeight });
  candlesSeries = main.addCandlestickSeries({
    upColor: "#10b981",
    downColor: "#ef4444",
    borderUpColor: "#10b981",
    borderDownColor: "#ef4444",
    wickUpColor: "#10b981",
    wickDownColor: "#ef4444",
  });
  ema20Series = main.addLineSeries({
    color: "#2962ff",
    lineWidth: 1,
    priceLineVisible: false,
    lastValueVisible: false,
  });
  ema50Series = main.addLineSeries({
    color: "#f5b942",
    lineWidth: 1,
    priceLineVisible: false,
    lastValueVisible: false,
  });

  if (rsiEl) {
    rsiChart = createChart(rsiEl, { ...baseOptions, width: rsiEl.clientWidth });
    rsiChart.applyOptions({ height: rsiEl.clientHeight });
    rsiSeries = rsiChart.addLineSeries({
      color: "#a78bfa",
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    rsiSeries.createPriceLine({ price: 70, color: "rgba(239,68,68,.45)", lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: "" });
    rsiSeries.createPriceLine({ price: 30, color: "rgba(16,185,129,.45)", lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: "" });
    rsiChart.priceScale("right").applyOptions({ autoScale: true });
  }

  const ro = new ResizeObserver(() => {
    if (main && chartEl) {
      main.applyOptions({ width: chartEl.clientWidth, height: chartEl.clientHeight });
    }
    if (rsiChart && rsiEl) {
      rsiChart.applyOptions({ width: rsiEl.clientWidth, height: rsiEl.clientHeight });
    }
  });
  ro.observe(chartEl);
  if (rsiEl) ro.observe(rsiEl);
}

function renderSeries(candles: Candle[]) {
  lastCandles = candles;
  if (!candlesSeries || !ema20Series || !ema50Series) return;
  candlesSeries.setData(
    candles.map((c) => ({ time: c.time, open: c.open, high: c.high, low: c.low, close: c.close })),
  );
  const closes = candles.map((c) => c.close);
  const toLine = (vals: (number | null)[]) =>
    candles
      .map((c, i) => ({ time: c.time, value: vals[i] }))
      .filter((p): p is { time: typeof p.time; value: number } => p.value !== null);

  ema20Series.setData(state.ema20 ? toLine(ema(closes, 20)) : []);
  ema50Series.setData(state.ema50 ? toLine(ema(closes, 50)) : []);

  if (rsiSeries) {
    rsiSeries.setData(state.rsiPane ? toLine(rsi(closes, 14)) : []);
  }
  main?.timeScale().fitContent();
  rsiChart?.timeScale().fitContent();
}

function syncTimeScale() {
  if (!main || !rsiChart) return;
  main.timeScale().subscribeVisibleLogicalRangeChange((range) => {
    if (range) rsiChart?.timeScale().setVisibleLogicalRange(range);
  });
}

async function load() {
  // Cada carga recebe um token: se symbol/timeframe mudar enquanto o fetch esta
  // em andamento, a resposta antiga e descartada (evita misturar pares na serie).
  const token = ++loadToken;
  const symbol = state.symbol;
  const timeframe = state.timeframe;
  setMsg("Carregando candles…");
  try {
    const [candles, ticker] = await Promise.all([
      fetchCandles(symbol, timeframe, 400),
      fetchTicker(symbol),
    ]);
    if (token !== loadToken) return;
    renderSeries(candles);
    paintHeader(ticker.last, ticker.changePercent);
    setMsg(`${symbol} · ${timeframe} · ${candles.length} candles · Binance`);
  } catch (err) {
    if (token !== loadToken) return;
    setMsg("Fonte indisponível agora. O gráfico não é preenchido com dado estimado.", true);
    console.warn("[chartix] falha ao carregar candles:", err);
  }
  if (token === loadToken) subscribe(symbol, timeframe);
}

function subscribe(symbol: string, timeframe: Timeframe) {
  if (ws) {
    ws.onclose = null;
    ws.close();
    ws = null;
  }
  try {
    ws = new WebSocket(`${WS}/${symbol.toLowerCase()}@kline_${timeframe}`);
    ws.onmessage = (ev) => {
      const data = JSON.parse(ev.data as string) as {
        k?: { t: number; o: string; h: string; l: string; c: string; v: string };
      };
      if (!data.k || !candlesSeries) return;
      const k = data.k;
      const candle: Candle = {
        time: Math.floor(k.t / 1000) as UTCTimestamp,
        open: Number(k.o),
        high: Number(k.h),
        low: Number(k.l),
        close: Number(k.c),
        volume: Number(k.v),
      };
      candlesSeries.update(candle);
      paintHeader(candle.close, Number.NaN);
    };
    ws.onerror = () => setMsg("Atualização ao vivo indisponível (o snapshot continua válido).", true);
  } catch {
    /* snapshot REST suficiente */
  }
}

function bindControls() {
  document.querySelectorAll<HTMLButtonElement>("[data-symbol]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.symbol = btn.dataset.symbol || "BTCUSDT";
      document.querySelectorAll<HTMLButtonElement>("[data-symbol]").forEach((b) => {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      if (pairEl) pairEl.textContent = btn.textContent?.trim() || state.symbol;
      load();
    });
  });

  document.querySelectorAll<HTMLButtonElement>("[data-tf]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tf = btn.dataset.tf as Timeframe;
      if (!TIMEFRAMES.includes(tf)) return;
      state.timeframe = tf;
      document.querySelectorAll<HTMLButtonElement>("[data-tf]").forEach((b) => {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      if (tfEl) tfEl.textContent = tf.toUpperCase();
      load();
    });
  });

  const bindToggle = (id: string, key: "ema20" | "ema50" | "rsiPane") => {
    const btn = document.getElementById(id) as HTMLButtonElement | null;
    if (!btn) return;
    btn.addEventListener("click", () => {
      state[key] = !state[key];
      btn.setAttribute("aria-pressed", String(state[key]));
      if (key === "rsiPane" && rsiEl) {
        rsiEl.style.display = state.rsiPane ? "" : "none";
      }
      const closes = lastCandles.map((c) => c.close);
      if (key !== "rsiPane") renderSeries(lastCandles);
      else if (rsiSeries) {
        const vals = rsi(closes, 14);
        rsiSeries.setData(
          state.rsiPane
            ? lastCandles
                .map((c, i) => ({ time: c.time, value: vals[i] }))
                .filter((p): p is { time: typeof p.time; value: number } => p.value !== null)
            : [],
        );
      }
    });
  };
  bindToggle("t-ema20", "ema20");
  bindToggle("t-ema50", "ema50");
  bindToggle("t-rsi", "rsiPane");
}

buildCharts();
syncTimeScale();
bindControls();
load();
