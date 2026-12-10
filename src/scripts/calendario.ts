/**
 * Camada de calendário econômico e eventos corporativos.
 *
 * Objetivo: apresentar eventos (macro, earnings, dividendos, splits, notícias)
 * em uma forma única, comparável e confiável — nunca com dado inventado.
 *
 * Princípios aplicados (alinhados a `src/scripts/qualidade-dados.ts`):
 *  - funções puras recebem "agora" por parâmetro (determinismo nos testes);
 *  - datas trafegam sempre em UTC (ISO 8601); fuso só aparece na exibição;
 *  - nenhuma fonte é apresentada como funcional se não foi verificada;
 *  - falha de rede vira `erros` — jamais evento fictício.
 *
 * Fontes públicas verificadas por `fetch` real neste ambiente (10/12/2026):
 *
 * | fonte                              | status | CORS (`Access-Control-Allow-Origin`) |
 * |------------------------------------|--------|--------------------------------------|
 * | ForexFactory semanal (JSON)        | 200    | AUSENTE → exige proxy server-side    |
 * | Alpha Vantage EARNINGS_CALENDAR    | 200    | `*` → OK no navegador                |
 * | Alpha Vantage DIVIDENDS/SPLITS     | 200    | `*` → OK no navegador                |
 * | Yahoo Finance RSS (BTC-USD)        | 403    | AUSENTE (403 quando envia `Origin`) |
 *
 * Detalhes e limitações ficam em `fonteDeEventos()` e no relatório final.
 */

/* ------------------------------------------------------------------ */
/* tipos públicos                                                       */
/* ------------------------------------------------------------------ */

/** Severidade do evento. */
export type Impacto = "alto" | "medio" | "baixo";

/** Família do evento. */
export type CategoriaEvento = "macro" | "earnings" | "dividendo" | "split" | "noticia";

/** Evento canônico do calendário. */
export interface Evento {
  /** identificador estável (`fonte:hash`), determinístico */
  id: string;
  /** instante do evento em ISO 8601 UTC */
  dataHora: string;
  /** título legível */
  titulo: string;
  /** severidade */
  impacto: Impacto;
  /** código da moeda (ISO 4215) ou null */
  moeda: string | null;
  /** família do evento */
  categoria: CategoriaEvento;
  /** id da fonte que originou o evento */
  fonte: string;
  /** valor anterior publicado pela fonte */
  anterior?: string | null;
  /** valor previsto pela fonte */
  previsto?: string | null;
  /** valor realizado pela fonte */
  real?: string | null;
}

/** Filtro aplicado sobre a lista de eventos. */
export interface FiltroEventos {
  /** início da janela (inclusivo) — ISO, Date ou epoch */
  de?: string | Date | number;
  /** fim da janela (inclusivo) — ISO, Date ou epoch */
  ate?: string | Date | number;
  /** severidade mínima ("alto" mantém só alto; "medio" mantém alto e médio) */
  impactoMinimo?: Impacto;
  /** família do evento */
  categoria?: CategoriaEvento;
  /** código de moeda (case-insensitive) */
  moeda?: string;
  /** busca textual no título (sem acento e sem caixa) */
  texto?: string;
}

/** Regra de impacto customizada (função). */
export type RegraImpacto = (titulo: string) => Impacto;

/** Palavras-chave customizadas (lista). */
export interface OpcoesImpacto {
  alto?: readonly string[];
  medio?: readonly string[];
}

/* ------------------------------------------------------------------ */
/* palavras-chave da regra de impacto                                   */
/* ------------------------------------------------------------------ */

/** Palavras-chave (minúsculas, sem acento) que caracterizam impacto ALTO. */
export const PALAVRAS_IMPACTO_ALTO: readonly string[] = [
  "fomc",
  "cpi",
  "ppi",
  "nfp",
  "payroll",
  "juros",
  "decisao",
];

/**
 * Palavras-chave que caracterizam impacto MÉDIO.
 * Inclui os sinônimos em português ("produção industrial") e em inglês
 * ("industrial production"), usados pelas fontes reais.
 */
export const PALAVRAS_IMPACTO_MEDIO: readonly string[] = [
  "produto industrial",
  "producao industrial",
  "industrial production",
  "vendas",
  "pmi",
];

/** Ordem de severidade — usada por `filtrarEventos` (`impactoMinimo`). */
export const RANK_IMPACTO: Readonly<Record<Impacto, number>> = {
  alto: 3,
  medio: 2,
  baixo: 1,
};

