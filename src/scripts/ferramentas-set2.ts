/**
 * FRENTE E — catálogo de ferramentas de desenho avançadas (módulo geométrico puro).
 *
 * Este módulo NÃO desenha nada: ele calcula os pontos/linhas de cada
 * ferramenta avançada a partir de âncoras, para que o motor (`draw.ts`) e o
 * `engine.ts` apenas pintem o resultado. Regras:
 *
 *  - sem DOM, sem `window`, sem canvas, sem estado global (funções puras);
 *  - âncoras no formato `{ t: number; p: number }` — `t` em segundos (epoch),
 *    `p` em preço — igual ao tipo `Pt` de `draw.ts`;
 *  - quando a ferramenta só precisa de preço, o parâmetro aceita `number`;
 *  - casos degenerados (pontos coincidentes, divisão por zero) devolvem
 *    `null` ou `[]` — nunca `NaN` silencioso.
 *
 * CONVENÇÃO DE ÂNCORAS (resumida)
 *  - `lequeFibonacci(base, angulo)`: `base` é o pivô por onde saem todas as
 *    semirretas; `angulo` define a direção de referência (a semirreta de
 *    nível 1 passa exatamente por `angulo`).
 *  - `garfoGann(base, angulo, passos)`: `base` é o pivô; `angulo` define a
 *    inclinação 1x1 (preço por segundo); `passos` = quantidade de raios de
 *    cada lado do 1x1 (total 2·passos − 1).
 *  - `caixaGann(base, passo, divisoes)`: `base` é o canto inferior-esquerdo da
 *    caixa (mesma unidade de preço e de tempo — convenção 1x1 do quadrado de
 *    Gann); `passo` é o lado do quadrado; `divisoes` é a grade (padrão 8).
 *  - `eliotOndas(ancoras)`: 6 âncoras = impulso (ondas 1..5, P0..P5);
 *    4 âncoras = correção (ondas A, B, C).
 *  - `padraoXABCD(ancoras)`: 4 âncoras na ordem X, A, B, C; projeta D.
 *  - `forquilhasDeTempo(ancoras, divisoes)`: 2 âncoras (início, fim) delimitam
 *    o intervalo temporal que é dividido.
 *  - `segmentosDePreco` / `canalDeRegressao`: pontos em `{t,p}`; a regressão é
 *    de preço em função do tempo (mínimos quadrados).
 *  - `medidaRiscoRetorno(entrada, stop, alvo)`: preços (números) ou âncoras.
 *
 * Este arquivo é auto-contido (não importa `draw.ts` nem `draw-extras.ts`),
 * para poder ser testado isoladamente em Node.
 */

/* ============================ tipos básicos ============================ */

/** Âncora de desenho: tempo em segundos (epoch) e preço. */
export interface Ancora {
  /** tempo em segundos (epoch) */
  t: number;
  /** preço */
  p: number;
}

/** Trecho entre duas âncoras. */
export interface Linha {
  a: Ancora;
  b: Ancora;
}

/** Linha com o nível/razão que a originou (usada nos rótulos do motor). */
export interface LinhaNivel extends Linha {
  /** fração do nível (0.236, 0.5, ...) ou multiplicador (Gann) */
  nivel: number;
  /** inclinação em preço por segundo */
  inclinacao: number;
  /** rótulo sugerido em PT-BR */
  rotulo: string;
}

/** Preço que pode ser dado como número puro ou como âncora. */
export type Preco = number | Ancora;

/* ============================ utilidades internas ============================ */

/** true quando o número é finito (protege contra NaN/Infinity). */
function finito(x: number): boolean {
  return Number.isFinite(x);
}

/** Extrai o preço de um `number` ou de uma âncora. */
function precoDe(v: Preco): number {
  return typeof v === "number" ? v : v.p;
}

/** Converte um preço em âncora com tempo `t`. */
function ancoraDe(v: Preco, t: number): Ancora {
  return typeof v === "number" ? { t, p: v } : { t: v.t, p: v.p };
}

/* ============================ 1) leque de Fibonacci ============================ */

