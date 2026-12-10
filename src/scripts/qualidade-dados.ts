/**
 * Camada de validação e integridade de dados de mercado.
 *
 * Objetivo: nunca apresentar dado quebrado como se fosse confiável.
 * As funções abaixo são puras (sem I/O, sem relógio interno, sem aleatoriedade)
 * e recebem o tempo "agora" por parâmetro, para que o resultado seja
 * determinístico e testável.
 *
 * Regras do projeto aplicadas aqui:
 *  - não inventar vela ausente: lacuna é sinalizada, nunca preenchida;
 *  - devolver contagens, não booleanos soltos;
 *  - caso vazio devolve estado explícito (zero e rótulo "indisponível");
 *  - nada de NaN: valores não finitos são convertidos em `null` ou sinalizados.
 */

/**
 * Vela OHLCV em segundos (epoch UTC), compatível com o tipo `Candle`
 * de `src/scripts/market.ts` — mas declarado localmente para que esta
 * camada não dependa do cliente HTTP.
 */
export interface Vela {
  /** início da vela em segundos (epoch UTC) */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/* ------------------------------------------------------------------ */
/* códigos de erro                                                     */
/* ------------------------------------------------------------------ */

/**
 * Códigos estáveis dos erros de validação. A interface pode exibir o código
 * (tradução por dicionário) e os testes podem comparar por identidade.
 */
export const ERROS_VELA = {
  HIGH_MENOR_QUE_OPEN: "high_menor_que_open",
  HIGH_MENOR_QUE_CLOSE: "high_menor_que_close",
  LOW_MAIOR_QUE_OPEN: "low_maior_que_open",
  LOW_MAIOR_QUE_CLOSE: "low_maior_que_close",
  LOW_MAIOR_QUE_HIGH: "low_maior_que_high",
  VOLUME_NEGATIVO: "volume_negativo",
  TIMESTAMP_NAO_INTEIRO: "timestamp_nao_inteiro",
  TIMESTAMP_NAO_POSITIVO: "timestamp_nao_positivo",
  VALOR_NAO_FINITO: "valor_nao_finite",
  PRECO_NEGATIVO: "preco_negativo",
  TIMESTAMP_NAO_CRESCENTE: "timestamp_nao_crescente",
} as const;

export type CodigoErroVela = (typeof ERROS_VELA)[keyof typeof ERROS_VELA];

/* ------------------------------------------------------------------ */
/* 1) validação de uma vela                                            */
/* ------------------------------------------------------------------ */

/** Resultado da validação de uma vela isolada. */
export interface ResultadoValidacaoVela {
  ok: boolean;
  /** códigos dos erros encontrados (vazio quando `ok` é verdadeiro) */
  erros: CodigoErroVela[];
}

/**
 * Valida as invariantes de uma vela:
 *  - `high` >= max(open, close);
 *  - `low`  <= min(open, close);
 *  - `low`  <= `high`;
 *  - `volume` >= 0;
 *  - `time` é inteiro positivo.
 *
 * Quando `anterior` é informado, também exige que `time` seja estritamente
 * maior que o da vela anterior (a série deve crescer em ordem cronológica).
 *
 * @param candle vela a ser validada
 * @param anterior vela imediatamente anterior na série (opcional)
 */
export function validarCandle(
  candle: Vela,
  anterior?: Vela | null,
): ResultadoValidacaoVela {
  const erros: CodigoErroVela[] = [];

  const { time, open, high, low, close, volume } = candle;

  if (!Number.isFinite(time)) {
    erros.push(ERROS_VELA.TIMESTAMP_NAO_INTEIRO);
  } else if (!Number.isSafeInteger(time)) {
    erros.push(ERROS_VELA.TIMESTAMP_NAO_INTEIRO);
  } else if (time <= 0) {
    erros.push(ERROS_VELA.TIMESTAMP_NAO_POSITIVO);
  }

  const precos = [open, high, low, close];
  if (precos.some((p) => !Number.isFinite(p))) {
    erros.push(ERROS_VELA.VALOR_NAO_FINITO);
  } else {
    if (open < 0 || high < 0 || low < 0 || close < 0) {
      erros.push(ERROS_VELA.PRECO_NEGATIVO);
    }
    if (high < open) erros.push(ERROS_VELA.HIGH_MENOR_QUE_OPEN);
    if (high < close) erros.push(ERROS_VELA.HIGH_MENOR_QUE_CLOSE);
    if (low > open) erros.push(ERROS_VELA.LOW_MAIOR_QUE_OPEN);
    if (low > close) erros.push(ERROS_VELA.LOW_MAIOR_QUE_CLOSE);
    if (low > high) erros.push(ERROS_VELA.LOW_MAIOR_QUE_HIGH);
  }

  if (!Number.isFinite(volume)) {
    erros.push(ERROS_VELA.VALOR_NAO_FINITO);
  } else if (volume < 0) {
    erros.push(ERROS_VELA.VOLUME_NEGATIVO);
  }

  if (anterior && Number.isFinite(time) && Number.isFinite(anterior.time)) {
    if (time <= anterior.time) erros.push(ERROS_VELA.TIMESTAMP_NAO_CRESCENTE);
  }

  return { ok: erros.length === 0, erros };
}

/* ------------------------------------------------------------------ */
/* 2) validação da série inteira                                       */
/* ------------------------------------------------------------------ */

/** Vela inválida dentro da série, com o índice original. */
export interface InvalidaSerie {
  indice: number;
  erros: CodigoErroVela[];
}

/** Resultado da validação da série completa. */
export interface ResultadoValidacaoSerie {
  ok: boolean;
  /** quantas velas falharam na validação */
  totalInvalidas: number;
  invalidas: InvalidaSerie[];
  /** índice da primeira vela inválida, ou `null` se todas são válidas */
  primeiraInvalida: number | null;
}

/** Opções da validação da série. */
export interface OpcoesValidacaoSerie {
  /**
   * considerar inválida a vela cujo timestamp não é estritamente maior que o
   * da anterior (equivale a passar `indiceAnterior` para `validarCandle`).
   * Padrão: `false` — a ordem é analisada à parte por `detectarDesordem`,
   * para que a contagem de velas *inválidas* não se confunda com a contagem
   * de velas *fora de ordem*.
   */
  validarOrdem?: boolean;
}

/**
 * Valida a série inteira, vela a vela, contra as invariantes da própria vela
 * (OHLC coerente, volume não negativo, timestamp inteiro positivo).
 *
 * Com `validarOrdem: true`, cada vela também é comparada com a anterior
 * (timestamp não crescente vira erro `timestamp_nao_crescente`).
 */
export function validarSerie(
  velas: Vela[],
  opcoes: OpcoesValidacaoSerie = {},
): ResultadoValidacaoSerie {
  const invalidas: InvalidaSerie[] = [];
  let primeiraInvalida: number | null = null;

  for (let i = 0; i < velas.length; i++) {
    const candle = velas[i];
    if (candle === undefined) continue;
    const anterior =
      opcoes.validarOrdem && i > 0 ? (velas[i - 1] ?? null) : null;
    const r = validarCandle(candle, anterior);
    if (!r.ok) {
      invalidas.push({ indice: i, erros: r.erros });
      if (primeiraInvalida === null) primeiraInvalida = i;
    }
  }

  return {
    ok: invalidas.length === 0,
    totalInvalidas: invalidas.length,
    invalidas,
    primeiraInvalida,
  };
}

/* ------------------------------------------------------------------ */
/* 3) duplicatas                                                       */
/* ------------------------------------------------------------------ */

/** Resultado da busca por timestamps repetidos. */
export interface ResultadoDuplicatas {
  /** quantidade de ocorrências repetidas (contando a partir da segunda) */
  total: number;
  /** índices das ocorrências repetidas (a última de cada grupo) */
  indices: number[];
  /** timestamps que aparecem mais de uma vez */
  timestamps: number[];
}

/**
 * Detecta timestamps repetidos. A Binance pode reenviar a vela em formação,
 * produzindo duas linhas com o mesmo `time`.
 */
export function detectarDuplicatas(velas: Vela[]): ResultadoDuplicatas {
  const vistos = new Set<number>();
  const indices: number[] = [];
  const timestamps = new Set<number>();

  for (let i = 0; i < velas.length; i++) {
    const candle = velas[i];
    if (candle === undefined) continue;
    const t = candle.time;
    if (vistos.has(t)) {
      indices.push(i);
      timestamps.add(t);
    } else {
      vistos.add(t);
    }
  }

  return {
    total: indices.length,
    indices,
    timestamps: [...timestamps].sort((a, b) => a - b),
  };
}

/* ------------------------------------------------------------------ */
/* 4) desordem                                                         */
/* ------------------------------------------------------------------ */

/** Resultado da busca por timestamps fora de ordem cronológica. */
export interface ResultadoDesordem {
  /** quantas velas estão fora de ordem */
  total: number;
  /** índices das velas cujo timestamp não é maior que o da anterior */
  indices: number[];
}

/**
 * Detecta timestamps fora de ordem cronológica: uma vela éconsidered
 * desordenada quando seu `time` retrocede (é menor) em relação ao da
 * anterior. Timestamps iguais são tratados como duplicata, não desordem.
 */
export function detectarDesordem(velas: Vela[]): ResultadoDesordem {
  const indices: number[] = [];

  for (let i = 1; i < velas.length; i++) {
    const atual = velas[i];
    const anterior = velas[i - 1];
    if (atual === undefined || anterior === undefined) continue;
    if (atual.time < anterior.time) indices.push(i);
  }

  return { total: indices.length, indices };
}

/* ------------------------------------------------------------------ */
/* 5) ordenação                                                        */
/* ------------------------------------------------------------------ */

/**
 * Ordena a série por tempo, sem perder nem duplicar nenhuma vela
 * (ordenação estável: velas com o mesmo timestamp mantêm a ordem original).
 */
export function ordenarPorTempo(velas: Vela[]): Vela[] {
  return velas
    .map((vela, indice) => ({ vela, indice }))
    .sort((a, b) => (a.vela.time - b.vela.time) || (a.indice - b.indice))
    .map((item) => item.vela);
}

/* ------------------------------------------------------------------ */
/* 6) remoção de duplicatas                                            */
/* ------------------------------------------------------------------ */

/**
 * Remove velas com timestamp repetido, mantendo a **última** ocorrência
 * (a mais recente — a Binance reenvia a vela em formação com volume
 * acumulado, e o valor mais novo é o correto).
 *
 * A série devolvida continua em ordem cronológica.
 */
export function removerDuplicatas(velas: Vela[]): Vela[] {
  const porTempo = new Map<number, Vela>();
  for (const vela of velas) {
    porTempo.set(vela.time, vela);
  }
  return [...porTempo.values()].sort((a, b) => a.time - b.time);
}

/* ------------------------------------------------------------------ */
/* 7) lacunas                                                          */
/* ------------------------------------------------------------------ */

/** Padrão reconhecido de uma lacuna entre duas velas. */
export type PadraoLacuna = "irregular" | "semana" | "feriado";

/** Uma lacuna (intervalo sem vela) entre duas velas consecutivas. */
export interface Lacuna {
  /** índice da vela anterior à lacuna */
  indiceAnterior: number;
  /** índice da vela posterior à lacuna */
  indice: number;
  tempoAnterior: number;
  tempoAtual: number;
  /** tamanho do buraco em segundos */
  segundos: number;
  /** quantas velas estão faltando (contando a próxima vela) */
  faltantes: number;
  /** timestamps que deveriam existir e não existem */
  timestampsFaltantes: number[];
  /** padrão do buraco (ex.: "semana" = mercado fechado, não erro) */
  padrao: PadraoLacuna;
}

/** Resultado da análise de lacunas. */
export interface ResultadoLacunas {
  /** quantos buracos foram encontrados */
  total: number;
  lacunas: Lacuna[];
  /** total de velas ausentes entre o primeiro e o último timestamp */
  velasFaltantes: number;
  /** padrão dominante das lacunas, ou `null` se não houver lacuna */
  padrao: PadraoLacuna | null;
}

const SEGUNDOS_DIA = 86400;
const SEGUNDOS_SEMANA = 7 * SEGUNDOS_DIA;

/** Classifica o buraco: semana (mercado fechado), feriado ou irregular. */
function classificarPadrao(segundos: number): PadraoLacuna {
  if (segundos >= SEGUNDOS_SEMANA && segundos % SEGUNDOS_SEMANA === 0) {
    return "semana";
  }
  if (segundos >= SEGUNDOS_DIA && segundos % SEGUNDOS_DIA === 0) {
    return "feriado";
  }
  return "irregular";
}

/**
 * Detecta timestamps faltantes entre o primeiro e o último da série.
 *
 * Exemplo: velas em 10:00 e 12:00, com intervalo de 1h, reportam uma lacuna
 * (11:00). Buracos de tamanho fixo (semana/feriado) são reportados pelo
 * **padrão**, para que o mercado fechado não seja apresentado como erro.
 *
 * Nenhuma vela é criada: a função apenas sinaliza.
 */
export function detectarLacunas(
  velas: Vela[],
  intervaloSegundos: number,
): ResultadoLacunas {
  const lacunas: Lacuna[] = [];

  if (!Number.isFinite(intervaloSegundos) || intervaloSegundos <= 0) {
    return { total: 0, lacunas, velasFaltantes: 0, padrao: null };
  }

  for (let i = 1; i < velas.length; i++) {
    const atual = velas[i];
    const anterior = velas[i - 1];
    if (atual === undefined || anterior === undefined) continue;

    const delta = atual.time - anterior.time;
    if (delta <= intervaloSegundos) continue;

    const faltantes = Math.round(delta / intervaloSegundos) - 1;
    if (faltantes < 1) continue;

    const timestampsFaltantes: number[] = [];
    for (let k = 1; k <= faltantes; k++) {
      timestampsFaltantes.push(anterior.time + k * intervaloSegundos);
    }

    lacunas.push({
      indiceAnterior: i - 1,
      indice: i,
      tempoAnterior: anterior.time,
      tempoAtual: atual.time,
      segundos: delta,
      faltantes,
      timestampsFaltantes,
      padrao: classificarPadrao(delta),
    });
  }

  const padrao = lacunas.length
    ? lacunas.reduce<PadraoLacuna>((dominante, l) => {
        const contagem = lacunas.filter((x) => x.padrao === l.padrao).length;
        const contagemDominante = lacunas.filter(
          (x) => x.padrao === dominante,
        ).length;
        return contagem > contagemDominante ? l.padrao : dominante;
      }, lacunas[0]!.padrao)
    : null;

  return {
    total: lacunas.length,
    lacunas,
    velasFaltantes: lacunas.reduce((acc, l) => acc + l.faltantes, 0),
    padrao,
  };
}

/* ------------------------------------------------------------------ */
/* 8) atraso                                                           */
/* ------------------------------------------------------------------ */

/** Rótulo de temporalidade exibido na interface. */
export type RotuloTempo = "tempo real" | "atrasado" | "histórico" | "indisponível";

/** Opções de medição de atraso. */
export interface OpcoesAtraso {
  /** atraso tolerado para considerar "tempo real" (padrão: 60s) */
  toleranciaSegundos?: number;
  /** atraso máximo antes de considerar "histórico" (padrão: 3600s) */
  limiteHistoricoSegundos?: number;
}

/** Resultado da medição de atraso. */
export interface ResultadoAtraso {
  /** segundos de atraso do dado mais recente (ou `null` se indisponível) */
  atrasoSegundos: number | null;
  /** timestamp (segundos) do dado mais recente (ou `null`) */
  tempoDoDado: number | null;
  /** o dado é de "tempo real"? */
  emTempoReal: boolean;
  /** rótulo para exibição */
  rotulo: RotuloTempo;
}

const TOLERANCIA_TEMPO_REAL = 60;
const LIMITE_HISTORICO = 3600;

/**
 * Mede o atraso entre o dado mais recente e o instante `agoraSegundos`.
 *
 * Semântica do rótulo:
 *  - `indisponível`: não há dado algum;
 *  - `tempo real`: o dado tem no máximo `toleranciaSegundos` de atraso;
 *  - `atrasado`: o dado está dentro de `limiteHistoricoSegundos`;
 *  - `histórico`: o dado é antigo (série histórica, cache velho).
 */
export function medirAtraso(
  dados: Vela[] | Vela | null | undefined,
  agoraSegundos: number,
  opcoes: OpcoesAtraso = {},
): ResultadoAtraso {
  const tolerancia = opcoes.toleranciaSegundos ?? TOLERANCIA_TEMPO_REAL;
  const limiteHistorico = opcoes.limiteHistoricoSegundos ?? LIMITE_HISTORICO;

  let tempoDoDado: number | null = null;
  if (Array.isArray(dados)) {
    for (const vela of dados) {
      if (vela === undefined) continue;
      if (!Number.isFinite(vela.time)) continue;
      if (tempoDoDado === null || vela.time > tempoDoDado) {
        tempoDoDado = vela.time;
      }
    }
  } else if (dados && Number.isFinite(dados.time)) {
    tempoDoDado = dados.time;
  }

  if (tempoDoDado === null || !Number.isFinite(agoraSegundos)) {
    return {
      atrasoSegundos: null,
      tempoDoDado,
      emTempoReal: false,
      rotulo: "indisponível",
    };
  }

  // atraso negativo (relógio adiantado) é tratado como zero
  const atrasoSegundos = Math.max(0, Math.round(agoraSegundos - tempoDoDado));

  let rotulo: RotuloTempo;
  if (atrasoSegundos <= tolerancia) rotulo = "tempo real";
  else if (atrasoSegundos <= limiteHistorico) rotulo = "atrasado";
  else rotulo = "histórico";

  return {
    atrasoSegundos,
    tempoDoDado,
    emTempoReal: rotulo === "tempo real",
    rotulo,
  };
}

/* ------------------------------------------------------------------ */
/* 9) normalização                                                    */
/* ------------------------------------------------------------------ */

/** Opções do pipeline de normalização. */
export interface OpcoesNormalizacao {
  /** intervalo entre velas, em segundos — usado para detectar lacunas */
  intervaloSegundos?: number;
  /** instante de referência, em segundos — usado para rotular o atraso */
  agoraSegundos?: number;
  /** descartar velas inválidas (padrão: `true`) */
  descartarInvalidas?: boolean;
  /** opções da medição de atraso */
  atraso?: OpcoesAtraso;
}

/** Relatório contável do pipeline de normalização. */
export interface RelatorioQualidade {
  /** quantas velas entraram no pipeline */
  totalRecebido: number;
  /** quantas velas restaram */
  totalFinal: number;
  /** quantas velas inválidas foram descartadas */
  invalidasRemovidas: number;
  /** quantas velas duplicadas foram removidas */
  duplicadasRemovidas: number;
  /** quantas velas estavam fora de ordem */
  foraOrdemCorrigidas: number;
  /** houve reordenação? */
  reordenado: boolean;
  /** quantos buracos foram detectados */
  lacunas: number;
  /** quantas velas estão faltando (nunca são inventadas) */
  velasFaltantes: number;
  /** padrão dominante das lacunas, se houver */
  padraoLacuna: PadraoLacuna | null;
  /** temporalidade do dado final */
  rotulo: RotuloTempo;
  atrasoSegundos: number | null;
  emTempoReal: boolean;
  /** existe dado utilizável? */
  disponivel: boolean;
}

/** Resultado do pipeline de normalização. */
export interface ResultadoNormalizacao {
  velas: Vela[];
  relatorio: RelatorioQualidade;
}

/**
 * Pipeline de normalização: validar → ordenar → remover duplicatas →
 * sinalizar lacunas (sem inventar vela alguma).
 *
 * A ordem de remoção (primeiro as inválidas) garante que só dados
 * consistentes sobrevivam; duplicatas mantêm a ocorrência mais recente.
 */
export function normalizarCandles(
  velas: Vela[],
  opcoes: OpcoesNormalizacao = {},
): ResultadoNormalizacao {
  const totalRecebido = velas.length;
  const descartar = opcoes.descartarInvalidas !== false;

  const validacao = validarSerie(velas);
  const invalidasRemovidas = validacao.totalInvalidas;

  let restantes = velas;
  if (descartar && invalidasRemovidas > 0) {
    const invalidos = new Set(validacao.invalidas.map((i) => i.indice));
    restantes = velas.filter((_, indice) => !invalidos.has(indice));
  }

  const desordem = detectarDesordem(restantes);
  const ordenadas = ordenarPorTempo(restantes);

  const duplicatas = detectarDuplicatas(ordenadas);
  const limpas = removerDuplicatas(ordenadas);

  const lacunas =
    opcoes.intervaloSegundos !== undefined
      ? detectarLacunas(limpas, opcoes.intervaloSegundos)
      : { total: 0, lacunas: [], velasFaltantes: 0, padrao: null };

  const atraso = medirAtraso(
    limpas,
    opcoes.agoraSegundos ?? Math.floor(Date.now() / 1000),
    opcoes.atraso ?? {},
  );

  return {
    velas: limpas,
    relatorio: {
      totalRecebido,
      totalFinal: limpas.length,
      invalidasRemovidas,
      duplicadasRemovidas: duplicatas.total,
      foraOrdemCorrigidas: desordem.total,
      reordenado: desordem.total > 0,
      lacunas: lacunas.total,
      velasFaltantes: lacunas.velasFaltantes,
      padraoLacuna: lacunas.padrao,
      rotulo: atraso.rotulo,
      atrasoSegundos: atraso.atrasoSegundos,
      emTempoReal: atraso.emTempoReal,
      disponivel: limpas.length > 0,
    },
  };
}

/* ------------------------------------------------------------------ */
/* 10) resumo de qualidade (selo)                                      */
/* ------------------------------------------------------------------ */

/** Flags booleanas do selo de qualidade (sempre acompanhadas de contagens). */
export interface FlagsQualidade {
  temInvalidas: boolean;
  temDuplicatas: boolean;
  foraOrdem: boolean;
  temLacunas: boolean;
  disponivel: boolean;
}

/** Resumo com contagens e flags para exibir num selo de qualidade. */
export interface ResumoQualidade {
  /** total de velas analisadas */
  total: number;
  invalidas: number;
  duplicadas: number;
  foraOrdem: number;
  lacunas: number;
  velasFaltantes: number;
  padraoLacuna: PadraoLacuna | null;
  flags: FlagsQualidade;
  /** confiança no dado: alta, media ou baixa */
  confianca: "alta" | "media" | "baixa";
  /** temporalidade do dado */
  rotulo: RotuloTempo;
  emTempoReal: boolean;
  atrasoSegundos: number | null;
}

/** Opções do resumo de qualidade. */
export interface OpcoesResumo extends OpcoesAtraso {
  /** instante de referência, em segundos (padrão: relógio local) */
  agoraSegundos?: number;
}

/**
 * Resume a qualidade de uma série para exibição num selo.
 * Devolve contagens (nunca booleanos soltos) e um nível de confiança.
 */
export function resumoQualidade(
  velas: Vela[],
  intervaloSegundos: number,
  opcoes: OpcoesResumo = {},
): ResumoQualidade {
  const validacao = validarSerie(velas);
  const duplicatas = detectarDuplicatas(velas);
  const desordem = detectarDesordem(velas);
  const lacunas = detectarLacunas(velas, intervaloSegundos);
  const atraso = medirAtraso(
    velas,
    opcoes.agoraSegundos ?? Math.floor(Date.now() / 1000),
    {
      toleranciaSegundos: opcoes.toleranciaSegundos,
      limiteHistoricoSegundos: opcoes.limiteHistoricoSegundos,
    },
  );

  const total = velas.length;
  const disponivel = total > 0;

  let confianca: "alta" | "media" | "baixa";
  if (!disponivel) confianca = "baixa";
  else if (
    validacao.totalInvalidas > 0 ||
    duplicatas.total > 0 ||
    desordem.total > 0
  ) {
    confianca = "baixa";
  } else if (lacunas.total > 0 && lacunas.padrao === "irregular") {
    confianca = "media";
  } else {
    confianca = "alta";
  }

  return {
    total,
    invalidas: validacao.totalInvalidas,
    duplicadas: duplicatas.total,
    foraOrdem: desordem.total,
    lacunas: lacunas.total,
    velasFaltantes: lacunas.velasFaltantes,
    padraoLacuna: lacunas.padrao,
    flags: {
      temInvalidas: validacao.totalInvalidas > 0,
      temDuplicatas: duplicatas.total > 0,
      foraOrdem: desordem.total > 0,
      temLacunas: lacunas.total > 0,
      disponivel,
    },
    confianca,
    rotulo: atraso.rotulo,
    emTempoReal: atraso.emTempoReal,
    atrasoSegundos: atraso.atrasoSegundos,
  };
}
