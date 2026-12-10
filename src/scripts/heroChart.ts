/**
 * Mini-gráfico do herói — desenhado pelo motor do Chartix (canvas próprio),
 * sem biblioteca de gráficos de terceiros.
 */
import { fetchCandles, type Candle } from "./market";

const el = document.getElementById("hero-chart") as HTMLCanvasElement | null;

function ema(vals: number[], n: number): number[] {
  const out: number[] = new Array(vals.length).fill(Number.NaN);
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

function desenhar(candles: Candle[]) {
  if (!el) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const largura = el.clientWidth || 420;
  const altura = el.clientHeight || 190;
  el.width = Math.round(largura * dpr);
  el.height = Math.round(altura * dpr);
  const ctx = el.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, largura, altura);
  if (candles.length < 5) return;

  const alta = Math.max(...candles.map((c) => c.high));
  const baixa = Math.min(...candles.map((c) => c.low));
  const span = alta - baixa || 1;
  const yOf = (p: number) => 12 + (1 - (p - baixa) / span) * (altura - 30);

  // grade
  ctx.strokeStyle = "rgba(43,51,75,0.45)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const y = 12 + ((altura - 30) / 3) * i;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(largura, y);
    ctx.stroke();
  }

  // candles
  const cw = largura / candles.length;
  const corpo = Math.max(1.5, cw * 0.6);
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const up = c.close >= c.open;
    ctx.strokeStyle = up ? "#10b981" : "#ef4444";
    ctx.fillStyle = ctx.strokeStyle;
    const x = i * cw + cw / 2;
    ctx.beginPath();
    ctx.moveTo(x, yOf(c.high));
    ctx.lineTo(x, yOf(c.low));
    ctx.stroke();
    const topo = Math.min(yOf(c.open), yOf(c.close));
    const h = Math.max(1, Math.abs(yOf(c.close) - yOf(c.open)));
    ctx.fillRect(x - corpo / 2, topo, corpo, h);
  }

  // EMA 20
  const closes = candles.map((c) => c.close);
  const media = ema(closes, 20);
  ctx.strokeStyle = "#6ea8ff";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  let comecou = false;
  for (let i = 0; i < closes.length; i++) {
    if (!Number.isFinite(media[i])) continue;
    const x = i * cw + cw / 2;
    const y = yOf(media[i]);
    if (!comecou) {
      ctx.moveTo(x, y);
      comecou = true;
    } else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // etiqueta do último preço
  const ultimo = candles[candles.length - 1];
  const y = yOf(ultimo.close);
  ctx.fillStyle = ultimo.close >= ultimo.open ? "rgba(16,185,129,0.9)" : "rgba(239,68,68,0.9)";
  ctx.fillRect(largura - 62, y - 9, 62, 18);
  ctx.fillStyle = "#06110c";
  ctx.font = "600 11px ui-monospace, monospace";
  ctx.textAlign = "right";
  ctx.fillText(ultimo.close.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 }), largura - 6, y + 4);
  ctx.textAlign = "left";
}

async function boot() {
  if (!el) return;
  try {
    const candles = await fetchCandles("BTCUSDT", "1h", 120);
    desenhar(candles);
    const ro = new ResizeObserver(() => desenhar(candles));
    ro.observe(el);
  } catch (err) {
    console.warn("[chartix] mini-gráfico indisponível:", err);
  }
}

boot();