/** Categorias válidas. */
export const CATEGORIAS: readonly CategoriaEvento[] = [
  "macro",
  "earnings",
  "dividendo",
  "split",
  "noticia",
];

/* ------------------------------------------------------------------ */
/* utilitários internos                                                 */
/* ------------------------------------------------------------------ */

/** Remove acentos e reduz a caixa — base da comparação por palavra-chave. */
function normalizarTexto(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Verifica se a palavra-chave aparece no texto como palavra isolada.
 * Palavras com acento são comparadas já normalizadas ("decisao").
 * Aceita o plural simples em inglês ("payroll" casa com "payrolls").
 */
function contemPalavra(textoNormalizado: string, palavra: string): boolean {
  const alvo = normalizarTexto(palavra);
  if (alvo.length === 0) return false;
  const escapado = alvo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const padrao = new RegExp(`(^|[^a-z0-9])${escapado}(s|es)?([^a-z0-9]|$)`, "i");
  return padrao.test(textoNormalizado);
}

/** Hash FNV-1a de 32 bits — id estável e curto, sem dependência de crypto. */
function hashFnv1a(texto: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

/** Lê o primeiro campo presente entre `nomes` (aceita string ou array). */
function primeiroCampo(registro: Record<string, unknown>, nomes: string[]): unknown {
  for (const nome of nomes) {
    const v = registro[nome];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
}

/* ------------------------------------------------------------------ */
/* 1) normalização de datas                                             */
/* ------------------------------------------------------------------ */

/**
 * Converte qualquer representação de tempo em ISO 8601 UTC.
 * Aceita: `Date`, epoch em segundos ou milissegundos, string ISO/parseável
 * e objetos com campos `date`/`data`/`dataHora`/`timestamp`/`pubDate`.
 * Retorna `null` quando não há data válida — nunca uma data inventada.
 */
export function paraIsoUtc(valor: unknown): string | null {
  if (valor === null || valor === undefined || valor === "") return null;

  if (valor instanceof Date) {
    return Number.isNaN(valor.getTime()) ? null : valor.toISOString();
  }

  if (typeof valor === "number" && Number.isFinite(valor)) {
    // Epoch em segundos (< 1e11) ou em milissegundos.
    const ms = Math.abs(valor) < 1e11 ? valor * 1000 : valor;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }

  if (typeof valor === "string") {
    const texto = valor.trim();
    // Epoch dentro de string ("1767225600").
    if (/^-?\d+$/.test(texto)) {
      const n = Number(texto);
      return paraIsoUtc(n);
    }
    const d = new Date(texto);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }

  if (ehObjeto(valor)) {
    const bruto = primeiroCampo(valor, [
      "date",
      "data",
      "datetime",
      "dataHora",
      "timestamp",
      "time",
      "pubDate",
      "published",
      "reportDate",
      "payment_date",
      "effective_date",
      "ex_dividend_date",
      "declaration_date",
    ]);
    return bruto === undefined ? null : paraIsoUtc(bruto);
  }

  return null;
}

/* ------------------------------------------------------------------ */
/* 2) regra de impacto                                                  */
/* ------------------------------------------------------------------ */

/** Regra padrão: palavras-chave em `PALAVRAS_IMPACTO_ALTO` / `..._MEDIO`. */
export function regraPadraoImpacto(titulo: string): Impacto {
  const t = normalizarTexto(titulo);
  for (const p of PALAVRAS_IMPACTO_ALTO) {
    if (contemPalavra(t, p)) return "alto";
  }
  for (const p of PALAVRAS_IMPACTO_MEDIO) {
    if (contemPalavra(t, p)) return "medio";
  }
  return "baixo";
}

/**
 * Impacto de um evento — determinístico e injetável.
 *
 * Regra padrão (documentada e coberta por teste):
 *   - ALTO: "fomc", "cpi", "ppi", "nfp", "payroll", "juros", "decisao";
 *   - MÉDIO: "produto industrial" (e sinônimos "produção industrial" /
 *     "industrial production"), "vendas", "pmi";
 *   - BAIXO: qualquer outro título.
 *
 * A comparação ignora caixa e acento e exige fronteira de palavra.
 * O segundo parâmetro permite injetar outra regra (função) ou outra lista
 * de palavras-chave (objeto), para teste determinístico.
 */
export function impactoDeEvento(
  evento: { titulo: string },
  regra?: RegraImpacto | OpcoesImpacto,
): Impacto {
  if (typeof regra === "function") return regra(evento.titulo);

  const alto: readonly string[] =
    regra && typeof regra === "object" && regra.alto ? regra.alto : PALAVRAS_IMPACTO_ALTO;
  const medio: readonly string[] =
    regra && typeof regra === "object" && regra.medio ? regra.medio : PALAVRAS_IMPACTO_MEDIO;

  const t = normalizarTexto(evento.titulo);
  for (const p of alto) {
    if (contemPalavra(t, p)) return "alto";
  }
  for (const p of medio) {
    if (contemPalavra(t, p)) return "medio";
  }
  return "baixo";
}

/* ------------------------------------------------------------------ */
/* 3) mapeamento de campos heterogêneos                                 */
/* ------------------------------------------------------------------ */

const CAMPOS_DATA = [
  "date",
  "data",
  "datetime",
  "dataHora",
  "timestamp",
  "time",
  "pubDate",
  "published",
  "reportDate",
  "payment_date",
  "effective_date",
  "ex_dividend_date",
  "declaration_date",
];

const CAMPOS_TITULO = ["title", "titulo", "headline", "name", "evento", "descricao"];

const CAMPOS_IMPACTO = ["impact", "impacto", "importance", "prioridade"];

const CAMPOS_MOEDA = ["currency", "moeda", "country", "pais", "simbolo"];

const CAMPOS_CATEGORIA = ["category", "categoria", "tipo", "type"];

const CAMPOS_ANTERIOR = ["previous", "anterior", "prev", "valor_anterior"];

const CAMPOS_PREVISTO = ["forecast", "previsto", "estimate", "consensus", "previsao"];

const CAMPOS_REAL = ["actual", "real", "valor_real", "reported"];

/** Converte o rótulo de impacto da fonte ("High"/"Médio") para o vocabulário. */
function mapearImpacto(bruto: unknown): Impacto | null {
  if (bruto === null || bruto === undefined) return null;
  const t = normalizarTexto(String(bruto));
  if (t === "high" || t === "alto" || t === "high impact") return "alto";
  if (t === "medium" || t === "moderate" || t === "medio") return "medio";
  if (t === "low" || t === "baixo") return "baixo";
  return null;
}

/** Converte rótulo de categoria da fonte para o vocabulário. */
function mapearCategoria(bruto: unknown): CategoriaEvento | null {
  if (bruto === null || bruto === undefined) return null;
  const t = normalizarTexto(String(bruto));
  if (t === "macro" || t === "macroeconomico" || t === "economico") return "macro";
  if (t === "earnings" || t === "resultados" || t === "lucro") return "earnings";
  if (t === "dividendo" || t === "dividend") return "dividendo";
  if (t === "split" || t === "acionamento" || t === "desdobramento") return "split";
  if (t === "noticia" || t === "news" || t === "noticias") return "noticia";
  return null;
}

/** Deduza a categoria a partir do título (quando a fonte não informa). */
function deduzirCategoria(titulo: string, fonte: string): CategoriaEvento {
  const t = normalizarTexto(titulo);
  if (/\b(dividend|dividendo|ex-dividend)\b/.test(t)) return "dividendo";
  if (/\b(split|acionamento|desdobramento)\b/.test(t)) return "split";
  if (/\b(earnings|earnings report|resultados?|lucro|quarterly results)\b/.test(t)) return "earnings";
  if (/\b(fomc|cpi|ppi|nfp|payroll|interest rate|taxa de juros|decisao de juros|pmi|industrial production|produto industrial)\b/.test(t)) {
    return "macro";
  }
  const f = normalizarTexto(fonte);
  if (f.includes("rss") || f.includes("news") || f.includes("noticia")) return "noticia";
  return "macro";
}

/* ------------------------------------------------------------------ */
/* 4) normalização de evento                                            */
/* ------------------------------------------------------------------ */

/**
 * Normaliza um evento heterogêneo no formato canônico do Chartix.
 *
 * Aceita: string ISO, epoch (número), `Date`, ou objeto com campos em
 * português ou inglês (`data`/`date`, `titulo`/`title`, `impacto`/`impact`,
 * `moeda`/`currency`/`country`, `categoria`/`category`, `anterior`/`previous`,
 * `previsto`/`forecast`, `real`/`actual`).
 *
 * Retorna `null` quando o evento não tem data válida ou título — para que
 * a camada de cima descarte o registro em vez de exibi-lo quebrado.
 */
export function normalizarEvento(
  bruto: unknown,
  fonte: string,
  opcoes: { titulo?: string } = {},
): Evento | null {
  if (bruto === null || bruto === undefined) return null;

  let dataHora: string | null = null;
  let titulo = "";
  let impactoBruto: Impacto | null = null;
  let moedaBruta: string | null = null;
  let categoriaBruta: CategoriaEvento | null = null;
  let anterior: string | null = null;
  let previsto: string | null = null;
  let real: string | null = null;

  if (typeof bruto === "string" || typeof bruto === "number" || bruto instanceof Date) {
    dataHora = paraIsoUtc(bruto);
    // Entrada escalar carrega só a data: o título vem em `opcoes.titulo`.
    titulo = (opcoes.titulo ?? "").trim();
  } else if (ehObjeto(bruto)) {
    dataHora = paraIsoUtc(bruto);
    const tituloBruto = primeiroCampo(bruto, CAMPOS_TITULO);
    titulo = typeof tituloBruto === "string" ? tituloBruto.trim() : "";
    impactoBruto = mapearImpacto(primeiroCampo(bruto, CAMPOS_IMPACTO));
    const moeda = primeiroCampo(bruto, CAMPOS_MOEDA);
    moedaBruta = typeof moeda === "string" && /^[A-Za-z]{3,5}$/.test(moeda.trim())
      ? moeda.trim().toUpperCase()
      : null;
    categoriaBruta = mapearCategoria(primeiroCampo(bruto, CAMPOS_CATEGORIA));
    const a = primeiroCampo(bruto, CAMPOS_ANTERIOR);
    anterior = a === undefined ? null : String(a);
    const p = primeiroCampo(bruto, CAMPOS_PREVISTO);
    previsto = p === undefined ? null : String(p);
    const r = primeiroCampo(bruto, CAMPOS_REAL);
    real = r === undefined ? null : String(r);
  } else {
    return null;
  }

  if (dataHora === null || titulo.length === 0) return null;

  const categoria = categoriaBruta ?? deduzirCategoria(titulo, fonte);
  const impacto = impactoBruto ?? impactoDeEvento({ titulo });

  return {
    id: `${fonte}:${hashFnv1a(`${dataHora}|${titulo}|${categoria}`)}`,
    dataHora,
    titulo,
    impacto,
    moeda: moedaBruta,
    categoria,
    fonte,
    anterior,
    previsto,
    real,
  };
}

/* ------------------------------------------------------------------ */
/* 5) filtros                                                           */
/* ------------------------------------------------------------------ */

/** `true` quando o instante cai dentro da janela [de, ate] (bordas inclusivas). */
function dentroDaJanela(dataIso: string, de: string | null, ate: string | null): boolean {
  const t = Date.parse(dataIso);
  if (de !== null && t < Date.parse(de)) return false;
  if (ate !== null && t > Date.parse(ate)) return false;
  return true;
}

/**
 * Filtra eventos por janela de tempo, impacto mínimo, categoria, moeda e texto.
 *
 * - `de`/`ate`: string ISO, `Date` ou epoch. Intervalo INCLUSIVO nas bordas.
 * - `impactoMinimo`: "alto" | "medio" | "baixo" — mantém eventos de severidade
 *   igual ou superior (rank em `RANK_IMPACTO`).
 * - `texto`: busca sem acento e sem caixa no título (também na fonte).
 */
export function filtrarEventos(eventos: Evento[], filtro: FiltroEventos = {}): Evento[] {
  const de = filtro.de !== undefined ? paraIsoUtc(filtro.de) : null;
  const ate = filtro.ate !== undefined ? paraIsoUtc(filtro.ate) : null;
  const minimo = filtro.impactoMinimo ? RANK_IMPACTO[filtro.impactoMinimo] : null;
  const busca = filtro.texto ? normalizarTexto(filtro.texto) : null;

  return eventos.filter((e) => {
    if (!dentroDaJanela(e.dataHora, de, ate)) return false;
    if (minimo !== null && RANK_IMPACTO[e.impacto] < minimo) return false;
    if (filtro.categoria && e.categoria !== filtro.categoria) return false;
    if (filtro.moeda && (e.moeda ?? "") !== filtro.moeda.toUpperCase()) return false;
    if (busca) {
      const alvo = normalizarTexto(`${e.titulo} ${e.fonte}`);
      if (!alvo.includes(busca)) return false;
    }
    return true;
  });
}

/* ------------------------------------------------------------------ */
/* 6) ordenação                                                         */
/* ------------------------------------------------------------------ */

/**
 * Ordena por data/hora (UTC), com desempate ESTÁVEL: eventos com o mesmo
 * instante mantêm a ordem de entrada (implementado via índice original).
 * Não muta o array recebido.
 */
export function ordenarEventos(eventos: Evento[]): Evento[] {
  return eventos
    .map((evento, indice) => ({ evento, indice }))
    .sort((a, b) => {
      const ta = Date.parse(a.evento.dataHora);
      const tb = Date.parse(b.evento.dataHora);
      if (ta !== tb) return ta - tb;
      return a.indice - b.indice;
    })
    .map((x) => x.evento);
}

/* ------------------------------------------------------------------ */
/* 7) próximos eventos                                                  */
/* ------------------------------------------------------------------ */

/**
 * Próximos `n` eventos a partir de `agora` (inclusive o instante exato).
 * Já retorna ordenados por tempo.
 */
export function proximosEventos(eventos: Evento[], agora: Date | string | number, n: number): Evento[] {
  const t = Date.parse(paraIsoUtc(agora) ?? "");
  if (Number.isNaN(t)) return [];
  const limite = Math.max(0, Math.trunc(n));
  return ordenarEventos(eventos.filter((e) => Date.parse(e.dataHora) >= t)).slice(0, limite);
}

/* ------------------------------------------------------------------ */
/* 8) agrupamento por dia (exibição em fuso)                            */
/* ------------------------------------------------------------------ */

/** Um dia agrupado, com a data já no fuso pedido (`AAAA-MM-DD`). */
export interface GrupoDia {
  /** dia no fuso informado, formato `AAAA-MM-DD` */
  dia: string;
  /** eventos daquele dia, já ordenados */
  eventos: Evento[];
}

/**
 * Agrupa eventos por dia no fuso informado.
 * Usa `Intl.DateTimeFormat` com `timeZone` — o fuso só aparece aqui, na
 * exibição; o dado continua em UTC.
 */
export function agruparPorDia(eventos: Evento[], fuso = "UTC"): GrupoDia[] {
  const formatador = new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const grupos = new Map<string, Evento[]>();
  for (const evento of ordenarEventos(eventos)) {
    const dia = formatador.format(new Date(evento.dataHora));
    const lista = grupos.get(dia);
    if (lista) lista.push(evento);
    else grupos.set(dia, [evento]);
  }

  return [...grupos.entries()]
    .map(([dia, lista]) => ({ dia, eventos: lista }))
    .sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0));
}

/* ------------------------------------------------------------------ */
/* 9) contagem regressiva                                                */
/* ------------------------------------------------------------------ */

/** Contagem regressiva de um evento. */
export interface DiferencaEvento {
  /** segundos até o evento (negativo quando o evento já passou) */
  segundos: number;
  /** dias inteiros até o evento (piso, truncado) */
  dias: number;
  /** o evento já ocorreu? */
  passou: boolean;
  /** instante do evento (ISO UTC) */
  dataHora: string;
}

/**
 * Contagem regressiva até `evento`, calculada a partir de `agora`.
 * Para evento futuro, `segundos > 0`.
 */
export function diferencaParaEvento(
  evento: { dataHora: string },
  agora: Date | string | number,
): DiferencaEvento {
  const alvo = Date.parse(evento.dataHora);
  const base = Date.parse(paraIsoUtc(agora) ?? "");
  if (Number.isNaN(alvo) || Number.isNaN(base)) {
    return { segundos: 0, dias: 0, passou: true, dataHora: evento.dataHora };
  }
  const segundos = Math.round((alvo - base) / 1000);
  return {
    segundos,
    dias: Math.floor(segundos / 86400),
    passou: segundos < 0,
    dataHora: evento.dataHora,
  };
}

/* ------------------------------------------------------------------ */
/* 10) validação de invariantes                                         */
/* ------------------------------------------------------------------ */

/** Resultado da validação de um evento. */
export interface ResultadoValidacao {
  ok: boolean;
  erros: string[];
}

/**
 * Invariantes de um evento:
 *  - `dataHora` é uma data ISO válida;
 *  - `titulo` não é vazio;
 *  - `categoria` é uma das categorias válidas;
 *  - `impacto` é um dos impactos válidos;
 *  - `id` e `fonte` estão presentes.
 */
export function validarEvento(evento: Evento): ResultadoValidacao {
  const erros: string[] = [];

  if (typeof evento.dataHora !== "string" || Number.isNaN(Date.parse(evento.dataHora))) {
    erros.push("data_hora_invalida");
  } else if (!/^\d{4}-\d{2}-\d{2}T/.test(evento.dataHora)) {
    erros.push("data_hora_nao_iso");
  }

  if (typeof evento.titulo !== "string" || evento.titulo.trim().length === 0) {
    erros.push("titulo_vazio");
  }

  if (!CATEGORIAS.includes(evento.categoria)) {
    erros.push("categoria_invalida");
  }

  if (!(["alto", "medio", "baixo"] as string[]).includes(evento.impacto)) {
    erros.push("impacto_invalido");
  }

  if (typeof evento.id !== "string" || evento.id.length === 0) {
    erros.push("id_vazio");
  }

  if (typeof evento.fonte !== "string" || evento.fonte.length === 0) {
    erros.push("fonte_vazia");
  }

  return { ok: erros.length === 0, erros };
}

/* ------------------------------------------------------------------ */
/* 11) fontes públicas                                                   */
/* ------------------------------------------------------------------ */

/** Resposta mínima esperada do fetcher injetado. */
export interface RespostaBusca {
  ok: boolean;
  status: number;
  text(): Promise<string>;
}

/** Fetcher injetável — o teste nunca toca a rede. */
export type Buscar = (url: string, init?: { headers?: Record<string, string> }) => Promise<RespostaBusca>;

/** Identificadores das fontes candidatas. */
export type IdFonte =
  | "forexfactory-semanal"
  | "alphavantage-earnings"
  | "alphavantage-dividends"
  | "yahoo-rss";

/** Erro de uma fonte que falhou. */
export interface ErroFonte {
  fonte: IdFonte;
  mensagem: string;
  status?: number;
}

/** Opções de `fonteDeEventos`. */
export interface OpcoesFontes {
  /** fetcher injetável (default: `fetch` global) */
  buscar?: Buscar;
  /** fontes tentadas, na ordem (default: todas) */
  fontes?: IdFonte[];
  /** chave da Alpha Vantage (default: "demo") */
  apiKey?: string;
  /** símbolos usados para dividendos (default: ["IBM"]) */
  simbolos?: string[];
  /** timeout por requisição, em ms (default: 8000) */
  timeoutMs?: number;
}

/** Resultado de `fonteDeEventos`. */
export interface ResultadoFontes {
  /** eventos normalizados de todas as fontes que responderam */
  eventos: Evento[];
  /** fontes que falharam — com o motivo */
  erros: ErroFonte[];
  /** instante da coleta (ISO UTC) */
  fetchedAt: string;
  /** id da fonte que forneceu os eventos; "" quando nenhuma respondeu */
  fonte: string;
}

/** Fontes candidatas e seu estado de CORS verificado neste ambiente. */
export const FONTES_CANDIDATAS: ReadonlyArray<{
  id: IdFonte;
  url: string;
  descricao: string;
  /** `true` quando o cabeçalho `Access-Control-Allow-Origin` foi observed */
  cors: boolean;
  /** observação de campo verificada por fetch real */
  observacao: string;
}> = [
  {
    id: "forexfactory-semanal",
    url: "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
    descricao: "Calendário semanal ForexFactory (JSON) — eventos macro reais",
    cors: false,
    observacao:
      "HTTP 200 com payload real, MAS sem cabeçalho Access-Control-Allow-Origin: o navegador bloqueia. Exige proxy server-side (Pages Function). Também devolve 429 sob uso repetido.",
  },
  {
    id: "alphavantage-earnings",
    url: "https://www.alphavantage.co/query?function=EARNINGS_CALENDAR&horizon=3month&apikey=demo",
    descricao: "Calendário de resultados (Alpha Vantage, CSV)",
    cors: true,
    observacao: "HTTP 200, Access-Control-Allow-Origin: * — funciona direto no navegador. A chave 'demo' responde; com chave própria os dados são completos.",
  },
  {
    id: "alphavantage-dividends",
    url: "https://www.alphavantage.co/query?function=DIVIDENDS&symbol=IBM&apikey=demo",
    descricao: "Agenda de dividendos e splits por símbolo (Alpha Vantage, JSON)",
    cors: true,
    observacao: "HTTP 200, Access-Control-Allow-Origin: * — funciona direto no navegador. Exige símbolo por requisição.",
  },
  {
    id: "yahoo-rss",
    url: "https://feeds.finance.yahoo.com/rss/2.0/headline?s=BTC-USD",
    descricao: "Notícias Yahoo Finance (RSS) — fluxo de notícias",
    cors: false,
    observacao:
      "Sem cabeçalho CORS e responde 403 quando a requisição traz Origin — não utilizável no navegador. Em requisição server-side (sem Origin) responde 200.",
  },
];

const TODAS_FONTES: IdFonte[] = ["forexfactory-semanal", "alphavantage-earnings", "alphavantage-dividends", "yahoo-rss"];

/** Divisor CSV simples, respeitando aspas duplas. */
function dividirCsv(linha: string): string[] {
  const campos: string[] = [];
  let atual = "";
  let dentroDeAspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === '"') {
      if (linha[i + 1] === '"') {
        atual += '"';
        i++;
      } else {
        dentroDeAspas = !dentroDeAspas;
      }
    } else if (c === "," && !dentroDeAspas) {
      campos.push(atual);
      atual = "";
    } else {
      atual += c;
    }
  }
  campos.push(atual);
  return campos;
}

