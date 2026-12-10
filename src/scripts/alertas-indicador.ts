/**
 * Motor puro de alertas de indicador e condições compostas.
 *
 * Sem DOM e sem dependências externas: pode ser usado no navegador,
 * em testes (node --experimental-strip-types) e em rotinas de fundo.
 *
 * O motor é determinístico: dada a mesma lista de alertas e o mesmo
 * contexto, produz os mesmos disparos (a única mutação é o estado
 * de histerese guardado nos próprios objetos de alerta).
 */

/* ------------------------------------------------------------------ */
/* tipos                                                               */
/* ------------------------------------------------------------------ */

export type DirecaoAlerta = "acima" | "abaixo";
export type OperadorComposto = "E" | "OU";
export type CondicaoDisparo = "acima" | "abaixo" | "cruzamento" | "composta";

export type TipoAlertaIndicador =
  | "rsi_nivel"
  | "rsi_cruzamento"
  | "macd_cruzamento"
  | "cruzamento_medias"
  | "adx_nivel"
  | "atr_nivel"
  | "preco_linha"
  | "composta";

export interface ValorSerie {
  atual: number;
  anterior: number;
}

export interface ContextoAlerta {
  /** preço atual do ativo */
  preco: number;
  /** preço anterior do ativo (opcional; usado em rompimentos de linha) */
  precoAnterior?: number;
  /** séries dos indicadores: { rsi: { atual, anterior }, macd: {...} } */
  valores: Record<string, ValorSerie>;
  /** linhas de referência: { suporte: { atual, anterior } } */
  linhas: Record<string, ValorSerie>;
}

export interface DisparoAlerta {
  alertaId?: string;
  simbolo: string;
  tipo: TipoAlertaIndicador;
  condicao: CondicaoDisparo;
  valor: number;
  descricao: string;
  timestamp: number;
}

export interface AlertaIndicador {
  id?: string;
  simbolo?: string;
  tipo: TipoAlertaIndicador;
  /** rsi | macd | adx | atr */
  indicador?: string;
  /** nível do gatilho (obrigatório nos tipos com nível) */
  nivel?: number;
  direcao?: DirecaoAlerta;
  /** nome da linha em ContextoAlerta.linhas (preco_linha) */
  linha?: string;
  /** chaves em ContextoAlerta.valores (cruzamento_medias) */
  mediaRapida?: string;
  mediaLenta?: string;
  /** condição composta */
  operador?: OperadorComposto;
  condicoes?: AlertaIndicador[];
  /** estado de histerese (mantido pelo motor) */
  estado?: "armado" | "disparado";
  /** disparos já ocorridos (mantido pelo motor) */
  historico?: DisparoAlerta[];
}

export type ResultadoNormalizacao =
  | { ok: true; valor: AlertaIndicador }
  | { ok: false; erro: string };

export interface RegistroHistorico {
  timestamp: number;
  alerta: string;
  valor: number;
  simbolo: string;
}

/* ------------------------------------------------------------------ */
/* tabelas de referência                                               */
/* ------------------------------------------------------------------ */

export const TIPOS_ALERTA: TipoAlertaIndicador[] = [
  "rsi_nivel",
  "rsi_cruzamento",
  "macd_cruzamento",
  "cruzamento_medias",
  "adx_nivel",
  "atr_nivel",
  "preco_linha",
  "composta",
];

/** indicador canônico exigido por cada tipo de alerta */
const INDICADOR_PADRAO: Partial<Record<TipoAlertaIndicador, string>> = {
  rsi_nivel: "rsi",
  rsi_cruzamento: "rsi",
  macd_cruzamento: "macd",
  adx_nivel: "adx",
  atr_nivel: "atr",
};

