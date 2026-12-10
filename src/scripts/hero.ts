import { WS, fetchTicker, fmtPct, fmtPrice } from "./market";

const priceEl = document.getElementById("hero-price");
const chgEl = document.getElementById("hero-chg");
const volEl = document.getElementById("hero-vol");
const msgEl = document.getElementById("hero-msg");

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
  volEl.textContent = `US$ ${(quoteVolume / 1_000_000).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mi`;
}

function setMessage(text: string, isError = false) {
  if (!msgEl) return;
  msgEl.textContent = text;
  msgEl.classList.toggle("err", isError);
}

async function boot() {
  if (!priceEl && !chgEl && !volEl) return;

  try {
    const ticker = await fetchTicker("BTCUSDT");
    paintPrice(ticker.last);
    paintChange(ticker.changePercent);
    paintVolume(ticker.quoteVolume);
    setMessage("BTCUSDT \u00b7 1h \u00b7 Binance");
  } catch (err) {
    setMessage("Fonte indispon\u00edvel agora \u2014 recarregue para tentar de novo.", true);
    console.warn("[chartix] falha ao carregar o her\u00f6i:", err);
    return;
  }

  // Pre\u00e7o ao vivo pelo mesmo stream usado no terminal.
  try {
    const ws = new WebSocket(`${WS}/btcusdt@kline_1h`);
    ws.onmessage = (ev) => {
      const data = JSON.parse(ev.data as string) as { k?: { c: string } };
      if (!data.k) return;
      const preco = Number(data.k.c);
      if (Number.isFinite(preco)) paintPrice(preco);
    };
    ws.onerror = () => console.warn("[chartix] WebSocket do her\u00f6i indispon\u00edvel");
  } catch {
    /* o snapshot REST j\u00e1 foi pintado */
  }
}

boot();
