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
  document.getElementById("m-replay")?.addEventListener("click", iniciarReplay);
  document.getElementById("m-data")?.addEventListener("change", aplicarData);
  document.getElementById("m-play")?.addEventListener("click", alternarPlay);
  document.getElementById("m-step")?.addEventListener("click", passo);
  document.getElementById("m-exit-replay")?.addEventListener("click", sairReplay);
  document.getElementById("m-bt")?.addEventListener("click", rodarBacktest);
}


/* ---------------- replay ---------------- */
let replayOn = false;
let replayIdx = 0;
let replayTimer = 0;

function isoLocal(ts: number) {
  const d = new Date(ts * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function iniciarReplay() {
  if (!engine || !candles.length) return;
  replayOn = true;
  replayIdx = Math.max(10, Math.floor(candles.length * 0.55));
  engine.setReplay(replayIdx);
  const bar = document.getElementById("m-replay-bar");
  if (bar) bar.hidden = false;
  const input = document.getElementById("m-data") as HTMLInputElement | null;
  if (input) input.value = isoLocal(engine.tempoDoIndice(replayIdx));
  info();
}

function info() {
  const el = document.getElementById("m-replay-info");
  if (!el || !engine) return;
  el.textContent = replayOn ? `vela ${replayIdx + 1} de ${engine.total}` : "";
}

function aplicarData() {
  if (!engine) return;
  const input = document.getElementById("m-data") as HTMLInputElement | null;
  if (!input?.value) return;
  const ts = Math.floor(new Date(input.value).getTime() / 1000);
  const idx = engine.indiceDeTempo(ts);
  replayIdx = Math.max(2, Math.min(engine.total, idx));
  engine.setReplay(replayIdx);
  info();
}

function passo() {
  if (!engine || !replayOn) return;
  replayIdx = Math.min(engine.total, replayIdx + 1);
  engine.setReplay(replayIdx);
  info();
}

function alternarPlay() {
  if (!replayOn) return;
  const btn = document.getElementById("m-play");
  if (replayTimer) {
    clearInterval(replayTimer);
    replayTimer = 0;
    if (btn) btn.textContent = "▶";
    return;
  }
  const vel = Number((document.getElementById("m-speed") as HTMLSelectElement | null)?.value || 1);
  replayTimer = window.setInterval(passo, 900 / vel);
  if (btn) btn.textContent = "❚❚";
}

function sairReplay() {
  clearInterval(replayTimer);
  replayTimer = 0;
  replayOn = false;
  engine?.setReplay(null);
  const bar = document.getElementById("m-replay-bar");
  if (bar) bar.hidden = true;
  const btn = document.getElementById("m-play");
  if (btn) btn.textContent = "▶";
}

/* ---------------- backtest ---------------- */
function emaLocal(vals: number[], n: number): (number | null)[] {
  const out: (number | null)[] = new Array(vals.length).fill(null);
  if (vals.length < n) return out;
  const k = 2 / (n + 1);
  let prev = vals.slice(0, n).reduce((a, b) => a + b, 0) / n;
  out[n - 1] = prev;
  for (let i = n; i < vals.length; i++) {
    prev = vals[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function rodarBacktest() {
  const box = document.getElementById("m-bt-body");
  const panel = document.getElementById("m-bt-panel");
  if (!box || !panel) return;
  panel.hidden = false;
  if (candles.length < 60) {
    box.textContent = "Poucos candles para testar.";
    return;
  }

  const closes = candles.map((c) => c.close);
  const e20 = emaLocal(closes, 20);
  const e50 = emaLocal(closes, 50);

  let dentro = false;
  let entrada = 0;
  let capital = 1;
  let pico = 1;
  let maxDD = 0;
  const trades: { entrada: number; saida: number; ret: number }[] = [];

  for (let i = 1; i < candles.length; i++) {
    const a20 = e20[i];
    const a50 = e50[i];
    const b20 = e20[i - 1];
    const b50 = e50[i - 1];
    if (a20 === null || a50 === null || b20 === null || b50 === null) continue;

    if (!dentro && b20 <= b50 && a20 > a50) {
      dentro = true;
      entrada = closes[i];
    } else if (dentro && b20 >= b50 && a20 < a50) {
      const ret = closes[i] / entrada - 1;
      trades.push({ entrada, saida: closes[i], ret });
      capital *= 1 + ret;
      pico = Math.max(pico, capital);
      maxDD = Math.min(maxDD, capital / pico - 1);
      dentro = false;
    }
  }

  const ganhos = trades.filter((t) => t.ret > 0);
  const perdas = trades.filter((t) => t.ret <= 0);
  const somaGanho = ganhos.reduce((a, t) => a + t.ret, 0);
  const somaPerda = Math.abs(perdas.reduce((a, t) => a + t.ret, 0));
  const pf = somaPerda ? somaGanho / somaPerda : somaGanho > 0 ? Infinity : 0;
  const wr = trades.length ? (ganhos.length / trades.length) * 100 : 0;

  box.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px">
      <div><b>${trades.length}</b><br>operações</div>
      <div><b>${wr.toFixed(1)}%</b><br>acertos</div>
      <div><b>${((capital - 1) * 100).toFixed(2)}%</b><br>retorno (EMA 20/50)</div>
      <div><b>${(maxDD * 100).toFixed(2)}%</b><br>drawdown máx.</div>
      <div><b>${Number.isFinite(pf) ? pf.toFixed(2) : "∞"}</b><br>profit factor</div>
    </div>
    <div style="margin-top:8px">Estratégia: compra no cruzamento EMA 20 acima da EMA 50; venda no cruzamento oposto. Custo e slippage não incluídos.</div>`;
}


if (canvas) {
  engine = new ChartEngine(canvas, { volume: true });
  engine.drawings.onChange = () => {
    salvarDesenhos(engine!.drawings.serialize());
  };
  bind();
  load();
}