/** famílias de média aceitas no cruzamento de médias */
const FAMILIAS_MEDIA = ["ema", "sma", "wma", "rsi"];
const PADRAO_MEDIA = /^(ema|sma|wma|rsi)[0-9]{1,4}$/i;

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function ehNumero(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

function serie(contexto: ContextoAlerta, chave: string): ValorSerie | null {
  const encontrada = contexto.valores?.[chave];
  if (!encontrada || !ehNumero(encontrada.atual) || !ehNumero(encontrada.anterior)) return null;
  return encontrada;
}

function nomeIndicador(alerta: AlertaIndicador): string {
  return (alerta.indicador || INDICADOR_PADRAO[alerta.tipo] || "").toLowerCase();
}

function rotuloDirecao(direcao: DirecaoAlerta): string {
  return direcao === "acima" ? "para cima" : "para baixo";
}

function ehMembro<T>(lista: readonly T[], valor: unknown): valor is T {
  return typeof valor === "string" && (lista as readonly unknown[]).includes(valor);
}

/* ------------------------------------------------------------------ */
/* avaliação de uma condição isolada (sem histerese)                    */
/* ------------------------------------------------------------------ */

interface AvaliacaoCondicao {
  verdade: boolean;
  valor: number;
  condicao: CondicaoDisparo;
}

/**
 * Avalia UMA condição (sem aplicar histerese). Usado tanto nos alertas
 * simples quanto dentro das condições compostas.
 */
export function avaliarCondicao(alerta: AlertaIndicador, contexto: ContextoAlerta): AvaliacaoCondicao {
  const direcao = alerta.direcao;

  switch (alerta.tipo) {
    case "rsi_nivel": {
      const s = serie(contexto, nomeIndicador(alerta));
      if (!s || !ehNumero(alerta.nivel) || !direcao) return { verdade: false, valor: 0, condicao: "acima" };
      const verdade = direcao === "acima" ? s.atual >= alerta.nivel : s.atual <= alerta.nivel;
      return { verdade, valor: s.atual, condicao: direcao };
    }
    case "rsi_cruzamento": {
      const s = serie(contexto, nomeIndicador(alerta));
      if (!s || !ehNumero(alerta.nivel) || !direcao) return { verdade: false, valor: 0, condicao: "cruzamento" };
      const verdade =
        direcao === "acima"
          ? s.anterior < alerta.nivel && s.atual >= alerta.nivel
          : s.anterior > alerta.nivel && s.atual <= alerta.nivel;
      return { verdade, valor: s.atual, condicao: "cruzamento" };
    }
    case "macd_cruzamento": {
      const macd = serie(contexto, "macd");
      const sinal = serie(contexto, "macd_sinal");
      if (!macd || !sinal || !direcao) return { verdade: false, valor: 0, condicao: "cruzamento" };
      const verdade =
        direcao === "acima"
          ? macd.anterior <= sinal.anterior && macd.atual > sinal.atual
          : macd.anterior >= sinal.anterior && macd.atual < sinal.atual;
      return { verdade, valor: macd.atual, condicao: "cruzamento" };
    }
    case "cruzamento_medias": {
      const rapida = serie(contexto, alerta.mediaRapida || "");
      const lenta = serie(contexto, alerta.mediaLenta || "");
      if (!rapida || !lenta || !direcao) return { verdade: false, valor: 0, condicao: "cruzamento" };
      const verdade =
        direcao === "acima"
          ? rapida.anterior <= lenta.anterior && rapida.atual > lenta.atual
          : rapida.anterior >= lenta.anterior && rapida.atual < lenta.atual;
      return { verdade, valor: rapida.atual, condicao: "cruzamento" };
    }
    case "adx_nivel": {
      const s = serie(contexto, nomeIndicador(alerta));
      if (!s || !ehNumero(alerta.nivel)) return { verdade: false, valor: 0, condicao: "acima" };
      return { verdade: s.atual >= alerta.nivel, valor: s.atual, condicao: "acima" };
    }
    case "atr_nivel": {
      const s = serie(contexto, nomeIndicador(alerta));
      if (!s || !ehNumero(alerta.nivel)) return { verdade: false, valor: 0, condicao: "acima" };
      return { verdade: s.atual >= alerta.nivel, valor: s.atual, condicao: "acima" };
    }
    case "preco_linha": {
      const linha = contexto.linhas?.[alerta.linha || ""];
      const precoAnterior =
        ehNumero(contexto.precoAnterior)
          ? contexto.precoAnterior
          : (() => {
              const seriePreco = serie(contexto, "preco");
              return seriePreco ? seriePreco.anterior : null;
            })();
      if (!linha || precoAnterior === null || !direcao) {
        return { verdade: false, valor: 0, condicao: "cruzamento" };
      }
      const verdade =
        direcao === "acima"
          ? precoAnterior <= linha.anterior && contexto.preco > linha.atual
          : precoAnterior >= linha.anterior && contexto.preco < linha.atual;
      return { verdade, valor: contexto.preco, condicao: "cruzamento" };
    }
    case "composta": {
      const sub = alerta.condicoes || [];
      if (!sub.length) return { verdade: false, valor: 0, condicao: "composta" };
      const resultados = sub.map((condicao) => avaliarCondicao(condicao, contexto));
      const operador = alerta.operador === "OU" ? "OU" : "E";
      const verdade = operador === "E" ? resultados.every((r) => r.verdade) : resultados.some((r) => r.verdade);
      const primeiraVerdadeira = resultados.find((r) => r.verdade);
      return {
        verdade,
        valor: primeiraVerdadeira ? primeiraVerdadeira.valor : 0,
        condicao: "composta",
      };
    }
    default:
      return { verdade: false, valor: 0, condicao: "acima" };
  }
}

/* ------------------------------------------------------------------ */
/* motor principal                                                     */
/* ------------------------------------------------------------------ */

/**
 * Avalia uma lista de alertas contra o contexto e devolve os disparos.
 *
 * Histerese: um alerta que já disparou só volta a disparar depois que a
 * condição voltar a ser falsa (rearme). O estado (`estado`/`historico`)
 * é mantido nos próprios objetos de alerta, então a mesma instância pode
 * ser reavaliada em ciclos seguidos.
 */
export function avaliarAlertas(
  alertas: AlertaIndicador[],
  contexto: ContextoAlerta,
): DisparoAlerta[] {
  const disparos: DisparoAlerta[] = [];
  if (!Array.isArray(alertas)) return disparos;

  for (const alerta of alertas) {
    if (!alerta || typeof alerta !== "object") continue;

    const estadoAtual: "armado" | "disparado" =
      alerta.estado ?? ((alerta.historico && alerta.historico.length ? "disparado" : "armado"));

    const avaliacao = avaliarCondicao(alerta, contexto);

    if (!avaliacao.verdade) {
      // condição falsa -> rearma o alerta
      alerta.estado = "armado";
      continue;
    }

    if (estadoAtual === "disparado") {
      // já disparou e a condição continua verdadeira -> sem duplicidade
      alerta.estado = "disparado";
      continue;
    }

    const disparo: DisparoAlerta = {
      alertaId: alerta.id,
      simbolo: alerta.simbolo || "",
      tipo: alerta.tipo,
      condicao: avaliacao.condicao,
      valor: avaliacao.valor,
      descricao: descreverAlerta(alerta),
      timestamp: Date.now(),
    };

    alerta.estado = "disparado";
    if (!Array.isArray(alerta.historico)) alerta.historico = [];
    alerta.historico.push(disparo);
    disparos.push(disparo);
  }

  return disparos;
}

/* ------------------------------------------------------------------ */
/* descrição PT-BR                                                     */
/* ------------------------------------------------------------------ */

function nivelTexto(alerta: AlertaIndicador): string {
  return ehNumero(alerta.nivel) ? String(alerta.nivel) : "?";
}

/** Texto curto em português para a interface. */
export function descreverAlerta(alerta: AlertaIndicador): string {
  const direcao = alerta.direcao || "acima";
  switch (alerta.tipo) {
    case "rsi_nivel":
      return `RSI ${direcao} de ${nivelTexto(alerta)}`;
    case "rsi_cruzamento":
      return `RSI cruzando ${nivelTexto(alerta)} ${rotuloDirecao(direcao)}`;
    case "macd_cruzamento":
      return `MACD cruzando a linha de sinal ${rotuloDirecao(direcao)}`;
    case "cruzamento_medias":
      return `${alerta.mediaRapida || "rápida"} cruzando ${alerta.mediaLenta || "lenta"} ${rotuloDirecao(direcao)}`;
    case "adx_nivel":
      return `ADX acima de ${nivelTexto(alerta)}`;
    case "atr_nivel":
      return `ATR acima de ${nivelTexto(alerta)}`;
    case "preco_linha":
      return `Preço cruzando a linha ${alerta.linha || ""} ${rotuloDirecao(direcao)}`.replace(/\s+/g, " ").trim();
    case "composta": {
      const operador = alerta.operador === "OU" ? "OU" : "E";
      const quantas = (alerta.condicoes || []).length;
      return `Condição composta (${operador}) com ${quantas} ${quantas === 1 ? "condição" : "condições"}`;
    }
    default:
      return "Alerta de indicador";
  }
}

/* ------------------------------------------------------------------ */
/* normalização / validação                                           */
/* ------------------------------------------------------------------ */

function erro(campo: string, mensagem: string): { ok: false; erro: string } {
  return { ok: false, erro: `${campo}: ${mensagem}` };
}

function normalizarSimbolo(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const simbolo = valor.trim().toUpperCase();
  if (!simbolo) return null;
  if (!/^[A-Z0-9.-]{1,20}$/.test(simbolo)) return null;
  return simbolo;
}

function normalizarCondicaoInterna(entrada: unknown, exigirSimbolo: boolean): ResultadoNormalizacao {
  if (typeof entrada !== "object" || entrada === null || Array.isArray(entrada)) {
    return erro("alerta", "deve ser um objeto");
  }
  const bruto = entrada as Record<string, unknown>;

  const tipo = bruto.tipo;
  if (typeof tipo !== "string" || !ehMembro(TIPOS_ALERTA, tipo)) {
    return erro("tipo", `tipo de alerta desconhecido (use um de: ${TIPOS_ALERTA.join(", ")})`);
  }
  const tipoAlerta = tipo as TipoAlertaIndicador;

  let simbolo: string | null = null;
  if (bruto.simbolo !== undefined && bruto.simbolo !== null) {
    simbolo = normalizarSimbolo(bruto.simbolo);
    if (!simbolo) return erro("simbolo", "símbolo inválido");
  } else if (exigirSimbolo) {
    return erro("simbolo", "símbolo é obrigatório");
  }

  const normalizado: AlertaIndicador = { tipo: tipoAlerta };
  if (simbolo) normalizado.simbolo = simbolo;
  if (typeof bruto.id === "string" && bruto.id.trim()) normalizado.id = bruto.id.trim();

  // indicador canônico
  const indicadorPadrao = INDICADOR_PADRAO[tipoAlerta];
  if (indicadorPadrao) {
    const informado = bruto.indicador;
    if (informado !== undefined && informado !== null) {
      if (typeof informado !== "string" || informado.trim().toLowerCase() !== indicadorPadrao) {
        return erro("indicador", `indicador desconhecido para ${tipoAlerta} (esperado "${indicadorPadrao}")`);
      }
    }
    normalizado.indicador = indicadorPadrao;
  } else if (bruto.indicador !== undefined && bruto.indicador !== null) {
    if (typeof bruto.indicador !== "string" || !bruto.indicador.trim()) {
      return erro("indicador", "indicador deve ser texto");
    }
    normalizado.indicador = bruto.indicador.trim().toLowerCase();
  }

  // nível
  const exigeNivel =
    tipoAlerta === "rsi_nivel" || tipoAlerta === "rsi_cruzamento" || tipoAlerta === "adx_nivel" || tipoAlerta === "atr_nivel";
  if (exigeNivel) {
    if (bruto.nivel === undefined || bruto.nivel === null) {
      return erro("nivel", "nível é obrigatório");
    }
    if (!ehNumero(bruto.nivel)) {
      return erro("nivel", "nível deve ser um número finito");
    }
    normalizado.nivel = bruto.nivel;
  } else if (bruto.nivel !== undefined && bruto.nivel !== null) {
    if (!ehNumero(bruto.nivel)) return erro("nivel", "nível deve ser um número finito");
    normalizado.nivel = bruto.nivel;
  }

  // direção
  const direcao = bruto.direcao;
  if (direcao !== undefined && direcao !== null) {
    if (direcao !== "acima" && direcao !== "abaixo") {
      return erro("direcao", "direção deve ser 'acima' ou 'abaixo'");
    }
    if ((tipoAlerta === "adx_nivel" || tipoAlerta === "atr_nivel") && direcao !== "acima") {
      return erro("direcao", `${tipoAlerta} só suporta direção 'acima'`);
    }
    normalizado.direcao = direcao;
  } else if (tipoAlerta !== "composta") {
    if (tipoAlerta === "adx_nivel" || tipoAlerta === "atr_nivel") {
      normalizado.direcao = "acima";
    } else {
      return erro("direcao", "direção é obrigatória ('acima' ou 'abaixo')");
    }
  }

  // campos específicos
  if (tipoAlerta === "cruzamento_medias") {
    const rapida = bruto.mediaRapida;
    const lenta = bruto.mediaLenta;
    if (typeof rapida !== "string" || !PADRAO_MEDIA.test(rapida.trim())) {
      return erro("mediaRapida", `média rápida inválida (use ${FAMILIAS_MEDIA.join("/")} + período)`);
    }
    if (typeof lenta !== "string" || !PADRAO_MEDIA.test(lenta.trim())) {
      return erro("mediaLenta", `média lenta inválida (use ${FAMILIAS_MEDIA.join("/")} + período)`);
    }
    normalizado.mediaRapida = rapida.trim().toLowerCase();
    normalizado.mediaLenta = lenta.trim().toLowerCase();
  }

  if (tipoAlerta === "preco_linha") {
    const linha = bruto.linha;
    if (typeof linha !== "string" || !linha.trim()) {
      return erro("linha", "linha é obrigatória");
    }
    normalizado.linha = linha.trim();
  }

  if (tipoAlerta === "composta") {
    const operador = bruto.operador;
    if (operador !== "E" && operador !== "OU") {
      return erro("operador", "operador deve ser 'E' ou 'OU'");
    }
    const condicoes = bruto.condicoes;
    if (!Array.isArray(condicoes) || condicoes.length === 0) {
      return erro("condicoes", "condição composta exige ao menos uma condição");
    }
    const normalizadas: AlertaIndicador[] = [];
    for (const condicao of condicoes) {
      const resultado = normalizarCondicaoInterna(condicao, false);
      if (!resultado.ok) return resultado;
      normalizadas.push(resultado.valor);
    }
    normalizado.operador = operador;
    normalizado.condicoes = normalizadas;
  }

  return { ok: true, valor: normalizado };
}

/**
 * Valida e normaliza um alerta de indicador.
 * Devolve `{ ok: true, valor }` ou `{ ok: false, erro }` com mensagem
 * explícita sobre o campo problemático.
 */
export function normalizarAlerta(entrada: unknown): ResultadoNormalizacao {
  return normalizarCondicaoInterna(entrada, true);
}

/* ------------------------------------------------------------------ */
/* histórico                                                           */
/* ------------------------------------------------------------------ */

/** Normaliza uma lista de disparos em registros de histórico. */
export function criarHistorico(disparos: DisparoAlerta[]): RegistroHistorico[] {
  if (!Array.isArray(disparos)) return [];
  return disparos.map((disparo) => ({
    timestamp: ehNumero(disparo.timestamp) ? disparo.timestamp : Date.now(),
    alerta: disparo.alertaId || disparo.descricao || disparo.tipo,
    valor: ehNumero(disparo.valor) ? disparo.valor : 0,
    simbolo: disparo.simbolo || "",
  }));
}