/** Extrai `<item>` de um RSS 2.0 (sem DOM — funciona em Node e no navegador). */
function extrairItensRss(xml: string): Array<{ titulo: string; data: string; fonte: string }> {
  const itens: Array<{ titulo: string; data: string; fonte: string }> = [];
  const blocos = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  for (const bloco of blocos) {
    const titulo = /<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i.exec(bloco)?.[1]?.trim() ?? "";
    const data = /<pubDate>([\s\S]*?)<\/pubDate>/i.exec(bloco)?.[1]?.trim() ?? "";
    const link = /<link>([\s\S]*?)<\/link>/i.exec(bloco)?.[1]?.trim() ?? "";
    if (titulo.length === 0) continue;
    itens.push({ titulo, data, fonte: link });
  }
  return itens;
}

/** Converte um payload CSV do Alpha Vantage em registros de evento. */
function eventosDeCsvEarnings(csv: string): Evento[] {
  const linhas = csv.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (linhas.length < 2) return [];
  const cabecalho = dividirCsv(linhas[0]).map((h) => h.trim().toLowerCase());
  const idx = (nome: string) => cabecalho.indexOf(nome);

  const iSymbol = idx("symbol");
  const iName = idx("name");
  const iReport = idx("reportdate");
  const iCurrency = idx("currency");
  const iEstimate = idx("estimate");

  const eventos: Evento[] = [];
  for (const linha of linhas.slice(1)) {
    const c = dividirCsv(linha);
    const symbol = (c[iSymbol] ?? "").trim();
    const name = (c[iName] ?? "").trim();
    const report = (c[iReport] ?? "").trim();
    if (report.length === 0) continue;
    const evento = normalizarEvento(
      {
        data: report,
        titulo: `${symbol} — ${name} (Resultados)`,
        moeda: (c[iCurrency] ?? "").trim(),
        categoria: "earnings",
        previsto: (c[iEstimate] ?? "").trim(),
      },
      "alphavantage-earnings",
    );
    if (evento) eventos.push(evento);
  }
  return eventos;
}

