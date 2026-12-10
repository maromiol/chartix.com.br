/**
 * Árvore de objetos e Janela de dados do Chartix.
 *
 * Módulo PURO: sem DOM, sem canvas, sem rede. Toda a lógica de listagem
 * hierárquica de desenhos (a "Object Tree" do TradingView) e de detecção do
 * objeto sob o cursor (a "Data Window") vive aqui, para poder ser testada em
 * Node puro e reaproveitada por qualquer painel da interface.
 *
 * Convenções:
 *  - `Shape` vem de `draw.ts` (mesmo formato persistido em `serialize()`);
 *  - a chave de persistência dos desenhos é `desenho:<ativo>:<tf>` — o mesmo
 *    formato usado por `motor.ts` (`chaveDesenho`);
 *  - todas as medidas de tempo são timestamps em segundos (epoch) e todos os
 *    preços são números na escala do ativo;
 *  - nenhum retorno contém `NaN`: quando não há dado, o campo é `undefined`
 *    (opcional) ou uma lista vazia;
 *  - rótulos, mensagens e nomes de grupo estão em PT-BR.
 */

import { CATALOGO_FERRAMENTAS, rotuloFerramenta as rotuloDoCatalogo } from "./draw.ts";
import type { Pt, Shape } from "./draw.ts";

/* ---------------- tipos públicos ---------------- */

/**
 * Desenho com escopo opcional (ativo/timeframe em que foi salvo).
 * A persistência real é feita por chave (`desenho:<ativo>:<tf>`); o escopo
 * aqui serve só para agrupar a árvore quando há objetos de vários contextos.
 */
export interface ObjetoComEscopo extends Shape {
  /** símbolo do ativo (ex.: `BTCUSDT`) */
  ativo?: string;
  /** timeframe (ex.: `1h`) */
  timeframe?: string;
}

/** Escopo (ativo/timeframe) usado para montar a chave de persistência. */
export interface Escopo {
  ativo?: string;
  timeframe?: string;
}

/** Item folha da árvore de objetos. */
export interface ItemArvore {
  /** id do desenho (único dentro do escopo) */
  id: number;
  /** identificador da ferramenta (`trend`, `channel`, ...) */
  tool: string;
  /** rótulo PT-BR legível do objeto */
  rotulo: string;
  /** `false` quando o desenho está oculto (`hidden`) */
  visivel: boolean;
  /** `true` quando o desenho está travado (`locked`) */
  bloqueado: boolean;
  /** quantidade de pontos do desenho */
  pontos: number;
  /** preço médio dos pontos (undefined quando não há ponto válido) */
  precoMedio?: number;
  /** tempo médio dos pontos em epoch (undefined quando não há ponto válido) */
  tempoMedio?: number;
  /** texto livre do desenho (ferramenta `text`) */
  texto?: string;
}

/** Grupo da árvore (por escopo e por grupo de ferramenta). */
export interface GrupoArvore {
  /** nome PT-BR do grupo de ferramentas (ex.: `Linhas e canais`) */
  grupo: string;
  /** `ATIVO · TF` — vazio quando não há escopo conhecido */
  escopo: string;
  /** chave de persistência `desenho:<ativo>:<tf>` — vazio sem escopo */
  chave: string;
  /** itens do grupo, ordenados por `id` crescente */
  itens: ItemArvore[];
}

/** Filtros combináveis da árvore (todos opcionais). */
export interface FiltroObjetos {
  /** quando definido, mantém só visíveis (`true`) ou só ocultos (`false`) */
  visivel?: boolean;
  /** quando definido, mantém só bloqueados (`true`) ou só livres (`false`) */
  bloqueado?: boolean;
  /** mantém só objetos de uma ferramenta (ex.: `trend`) */
  tipo?: string;
  /** busca textual no rótulo, na ferramenta, no texto livre ou no id */
  texto?: string;
}