/** Níveis padrão do leque de Fibonacci (fração do movimento de referência). */
export const NIVEIS_FIB_LEQUE = [0.236, 0.382, 0.5, 0.618, 0.786, 1];

/**
 * Leque de Fibonacci.
 *
 * Fórmula: seja `v = angulo - base` o vetor de referência. Para cada nível
 * `r` a semirreta sai de `base` e termina em
 * `base + (v.t, r · v.p)`, isto é, mantém o alcance temporal de `angulo` e
 * escala o deslocamento de preço pelo nível. A inclinação resultante é
 * `r · (angulo.p − base.p) / (angulo.t − base.t)` (preço por segundo).
 * O nível 1 é exatamente a reta `base → angulo`.
 *
 * Caso degenerado: se `angulo.t === base.t` (sem direção temporal) devolve
 * `[]`; níveis não finitos são ignorados.
 */
export function lequeFibonacci(
  base: Ancora,
  angulo: Ancora,
  niveis: number[] = NIVEIS_FIB_LEQUE,
): LinhaNivel[] {
  const dt = angulo.t - base.t;
  if (!finito(dt) || dt === 0) return [];
  const dp = angulo.p - base.p;
  if (!finito(dp)) return [];
  const out: LinhaNivel[] = [];
  for (const nivel of niveis) {
    if (!finito(nivel)) continue;
    out.push({
      nivel,
      a: { t: base.t, p: base.p },
      b: { t: base.t + dt, p: base.p + nivel * dp },
      inclinacao: (nivel * dp) / dt,
      rotulo: `${(nivel * 100).toFixed(1)}%`,
    });
  }
  return out;
}

/* ============================ 2) garfo (leque) de Gann ============================ */

/**
 * Garfo de Gann.
 *
 * Convenção: `base` é o pivô do leque; `angulo` define a inclinação 1x1
 * (preço por segundo) — `inclinacao1x1 = (angulo.p − base.p)/(angulo.t − base.t)`.
 * `passos` é o número de raios de cada lado do 1x1: os fatores gerados são
 * `1/passos … 1/2, 1, 2 … passos` (total `2·passos − 1`). A semirreta de
 * fator `f` termina em `base + (dt, f · dp)` com `dp = angulo.p − base.p`,
 * alcançando o mesmo tempo de `angulo`.
 *
 * Caso degenerado: `angulo.t === base.t` ou `passos < 1` devolvem `[]`.
 */
export function garfoGann(base: Ancora, angulo: Ancora, passos = 4): LinhaNivel[] {
  const dt = angulo.t - base.t;
  if (!finito(dt) || dt === 0) return [];
  const dp = angulo.p - base.p;
  if (!finito(dp)) return [];
  const n = Math.floor(passos);
  if (!finito(n) || n < 1) return [];

  const fatores: { fator: number; rotulo: string }[] = [];
  for (let k = n; k >= 2; k--) fatores.push({ fator: 1 / k, rotulo: `1x${k}` });
  fatores.push({ fator: 1, rotulo: "1x1" });
  for (let k = 2; k <= n; k++) fatores.push({ fator: k, rotulo: `${k}x1` });

  return fatores.map(({ fator, rotulo }) => ({
    nivel: fator,
    a: { t: base.t, p: base.p },
    b: { t: base.t + dt, p: base.p + fator * dp },
    inclinacao: (fator * dp) / dt,
    rotulo,
  }));
}

/* ============================ 3) caixa (quadrado) de Gann ============================ */

/** Caixa de Gann com cantos, grade de preço e grade de tempo. */
export interface CaixaGann {
  /** canto inferior-esquerdo (âncora) */
  base: Ancora;
  /** lado do quadrado (mesma medida em preço e tempo — convenção 1x1) */
  tamanho: number;
  /** quantidade de divisões por lado */
  divisoes: number;
  /** 4 cantos em ordem: base → direita → cima → esquerda */
  cantos: Ancora[];
  /** linhas horizontais (preço constante) */
  linhasPreco: { p: number; t0: number; t1: number }[];
  /** linhas verticais (tempo constante) */
  linhasTempo: { t: number; p0: number; p1: number }[];
}

