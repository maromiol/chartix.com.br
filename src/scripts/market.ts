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

const DEFAULT_CANDLE_LIMIT = 500;
const MAX_CANDLE_LIMIT = 1000;
const CANDLE_FIELD_COUNT = 6;
const DEFAULT_RSI_PERIOD = 14;

function assertOk(res: Response, what: string) {
  if (!res.ok) throw new Error(`${what}: HTTP ${res.status}`);
  return res;
}

function isUnknownArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseFiniteNumber(value: unknown, field: string): number {
  let parsed: number;

  if (typeof value === "number") {
    parsed = value;
  } else if (typeof value === "string" && value.trim() !== "") {
    parsed = Number(value);
  } else {
    throw new Error(`${field}: invalid numeric value`);
  }

  if (!Number.isFinite(parsed)) {
    throw new Error(`${field}: invalid numeric value`);
  }

  return parsed;
}

function assertFiniteResult(value: number, what: string): void {
  if (!Number.isFinite(value)) {
    throw new Error(`${what}: non-finite numeric result`);
  }
}

function assertCandleLimit(limit: number): void {
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > MAX_CANDLE_LIMIT
  ) {
    throw new RangeError(
      `limit must be an integer between 1 and ${MAX_CANDLE_LIMIT}`,
    );
  }
}

function parseCandle(row: unknown, index: number): Candle {
  if (!isUnknownArray(row) || row.length < CANDLE_FIELD_COUNT) {
    throw new Error(`candles: invalid row at index ${index}`);
  }

  const timeMs = parseFiniteNumber(row[0], `candles[${index}].time`);
  const open = parseFiniteNumber(row[1], `candles[${index}].open`);
  const high = parseFiniteNumber(row[2], `candles[${index}].high`);
  const low = parseFiniteNumber(row[3], `candles[${index}].low`);
  const close = parseFiniteNumber(row[4], `candles[${index}].close`);
  const volume = parseFiniteNumber(row[5], `candles[${index}].volume`);

  if (!Number.isSafeInteger(timeMs) || timeMs < 0) {
    throw new Error(`candles[${index}].time: invalid timestamp`);
  }

  if (open < 0 || high < 0 || low < 0 || close < 0) {
    throw new Error(`candles[${index}]: negative price`);
  }

  if (
    high < low ||
    high < open ||
    high < close ||
    low > open ||
    low > close
  ) {
    throw new Error(`candles[${index}]: inconsistent OHLC values`);
  }

  if (volume < 0) {
    throw new Error(`candles[${index}].volume: negative volume`);
  }

  const time = Math.floor(timeMs / 1000);
  if (!Number.isSafeInteger(time) || time < 0) {
    throw new Error(`candles[${index}].time: invalid timestamp`);
  }

  return {
    time: time as UTCTimestamp,
    open,
    high,
    low,
    close,
    volume,
  };
}

/**
 * Candles OHLCV no shape do chart: {time, open, high, low, close, volume}.
 * O sinal permite cancelar a requisição com um AbortController.
 */
export async function fetchCandles(
  symbol: string,
  interval: Timeframe,
  limit = DEFAULT_CANDLE_LIMIT,
  signal?: AbortSignal,
): Promise<Candle[]> {
  assertCandleLimit(limit);

  const custom = decomporTf(String(interval));
  if (custom) {
    const base = await fetchCandles(symbol, custom.base as Timeframe, limit * custom.fator, signal);
    return agregarCandles(base, custom.fator);
  }

  const url = `${API}/klines?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=${limit}`;
  const res = await fetch(
    url,
    signal === undefined ? undefined : { signal },
  );
  assertOk(res, "candles");

  const payload: unknown = await res.json();
  if (!isUnknownArray(payload)) {
    throw new Error("candles: invalid response");
  }

  return payload.map((row, index) => parseCandle(row, index));
}

/**
 * Timeframes personalizados: a Binance só serve a lista padrão.
 * Para um intervalo próprio (ex.: 45m, 10m, 2d), buscamos a base e agregamos no cliente.
 */
const PADRAO_TF = new Set(["1m", "3m", "5m", "15m", "30m", "1h", "2h", "4h", "6h", "8h", "12h", "1d", "3d", "1w", "1M"]);

export interface TfCustoma {
  base: string;
  fator: number;
  rotulo: string;
}

export function decomporTf(tf: string): TfCustoma | null {
  if (PADRAO_TF.has(tf)) return null;
  const m = /^(\d+)(m|h|d|w)$/.exec(tf);
  if (!m) return null;
  const n = Number(m[1]);
  const unidade = m[2];
  const minutos = unidade === "m" ? n : unidade === "h" ? n * 60 : unidade === "d" ? n * 1440 : n * 10080;
  // escolhe a maior base padrão que divide o intervalo
  const candidatas: [string, number][] = [
    ["1M", 43200], ["1w", 10080], ["1d", 1440], ["12h", 720], ["8h", 480], ["6h", 360],
    ["4h", 240], ["2h", 120], ["1h", 60], ["30m", 30], ["15m", 15], ["5m", 5], ["3m", 3], ["1m", 1],
  ];
  for (const [base, min] of candidatas) {
    if (minutos > min && minutos % min === 0) return { base, fator: minutos / min, rotulo: tf };
  }
  return null;
}

/** agrega candles de uma base em blocos de `fator` */
export function agregarCandles(base: Candle[], fator: number): Candle[] {
  if (fator <= 1) return base;
  const out: Candle[] = [];
  for (let i = 0; i + fator <= base.length; i += fator) {
    const bloco = base.slice(i, i + fator);
    const ultimo = bloco[bloco.length - 1];
    out.push({
      time: bloco[0].time,
      open: bloco[0].open,
      high: Math.max(...bloco.map((c) => c.high)),
      low: Math.min(...bloco.map((c) => c.low)),
      close: ultimo.close,
      volume: bloco.reduce((a, c) => a + c.volume, 0),
    });
  }
  return out;
}