/** Grupo de objetos por nível de preço (visão "por preço" do TradingView). */
export interface GrupoPreco {
  /** preço representativo do nível (preço médio do primeiro objeto do grupo) */
  nivel: number;
  /** ids dos objetos do nível, na ordem original */
  ids: number[];
  /** quantidade de objetos no nível */
  quantidade: number;
}

/** Item da janela de dados (objeto alcançado pelo cursor). */
export interface ItemJanelaDados {
  id: number;
  tool: string;
  rotulo: string;
  /** distância vertical (preço) do cursor até o objeto */
  distPreco: number;
  /** distância horizontal (tempo) do cursor até o objeto */
  distTempo: number;
  /** preço do objeto na horizontal do cursor (quando aplicável) */
  precoNaHorizontal: number;
}

/** Opções da janela de dados. */
export interface OpcoesJanela {
  /** tolerância vertical; por padrão 0,2% do preço do cursor */
  toleranciaPreco?: number;
  /** tolerância horizontal (epoch); por padrão 0 */
  toleranciaTempo?: number;
  /** inclui objetos ocultos (por padrão `false`) */
  incluirOcultos?: boolean;
}

/** Estatísticas agregadas dos desenhos. */
export interface EstatisticasObjetos {
  /** quantidade total de desenhos */
  total: number;
  /** quantidade de pontos somados de todos os desenhos */
  totalPontos: number;
  /** contagem por ferramenta */
  porTipo: Record<string, number>;
  /** desenhos visíveis */
  visiveis: number;
  /** desenhos ocultos */
  ocultos: number;
  /** desenhos travados */
  bloqueados: number;
  /** menor preço coberto (undefined sem dados) */
  precoMin?: number;
  /** maior preço coberto (undefined sem dados) */
  precoMax?: number;
  /** amplitude da faixa de preço coberta (undefined sem dados) */
  amplitudePreco?: number;
  /** soma das amplitudes de preço de cada desenho */
  areaPreco: number;
  /** menor tempo coberto (undefined sem dados) */
  tempoMin?: number;
  /** maior tempo coberto (undefined sem dados) */
  tempoMax?: number;
  /** amplitude da faixa de tempo coberta (undefined sem dados) */
  amplitudeTempo?: number;
}

/** Um erro de validação de um desenho. */
export interface ErroObjeto {
  /** código estável do erro (ex.: `ponto_invalido`) */
  codigo: string;
  /** mensagem PT-BR */
  mensagem: string;
}

/** Erros encontrados em um desenho, agrupados por objeto. */
export interface ErrosPorObjeto {
  id: number;
  tool: string;
  erros: ErroObjeto[];
}

/* ---------------- constantes internas ---------------- */

/** ordem canônica dos grupos (mesma da barra de ferramentas). */
const ORDEM_GRUPOS = [
  "Cursores",
  "Linhas e canais",
  "Gann e Fibonacci",
  "Padrões",
  "Previsão e medição",
  "Formas geométricas",
  "Anotação",
  "Borracha e modos",
];

/** grupo usado quando a ferramenta não existe no catálogo */
const GRUPO_DESCONHECIDO = "Outros";

/** ferramentas que ocupam uma área (a hit é feita pela caixa envolvente) */
const FERRAMENTAS_AREA = new Set([
  "rect",
  "ellipse",
  "channel",
  "triangle",
  "prange",
  "daterange",
  "vprofile",
  "rotrect",
  "pos",
  "fibchan",
]);

/** ferramentas horizontais (preço fixo, tempo livre) */
const FERRAMENTAS_HORIZONTAIS = new Set(["hline", "hray"]);

/** ferramentas verticais (tempo fixo, preço livre) */
const FERRAMENTAS_VERTICAIS = new Set(["vline"]);

const mapaPontosExigidos = new Map<string, number>(
  CATALOGO_FERRAMENTAS.map((f) => [f.id, f.pontos]),
);

