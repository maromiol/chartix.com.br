/**
 * Estratégias de backtest — funções puras, sem DOM e sem estado global.
 *
 * Uma estratégia recebe apenas as velas até o índice corrente (`ctx.velas`
 * termina em `ctx.indice`). Isso garante, por construção, que nenhum sinal
 * possa usar informação do futuro (look-ahead).
 */

export interface VelaEstrategia {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type Sinal = "compra" | "venda";

export interface ContextoEstrategia {
  /** Índice da vela atual (0-based). */
  indice: number;
  /** Velas do início até `indice`, inclusive. Nunca inclui o futuro. */
  velas: VelaEstrategia[];
}

export interface Estrategia {
  id: string;
  nome: string;
  /** Retorna o sinal gerado no fechamento da vela `ctx.indice`. */
  sinal(ctx: ContextoEstrategia): Sinal | null;
}

/** EMA causal: o valor no índice i depende somente das velas 0..i. */
export function ema(valores: number[], periodo: number): (number | null)[] {
  const out: (number | null)[] = new Array(valores.length).fill(null);
  if (periodo <= 0 || valores.length < periodo) return out;
  const k = 2 / (periodo + 1);
  let prev = valores.slice(0, periodo).reduce((a, b) => a + b, 0) / periodo;
  out[periodo - 1] = prev;
  for (let i = periodo; i < valores.length; i++) {
    prev = valores[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

/**
 * Cruzamento de médias: compra quando a média rápida cruza a lenta para cima
 * e venda quando cruza para baixo.
 */
export function cruzamentoMedias(parametros: { rapida: number; lenta: number }): Estrategia {
  const rapida = Math.max(1, Math.round(parametros.rapida));
  const lenta = Math.max(2, Math.round(parametros.lenta));
  return {
    id: "cruzamento_ema",
    nome: `EMA ${rapida}/${lenta}`,
    sinal(ctx: ContextoEstrategia): Sinal | null {
      // Descarta qualquer vela posterior ao índice informado.
      const passado = ctx.velas.slice(0, ctx.indice + 1);
      const fechos = passado.map((v) => v.close);
      const i = fechos.length - 1;
      if (i < 1) return null;
      const rapidaSerie = ema(fechos, rapida);
      const lentaSerie = ema(fechos, lenta);
      const ar = rapidaSerie[i];
      const al = lentaSerie[i];
      const br = rapidaSerie[i - 1];
      const bl = lentaSerie[i - 1];
      if (ar === null || al === null || br === null || bl === null) return null;
      if (br <= bl && ar > al) return "compra";
      if (br >= bl && ar < al) return "venda";
      return null;
    },
  };
}

export type ConstrutorEstrategia = (parametros: { rapida: number; lenta: number }) => Estrategia;

/** Registro das estratégias disponíveis para a UI do backtest. */
export const REGISTRO_ESTRATEGIAS: Record<string, ConstrutorEstrategia> = {
  cruzamento_ema: cruzamentoMedias,
};