/**
 * Caixa (quadrado) de Gann.
 *
 * Convenção 1x1 do quadrado de Gann: uma unidade de preço equivale a uma
 * unidade de tempo, então o quadrado tem o mesmo lado em preço e em tempo.
 * `base` é o canto inferior-esquerdo; `passo` é o lado do quadrado; a grade
 * tem `divisoes` (padrão 8) quadradinhos por lado.
 *
 * Caso degenerado: `passo <= 0` ou `divisoes < 1` devolvem `null`.
 */
export function caixaGann(base: Ancora, passo: number, divisoes = 8): CaixaGann | null {
  if (!finito(passo) || passo <= 0) return null;
  const n = Math.floor(divisoes);
  if (!finito(n) || n < 1) return null;

  const t0 = base.t;
  const p0 = base.p;
  const t1 = base.t + passo;
  const p1 = base.p + passo;

  const linhasPreco: CaixaGann["linhasPreco"] = [];
  const linhasTempo: CaixaGann["linhasTempo"] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const p = p0 + passo * f;
    const t = t0 + passo * f;
    linhasPreco.push({ p, t0, t1 });
    linhasTempo.push({ t, p0, p1 });
  }

  return {
    base: { t: t0, p: p0 },
    tamanho: passo,
    divisoes: n,
    cantos: [
      { t: t0, p: p0 },
      { t: t1, p: p0 },
      { t: t1, p: p1 },
      { t: t0, p: p1 },
    ],
    linhasPreco,
    linhasTempo,
  };
}

/* ============================ 4) ondas de Elliott ============================ */

/** Uma onda (impulso 1..5 ou correção A/B/C). */
export interface OndaElliott {
  /** rótulo da onda: "1".."5" no impulso, "A"/"B"/"C" na correção */
  rotulo: string;
  inicio: Ancora;
  fim: Ancora;
  /** "alta", "baixa" ou "lateral" (início e fim no mesmo preço) */
  direcao: "alta" | "baixa" | "lateral";
  /** variação de preço em módulo (fim.p − inicio.p) */
  amplitude: number;
  /** duração em segundos em módulo */
  duracao: number;
}

/** Resultado da leitura Elliott. */
export interface ResultadoElliott {
  tipo: "impulso" | "correcao";
  /** âncoras recebidas */
  pontos: Ancora[];
  /** ondas lidas em ordem */
  ondas: OndaElliott[];
  /** violações das regras clássicas detectadas (vazio = ok) */
  avisos: string[];
}

/**
 * Leitura de ondas de Elliott.
 *
 * Convenção: com 6 âncoras (P0..P5) lê-se o impulso — as ondas 1..5 são os
 * trechos P0→P1, P1→P2, P2→P3, P3→P4 e P4→P5. Com 4 âncoras lê-se a correção
 * — ondas A (Q0→Q1), B (Q1→Q2) e C (Q2→Q3).
 *
 * Avisos (impulso): a onda 3 não pode ser a mais curta entre 1, 3 e 5; a onda
 * 2 não pode retrair mais de 100% da onda 1; a onda 4 não pode sobrepor o
 * território da onda 1.
 *
 * Caso degenerado: quantidade de âncoras diferente de 6 ou 4, ou todas as
 * âncoras coincidentes, devolvem `null`.
 */