const ordemGrupo = new Map<string, number>(
  ORDEM_GRUPOS.map((nome, i) => [nome, i]),
);

/* ---------------- utilidades internas ---------------- */

function ehNumero(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** lista de pontos de um desenho, sempre como array (protege dado corrompido) */
function listaDePontos(s: { pts?: Pt[] }): Pt[] {
  return Array.isArray(s?.pts) ? s.pts : [];
}

/** pontos com tempo e preço válidos (finite, tempo > 0, preço > 0) */
function pontosValidos(shapes: readonly Shape[]): { t: number; p: number }[] {
  const saida: { t: number; p: number }[] = [];
  for (const s of shapes) {
    for (const pt of s.pts ?? []) {
      if (!pt) continue;
      if (!ehNumero(pt.t) || !ehNumero(pt.p)) continue;
      if (pt.t <= 0 || pt.p <= 0) continue;
      saida.push({ t: pt.t, p: pt.p });
    }
  }
  return saida;
}

/** nome do grupo de ferramentas de um tool (PT-BR) */
function grupoDaFerramenta(tool: string): string {
  const item = CATALOGO_FERRAMENTAS.find((f) => f.id === tool);
  if (!item) return GRUPO_DESCONHECIDO;
  return item.grupo;
}

/** pontos exigidos pela ferramenta (-1 = livre, 0 = sem ponto) */
function pontosExigidos(tool: string): number {
  return mapaPontosExigidos.get(tool) ?? -1;
}

/** chave de persistência `desenho:<ativo>:<tf>` */
export function chaveDePersistencia(escopo?: Escopo): string {
  const ativo = escopo?.ativo?.trim() ?? "";
  const tf = escopo?.timeframe?.trim() ?? "";
  if (!ativo && !tf) return "";
  return `desenho:${ativo}:${tf}`;
}

/** rótulo curto do escopo: `BTCUSDT · 1h` */
function rotuloDoEscopo(escopo?: Escopo): string {
  const ativo = escopo?.ativo?.trim() ?? "";
  const tf = escopo?.timeframe?.trim() ?? "";
  const partes = [ativo, tf].filter((x) => x.length > 0);
  return partes.join(" · ");
}

/** escopo de um desenho: o próprio quando declarado, senão o do contexto */
function escopoDoObjeto(s: Shape, contexto?: Escopo): Escopo {
  const comEscopo = s as ObjetoComEscopo;
  const ativo = comEscopo.ativo ?? contexto?.ativo;
  const tf = comEscopo.timeframe ?? contexto?.timeframe;
  return { ativo, timeframe: tf };
}

/* ================================================================
 * 1) Árvore de objetos
 * ================================================================ */

/**
 * Monta a árvore hierárquica dos desenhos.
 *
 * Agrupamento: primeiro pelo ESCOPO (ativo/timeframe, que define a chave de
 * persistência `desenho:<ativo>:<tf>`) e depois pelo GRUPO de ferramentas
 * (`Linhas e canais`, `Gann e Fibonacci`, ...). Dentro de cada grupo os itens
 * vêm ordenados por `id` crescente (ordem de criação).
 *
 * @param shapes desenhos a listar (não é modificado)
 * @param contexto escopo padrão quando o desenho não declara o seu
 * @returns lista de grupos; `[]` quando não há desenhos
 */
export function arvoreDeObjetos(
  shapes: readonly Shape[],
  contexto?: Escopo,
): GrupoArvore[] {
  if (!Array.isArray(shapes) || shapes.length === 0) return [];

  interface Acumulado {
    escopo: Escopo;
    grupo: string;
    itens: ItemArvore[];
  }

  const mapa = new Map<string, Acumulado>();

  for (const s of shapes) {
    if (!s || typeof s.id !== "number") continue;
    const escopo = escopoDoObjeto(s, contexto);
    const chaveEscopo = chaveDePersistencia(escopo);
    const grupo = grupoDaFerramenta(s.tool);
    const chave = `${chaveEscopo}::${grupo}`;
    let acc = mapa.get(chave);
    if (!acc) {
      acc = { escopo, grupo, itens: [] };
      mapa.set(chave, acc);
    }
    const validos = listaDePontos(s).filter(
      (pt) => pt && ehNumero(pt.t) && ehNumero(pt.p),
    );
    const item: ItemArvore = {
      id: s.id,
      tool: s.tool,
      rotulo: rotuloDeFerramenta(s.tool),
      visivel: !s.hidden,
      bloqueado: Boolean(s.locked),
      pontos: listaDePontos(s).length,
      texto: s.text,
    };
    if (validos.length) {
      let somaP = 0;
      let somaT = 0;
      for (const pt of validos) {
        somaP += pt.p;
        somaT += pt.t;
      }
      item.precoMedio = somaP / validos.length;
      item.tempoMedio = somaT / validos.length;
    }
    acc.itens.push(item);
  }

  const lista = [...mapa.values()];
  for (const g of lista) g.itens.sort((a, b) => a.id - b.id);
  lista.sort((a, b) => {
    const ce = chaveDePersistencia(a.escopo);
    const cd = chaveDePersistencia(b.escopo);
    if (ce !== cd) return ce < cd ? -1 : 1;
    const oa = ordemGrupo.get(a.grupo) ?? 999;
    const ob = ordemGrupo.get(b.grupo) ?? 999;
    if (oa !== ob) return oa - ob;
    return a.grupo < b.grupo ? -1 : a.grupo > b.grupo ? 1 : 0;
  });

  return lista.map((g) => ({
    grupo: g.grupo,
    escopo: rotuloDoEscopo(g.escopo),
    chave: chaveDePersistencia(g.escopo),
    itens: g.itens,
  }));
}

/* ================================================================
 * 2) Rótulo de ferramenta
 * ================================================================ */

/**
 * Rótulo PT-BR de uma ferramenta.
 *
 * Usa o catálogo oficial (`CATALOGO_FERRAMENTAS` de `draw.ts`). Para
 * ferramentas fora do catálogo devolve `Ferramenta desconhecida (<tool>)`;
 * para entrada vazia devolve `Objeto` — nunca uma string vazia.
 */
export function rotuloDeFerramenta(tool: string): string {
  const id = typeof tool === "string" ? tool.trim() : "";
  if (!id) return "Objeto";
  const item = CATALOGO_FERRAMENTAS.find((f) => f.id === id);
  if (item && item.rotulo.trim()) return item.rotulo;
  const base = rotuloDoCatalogo(id);
  if (typeof base === "string" && base.trim()) return base;
  return `Ferramenta desconhecida (${id})`;
}

/* ================================================================
 * 3) Filtros
 * ================================================================ */

/**
 * Aplica filtros combináveis à árvore.
 *
 * Todos os filtros definidos são aplicados em conjunto (AND). Grupos que
 * ficarem sem itens são removidos. A árvore original não é modificada.
 *
 * @param arvore árvore vinda de `arvoreDeObjetos`
 * @param filtro filtros opcionais
 * @returns nova árvore filtrada (mesmo formato da original)
 */
export function filtrarObjetos(
  arvore: readonly GrupoArvore[],
  filtro: FiltroObjetos = {},
): GrupoArvore[] {
  if (!Array.isArray(arvore) || arvore.length === 0) return [];
  const f = filtro ?? {};
  const busca = f.texto?.trim().toLowerCase();

  const saida: GrupoArvore[] = [];
  for (const g of arvore) {
    const itens = (Array.isArray(g.itens) ? g.itens : ([] as ItemArvore[])).filter((it: ItemArvore) => {
      if (f.visivel !== undefined && it.visivel !== f.visivel) return false;
      if (f.bloqueado !== undefined && it.bloqueado !== f.bloqueado) return false;
      if (f.tipo !== undefined && f.tipo !== "" && it.tool !== f.tipo) return false;
      if (busca) {
        const alvo = [
          it.rotulo,
          it.tool,
          it.texto ?? "",
          String(it.id),
        ]
          .join(" ")
          .toLowerCase();
        if (!alvo.includes(busca)) return false;
      }
      return true;
    });
    if (itens.length) {
      saida.push({ grupo: g.grupo, escopo: g.escopo, chave: g.chave, itens });
    }
  }
  return saida;
}

/* ================================================================
 * 4) Reordenação
 * ================================================================ */

/**
 * Move um desenho para outra posição da lista (arrastar na árvore).
 *
 * Os demais desenhos mantêm a ordem relativa; nada é mutado no vetor
 * original (devolve uma cópia).
 *
 * @param shapes lista atual de desenhos
 * @param id id do desenho a mover
 * @param novaPosicao índice de destino (0 = primeiro); valores fora da faixa
 *   são ajustados para a primeira/última posição
 * @returns nova lista com o desenho reposicionado
 */
export function reordenarObjetos<T extends Shape>(
  shapes: readonly T[],
  id: number,
  novaPosicao: number,
): T[] {
  const lista = [...(shapes ?? [])];
  if (lista.length === 0) return lista;
  const de = lista.findIndex((s) => s.id === id);
  if (de < 0) return lista;
  const item = lista.splice(de, 1)[0];
  let destino = Math.trunc(Number.isFinite(novaPosicao) ? novaPosicao : 0);
  if (destino < 0) destino = 0;
  if (destino > lista.length) destino = lista.length;
  lista.splice(destino, 0, item);
  return lista;
}

/* ================================================================
 * 5) Agrupamento por preço
 * ================================================================ */

/**
 * Agrupa os desenhos por nível de preço (visão "por preço").
 *
 * O nível de um desenho é o preço médio dos seus pontos válidos. Dois
 * desenhos entram no mesmo nível quando a diferença entre o preço do
 * candidato e o nível do grupo é menor ou igual a `folgaPercentual` do
 * próprio nível (ex.: 0,1% de 100 = 0,10).
 *
 * @param shapes desenhos a agrupar
 * @param folgaPercentual tolerância em % (0 = preços idênticos)
 * @returns grupos ordenados por nível crescente; `[]` quando não há dados
 */
export function agruparPorPreco(
  shapes: readonly Shape[],
  folgaPercentual: number,
): GrupoPreco[] {
  if (!Array.isArray(shapes) || shapes.length === 0) return [];
  const folga = ehNumero(folgaPercentual) ? Math.abs(folgaPercentual) : 0;

  interface Cand {
    id: number;
    nivel: number;
  }
  const cands: Cand[] = [];
  for (const s of shapes) {
    if (!s || typeof s.id !== "number") continue;
    const validos = listaDePontos(s).filter(
      (pt) => pt && ehNumero(pt.t) && ehNumero(pt.p) && pt.p > 0,
    );
    if (!validos.length) continue;
    let soma = 0;
    for (const pt of validos) soma += pt.p;
    cands.push({ id: s.id, nivel: soma / validos.length });
  }
  if (!cands.length) return [];

  cands.sort((a, b) => a.nivel - b.nivel || a.id - b.id);

  const grupos: GrupoPreco[] = [];
  let atual: GrupoPreco | null = null;
  let ancoragem = 0;
  for (const c of cands) {
    if (!atual) {
      atual = { nivel: c.nivel, ids: [c.id], quantidade: 1 };
      ancoragem = c.nivel;
      grupos.push(atual);
      continue;
    }
    const limite = Math.abs(ancoragem) * (folga / 100);
    if (Math.abs(c.nivel - ancoragem) <= limite + 1e-12) {
      atual.ids.push(c.id);
      atual.quantidade = atual.ids.length;
    } else {
      atual = { nivel: c.nivel, ids: [c.id], quantidade: 1 };
      ancoragem = c.nivel;
      grupos.push(atual);
    }
  }
  return grupos;
}

/* ================================================================
 * 6) Janela de dados
 * ================================================================ */

/** distância de um valor a um intervalo fechado */
function distanciaAIntervalo(v: number, min: number, max: number): number {
  if (v < min) return min - v;
  if (v > max) return v - max;
  return 0;
}

/**
 * Quais objetos o cursor (tempo, preço) alcança — a "Janela de dados".
 *
 * Regras de acerto por ferramenta:
 *  - horizontais (`hline`, `hray`): preço fixo, tempo livre;
 *  - verticais (`vline`): tempo fixo, preço livre;
 *  - áreas (`rect`, `channel`, `prange`, ...): caixa envolvente dos pontos;
 *  - demais (linhas, setas, pincel, ondas): o cursor é comparado com o preço
 *    interpolado do traço na horizontal do cursor.
 *
 * @param shapes desenhos a testar
 * @param ponto posição do cursor `{t, p}` (tempo em epoch, preço)
 * @param opcoes tolerâncias e inclusão de ocultos
 * @returns objetos alcançados, do mais próximo ao mais distante; `[]` se nada
 */
export function janelaDeDados(
  shapes: readonly Shape[],
  ponto: { t: number; p: number },
  opcoes: OpcoesJanela = {},
): ItemJanelaDados[] {
  if (!Array.isArray(shapes) || shapes.length === 0) return [];
  if (!ponto || !ehNumero(ponto.t) || !ehNumero(ponto.p)) return [];
  const o = opcoes ?? {};
  const tolPreco = ehNumero(o.toleranciaPreco)
    ? Math.abs(o.toleranciaPreco)
    : Math.max(Math.abs(ponto.p) * 0.002, 1e-9);
  const tolTempo = ehNumero(o.toleranciaTempo) ? Math.abs(o.toleranciaTempo) : 0;

  const achados: ItemJanelaDados[] = [];

  for (const s of shapes) {
    if (!s || typeof s.id !== "number") continue;
    if (s.hidden && !o.incluirOcultos) continue;
    const pts = listaDePontos(s).filter((pt) => pt && ehNumero(pt.t) && ehNumero(pt.p));
    if (!pts.length) continue;

    let distPreco = Number.POSITIVE_INFINITY;
    let distTempo = Number.POSITIVE_INFINITY;
    let precoNaHorizontal = ponto.p;

    if (FERRAMENTAS_HORIZONTAIS.has(s.tool)) {
      precoNaHorizontal = pts[0].p;
      distPreco = Math.abs(ponto.p - precoNaHorizontal);
      distTempo = 0;
    } else if (FERRAMENTAS_VERTICAIS.has(s.tool)) {
      precoNaHorizontal = ponto.p;
      distPreco = 0;
      distTempo = Math.abs(ponto.t - pts[0].t);
    } else if (FERRAMENTAS_AREA.has(s.tool)) {
      const ts = pts.map((pt) => pt.t);
      const ps = pts.map((pt) => pt.p);
      const tMin = Math.min(...ts);
      const tMax = Math.max(...ts);
      const pMin = Math.min(...ps);
      const pMax = Math.max(...ps);
      precoNaHorizontal = Math.min(Math.max(ponto.p, pMin), pMax);
      distPreco = distanciaAIntervalo(ponto.p, pMin, pMax);
      distTempo = distanciaAIntervalo(ponto.t, tMin, tMax);
    } else if (pts.length === 1) {
      precoNaHorizontal = pts[0].p;
      distPreco = Math.abs(ponto.p - pts[0].p);
      distTempo = Math.abs(ponto.t - pts[0].t);
    } else {
      // traço: projeta o tempo do cursor sobre cada segmento
      let melhorD = Number.POSITIVE_INFINITY;
      let melhorDt = Number.POSITIVE_INFINITY;
      let melhorPreco = ponto.p;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const t0 = a.t;
        const t1 = b.t;
        const p0 = a.p;
        const p1 = b.p;
        // segmento vertical (t0 === t1): o preço de referência é o do ponto
        // e a distância horizontal é a diferença de tempo.
        if (t0 === t1) {
          const dP = Math.abs(ponto.p - p0);
          const dT = Math.abs(ponto.t - t0);
          if (dT < melhorDt || (dT === melhorDt && dP < melhorD)) {
            melhorDt = dT;
            melhorD = dP;
            melhorPreco = p0;
          }
          continue;
        }
        const tMenor = Math.min(t0, t1);
        const tMaior = Math.max(t0, t1);
        if (ponto.t >= tMenor && ponto.t <= tMaior) {
          // cursor dentro do segmento: distância horizontal 0 e preço de
          // referência é a interpolação na vertical do cursor.
          const projP = p0 + ((p1 - p0) * (ponto.t - t0)) / (t1 - t0);
          const dP = Math.abs(ponto.p - projP);
          if (dP < melhorD) {
            melhorD = dP;
            melhorDt = 0;
            melhorPreco = projP;
          }
          continue;
        }
        // fora do segmento: vale o extremo mais próximo.
        const pertoT0 = Math.abs(ponto.t - t0);
        const pertoT1 = Math.abs(ponto.t - t1);
        const projT = pertoT0 <= pertoT1 ? t0 : t1;
        const projP = pertoT0 <= pertoT1 ? p0 : p1;
        const dP = Math.abs(ponto.p - projP);
        const dT = Math.abs(ponto.t - projT);
        if (dT < melhorDt || (dT === melhorDt && dP < melhorD)) {
          melhorDt = dT;
          melhorD = dP;
          melhorPreco = projP;
        }
      }
      distPreco = melhorD;
      distTempo = melhorDt;
      precoNaHorizontal = melhorPreco;
    }

    if (!ehNumero(distPreco) || !ehNumero(distTempo)) continue;
    if (distPreco <= tolPreco + 1e-12 && distTempo <= tolTempo + 1e-12) {
      achados.push({
        id: s.id,
        tool: s.tool,
        rotulo: rotuloDeFerramenta(s.tool),
        distPreco,
        distTempo,
        precoNaHorizontal,
      });
    }
  }

  achados.sort((a, b) => a.distPreco - b.distPreco || a.distTempo - b.distTempo || a.id - b.id);
  return achados;
}

