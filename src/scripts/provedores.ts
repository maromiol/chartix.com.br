/**
 * Camada de provedores de dados.
 *
 * Regra do projeto: nenhuma fonte sem chave é apresentada como se funcionasse.
 * Provedores sem credencial ficam registrados com `disponivel: false` e a razão,
 * e a interface deve mostrar "fonte indisponível" — nunca número estimado.
 */

import { fetchCandles, fetchTicker, type Candle, type Ticker, type Timeframe } from "./market";

export interface ProvedorDados {
  id: string;
  nome: string;
  /** classes de ativo suportadas (ex.: "cripto") */
  classes: string[];
  /** pode ser usado sem chave/credencial? */
  semChave: boolean;
  /** se não puder ser usado, o motivo — exibido na interface */
  indisponivel?: string;
  /** limite documentado de requisições (por minuto), quando conhecido */
  limitePorMinuto?: number;
  candles(symbol: string, tf: Timeframe, limit?: number, signal?: AbortSignal): Promise<Candle[]>;
  ticker(symbol: string, signal?: AbortSignal): Promise<Ticker>;
}

export const binance: ProvedorDados = {
  id: "binance",
  nome: "Binance",
  classes: ["cripto"],
  semChave: true,
  limitePorMinuto: 1200,
  candles: (symbol, tf, limit, signal) => fetchCandles(symbol, tf, limit, signal),
  ticker: (symbol, signal) => fetchTicker(symbol, signal),
};

/**
 * Provedores sem credencial configurada neste projeto.
 * Ficam aqui para deixar explícito o que falta — e não são anunciados como disponíveis.
 */
export const provedoresSemCredencial: ProvedorDados[] = [
  {
    id: "yahoo",
    nome: "Yahoo Finance",
    classes: ["acao", "indice", "etf", "futuro"],
    semChave: false,
    indisponivel: "requer credencial de API; nenhuma configurada neste projeto",
    candles: async () => {
      throw new Error("Yahoo Finance: credencial não configurada");
    },
    ticker: async () => {
      throw new Error("Yahoo Finance: credencial não configurada");
    },
  },
  {
    id: "brapi",
    nome: "BRAPI",
    classes: ["acao-br"],
    semChave: false,
    indisponivel: "requer token de API; nenhum configurado neste projeto",
    candles: async () => {
      throw new Error("BRAPI: token não configurado");
    },
    ticker: async () => {
      throw new Error("BRAPI: token não configurado");
    },
  },
];

export const provedores: ProvedorDados[] = [binance];

export function provedorPorId(id: string): ProvedorDados | null {
  return [...provedores, ...provedoresSemCredencial].find((p) => p.id === id) ?? null;
}

/* ---------------- cache local com TTL ---------------- */

export interface EntradaCache<T> {
  geradoEm: number;
  dados: T;
}

const CACHE_PREFIX = "chartix.cache.v1:";

export class CacheLocal<T> {
  constructor(
    private readonly ttlMs: number,
    private readonly limite = 40,
  ) {}

  private chave(k: string) {
    return `${CACHE_PREFIX}${k}`;
  }

  get(k: string): T | null {
    try {
      const bruto = localStorage.getItem(this.chave(k));
      if (!bruto) return null;
      const entrada = JSON.parse(bruto) as EntradaCache<T>;
      if (!entrada || typeof entrada.geradoEm !== "number") return null;
      if (Date.now() - entrada.geradoEm > this.ttlMs) {
        localStorage.removeItem(this.chave(k));
        return null;
      }
      return entrada.dados;
    } catch {
      return null;
    }
  }

  set(k: string, dados: T): void {
    try {
      localStorage.setItem(this.chave(k), JSON.stringify({ geradoEm: Date.now(), dados }));
    } catch {
      /* cota cheia ou modo privado: seguir sem cache */
    }
  }

  limpar(): void {
    try {
      const chaves: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(CACHE_PREFIX)) chaves.push(k);
      }
      for (const k of chaves.slice(0, this.limite)) localStorage.removeItem(k);
    } catch {
      /* ignora */
    }
  }
}

/* ---------------- qualidade e atraso dos dados ---------------- */

export interface QualidadeDados {
  /** quantidade de intervalos sem vela (lacuna) na série */
  lacunas: number;
  /** tempo do último candle (segundos) */
  ultimoTempo: number;
  /** a última vela é a que está em formação (agora)? */
  emFormacao: boolean;
  /** tamanho esperado do intervalo em segundos */
  passoSegundos: number;
}

/** minutos do timeframe para segundos */
export function passoDoTimeframe(tf: string): number {
  const mapa: Record<string, number> = {
    "1m": 60, "3m": 180, "5m": 300, "15m": 900, "30m": 1800,
    "1h": 3600, "2h": 7200, "4h": 14400, "6h": 21600, "8h": 28800, "12h": 43200,
    "1d": 86400, "3d": 259200, "1w": 604800, "1M": 2592000,
  };
  return mapa[tf] ?? 3600;
}

export function analisarCandles(candles: Candle[], tf: string): QualidadeDados {
  const passo = passoDoTimeframe(tf);
  let lacunas = 0;
  for (let i = 1; i < candles.length; i++) {
    const delta = candles[i].time - candles[i - 1].time;
    if (delta > passo * 1.5) lacunas += 1;
  }
  const ultimoTempo = candles.length ? candles[candles.length - 1].time : 0;
  const agora = Math.floor(Date.now() / 1000);
  return {
    lacunas,
    ultimoTempo,
    emFormacao: agora - ultimoTempo < passo * 1.2,
    passoSegundos: passo,
  };
}

/** atraso entre o relógio da fonte e o relógio local (segundos) */
export function medirAtraso(fonteTimeMs: number, agoraMs = Date.now()): number {
  return Math.max(0, Math.round((agoraMs - fonteTimeMs) / 1000));
}

/** hora do servidor da fonte (ms) — usada para medir atraso com precisão */
export async function tempoDaFonte(): Promise<number> {
  const res = await fetch("https://api.binance.com/api/v3/time");
  if (!res.ok) throw new Error(`tempo da fonte: HTTP ${res.status}`);
  const payload = (await res.json()) as { serverTime?: number };
  if (typeof payload.serverTime !== "number") throw new Error("tempo da fonte: resposta inválida");
  return payload.serverTime;
}