export function eliotOndas(ancoras: Ancora[]): ResultadoElliott | null {
  if (!Array.isArray(ancoras)) return null;
  if (ancoras.length !== 6 && ancoras.length !== 4) return null;
  if (ancoras.some((a) => !a || !finito(a.t) || !finito(a.p))) return null;
  const iguais = ancoras.every((a) => a.t === ancoras[0].t && a.p === ancoras[0].p);
  if (iguais) return null;

  const tipo: "impulso" | "correcao" = ancoras.length === 6 ? "impulso" : "correcao";
  const rotulos = tipo === "impulso" ? ["1", "2", "3", "4", "5"] : ["A", "B", "C"];
  const ondas: OndaElliott[] = [];
  for (let i = 0; i < rotulos.length; i++) {
    const inicio = ancoras[i];
    const fim = ancoras[i + 1];
    const delta = fim.p - inicio.p;
    ondas.push({
      rotulo: rotulos[i],
      inicio: { t: inicio.t, p: inicio.p },
      fim: { t: fim.t, p: fim.p },
      direcao: delta > 0 ? "alta" : delta < 0 ? "baixa" : "lateral",
      amplitude: Math.abs(delta),
      duracao: Math.abs(fim.t - inicio.t),
    });
  }

  const avisos: string[] = [];
  if (tipo === "impulso") {
    const [o1, o2, o3, o4] = ondas;
    if (o3.amplitude < o1.amplitude && o3.amplitude < ondas[4].amplitude) {
      avisos.push("A onda 3 não pode ser a mais curta entre 1, 3 e 5.");
    }
    if (o1.amplitude > 0 && o2.amplitude / o1.amplitude > 1) {
      avisos.push("A onda 2 não pode retrair mais de 100% da onda 1.");
    }
    const dirOnda1 = Math.sign(o1.fim.p - o1.inicio.p);
    if (dirOnda1 !== 0) {
      const sobrepoe = dirOnda1 > 0 ? o4.fim.p <= o1.fim.p : o4.fim.p >= o1.fim.p;
      if (sobrepoe) avisos.push("A onda 4 sobrepõe o território da onda 1.");
    }
  }

  return { tipo, pontos: ancoras.map((a) => ({ t: a.t, p: a.p })), ondas, avisos };
}

/* ============================ 5) padrão XABCD ============================ */

/** Padrão harmônico XABCD com o ponto D projetado. */
export interface PadraoXABCD {
  X: Ancora;
  A: Ancora;
  B: Ancora;
  C: Ancora;
  /** ponto D projetado */
  D: Ancora;
  /** razão |AB| / |BC| (preço) usada na projeção */
  razao: number;
  /** trechos do padrão, na ordem X→A→B→C→D */
  segmentos: { rotulo: "XA" | "AB" | "BC" | "CD"; a: Ancora; b: Ancora }[];
}

/**
 * Padrão XABCD — projeta o ponto D.
 *
 * Convenção (4 âncoras na ordem X, A, B, C):
 *  - razão `r = |B.p − A.p| / |C.p − B.p|` (preço);
 *  - preço: `D.p = C.p + r · (A.p − B.p)`;
 *  - tempo: `D.t = C.t + |A.t − B.t|` (a perna CD tem a mesma duração da
 *    perna AB — convenção harmônica clássica).
 *
 * Exemplo canônico: X=0, A=1, B=0,5, C=1,5 ⇒ `r = 0,5/1,0 = 0,5` e
 * `D.p = 1,5 + 0,5·(1 − 0,5) = 1,75`.
 *
 * Caso degenerado: `|C.p − B.p| === 0` (sem perna BC), `|B.p − A.p| === 0`
 * (sem perna AB) ou âncoras inválidas devolvem `null`.
 */
export function padraoXABCD(ancoras: Ancora[]): PadraoXABCD | null {
  if (!Array.isArray(ancoras) || ancoras.length !== 4) return null;
  if (ancoras.some((a) => !a || !finito(a.t) || !finito(a.p))) return null;
  const [X, A, B, C] = ancoras;
  const ab = Math.abs(B.p - A.p);
  const bc = Math.abs(C.p - B.p);
  if (ab === 0 || bc === 0) return null;

  const razao = ab / bc;
  const D: Ancora = {
    t: C.t + Math.abs(A.t - B.t),
    p: C.p + razao * (A.p - B.p),
  };

  return {
    X: { t: X.t, p: X.p },
    A: { t: A.t, p: A.p },
    B: { t: B.t, p: B.p },
    C: { t: C.t, p: C.p },
    D,
    razao,
    segmentos: [
      { rotulo: "XA", a: { t: X.t, p: X.p }, b: { t: A.t, p: A.p } },
      { rotulo: "AB", a: { t: A.t, p: A.p }, b: { t: B.t, p: B.p } },
      { rotulo: "BC", a: { t: B.t, p: B.p }, b: { t: C.t, p: C.p } },
      { rotulo: "CD", a: { t: C.t, p: C.p }, b: { ...D } },
    ],
  };
}