/* ================================================================
 * 7) Estatísticas
 * ================================================================ */

/**
 * Estatísticas agregadas dos desenhos: contagem por tipo, total de pontos e
 * a faixa/área de preço (e tempo) coberta.
 *
 * @param shapes desenhos a medir
 * @returns contagens e faixas; campos de faixa ficam `undefined` sem dados
 */
export function estatisticasDeObjetos(
  shapes: readonly Shape[],
): EstatisticasObjetos {
  const lista = Array.isArray(shapes) ? shapes.filter(Boolean) : [];
  const porTipo: Record<string, number> = {};
  let totalPontos = 0;
  let visiveis = 0;
  let ocultos = 0;
  let bloqueados = 0;
  let areaPreco = 0;

  for (const s of lista) {
    const tool = typeof s.tool === "string" ? s.tool : "desconhecida";
    porTipo[tool] = (porTipo[tool] ?? 0) + 1;
    const n = listaDePontos(s).length;
    totalPontos += n;
    if (s.hidden) ocultos += 1;
    else visiveis += 1;
    if (s.locked) bloqueados += 1;

    const ps = listaDePontos(s)
      .filter((pt) => pt && ehNumero(pt.p) && pt.p > 0)
      .map((pt) => pt.p);
    if (ps.length) areaPreco += Math.max(...ps) - Math.min(...ps);
  }

  const validos = pontosValidos(lista);
  const stats: EstatisticasObjetos = {
    total: lista.length,
    totalPontos,
    porTipo,
    visiveis,
    ocultos,
    bloqueados,
    areaPreco,
  };
  if (validos.length) {
    const ps = validos.map((v) => v.p);
    const ts = validos.map((v) => v.t);
    stats.precoMin = Math.min(...ps);
    stats.precoMax = Math.max(...ps);
    stats.amplitudePreco = stats.precoMax - stats.precoMin;
    stats.tempoMin = Math.min(...ts);
    stats.tempoMax = Math.max(...ts);
    stats.amplitudeTempo = stats.tempoMax - stats.tempoMin;
  }
  return stats;
}

