/**
 * Acesso público à API da Binance, direto do navegador.
 * Nenhuma chave, nenhum backend: o site é estático e a fonte é pública.
 * Se a fonte falhar, o erro é propagado — a UI mostra indisponibilidade
 * em vez de inventar dado (regra do projeto).
 */

import type { UTCTimestamp } from "lightweight-charts";

export const API = "https://api.binance.com/api/v3";
export const WS = "wss://stream.binance.com:9443/ws";

export interface Candle {
  time: UTCTimestamp; // segundos (lightweight-charts)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export const TIMEFRAMES = ["15m", "1h", "4h", "1d"] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];

export const SYMBOLS = [
  { id: "BTCUSDT", label: "BTC/USDT" },
  { id: "ETHUSDT", label: "ETH/USDT" },
  { id: "SOLUSDT", label: "SOL/USDT" },
  { id: "BNBUSDT", label: "BNB/USDT" },
  { id: "XRPUSDT", label: "XRP/USDT" },
] as const;

function assertOk(res: Response, what: string) {
  if (!res.ok) throw new Error(`${what}: HTTP ${res.status}`);
  return res;
}

/** Candles OHLCV no shape do chart: {time, open, high, low, close, volume}. */
export async function fetchCandles(
  symbol: string,
  interval: Timeframe,
  limit = 500,
): Promise<Candle[]> {
  const url = `${API}/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
  const res = await fetch(url);
  assertOk(res, "candles");
  const rows = (await res.json()) as unknown[][];
  return rows.map((r) => ({
    time: Math.floor(Number(r[0]) / 1000) as UTCTimestamp,
    open: Number(r[1]),
    high: Number(r[2]),
    low: Number(r[3]),
    close: Number(r[4]),
    volume: Number(r[5]),
  }));
}

export interface Ticker {
  last: number;
  changePercent: number;
  high: number;
  low: number;
  quoteVolume: number;
}

export async function fetchTicker(symbol: string): Promise<Ticker> {
  const res = await fetch(`${API}/ticker/24hr?symbol=${symbol}`);
  assertOk(res, "ticker");
  const t = (await res.json()) as Record<string, string>;
  return {
    last: Number(t.lastPrice),
    changePercent: Number(t.priceChangePercent),
    high: Number(t.highPrice),
    low: Number(t.lowPrice),
    quoteVolume: Number(t.quoteVolume),
  };
}

/* ---------------- indicadores (mesmas fórmulas do motor) ---------------- */

export function ema(values: number[], period: number): (number | null)[] {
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

/** RSI de Wilder (suavização de Wilder, igual ao motor do Merkado). */
export function rsi(values: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = values[i] - values[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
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

/* ---------------- formatação ---------------- */

export function fmtPrice(v: number): string {
  if (!Number.isFinite(v)) return "—";
  const digits = v >= 1000 ? 2 : v >= 1 ? 2 : 5;
  return v.toLocaleString("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function fmtPct(v: number): string {
  if (!Number.isFinite(v)) return "—";
  const sign = v > 0 ? "+" : "";
  return `${sign}${v.toFixed(2)}%`;
}

export function fmtCompact(v: number): string {
  if (!Number.isFinite(v)) return "—";
  return new Intl.NumberFormat("pt-BR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(v);
}