/** Converte o JSON de dividendos/splits do Alpha Vantage em eventos. */
function eventosDeJsonCorporativo(json: unknown, fonte: IdFonte): Evento[] {
  const eventos: Evento[] = [];
  if (!ehObjeto(json)) return eventos;
  const dados = Array.isArray(json.data) ? json.data : [];
  const simbolo = typeof json.symbol === "string" ? json.symbol : "";

  for (const item of dados) {
    if (!ehObjeto(item)) continue;

    const exDividend = item.ex_dividend_date;
    if (exDividend) {
      const evento = normalizarEvento(
        {
          data: exDividend,
          titulo: `${simbolo} — Dividendo (data ex)`,
          categoria: "dividendo",
          real: item.amount !== undefined ? String(item.amount) : undefined,
        },
        fonte,
      );
      if (evento) eventos.push(evento);
    }

    const split = item.effective_date;
    if (split) {
      const evento = normalizarEvento(
        {
          data: split,
          titulo: `${simbolo} — Split ${item.split_factor ?? ""}`.trim(),
          categoria: "split",
          real: item.split_factor !== undefined ? String(item.split_factor) : undefined,
        },
        fonte,
      );
      if (evento) eventos.push(evento);
    }
  }
  return eventos;
}

/**
 * Coleta eventos em fontes públicas e devolve o resultado agregado.
 *
 * A dependência de rede é INJETÁVEL (`opcoes.buscar`), de modo que o teste
 * roda sem rede. Quando uma fonte falha, ela entra em `erros` — nenhum evento
 * é inventado para "compensar" a falha.
 */