/* ================================================================
 * 8) Validação ao salvar
 * ================================================================ */

/**
 * Valida os desenhos antes de persistir.
 *
 * Detecta: ponto com valor inválido (NaN/Infinity), tempo <= 0, preço <= 0,
 * pontos duplicados, ferramenta desconhecida e ferramenta que exige N pontos
 * mas recebeu menos.
 *
 * @param shapes desenhos a validar
 * @returns lista com um registro por objeto que tem ao menos um erro
 *   (objetos válidos não entram na lista)
 */
export function validarObjetosAoSalvar(
  shapes: readonly Shape[],
): ErrosPorObjeto[] {
  const lista = Array.isArray(shapes) ? shapes.filter(Boolean) : [];
  const saida: ErrosPorObjeto[] = [];

  for (const s of lista) {
    const erros: ErroObjeto[] = [];
    const tool = typeof s.tool === "string" ? s.tool : "";
    const pts = s.pts ?? [];

    if (!pts.length) {
      erros.push({
        codigo: "sem_pontos",
        mensagem: "O objeto não tem nenhum ponto.",
      });
    }

    // valores não finitos
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      if (!pt || !ehNumero(pt.t) || !ehNumero(pt.p)) {
        erros.push({
          codigo: "ponto_invalido",
          mensagem: `Ponto ${i + 1} tem tempo ou preço inválido (NaN/Infinity).`,
        });
        continue;
      }
      if (pt.t <= 0) {
        erros.push({
          codigo: "tempo_invalido",
          mensagem: `Ponto ${i + 1} tem tempo menor ou igual a zero.`,
        });
      }
      if (pt.p <= 0) {
        erros.push({
          codigo: "preco_invalido",
          mensagem: `Ponto ${i + 1} tem preço menor ou igual a zero.`,
        });
      }
    }

    // pontos duplicados
    const vistos = new Set<string>();
    for (const pt of pts) {
      if (!pt || !ehNumero(pt.t) || !ehNumero(pt.p)) continue;
      const k = `${pt.t}|${pt.p}`;
      if (vistos.has(k)) {
        erros.push({
          codigo: "ponto_duplicado",
          mensagem: "Há pontos duplicados (mesmo tempo e mesmo preço).",
        });
        break;
      }
      vistos.add(k);
    }

    // ferramenta desconhecida
    if (!mapaPontosExigidos.has(tool)) {
      erros.push({
        codigo: "ferramenta_desconhecida",
        mensagem: `Ferramenta desconhecida: "${tool || "(vazia)"}".`,
      });
    } else {
      // quantidade de pontos exigida
      const exigidos = pontosExigidos(tool);
      const uteis = pts.filter((pt: Pt) => pt && ehNumero(pt.t) && ehNumero(pt.p)).length;
      if (exigidos > 0 && uteis < exigidos) {
        erros.push({
          codigo: "pontos_insuficientes",
          mensagem: `A ferramenta "${rotuloDeFerramenta(tool)}" exige ${exigidos} ponto(s) e recebeu ${uteis}.`,
        });
      }
    }

    if (erros.length) saida.push({ id: s.id, tool, erros });
  }
  return saida;
}
