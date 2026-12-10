/**
 * Screener de ativos da Binance: filtros puros + executor com limites de carga.
 *
 * A API pública degrada sob rajadas. Por isso o executor usa no máximo 4
 * requisições simultâneas e um intervalo entre chamadas para respeitar o
 * limite de taxa da fonte.
 */

import {
  adx,
  atr,
  bollinger,
  ema,
  macd,
  rsi,
  sma,
  type Serie,
} from "./indicadores.ts";

export interface CandleScreener {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface AtivoScreener {
  symbol: string;
  preco?: number;
  variacao?: number;
  volume?: number;
  quoteVolume?: number;
  quoteAsset?: string;
  candles?: CandleScreener[];
}

export type PosicaoMedia = "acima" | "abaixo" | "cruzamentoAcima" | "cruzamentoAbaixo";

export type Filtro =
  | { tipo: "mercado"; valores: string[] }
  | { tipo: "preco"; minimo?: number; maximo?: number }
  | { tipo: "volume"; minimo?: number }
  | { tipo: "variacao"; minimo?: number; maximo?: number }
  | { tipo: "rsi"; minimo?: number; maximo?: number; cruzamento?: { nivel: number; direcao: "acima" | "abaixo" } }
  | { tipo: "macd"; sinal: "compra" | "venda" }
  | { tipo: "adx"; minimo?: number }
  | { tipo: "sma"; periodo: number; posicao: PosicaoMedia }
  | { tipo: "ema"; periodo: number; posicao: PosicaoMedia }
  | { tipo: "bollinger"; posicao: "dentro" | "fora"; periodo?: number }
  | { tipo: "atr"; maximo: number; periodo?: number }
  | { tipo: "liquidez"; minimo: number };

export interface ConfiguracaoFiltros {
  filtros: Filtro[];
  combinacao?: "todos" | "qualquer";
  ordenacao?: "variacao" | "volume" | "rsi";
}

export interface ErroScreener {
  symbol: string;
  erro: string;
}

export interface ResultadoScreener {
  resultados: AtivoScreener[];
  descartados: number;
  erros: ErroScreener[];
  tempoMs: number;
  truncado: boolean;
}

export interface OpcoesScreener {
  filtros: Filtro[];
  combinacao?: "todos" | "qualquer";
  ordenacao?: "variacao" | "volume" | "rsi";
  universo?: AtivoScreener[];
  limiteRequisicoes?: number;
  delayEntreRequisicoesMs?: number;
  timeframe?: "15m" | "1h" | "4h" | "1d";
  buscarPrecos?: () => Promise<AtivoScreener[]>;
  buscarKlines?: (symbol: string) => Promise<CandleScreener[]>;
}

const PARALELISMO_MAXIMO = 4;
const BINANCE_24H = "https://api.binance.com/api/v3/ticker/24hr";

function numeroSeguro(valor: number | undefined): number {
  return valor !== undefined && Number.isFinite(valor) ? valor : 0;
}

function ultimoValor(serie: Serie): number | null {
  for (let i = serie.length - 1; i >= 0; i--) {
    const valor = serie[i];
    if (valor !== null && Number.isFinite(valor)) return valor;
  }
  return null;
}

function valorAnterior(serie: Serie): number | null {
  for (let i = serie.length - 2; i >= 0; i--) {
    const valor = serie[i];
    if (valor !== null && Number.isFinite(valor)) return valor;
  }
  return null;
}

function cruzaParaCima(serie: Serie, nivel: number): boolean {
  const atual = ultimoValor(serie);
  const anterior = valorAnterior(serie);
  return atual !== null && anterior !== null && anterior <= nivel && atual > nivel;
}

function cruzaParaBaixo(serie: Serie, nivel: number): boolean {
  const atual = ultimoValor(serie);
  const anterior = valorAnterior(serie);
  return atual !== null && anterior !== null && anterior >= nivel && atual < nivel;
}

function exigeCandles(filtro: Filtro): boolean {
  return ["rsi", "macd", "adx", "sma", "ema", "bollinger", "atr"].includes(filtro.tipo);
}

function compararMedia(
  posicao: PosicaoMedia,
  closes: number[],
  periodo: number,
): boolean {
  const serie = posicao.startsWith("cruzamento") ? sma(closes, periodo) : sma(closes, periodo);
  const mediaAtual = ultimoValor(serie);
  const precoAtual = closes.at(-1);
  if (mediaAtual === null || precoAtual === undefined) return false;

  if (posicao === "acima") return precoAtual > mediaAtual;
  if (posicao === "abaixo") return precoAtual < mediaAtual;
  if (posicao === "cruzamentoAcima") {
    const precoAnterior = closes.at(-2);
    const mediaAnterior = valorAnterior(serie);
    return precoAnterior !== undefined && mediaAnterior !== null && precoAnterior <= mediaAnterior && precoAtual > mediaAtual;
  }
  const precoAnterior = closes.at(-2);
  const mediaAnterior = valorAnterior(serie);
  return precoAnterior !== undefined && mediaAnterior !== null && precoAnterior >= mediaAnterior && precoAtual < mediaAtual;
}

function compararEma(
  posicao: PosicaoMedia,
  closes: number[],
  periodo: number,
): boolean {
  const serie = ema(closes, periodo);
  const mediaAtual = ultimoValor(serie);
  const precoAtual = closes.at(-1);
  if (mediaAtual === null || precoAtual === undefined) return false;
  if (posicao === "acima") return precoAtual > mediaAtual;
  if (posicao === "abaixo") return precoAtual < mediaAtual;
  const precoAnterior = closes.at(-2);
  const mediaAnterior = valorAnterior(serie);
  if (precoAnterior === undefined || mediaAnterior === null) return false;
  if (posicao === "cruzamentoAcima") return precoAnterior <= mediaAnterior && precoAtual > mediaAtual;
  return precoAnterior >= mediaAnterior && precoAtual < mediaAtual;
}

function filtroPassa(filtro: Filtro, ativo: AtivoScreener): boolean {
  const preco = numeroSeguro(ativo.preco);
  const variacao = numeroSeguro(ativo.variacao);
  const volume = numeroSeguro(ativo.volume);
  const liquidez = volume * preco;

  if (filtro.tipo === "mercado") {
    const alvo = ativo.symbol.toUpperCase();
    const quote = (ativo.quoteAsset ?? alvo.split("").at(-1) ?? "").toUpperCase();
    return filtro.valores.some((valor) => {
      const v = valor.toUpperCase();
      return alvo === v || quote === v || alvo.endsWith(v);
    });
  }
  if (filtro.tipo === "preco") {
    return (filtro.minimo === undefined || preco >= filtro.minimo) &&
      (filtro.maximo === undefined || preco <= filtro.maximo);
  }
  if (filtro.tipo === "volume") return filtro.minimo === undefined || volume >= filtro.minimo;
  if (filtro.tipo === "variacao") {
    return (filtro.minimo === undefined || variacao >= filtro.minimo) &&
      (filtro.maximo === undefined || variacao <= filtro.maximo);
  }
  if (filtro.tipo === "liquidez") return liquidez >= filtro.minimo;

  const candles = ativo.candles ?? [];
  const closes = candles.map((c) => c.close).filter((c) => Number.isFinite(c));
  const highs = candles.map((c) => c.high).filter((c) => Number.isFinite(c));
  const lows = candles.map((c) => c.low).filter((c) => Number.isFinite(c));
  if (closes.length === 0) return false;

  if (filtro.tipo === "rsi") {
    const serie = rsi(closes);
    const atual = ultimoValor(serie);
    if (atual === null) return false;
    if (filtro.minimo !== undefined && atual < filtro.minimo) return false;
    if (filtro.maximo !== undefined && atual > filtro.maximo) return false;
    if (filtro.cruzamento) {
      const cruzou = filtro.cruzamento.direcao === "acima"
        ? cruzaParaCima(serie, filtro.cruzamento.nivel)
        : cruzaParaBaixo(serie, filtro.cruzamento.nivel);
      if (!cruzou) return false;
    }
    return true;
  }
  if (filtro.tipo === "macd") {
    const resultado = macd(closes);
    const linha = ultimoValor(resultado.linha);
    const sinal = ultimoValor(resultado.sinal);
    if (linha === null || sinal === null) return false;
    return filtro.sinal === "compra" ? linha > sinal : linha < sinal;
  }
  if (filtro.tipo === "adx") {
    const valor = ultimoValor(adx(highs, lows, closes));
    return valor !== null && (filtro.minimo === undefined || valor >= filtro.minimo);
  }
  if (filtro.tipo === "sma") return compararMedia(filtro.posicao, closes, filtro.periodo);
  if (filtro.tipo === "ema") return compararEma(filtro.posicao, closes, filtro.periodo);
  if (filtro.tipo === "bollinger") {
    const bandas = bollinger(closes, filtro.periodo ?? 20);
    const superior = ultimoValor(bandas.sup);
    const inferior = ultimoValor(bandas.inf);
    const preco = closes.at(-1);
    if (superior === null || inferior === null || preco === undefined) return false;
    return filtro.posicao === "dentro"
      ? preco >= inferior && preco <= superior
      : preco < inferior || preco > superior;
  }
  const valorAtr = ultimoValor(atr(highs, lows, closes, filtro.periodo ?? 14));
  return valorAtr !== null && valorAtr <= filtro.maximo;
}

export function combinarFiltros(
  ativo: AtivoScreener,
  filtros: Filtro[] | ConfiguracaoFiltros,
  combinacao: "todos" | "qualquer" = "todos",
): boolean {
  const config = Array.isArray(filtros) ? { filtros, combinacao } : filtros;
  const lista = config.filtros ?? [];
  if (lista.length === 0) return true;
  const resultados = lista.map((filtro) => filtroPassa(filtro, ativo));
  return (config.combinacao ?? combinacao) === "qualquer"
    ? resultados.some(Boolean)
    : resultados.every(Boolean);
}

export function filtrarUniverso(
  universo: AtivoScreener[],
  filtros: Filtro[] | ConfiguracaoFiltros,
  combinacao: "todos" | "qualquer" = "todos",
): AtivoScreener[] {
  const config = Array.isArray(filtros) ? { filtros, combinacao } : filtros;
  const resultados = universo
    .filter((ativo) => combinarFiltros(ativo, config))
    .map((ativo) => ({
      ...ativo,
      preco: numeroSeguro(ativo.preco),
      variacao: numeroSeguro(ativo.variacao),
      volume: numeroSeguro(ativo.volume),
      quoteVolume: numeroSeguro(ativo.quoteVolume),
    }));
  const ordenacao = config.ordenacao;
  if (!ordenacao) return resultados;

  return [...resultados].sort((a, b) => {
    if (ordenacao === "volume") return numeroSeguro(b.volume) - numeroSeguro(a.volume);
    if (ordenacao === "rsi") {
      const serieA = a.candles ? rsi(a.candles.map((c) => c.close)) : [];
      const serieB = b.candles ? rsi(b.candles.map((c) => c.close)) : [];
      return (ultimoValor(serieB) ?? 0) - (ultimoValor(serieA) ?? 0);
    }
    return numeroSeguro(b.variacao) - numeroSeguro(a.variacao);
  });
}

async function buscarPrecosPadrao(): Promise<AtivoScreener[]> {
  const resposta = await fetch(BINANCE_24H);
  if (!resposta.ok) throw new Error(`ticker/24hr: HTTP ${resposta.status}`);
  const payload: unknown = await resposta.json();
  if (!Array.isArray(payload)) throw new Error("ticker/24hr: resposta inválida");
  return payload.map((linha) => {
    const item = linha as Record<string, unknown>;
    const numero = (campo: string): number | undefined => {
      const valor = Number(item[campo]);
      return Number.isFinite(valor) ? valor : undefined;
    };
    return {
      symbol: String(item.symbol ?? ""),
      preco: numero("lastPrice"),
      variacao: numero("priceChangePercent"),
      volume: numero("volume"),
      quoteVolume: numero("quoteVolume"),
    };
  });
}

async function buscarKlinesPadrao(symbol: string): Promise<CandleScreener[]> {
  const url = `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=1h&limit=200`;
  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error(`klines ${symbol}: HTTP ${resposta.status}`);
  const payload: unknown = await resposta.json();
  if (!Array.isArray(payload)) throw new Error(`klines ${symbol}: resposta inválida`);
  return payload.map((linha) => {
    const item = linha as unknown[];
    return {
      time: Number(item[0]),
      open: Number(item[1]),
      high: Number(item[2]),
      low: Number(item[3]),
      close: Number(item[4]),
      volume: Number(item[5]),
    };
  });
}

export async function executarScreener(opcoes: OpcoesScreener): Promise<ResultadoScreener> {
  const inicio = Date.now();
  const limite = Math.max(0, Math.floor(opcoes.limiteRequisicoes ?? 10));
  const delay = Math.max(0, opcoes.delayEntreRequisicoesMs ?? 250);
  const precisaCandles = opcoes.filtros.some(exigeCandles);
  const universoBase = opcoes.universo ?? await (opcoes.buscarPrecos ?? buscarPrecosPadrao)();

  let universo = universoBase;
  let truncado = false;
  if (precisaCandles && universo.length > limite) {
    universo = universo.slice(0, limite);
    truncado = true;
  }

  const erros: ErroScreener[] = [];
  if (precisaCandles) {
    const buscar = opcoes.buscarKlines ?? buscarKlinesPadrao;
    let proxima = Date.now();
    let indice = 0;
    async function trabalhador(): Promise<void> {
      while (true) {
        const atual = indice++;
        if (atual >= universo.length) return;
        const ativo = universo[atual];
        const espera = proxima - Date.now();
        if (espera > 0) await new Promise((resolve) => setTimeout(resolve, espera));
        proxima = Math.max(Date.now(), proxima) + delay;
        try {
          ativo.candles = await buscar(ativo.symbol);
        } catch (erro) {
          erros.push({ symbol: ativo.symbol, erro: erro instanceof Error ? erro.message : String(erro) });
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(PARALELISMO_MAXIMO, universo.length) }, () => trabalhador()));
  }

  const config: ConfiguracaoFiltros = {
    filtros: opcoes.filtros,
    combinacao: opcoes.combinacao,
    ordenacao: opcoes.ordenacao,
  };
  const resultados = filtrarUniverso(universo, config);
  return {
    resultados,
    descartados: universo.length - resultados.length,
    erros,
    tempoMs: Date.now() - inicio,
    truncado,
  };
}

export function descreverFiltros(filtros: Filtro[] | ConfiguracaoFiltros): string {
  const lista = Array.isArray(filtros) ? filtros : filtros.filtros;
  const partes: string[] = [];
  for (const filtro of lista) {
    if (filtro.tipo === "mercado") partes.push(`Mercado: ${filtro.valores.join(", ")}`);
    if (filtro.tipo === "preco") partes.push(`Preço: ${filtro.minimo ?? "—"} a ${filtro.maximo ?? "—"}`);
    if (filtro.tipo === "volume") partes.push(`Volume mínimo: ${filtro.minimo}`);
    if (filtro.tipo === "variacao") partes.push(`Variação: ${filtro.minimo ?? "—"}% a ${filtro.maximo ?? "—"}%`);
    if (filtro.tipo === "rsi") partes.push(`RSI: ${filtro.minimo ?? "—"} a ${filtro.maximo ?? "—"}${filtro.cruzamento ? `, cruzamento ${filtro.cruzamento.direcao} de ${filtro.cruzamento.nivel}` : ""}`);
    if (filtro.tipo === "macd") partes.push(`MACD: sinal de ${filtro.sinal}`);
    if (filtro.tipo === "adx") partes.push(`ADX mínimo: ${filtro.minimo ?? "—"}`);
    if (filtro.tipo === "sma") partes.push(`SMA${filtro.periodo}: ${filtro.posicao}`);
    if (filtro.tipo === "ema") partes.push(`EMA${filtro.periodo}: ${filtro.posicao}`);
    if (filtro.tipo === "bollinger") partes.push(`Bandas de Bollinger: ${filtro.posicao}`);
    if (filtro.tipo === "atr") partes.push(`ATR máximo: ${filtro.maximo}`);
    if (filtro.tipo === "liquidez") partes.push(`Liquidez mínima: ${filtro.minimo}`);
  }
  return partes.join("; ");
}
