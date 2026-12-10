/**
 * Replay extraído do motor — núcleo puro, sem DOM.
 *
 * O controle de tempo (play/pausa/passo/velocidade) e o seletor de data ficam
 * aqui; a camada visual apenas consome o estado e chama os métodos.
 * O agendador é injetável para permitir teste determinístico sem timers reais.
 */

export interface VelaReplay {
  /** Timestamp em segundos (Unix). */
  time: number;
  close?: number;
}

export type Agendador = (fn: () => void, ms: number) => number;
export type Cancelador = (id: number) => void;

export interface OpcoesReplay {
  velas: VelaReplay[];
  /** Índice inicial (por padrão começa no início da série). */
  indiceInicial?: number;
  /** Intervalo base entre passos, em ms (padrão 900). */
  intervaloBaseMs?: number;
  /** Velocidade inicial (padrão 1). */
  velocidade?: number;
  /** Notificado sempre que o índice muda. */
  aoMudar?: (indice: number) => void;
  /** Agendador injetável (padrão: setTimeout). */
  agendar?: Agendador;
  /** Cancelador injetável (padrão: clearTimeout). */
  cancelar?: Cancelador;
}

export interface Replay {
  readonly indice: number;
  readonly total: number;
  readonly ativo: boolean;
  readonly velocidade: number;
  readonly tempoAtual: number;
  iniciar(indice?: number): void;
  play(): void;
  pause(): void;
  alternar(): void;
  passo(): void;
  definirVelocidade(velocidade: number): void;
  irParaData(timestampSegundos: number): void;
  parar(): void;
}

const INTERVALO_BASE_MS = 900;

export function criarReplay(opcoes: OpcoesReplay): Replay {
  const velas = opcoes.velas;
  const total = velas.length;
  const intervaloBase = opcoes.intervaloBaseMs ?? INTERVALO_BASE_MS;
  const agendar: Agendador = opcoes.agendar ?? ((fn, ms) => setTimeout(fn, ms) as unknown as number);
  const cancelar: Cancelador = opcoes.cancelar ?? ((id) => clearTimeout(id));

  let indice = limitar(opcoes.indiceInicial ?? 0, total);
  let velocidade = Math.max(0.1, opcoes.velocidade ?? 1);
  let ativo = false;
  let timer: number | null = null;

  function limitar(valor: number, tamanho: number): number {
    if (tamanho <= 0) return 0;
    return Math.max(0, Math.min(tamanho - 1, Math.round(valor)));
  }

  function avisar() {
    opcoes.aoMudar?.(indice);
  }

  function agendarProximo() {
    if (!ativo) return;
    timer = agendar(() => {
      timer = null;
      avancar();
      agendarProximo();
    }, Math.max(16, Math.round(intervaloBase / velocidade)));
  }

  function avancar() {
    if (indice >= total - 1) {
      ativo = false;
      return;
    }
    indice += 1;
    avisar();
  }

  const replay: Replay = {
    get indice() {
      return indice;
    },
    get total() {
      return total;
    },
    get ativo() {
      return ativo;
    },
    get velocidade() {
      return velocidade;
    },
    get tempoAtual() {
      return velas[indice]?.time ?? 0;
    },
    iniciar(novo?: number) {
      replay.parar();
      indice = limitar(novo ?? indice, total);
      avisar();
    },
    play() {
      if (ativo || total <= 1) return;
      ativo = true;
      agendarProximo();
    },
    pause() {
      ativo = false;
      if (timer !== null) {
        cancelar(timer);
        timer = null;
      }
    },
    alternar() {
      if (ativo) replay.pause();
      else replay.play();
    },
    passo() {
      avancar();
    },
    definirVelocidade(nova: number) {
      velocidade = Math.max(0.1, Number.isFinite(nova) ? nova : 1);
      if (ativo) {
        if (timer !== null) cancelar(timer);
        timer = null;
        agendarProximo();
      }
    },
    irParaData(timestampSegundos: number) {
      if (!Number.isFinite(timestampSegundos) || total === 0) return;
      let alvo = total - 1;
      for (let i = 0; i < total; i++) {
        if (velas[i].time >= timestampSegundos) {
          alvo = i;
          break;
        }
      }
      indice = alvo;
      avisar();
    },
    parar() {
      replay.pause();
      ativo = false;
    },
  };

  return replay;
}

/** Converte um timestamp em segundos para o formato aceito pelo input de data. */
export function timestampParaInput(timestampSegundos: number): string {
  const d = new Date(timestampSegundos * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Converte o valor de um input de data local para timestamp em segundos. */
export function inputParaTimestamp(valor: string): number {
  const ms = new Date(valor).getTime();
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : 0;
}
