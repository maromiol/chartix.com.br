import { fetchCandles, fetchTicker, fmtPrice, type Candle } from "./market";
import { ChartEngine } from "./engine";
import type { Tool } from "./draw";

const canvas = document.getElementById("canvas") as HTMLCanvasElement | null;
const status = document.getElementById("m-status");
const priceEl = document.getElementById("m-price");

let engine: ChartEngine | null = null;
let symbol = "BTCUSDT";
let tf = "1h";
let emaOn = true;
let candles: Candle[] = [];

function chaveDesenho() {
  return `desenho:${symbol}:${tf}`;
}

async function carregarDesenhos(): Promise<string | null> {
  const local = localStorage.getItem(chaveDesenho());
  try {
    const r = await fetch(`/api/state?chave=${encodeURIComponent(chaveDesenho())}`);
    if (r.ok) {
      const d = (await r.json()) as { valor?: string | null };
      if (d.valor) return d.valor;
    }
  } catch {
    /* sem função/API: cai no local */
  }
  return local;
}

function salvarDesenhos(valor: string) {
  try {
    localStorage.setItem(chaveDesenho(), valor);
  } catch {
    /* modo privado */
  }
  void fetch("/api/state", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chave: chaveDesenho(), valor }),
  }).catch(() => {
    /* offline: o local já guardou */
  });
}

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
    engine.loadDrawings(await carregarDesenhos());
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

  const toolSel = document.getElementById("m-tool") as HTMLSelectElement | null;
  toolSel?.addEventListener("change", () => engine?.setTool(toolSel.value as Tool));

  document.getElementById("m-undo")?.addEventListener("click", () => engine?.undoDrawing());
  document.getElementById("m-clear")?.addEventListener("click", () => {
    engine?.clearDrawings();
    if (engine) salvarDesenhos(engine.drawings.serialize());
  });

  document.addEventListener("keydown", (ev) => {
    const alvo = ev.target as HTMLElement;
    if (alvo && /INPUT|TEXTAREA|SELECT/.test(alvo.tagName)) return;
    if (ev.key === "Escape") {
      engine?.setTool("none");
      if (toolSel) toolSel.value = "none";
    }
    if (ev.key === "Delete" || ev.key === "Backspace") {
      engine?.removeSelectedDrawing();
    }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") {
      ev.preventDefault();
      engine?.undoDrawing();
    }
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
  engine.drawings.onChange = () => {
    salvarDesenhos(engine!.drawings.serialize());
  };
  bind();
  load();
}
