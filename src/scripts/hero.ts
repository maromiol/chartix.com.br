import { createChart, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { WS, fetchCandles, fetchTicker, fmtPct, fmtPrice, type Candle } from "./market";

const el = document.getElementById("hero-chart") as HTMLElement | null;
const priceEl = document.getElementById("hero-price");
const chgEl = document.getElementById("hero-chg");
const volEl = document.getElementById("hero-vol");
const msgEl = document.getElementById("hero-msg");

let chart: IChartApi | null = null;
let series: ISeriesApi<"Candlestick"> | null = null;

function paintPrice(last: number) {
  if (priceEl) priceEl.textContent = `US$ ${fmtPrice(last)}`;
}

function paintChange(changePercent: number) {
  if (!chgEl || !Number.isFinite(changePercent)) return;
  chgEl.textContent = fmtPct(changePercent);
  chgEl.className = `chg ${changePercent > 0 ? "up" : changePercent < 0 ? "down" : "flat"}`;
}

function paintVolume(quoteVolume: number) {
  if (!volEl || !Number.isFinite(quoteVolume)) return;
  volEl.textContent = `vol 24h US$ ${(quoteVolume / 1_000_000).toFixed(1)}M`;
}

function setMessage(text: string, isError = false) {
  if (!msgEl) return;
  msgEl.textContent = text;
  msgEl.classList.toggle("err", isError);
}

async function boot() {
  if (!el) return;

  chart = createChart(el, {
    layout: {
      background: { color: "transparent" },
      textColor: "#94a3b8",
      fontSize: 11,
    },
    grid: {
      vertLines: { color: "rgba(43, 51, 75, 0.35)" },
      horzLines: { color: "rgba(43, 51, 75, 0.35)" },
    },
    rightPriceScale: { borderColor: "rgba(43, 51, 75, 0.6)" },
    timeScale: { borderColor: "rgba(43, 51, 75, 0.6)", timeVisible: true, secondsVisible: false },
    crosshair: { mode: 0 },
    handleScroll: false,
    handleScale: false,
  });

  series = chart.addCandlestickSeries({
    upColor: "#10b981",
    downColor: "#ef4444",
    borderUpColor: "#10b981",
    borderDownColor: "#ef4444",
    wickUpColor: "#10b981",
    wickDownColor: "#ef4444",
  });

  const ro = new ResizeObserver(() => {
    if (chart && el) chart.applyOptions({ width: el.clientWidth });
  });
  ro.observe(el);

  try {
    const [candles, ticker] = await Promise.all([
      fetchCandles("BTCUSDT", "1h", 160),
      fetchTicker("BTCUSDT"),
    ]);
    series.setData(candles);
    chart.timeScale().fitContent();
    paintPrice(ticker.last);
    paintChange(ticker.changePercent);
    paintVolume(ticker.quoteVolume);
    setMessage("BTC/USDT · 1h · Binance (ao vivo)");
  } catch (err) {
    setMessage("Fonte indisponível agora — recarregue para tentar de novo.", true);
    console.warn("[chartix] falha ao carregar o herói:", err);
    return;
  }

  // Atualização ao vivo da vela corrente (WebSocket público, sem chave).
  try {
    const ws = new WebSocket(`${WS}/btcusdt@kline_1h`);
    ws.onmessage = (ev) => {
      const data = JSON.parse(ev.data as string) as {
        k?: { t: number; o: string; h: string; l: string; c: string; v: string; x: boolean };
      };
      if (!data.k || !series) return;
      const k = data.k;
      const candle: Candle = {
        time: Math.floor(k.t / 1000) as UTCTimestamp,
        open: Number(k.o),
        high: Number(k.h),
        low: Number(k.l),
        close: Number(k.c),
        volume: Number(k.v),
      };
      series.update(candle);
      paintPrice(candle.close);
    };
    ws.onerror = () => console.warn("[chartix] WebSocket do herói indisponível");
  } catch {
    /* o gráfico continua válido com o snapshot REST */
  }
}

boot();