/* ============================ 6) forquilhas de tempo ============================ */

/** Resultado das forquilhas (divisões) de tempo. */
export interface ForquilhaTempo {
  /** âncora inicial do intervalo */
  inicio: Ancora;
  /** âncora final do intervalo */
  fim: Ancora;
  /** quantidade de divisões */
  divisoes: number;
  /** linhas verticais (uma por divisão, incluindo as bordas) */
  linhas: { t: number; fracao: number; a: Ancora; b: Ancora }[];
}

/**
 * Forquilhas de tempo.
 *
 * Convenção: as duas âncoras delimitam o intervalo temporal; ele é dividido em
 * `divisoes` partes iguais. Cada divisão gera uma linha vertical que vai do
 * menor ao maior preço das âncoras. A fração 0 é o início e a fração 1 é o
 * fim do intervalo.
 *
 * Caso degenerado: menos de 2 âncoras, `divisoes < 1` ou âncoras com o mesmo
 * tempo devolvem `null`.
 */
export function forquilhasDeTempo(ancoras: Ancora[], divisoes = 4): ForquilhaTempo | null {
  if (!Array.isArray(ancoras) || ancoras.length < 2) return null;
  if (ancoras.some((a) => !a || !finito(a.t) || !finito(a.p))) return null;
  const n = Math.floor(divisoes);
  if (!finito(n) || n < 1) return null;

  const inicio = ancoras[0];
  const fim = ancoras[ancoras.length - 1];
  const span = fim.t - inicio.t;
  if (span === 0) return null;

  const pMin = Math.min(inicio.p, fim.p);
  const pMax = Math.max(inicio.p, fim.p);

  const linhas: ForquilhaTempo["linhas"] = [];
  for (let i = 0; i <= n; i++) {
    const fracao = i / n;
    const t = inicio.t + span * fracao;
    linhas.push({ t, fracao, a: { t, p: pMin }, b: { t, p: pMax } });
  }

  return { inicio: { ...inicio }, fim: { ...fim }, divisoes: n, linhas };
}

/* ============================ 7) polilinha ============================ */

/**
 * Polilinha interpolada.
 *
 * Convenção: cada trecho entre duas âncoras é subdividido em
 * `segmentosPorTrecho` segmentos lineares (default 16). O resultado é a lista
 * de âncoras interpoladas, pronta para o motor desenhar.
 *
 * Caso degenerado: com menos de 2 âncoras devolve uma cópia das âncoras
 * recebidas; trechos cujas duas pontas coincidem são ignorados (sem pontos
 * repetidos).
 */
export function polilinha(ancoras: Ancora[], segmentosPorTrecho = 16): Ancora[] {
  if (!Array.isArray(ancoras)) return [];
  const n = Math.max(0, Math.floor(segmentosPorTrecho));
  if (ancoras.length < 2) return ancoras.map((a) => ({ t: a.t, p: a.p }));

  const out: Ancora[] = [{ t: ancoras[0].t, p: ancoras[0].p }];
  for (let i = 0; i < ancoras.length - 1; i++) {
    const a = ancoras[i];
    const b = ancoras[i + 1];
    if (a.t === b.t && a.p === b.p) continue;
    const passos = Math.max(1, n);
    for (let k = 1; k <= passos; k++) {
      const f = k / passos;
      out.push({ t: a.t + (b.t - a.t) * f, p: a.p + (b.p - a.p) * f });
    }
  }
  return out;
}

/* ============================ 8) formas geométricas ============================ */

