import test from "node:test";
import assert from "node:assert/strict";

const { criarReplay, timestampParaInput, inputParaTimestamp } = await import("../src/scripts/replay.ts");

interface VelaReplay {
  time: number;
  close: number;
}

function velasReplay(): VelaReplay[] {
  return Array.from({ length: 10 }, (_, i) => ({ time: 1700000000 + i * 3600, close: 100 + i }));
}

function agendadorFalso() {
  const tarefas: { id: number; ms: number; fn: () => void }[] = [];
  let seq = 0;
  return {
    tarefas,
    agendar(fn: () => void, ms: number) {
      const id = ++seq;
      tarefas.push({ id, ms, fn });
      return id;
    },
    cancelar(id: number) {
      const i = tarefas.findIndex((t) => t.id === id);
      if (i >= 0) tarefas.splice(i, 1);
    },
    disparar() {
      const pendente = tarefas.shift();
      if (pendente) pendente.fn();
    },
  };
}

test("o replay começa parado no índice informado e expõe o total de velas", () => {
  const replay = criarReplay({ velas: velasReplay() });
  assert.equal(replay.indice, 0);
  assert.equal(replay.total, 10);
  assert.equal(replay.ativo, false);
});

test("o passo avança uma vela e para no fim", () => {
  const replay = criarReplay({ velas: velasReplay(), indiceInicial: 8 });
  replay.passo();
  assert.equal(replay.indice, 9);
  replay.passo();
  assert.equal(replay.indice, 9, "não passa do último índice");
});

test("a play agenda Advances com o intervalo derivado da velocidade", () => {
  const falso = agendadorFalso();
  const replay = criarReplay({
    velas: velasReplay(),
    agendar: falso.agendar,
    cancelar: falso.cancelar,
  });
  replay.definirVelocidade(2);
  replay.play();
  assert.equal(replay.ativo, true);
  assert.equal(falso.tarefas.length, 1);
  assert.equal(falso.tarefas[0].ms, 450, "intervalo base 900ms dividido pela velocidade 2");
  falso.disparar();
  assert.equal(replay.indice, 1);
});

test("a pause cancela o agendamento e mantém o índice", () => {
  const falso = agendadorFalso();
  const replay = criarReplay({
    velas: velasReplay(),
    agendar: falso.agendar,
    cancelar: falso.cancelar,
  });
  replay.play();
  falso.disparar();
  replay.pause();
  assert.equal(replay.ativo, false);
  assert.equal(replay.indice, 1);
  assert.equal(falso.tarefas.length, 0);
});

test("o seletor de data posiciona o replay na vela correspondente", () => {
  const velas = velasReplay();
  const replay = criarReplay({ velas });
  replay.irParaData(1700000000 + 3 * 3600);
  assert.equal(replay.indice, 3);
  replay.irParaData(1700000000 + 2.5 * 3600);
  assert.equal(replay.indice, 3, "data entre velas posiciona na primeira vela futura");
});

test("o conversor de data do replay troca timestamp e input local", () => {
  const ts = 1700000000;
  const input = timestampParaInput(ts);
  assert.match(input, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  assert.equal(inputParaTimestamp(input), Math.floor(new Date(input).getTime() / 1000));
});

test("o callback de mudança é chamado a cada avanço", () => {
  const vistos: number[] = [];
  const replay = criarReplay({ velas: velasReplay(), aoMudar: (i) => vistos.push(i) });
  replay.passo();
  replay.irParaData(1700000000 + 5 * 3600);
  assert.deepEqual(vistos, [1, 5]);
});
