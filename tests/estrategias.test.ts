import test from "node:test";
import assert from "node:assert/strict";

const { cruzamentoMedias } = await import("../src/scripts/estrategias.ts");

interface Vela {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function velas(fechos: number[]): Vela[] {
  return fechos.map((c, i) => ({
    time: 1700000000 + i * 3600,
    open: c,
    high: c,
    low: c,
    close: c,
    volume: 1,
  }));
}

test("o cruzamento de médias sinaliza compra quando a rápida cruza a lenta para cima", () => {
  const estrategia = cruzamentoMedias({ rapida: 2, lenta: 3 });
  const serie = velas([10, 9, 8, 9, 10, 11, 12, 13]);
  const sinais: (string | null)[] = [];
  for (let i = 0; i < serie.length; i++) {
    sinais.push(estrategia.sinal({ indice: i, velas: serie.slice(0, i + 1) }));
  }
  assert.equal(sinais[2], null, "sem histórico suficiente não há sinal");
  assert.ok(sinais.includes("compra"), "deve haver um sinal de compra");
});

test("o cruzamento de médias sinaliza venda quando a rápida cruza a lenta para baixo", () => {
  const estrategia = cruzamentoMedias({ rapida: 2, lenta: 3 });
  const serie = velas([10, 12, 14, 15, 14, 12, 10, 8]);
  const sinais: (string | null)[] = [];
  for (let i = 0; i < serie.length; i++) {
    sinais.push(estrategia.sinal({ indice: i, velas: serie.slice(0, i + 1) }));
  }
  assert.ok(sinais.includes("venda"), "deve haver um sinal de venda");
});

test("a estratégia só enxerga as velas até o índice informado", () => {
  const estrategia = cruzamentoMedias({ rapida: 2, lenta: 3 });
  const serie = velas([10, 11, 12, 13, 14, 15]);
  const comPassado = estrategia.sinal({ indice: 2, velas: serie.slice(0, 3) });
  const comFuturo = estrategia.sinal({ indice: 2, velas: serie });
  assert.equal(comPassado, comFuturo);
});

test("o registro de estratégias expõe o cruzamento de médias", async () => {
  const mod = await import("../src/scripts/estrategias.ts");
  assert.equal(typeof mod.REGISTRO_ESTRATEGIAS.cruzamento_ema, "function");
});