/** Triângulo retângulo: ângulo reto em `a`. */
export function trianguloRetangular(a: Ancora, b: Ancora): Ancora[] | null {
  if (!a || !b || !finito(a.t) || !finito(a.p) || !finito(b.t) || !finito(b.p)) return null;
  if (a.t === b.t && a.p === b.p) return null;
  // rotação de 90° (sentido anti-horário) do vetor (b − a) no plano (t, p)
  const dt = b.t - a.t;
  const dp = b.p - a.p;
  return [
    { t: a.t, p: a.p },
    { t: b.t, p: b.p },
    { t: a.t - dp, p: a.p + dt },
  ];
}

/**
 * Triângulo isósceles (isósceles-retângulo) com base `a → b`.
 * O vértice fica no ponto médio da base, deslocado perpendicularmente metade
 * da base; os dois lados ficam com o mesmo comprimento.
 */
export function trianguloIsosceles(a: Ancora, b: Ancora): Ancora[] | null {
  if (!a || !b || !finito(a.t) || !finito(a.p) || !finito(b.t) || !finito(b.p)) return null;
  const dt = b.t - a.t;
  const dp = b.p - a.p;
  if (dt === 0 && dp === 0) return null;
  const meioT = (a.t + b.t) / 2;
  const meioP = (a.p + b.p) / 2;
  const lado = Math.hypot(dt, dp) / 2;
  // vetor unitário perpendicular a (b − a): (-dp, dt) normalizado
  const ux = -dp / Math.hypot(dt, dp);
  const uy = dt / Math.hypot(dt, dp);
  return [
    { t: a.t, p: a.p },
    { t: b.t, p: b.p },
    { t: meioT + ux * lado, p: meioP + uy * lado },
  ];
}

/**
 * Escada (staircase) de `a` até `b` com `passos` degraus.
 * Cada degrau é um trecho horizontal (no tempo) seguido de um trecho vertical
 * (no preço); ambos com o mesmo tamanho.
 */
export function escada(a: Ancora, b: Ancora, passos = 4): Ancora[] | null {
  if (!a || !b || !finito(a.t) || !finito(a.p) || !finito(b.t) || !finito(b.p)) return null;
  const n = Math.floor(passos);
  if (!finito(n) || n < 1) return null;
  const dt = b.t - a.t;
  const dp = b.p - a.p;
  if (dt === 0 && dp === 0) return null;

  const out: Ancora[] = [{ t: a.t, p: a.p }];
  for (let i = 1; i <= n; i++) {
    const t = a.t + (dt * i) / n;
    const pAntiga = a.p + (dp * (i - 1)) / n;
    const pNova = a.p + (dp * i) / n;
    out.push({ t, p: pAntiga });
    out.push({ t, p: pNova });
  }
  return out;
}

/**
 * Retângulo rotacionado: `centro` mais dois cantos adjacentes (`canto1`,
 * `canto2`) definem o quarto vértice.
 */
export function retanguloRotacionado(centro: Ancora, canto1: Ancora, canto2: Ancora): Ancora[] | null {
  if (!centro || !canto1 || !canto2) return null;
  if (!finito(centro.t) || !finito(centro.p)) return null;
  if (!finito(canto1.t) || !finito(canto1.p)) return null;
  if (!finito(canto2.t) || !finito(canto2.p)) return null;
  if ((canto1.t === centro.t && canto1.p === centro.p) || (canto2.t === centro.t && canto2.p === centro.p)) {
    return null;
  }
  const d1t = canto1.t - centro.t;
  const d1p = canto1.p - centro.p;
  const d2t = canto2.t - centro.t;
  const d2p = canto2.p - centro.p;
  return [
    { t: centro.t, p: centro.p },
    { t: centro.t + d1t, p: centro.p + d1p },
    { t: centro.t + d1t + d2t, p: centro.p + d1p + d2p },
    { t: centro.t + d2t, p: centro.p + d2p },
  ];
}

/** Conjunto de formas geométricas (agrupamento para o catálogo do motor). */
export const formasGeometricas = {
  trianguloRetangular,
  trianguloIsosceles,
  escada,
  retanguloRotacionado,
} as const;

/* ============================ 9) regressão e canal ============================ */