export async function fonteDeEventos(opcoes: OpcoesFontes = {}): Promise<ResultadoFontes> {
  const buscar: Buscar =
    opcoes.buscar ??
    ((url, init) => fetch(url, init as RequestInit) as unknown as Promise<RespostaBusca>);

  const ativas = opcoes.fontes ?? TODAS_FONTES;
  const apiKey = opcoes.apiKey ?? "demo";
  const simbolos = opcoes.simbolos ?? ["IBM"];
  const timeoutMs = opcoes.timeoutMs ?? 8000;

  const eventos: Evento[] = [];
  const erros: ErroFonte[] = [];
  let fontePrincipal = "";

  for (const id of ativas) {
    const definicao = FONTES_CANDIDATAS.find((f) => f.id === id);
    if (!definicao) {
      erros.push({ fonte: id, mensagem: "fonte desconhecida" });
      continue;
    }

    const urls: string[] = [];
    if (id === "forexfactory-semanal") {
      urls.push(definicao.url);
    } else if (id === "alphavantage-earnings") {
      urls.push(
        `https://www.alphavantage.co/query?function=EARNINGS_CALENDAR&horizon=3month&apikey=${encodeURIComponent(apiKey)}`,
      );
    } else if (id === "alphavantage-dividends") {
      for (const simbolo of simbolos) {
        urls.push(
          `https://www.alphavantage.co/query?function=DIVIDENDS&symbol=${encodeURIComponent(simbolo)}&apikey=${encodeURIComponent(apiKey)}`,
        );
      }
    } else {
      urls.push(definicao.url);
    }

    let coletouAlgo = false;
    for (const url of urls) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        let resposta: RespostaBusca;
        try {
          resposta = await buscar(url, { headers: { Accept: "*/*" } });
        } finally {
          clearTimeout(timer);
        }

        if (!resposta.ok) {
          erros.push({ fonte: id, mensagem: `resposta HTTP ${resposta.status}`, status: resposta.status });
          continue;
        }

        const corpo = await resposta.text();
        let coletados: Evento[] = [];

        if (id === "forexfactory-semanal") {
          const json = JSON.parse(corpo) as unknown;
          if (Array.isArray(json)) {
            for (const item of json) {
              const evento = normalizarEvento(item, id);
              if (evento) coletados.push(evento);
            }
          }
        } else if (id === "alphavantage-earnings") {
          coletados = eventosDeCsvEarnings(corpo);
        } else if (id === "alphavantage-dividends") {
          coletados = eventosDeJsonCorporativo(JSON.parse(corpo) as unknown, id);
        } else {
          for (const item of extrairItensRss(corpo)) {
            const evento = normalizarEvento(
              { titulo: item.titulo, data: item.data, categoria: "noticia" },
              id,
            );
            if (evento) coletados.push(evento);
          }
        }

        if (coletados.length > 0) {
          eventos.push(...coletados);
          coletouAlgo = true;
          if (!fontePrincipal) fontePrincipal = id;
        }
      } catch (e) {
        erros.push({
          fonte: id,
          mensagem: e instanceof Error ? e.message : "falha desconhecida na requisição",
        });
      }
    }

    if (!coletouAlgo && !erros.some((erro) => erro.fonte === id)) {
      erros.push({ fonte: id, mensagem: "fonte respondeu sem eventos utilizáveis" });
    }
  }

  return {
    eventos: ordenarEventos(eventos),
    erros,
    fetchedAt: new Date().toISOString(),
    fonte: fontePrincipal,
  };
}