export interface Ticker {
  last: number;
  changePercent: number;
  high: number;
  low: number;
  quoteVolume: number;
}

export async function fetchTicker(
  symbol: string,
  signal?: AbortSignal,
): Promise<Ticker> {
  const res = await fetch(
    `${API}/ticker/24hr?symbol=${encodeURIComponent(symbol)}`,
    signal === undefined ? undefined : { signal },
  );
  assertOk(res, "ticker");

  const payload: unknown = await res.json();
  if (!isRecord(payload)) {
    throw new Error("ticker: invalid response");
  }

  const ticker: Ticker = {
    last: parseFiniteNumber(payload["lastPrice"], "ticker.lastPrice"),
    changePercent: parseFiniteNumber(
      payload["priceChangePercent"],
      "ticker.priceChangePercent",
    ),
    high: parseFiniteNumber(payload["highPrice"], "ticker.highPrice"),
    low: parseFiniteNumber(payload["lowPrice"], "ticker.lowPrice"),
    quoteVolume: parseFiniteNumber(
      payload["quoteVolume"],
      "ticker.quoteVolume",
    ),
  };

  if (
    ticker.last < 0 ||
    ticker.high < 0 ||
    ticker.low < 0 ||
    ticker.quoteVolume < 0
  ) {
    throw new Error("ticker: negative value");
  }

  if (ticker.high < ticker.low) {
    throw new Error("ticker: inconsistent high and low values");
  }

  return ticker;
}

/* ---------------- indicators (mesmas fórmulas do motor) ---------------- */

function getFiniteValue(values: number[], index: number): number {
  const value: number | undefined = values[index];
  if (value === undefined || !Number.isFinite(value)) {
    throw new Error(`values[${index}]: value must be finite`);
  }
  return value;
}

function assertSeries(values: number[], period: number): void {
  if (!Array.isArray(values)) {
    throw new TypeError("values must be an array");
  }

  if (!Number.isSafeInteger(period) || period <= 0) {
    throw new RangeError("period must be a positive integer");
  }

  for (let i = 0; i < values.length; i++) {
    getFiniteValue(values, i);
  }
}

export function ema(values: number[], period: number): (number | null)[] {
  assertSeries(values, period);

  const out: (number | null)[] = new Array<number | null>(
    values.length,
  ).fill(null);
  if (values.length < period) return out;

  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  assertFiniteResult(prev, "ema");

  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    const value = getFiniteValue(values, i);
    const next = value * k + prev * (1 - k);
    assertFiniteResult(next, "ema");
    prev = next;
    out[i] = prev;
  }

  return out;
}

/** RSI de Wilder (suavização de Wilder, igual ao motor do Merkado). */
export function rsi(
  values: number[],
  period = DEFAULT_RSI_PERIOD,
): (number | null)[] {
  assertSeries(values, period);

  const out: (number | null)[] = new Array<number | null>(
    values.length,
  ).fill(null);
  if (values.length <= period) return out;

  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const current = getFiniteValue(values, i);
    const previous = getFiniteValue(values, i - 1);
    const d = current - previous;
    assertFiniteResult(d, "rsi");

    if (d >= 0) gain += d;
    else loss -= d;
  }

  gain /= period;
  loss /= period;
  assertFiniteResult(gain, "rsi");
  assertFiniteResult(loss, "rsi");

  let value = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  assertFiniteResult(value, "rsi");
  out[period] = value;

  for (let i = period + 1; i < values.length; i++) {
    const current = getFiniteValue(values, i);
    const previous = getFiniteValue(values, i - 1);
    const d = current - previous;
    assertFiniteResult(d, "rsi");

    const nextGain =
      (gain * (period - 1) + Math.max(d, 0)) / period;
    const nextLoss =
      (loss * (period - 1) + Math.max(-d, 0)) / period;

    assertFiniteResult(nextGain, "rsi");
    assertFiniteResult(nextLoss, "rsi");

    gain = nextGain;
    loss = nextLoss;

    value = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
    assertFiniteResult(value, "rsi");
    out[i] = value;
  }

  return out;
}

/* ---------------- formatação ---------------- */

const STANDARD_PRICE_DECIMALS = 2;
const SMALL_PRICE_DECIMALS = 5;
const SMALL_PRICE_THRESHOLD = 1;
const PERCENT_DECIMALS = 2;
const COMPACT_MAX_FRACTION_DIGITS = 1;

export function fmtPrice(v: number): string {
  if (!Number.isFinite(v)) return "—";
  const digits =
    v >= SMALL_PRICE_THRESHOLD
      ? STANDARD_PRICE_DECIMALS
      : SMALL_PRICE_DECIMALS;
  return v.toLocaleString("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function fmtPct(v: number): string {
  if (!Number.isFinite(v)) return "—";
  const sign = v > 0 ? "+" : "";
  const num = v.toFixed(PERCENT_DECIMALS).replace(".", ",");
  return `${sign}${num}%`;
}

export function fmtCompact(v: number): string {
  if (!Number.isFinite(v)) return "—";
  return new Intl.NumberFormat("pt-BR", {
    notation: "compact",
    maximumFractionDigits: COMPACT_MAX_FRACTION_DIGITS,
  }).format(v);
}

/** Número no formato pt-BR (vírgula decimal, ponto de milhar). */
export function fmtNum(valor: number, casas = 2): string {
  if (!Number.isFinite(valor)) return "—";
  return valor.toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}