/** Reta de regressão linear (preço em função do tempo). */
export interface RetaRegressao {
  /** preço por segundo */
  coeficiente: number;
  /** preço em t = 0 */
  intercepto: number;
  /** desvio-padrão dos resíduos (RMS) */
  desvio: number;
  /** qualidade do ajuste (0..1) */
  r2: number;
}

/**
 * Segmentos de preço — regressão linear por mínimos quadrados.
 *
 * Fórmula (com n pontos (tᵢ, pᵢ)):
 *   `den = n·Σt² − (Σt)²`
 *   `coeficiente = (n·Σtp − Σt·Σp) / den`
 *   `intercepto  = (Σp − coeficiente·Σt) / n`
 *   `desvio = √(Σ(pᵢ − (coeficiente·tᵢ + intercepto))² / n)`
 *   `r² = 1 − Σres²/Σ(pᵢ − média(p))²`
 *
 * Caso degenerado: menos de 2 pontos ou todos com o mesmo tempo devolvem `null`.
 */
export function segmentosDePreco(ancoras: Ancora[]): RetaRegressao | null {
  if (!Array.isArray(ancoras) || ancoras.length < 2) return null;
  if (ancoras.some((a) => !a || !finito(a.t) || !finito(a.p))) return null;

  const n = ancoras.length;
  let st = 0, sp = 0, stp = 0, stt = 0, spp = 0;
  for (const q of ancoras) {
    st += q.t;
    sp += q.p;
    stp += q.t * q.p;
    stt += q.t * q.t;
    spp += q.p * q.p;
  }
  const den = n * stt - st * st;
  if (den === 0) return null;

  const coeficiente = (n * stp - st * sp) / den;
  const intercepto = (sp - coeficiente * st) / n;
  let ssr = 0;
  for (const q of ancoras) {
    const res = q.p - (coeficiente * q.t + intercepto);
    ssr += res * res;
  }
  const sst = spp - (sp * sp) / n;
  const r2 = sst === 0 ? 1 : Math.max(0, Math.min(1, 1 - ssr / sst));
  const desvio = Math.sqrt(ssr / n);
  if (!finito(coeficiente) || !finito(intercepto) || !finito(desvio)) return null;
  return { coeficiente, intercepto, desvio, r2 };
}

/** Canal de regressão: reta central + duas paralelas. */
export interface CanalRegressao {
  /** reta central (mínimos quadrados) */
  central: Linha;
  /** paralela superior (central + desvios·σ) */
  superior: Linha;
  /** paralela inferior (central − desvios·σ) */
  inferior: Linha;
  /** quantidade de desvios usados */
  desvios: number;
  /** medidas da regressão */
  reta: RetaRegressao;
}

/**
 * Canal de regressão.
 *
 * O canal é a reta de mínimos quadrados deslocada de `desvios` desvios-padrão
 * dos resíduos para cima e para baixo. As três linhas vão do menor ao maior
 * tempo das âncoras.
 *
 * Caso degenerado: devolve `null` nas mesmas condições de `segmentosDePreco`.
 */
export function canalDeRegressao(ancoras: Ancora[], desvios = 2): CanalRegressao | null {
  const reta = segmentosDePreco(ancoras);
  if (!reta) return null;
  const d = finito(desvios) ? desvios : 2;
  const t0 = Math.min(...ancoras.map((a) => a.t));
  const t1 = Math.max(...ancoras.map((a) => a.t));
  const em = (t: number, p: number): Ancora => ({ t, p });
  const centro = (t: number) => reta.coeficiente * t + reta.intercepto;
  const offset = d * reta.desvio;
  return {
    central: { a: em(t0, centro(t0)), b: em(t1, centro(t1)) },
    superior: { a: em(t0, centro(t0) + offset), b: em(t1, centro(t1) + offset) },
    inferior: { a: em(t0, centro(t0) - offset), b: em(t1, centro(t1) - offset) },
    desvios: d,
    reta,
  };
}

/* ============================ 10) medições ============================ */

