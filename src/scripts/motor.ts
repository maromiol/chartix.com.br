import { fetchCandles, fetchTicker, fmtPrice, type Candle } from "./market";
import { ChartEngine } from "./engine";

const canvas = document.getElementById("canvas") as HTMLCanvasElement | null;
const status = document.getElementById("m-status");
const priceEl = document.getElementById("m-price");

let engine: ChartEngine | null = null;
let symbol = "BTCUSDT";
let tf = "1h";
let emaOn = true;
let candles: Candle[] = [];

function setStatus(t: string) {
  if (status) status.textContent = t;
}

function applyEma() {
  if (!engine) return;
  engine.setEma(
    emaOn
      ? [
          { period: 20, color: "#2962ff" },
          { period: 50, color: "#f5b942" },
        ]
      : [],
  );
}

async function load() {
  if (!engine) return;
  setStatus(`carregando ${symbol} ${tf}…`);
  try {
    candles = await fetchCandles(symbol, tf as never, 500);
    engine.setData(candles);
    applyEma();
    engine.reset();
    const t = await fetchTicker(symbol);
    if (priceEl) priceEl.textContent = `US$ ${fmtPrice(t.last)}`;
    setStatus(`${symbol} · ${tf} · ${candles.length} candles`);
  } catch (err) {
    setStatus("fonte indisponível — sem dado estimado");
    console.warn("[motor] falha ao carregar:", err);
  }
}

function bind() {
  document.querySelectorAll<HTMLButtonElement>("[data-sym]").forEach((b) => {
    b.addEventListener("click", () => {
      symbol = b.dataset.sym || "BTCUSDT";
      document.querySelectorAll<HTMLButtonElement>("[data-sym]").forEach((x) =>
        x.setAttribute("aria-pressed", String(x === b)),
      );
      load();
    });
  });

  document.querySelectorAll<HTMLButtonElement>("[data-tf]").forEach((b) => {
    b.addEventListener("click", () => {
      tf = b.dataset.tf || "1h";
      document.querySelectorAll<HTMLButtonElement>("[data-tf]").forEach((x) =>
        x.setAttribute("aria-pressed", String(x === b)),
      );
      load();
    });
  });

  document.getElementById("m-ema")?.addEventListener("click", (ev) => {
    const b = ev.currentTarget as HTMLButtonElement;
    emaOn = !emaOn;
    b.setAttribute("aria-pressed", String(emaOn));
    applyEma();
  });

  let rsiOn = false;
  document.getElementById("m-rsi")?.addEventListener("click", (ev) => {
    const b = ev.currentTarget as HTMLButtonElement;
    rsiOn = !rsiOn;
    b.setAttribute("aria-pressed", String(rsiOn));
    engine?.setRsi(rsiOn);
  });

  document.getElementById("m-reset")?.addEventListener("click", () => engine?.reset());
}

if (canvas) {
  engine = new ChartEngine(canvas, { volume: true });
  bind();
  load();
}