/** Resultado da medição percentual de preço. */
export interface MedicaoPercentual {
  /** variação absoluta de preço (fim − início) */
  variacao: number;
  /** variação percentual (fim − início) / início · 100 */
  percentual: number;
  /** "alta" ou "baixa" */
  direcao: "alta" | "baixa";
}

/**
 * Medição percentual entre dois preços (ou âncoras).
 *
 * Caso degenerado: preço inicial 0 (percentual indefinido) devolve `null`.
 */
export function medicaoPorcentual(inicio: Preco, fim: Preco): MedicaoPercentual | null {
  const p0 = precoDe(inicio);
  const p1 = precoDe(fim);
  if (!finito(p0) || !finito(p1) || p0 === 0) return null;
  const variacao = p1 - p0;
  return {
    variacao,
    percentual: (variacao / p0) * 100,
    direcao: variacao > 0 ? "alta" : "baixa",
  };
}

/** Resultado da medição em barras/tempo. */
export interface MedicaoBarras {
  /** duração em segundos (módulo) */
  segundos: number;
  /** duração em barras (módulo) */
  barras: number;
  /** duração em dias (módulo) */
  dias: number;
  /** duração em horas (módulo) */
  horas: number;
}

/**
 * Medição em número de barras (e tempo).
 *
 * `duracaoBarraSegundos` é o timeframe da barra em segundos (default 3600 =
 * 1 hora). A medição usa o módulo da diferença de tempo.
 *
 * Caso degenerado: duração de barra <= 0 ou tempos inválidos devolvem `null`.
 */
export function medicaoDeBarras(
  inicio: Ancora,
  fim: Ancora,
  duracaoBarraSegundos = 3600,
): MedicaoBarras | null {
  if (!inicio || !fim) return null;
  if (!finito(inicio.t) || !finito(fim.t)) return null;
  if (!finito(duracaoBarraSegundos) || duracaoBarraSegundos <= 0) return null;
  const segundos = Math.abs(fim.t - inicio.t);
  return {
    segundos,
    barras: segundos / duracaoBarraSegundos,
    dias: segundos / 86400,
    horas: segundos / 3600,
  };
}

/* ============================ 11) risco/retorno ============================ */

/** Resultado da medida de risco/retorno. */
export interface RiscoRetorno {
  entrada: number;
  stop: number;
  alvo: number;
  /** distância entre entrada e stop (risco por unidade) */
  risco: number;
  /** distância entre entrada e alvo (retorno por unidade) */
  retorno: number;
  /** relação risco/retorno em múltiplos de R */
  razaoR: number;
  /** "long" (alvo acima da entrada) ou "short" */
  direcao: "long" | "short";
}

/**
 * Medida de risco/retorno em R.
 *
 * `R = |alvo − entrada| / |entrada − stop|`. A direção é "long" quando o alvo
 * está acima da entrada e "short" quando está abaixo. Aceita números ou
 * âncoras (usa o preço da âncora).
 *
 * Caso degenerado: stop igual à entrada (risco zero) devolve `null`.
 */
export function medidaRiscoRetorno(entrada: Preco, stop: Preco, alvo: Preco): RiscoRetorno | null {
  const e = precoDe(entrada);
  const s = precoDe(stop);
  const a = precoDe(alvo);
  if (!finito(e) || !finito(s) || !finito(a)) return null;
  const risco = Math.abs(e - s);
  if (risco === 0) return null;
  const retorno = Math.abs(a - e);
  return {
    entrada: e,
    stop: s,
    alvo: a,
    risco,
    retorno,
    razaoR: retorno / risco,
    direcao: a > e ? "long" : "short",
  };
}

/* ============================ auxiliares de âncoras ============================ */

/**
 * Converte um preço (número) ou âncora em âncora com o tempo informado.
 * Útil para ferramentas que exigem tempo mas recebem só preço.
 */
export function ancorar(v: Preco, t: number): Ancora | null {
  if (typeof v === "number") {
    return finito(v) && finito(t) ? ancoraDe(v, t) : null;
  }
  if (!v || !finito(v.t) || !finito(v.p)) return null;
  return ancoraDe(v, t);
}
