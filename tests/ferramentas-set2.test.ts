/**
 * Testes do catálogo de ferramentas avançadas (`src/scripts/ferramentas-set2.ts`).
 *
 * Executar com:
 *   E:/Tools/node/node.exe --experimental-strip-types --test tests/ferramentas-set2.test.ts
 *
 * Para cada ferramenta são verificados:
 *  - caso numérico com resultado EXATO (a conta está comentada no teste);
 *  - caso degenerado (pontos coincidentes / divisão por zero);
 *  - invariância de escala (multiplicar preços e/ou tempos por k mantém o
 *    formato do resultado).
 *
 * Convenção de âncoras: `{ t: segundos (epoch), p: preço }`.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  NIVEIS_FIB_LEQUE,
  ancorar,
  caixaGann,
  canalDeRegressao,
  eliotOndas,
  escada,
  formasGeometricas,
  forquilhasDeTempo,
  garfoGann,
  lequeFibonacci,
  medicaoDeBarras,
  medicaoPorcentual,
  medidaRiscoRetorno,
  padraoXABCD,
  polilinha,
  retanguloRotacionado,
  segmentosDePreco,
  trianguloIsosceles,
  trianguloRetangular,
  type Ancora,
} from "../src/scripts/ferramentas-set2.ts";

/** compara números com tolerância */
function perto(a: number, b: number, eps = 1e-9): void {
  assert.ok(Math.abs(a - b) < eps, `esperado ${b}, obtido ${a}`);
}

/** compara âncoras com tolerância */
function ancPerto(a: Ancora, t: number, p: number, eps = 1e-9): void {
  assert.ok(Math.abs(a.t - t) < eps, `t: esperado ${t}, obtido ${a.t}`);
  assert.ok(Math.abs(a.p - p) < eps, `p: esperado ${p}, obtido ${a.p}`);
}

/* ==================================================================== 1) leque de Fibonacci */

describe("lequeFibonacci", () => {
  test("caso numérico: base (0,0), âncora de direção (10,20)", () => {
    // dt = 10 − 0 = 10 ; dp = 20 − 0 = 20
    // nível 0,5 → b = { t: 0 + 10 = 10, p: 0 + 0,5·20 = 10 } ; inclinação = 0,5·20/10 = 1
    // nível 1   → b = { t: 10, p: 0 + 1·20 = 20 }            ; inclinação = 1·20/10 = 2
    const linhas = lequeFibonacci({ t: 0, p: 0 }, { t: 10, p: 20 }, [0.5, 1]);
    assert.equal(linhas.length, 2);
    ancPerto(linhas[0].a, 0, 0);
    ancPerto(linhas[0].b, 10, 10);
    perto(linhas[0].inclinacao, 1);
    ancPerto(linhas[1].b, 10, 20);
    perto(linhas[1].inclinacao, 2);
  });

  test("níveis padrão do leque são 0,236 … 1", () => {
    assert.deepEqual(NIVEIS_FIB_LEQUE, [0.236, 0.382, 0.5, 0.618, 0.786, 1]);
    assert.equal(lequeFibonacci({ t: 0, p: 0 }, { t: 10, p: 20 }).length, 6);
  });

  test("degenerado: âncoras com o mesmo tempo devolvem lista vazia", () => {
    assert.deepEqual(lequeFibonacci({ t: 5, p: 0 }, { t: 5, p: 20 }, [0.5]), []);
  });

  test("invariância de escala: preço e tempo × k mantém a inclinação", () => {
    const k = 3;
    const a = lequeFibonacci({ t: 0, p: 0 }, { t: 10, p: 20 }, [0.5, 1]);
    const b = lequeFibonacci({ t: 0, p: 0 }, { t: 10 * k, p: 20 * k }, [0.5, 1]);
    // inclinação = Δp/Δt não muda ao escalar os dois eixos
    perto(a[0].inclinacao, b[0].inclinacao);
    perto(a[1].inclinacao, b[1].inclinacao);
    // e os pontos escalam linearmente
    ancPerto(b[0].b, 10 * k, 10 * k);
    ancPerto(b[1].b, 10 * k, 20 * k);
  });
});

/* ==================================================================== 2) garfo de Gann */

describe("garfoGann", () => {
  test("caso numérico: base (0,0), direção (10,20), 2 passos → 1x2, 1x1, 2x1", () => {
    // dt = 10 ; dp = 20
    // 1x2 → fator 1/2 : b = (10, 0 + 0,5·20 = 10) ; inclinação = 0,5·20/10 = 1
    // 1x1 → fator 1   : b = (10, 20)                       ; inclinação = 2
    // 2x1 → fator 2   : b = (10, 0 + 2·20 = 40)             ; inclinação = 4
    const raios = garfoGann({ t: 0, p: 0 }, { t: 10, p: 20 }, 2);
    assert.equal(raios.length, 3);
    assert.deepEqual(raios.map((r) => r.rotulo), ["1x2", "1x1", "2x1"]);
    ancPerto(raios[0].b, 10, 10);
    perto(raios[0].inclinacao, 1);
    ancPerto(raios[1].b, 10, 20);
    perto(raios[1].inclinacao, 2);
    ancPerto(raios[2].b, 10, 40);
    perto(raios[2].inclinacao, 4);
  });

  test("1 passo devolve apenas o raio 1x1", () => {
    const raios = garfoGann({ t: 0, p: 0 }, { t: 10, p: 20 }, 1);
    assert.equal(raios.length, 1);
    assert.equal(raios[0].rotulo, "1x1");
  });

  test("degenerado: mesmo tempo ou passos < 1 devolvem lista vazia", () => {
    assert.deepEqual(garfoGann({ t: 3, p: 0 }, { t: 3, p: 20 }, 2), []);
    assert.deepEqual(garfoGann({ t: 0, p: 0 }, { t: 10, p: 20 }, 0), []);
  });

  test("invariância de escala: escalar preço e tempo preserva as inclinações", () => {
    const k = 4;
    const a = garfoGann({ t: 0, p: 0 }, { t: 10, p: 20 }, 2);
    const b = garfoGann({ t: 0, p: 0 }, { t: 10 * k, p: 20 * k }, 2);
    for (let i = 0; i < a.length; i++) perto(a[i].inclinacao, b[i].inclinacao);
  });
});

/* ==================================================================== 3) caixa de Gann */

describe("caixaGann", () => {
  test("caso numérico: base (0,0), passo 8, 8 divisões", () => {
    // cantos: (0,0) → (8,0) → (8,8) → (0,8)
    // linhas de preço: p = 0, 1, 2 … 8  (9 linhas)
    // linhas de tempo: t = 0, 1, 2 … 8  (9 linhas)
    const caixa = caixaGann({ t: 0, p: 0 }, 8, 8);
    assert.ok(caixa);
    assert.equal(caixa.tamanho, 8);
    assert.equal(caixa.divisoes, 8);
    ancPerto(caixa.cantos[1], 8, 0);
    ancPerto(caixa.cantos[2], 8, 8);
    ancPerto(caixa.cantos[3], 0, 8);
    assert.equal(caixa.linhasPreco.length, 9);
    assert.equal(caixa.linhasTempo.length, 9);
    perto(caixa.linhasPreco[3].p, 3);
    perto(caixa.linhasTempo[5].t, 5);
  });

  test("degenerado: passo <= 0 ou divisoes < 1 devolvem null", () => {
    assert.equal(caixaGann({ t: 0, p: 0 }, 0), null);
    assert.equal(caixaGann({ t: 0, p: 0 }, -5), null);
    assert.equal(caixaGann({ t: 0, p: 0 }, 8, 0), null);
  });

  test("invariância de escala: passo × k escala a caixa inteira", () => {
    const k = 2;
    const a = caixaGann({ t: 0, p: 0 }, 8);
    const b = caixaGann({ t: 0, p: 0 }, 8 * k);
    assert.ok(a && b);
    ancPerto(b.cantos[2], 8 * k, 8 * k);
    perto(b.linhasPreco[3].p, a.linhasPreco[3].p * k);
  });
});

/* ==================================================================== 4) Elliott */

describe("eliotOndas", () => {
  const impulso: Ancora[] = [
    { t: 0, p: 100 },
    { t: 10, p: 110 },
    { t: 20, p: 105 },
    { t: 30, p: 130 },
    { t: 40, p: 125 },
    { t: 50, p: 150 },
  ];

  test("caso numérico: 6 âncoras → impulso com ondas 1..5", () => {
    // onda 1: 100→110 (alta, amplitude 10, duração 10)
    // onda 2: 110→105 (baixa, amplitude 5)
    // onda 3: 105→130 (alta, amplitude 25)
    // onda 4: 130→125 (baixa, amplitude 5)
    // onda 5: 125→150 (alta, amplitude 25)
    const r = eliotOndas(impulso);
    assert.ok(r);
    assert.equal(r.tipo, "impulso");
    assert.equal(r.ondas.length, 5);
    assert.deepEqual(r.ondas.map((o) => o.rotulo), ["1", "2", "3", "4", "5"]);
    assert.equal(r.ondas[0].direcao, "alta");
    perto(r.ondas[0].amplitude, 10);
    perto(r.ondas[0].duracao, 10);
    assert.equal(r.ondas[1].direcao, "baixa");
    perto(r.ondas[1].amplitude, 5);
    perto(r.ondas[2].amplitude, 25);
    assert.deepEqual(r.avisos, []);
  });

  test("caso numérico: 4 âncoras → correção A, B, C", () => {
    const r = eliotOndas([
      { t: 0, p: 150 },
      { t: 10, p: 140 },
      { t: 20, p: 145 },
      { t: 30, p: 130 },
    ]);
    assert.ok(r);
    assert.equal(r.tipo, "correcao");
    assert.deepEqual(r.ondas.map((o) => o.rotulo), ["A", "B", "C"]);
    perto(r.ondas[0].amplitude, 10);
    perto(r.ondas[1].amplitude, 5);
    perto(r.ondas[2].amplitude, 15);
  });

  test("detecta onda 3 mais curta e sobreposição da onda 4", () => {
    const r = eliotOndas([
      { t: 0, p: 100 },
      { t: 10, p: 120 },
      { t: 20, p: 115 },
      { t: 30, p: 118 },
      { t: 40, p: 110 },
      { t: 50, p: 140 },
    ]);
    assert.ok(r);
    // onda 3 (3) é menor que onda 1 (20) e onda 5 (30) → violação
    // onda 4 termina em 110 <= 120 (topo da onda 1) → sobreposição
    assert.equal(r.avisos.length, 2);
  });

  test("degenerado: pontos coincidentes ou contagem errada devolvem null", () => {
    const iguais: Ancora[] = Array.from({ length: 6 }, () => ({ t: 1, p: 1 }));
    assert.equal(eliotOndas(iguais), null);
    assert.equal(eliotOndas(impulso.slice(0, 5)), null);
    assert.equal(eliotOndas([]), null);
  });

  test("invariância de escala: preços × k escalam as amplitudes", () => {
    const k = 10;
    const r = eliotOndas(impulso.map((a) => ({ t: a.t, p: a.p * k })));
    assert.ok(r);
    perto(r.ondas[0].amplitude, 100);
    perto(r.ondas[2].amplitude, 250);
    assert.deepEqual(r.avisos, []);
  });
});

/* ==================================================================== 5) XABCD */

describe("padraoXABCD", () => {
  test("caso canônico: X=0, A=1, B=0,5, C=1,5 → D = 1,75", () => {
    // |AB| = |0,5 − 1| = 0,5 ; |BC| = |1,5 − 0,5| = 1,0 → razão r = 0,5
    // D.p = C.p + r·(A.p − B.p) = 1,5 + 0,5·(1 − 0,5) = 1,75
    // D.t = C.t + |A.t − B.t| = 3 + 1 = 4
    const r = padraoXABCD([
      { t: 0, p: 0 },
      { t: 1, p: 1 },
      { t: 2, p: 0.5 },
      { t: 3, p: 1.5 },
    ]);
    assert.ok(r);
    perto(r.razao, 0.5);
    ancPerto(r.D, 4, 1.75);
    assert.equal(r.segmentos.length, 4);
    assert.deepEqual(r.segmentos.map((s) => s.rotulo), ["XA", "AB", "BC", "CD"]);
  });

  test("degenerado: A=B, B=C ou contagem errada devolvem null", () => {
    assert.equal(padraoXABCD([{ t: 0, p: 0 }, { t: 1, p: 1 }, { t: 2, p: 1 }, { t: 3, p: 1.5 }]), null);
    assert.equal(padraoXABCD([{ t: 0, p: 0 }, { t: 1, p: 1 }, { t: 2, p: 0.5 }, { t: 3, p: 0.5 }]), null);
    assert.equal(padraoXABCD([{ t: 0, p: 0 }, { t: 1, p: 1 }]), null);
  });

  test("invariância de escala: preços × k escalam D, razão não muda", () => {
    const k = 100;
    const base = [
      { t: 0, p: 0 },
      { t: 1, p: 1 },
      { t: 2, p: 0.5 },
      { t: 3, p: 1.5 },
    ];
    const a = padraoXABCD(base);
    const b = padraoXABCD(base.map((x) => ({ t: x.t, p: x.p * k })));
    assert.ok(a && b);
    perto(b.razao, a.razao);
    perto(b.D.p, a.D.p * k);
  });
});

/* ==================================================================== 6) forquilhas de tempo */

describe("forquilhasDeTempo", () => {
  test("caso numérico: (0,10) → (100,20) em 4 divisões", () => {
    // span = 100 ; frações 0, 0,25, 0,5, 0,75, 1 → t = 0, 25, 50, 75, 100
    // cada linha vertical vai de p = 10 (mínimo) até p = 20 (máximo)
    const f = forquilhasDeTempo([{ t: 0, p: 10 }, { t: 100, p: 20 }], 4);
    assert.ok(f);
    assert.equal(f.divisoes, 4);
    assert.equal(f.linhas.length, 5);
    assert.deepEqual(f.linhas.map((l) => l.t), [0, 25, 50, 75, 100]);
    perto(f.linhas[2].fracao, 0.5);
    ancPerto(f.linhas[1].a, 25, 10);
    ancPerto(f.linhas[1].b, 25, 20);
  });

  test("degenerado: mesmo tempo, divisoes < 1 ou < 2 âncoras devolvem null", () => {
    assert.equal(forquilhasDeTempo([{ t: 7, p: 1 }, { t: 7, p: 2 }], 4), null);
    assert.equal(forquilhasDeTempo([{ t: 0, p: 1 }, { t: 10, p: 2 }], 0), null);
    assert.equal(forquilhasDeTempo([{ t: 0, p: 1 }], 4), null);
  });

  test("invariância de escala: tempos × k escalam as divisões", () => {
    const k = 3;
    const f = forquilhasDeTempo([{ t: 0, p: 10 }, { t: 100 * k, p: 20 }], 4);
    assert.ok(f);
    assert.deepEqual(f.linhas.map((l) => l.t), [0, 25 * k, 50 * k, 75 * k, 100 * k]);
  });
});

/* ==================================================================== 7) polilinha */

describe("polilinha", () => {
  test("caso numérico: 2 âncoras com 2 segmentos por trecho", () => {
    // trecho (0,0) → (10,20) dividido em 2: (5,10) e (10,20)
    const pts = polilinha([{ t: 0, p: 0 }, { t: 10, p: 20 }], 2);
    assert.equal(pts.length, 3);
    ancPerto(pts[0], 0, 0);
    ancPerto(pts[1], 5, 10);
    ancPerto(pts[2], 10, 20);
  });

  test("default de 16 segmentos por trecho", () => {
    assert.equal(polilinha([{ t: 0, p: 0 }, { t: 10, p: 20 }]).length, 17);
  });

  test("degenerado: âncoras repetidas não geram pontos duplicados", () => {
    const pts = polilinha([{ t: 0, p: 0 }, { t: 0, p: 0 }, { t: 10, p: 20 }], 2);
    assert.equal(pts.length, 3);
    ancPerto(pts[0], 0, 0);
    ancPerto(pts[1], 5, 10);
    ancPerto(pts[2], 10, 20);
  });

  test("com menos de 2 âncoras devolve cópia das âncoras", () => {
    const um = polilinha([{ t: 3, p: 7 }], 4);
    assert.equal(um.length, 1);
    ancPerto(um[0], 3, 7);
  });

  test("invariância de escala: a interpolação é linear e escala", () => {
    const k = 5;
    const a = polilinha([{ t: 0, p: 0 }, { t: 10, p: 20 }], 2);
    const b = polilinha([{ t: 0, p: 0 }, { t: 10 * k, p: 20 * k }], 2);
    ancPerto(b[1], 5 * k, 10 * k);
    ancPerto(b[2], 10 * k, 20 * k);
  });
});

/* ==================================================================== 8) formas geométricas */

describe("formasGeometricas", () => {
  test("triângulo retângulo: ângulo reto em a", () => {
    // a = (0,0), b = (1,0) → terceiro vértice = (a.t − dp, a.p + dt) = (0,1)
    const tri = trianguloRetangular({ t: 0, p: 0 }, { t: 1, p: 0 });
    assert.ok(tri);
    assert.equal(tri.length, 3);
    ancPerto(tri[0], 0, 0);
    ancPerto(tri[1], 1, 0);
    ancPerto(tri[2], 0, 1);
    // vetores (1,0) e (0,1) são perpendiculares
    perto((tri[1].t - tri[0].t) * (tri[2].t - tri[0].t) + (tri[1].p - tri[0].p) * (tri[2].p - tri[0].p), 0);
  });

  test("triângulo isósceles: base (0,0)–(2,0) → vértice (1,1)", () => {
    // meio = (1,0) ; comprimento = 2 ; unitário perpendicular = (0,1) ; lado = 1
    const tri = trianguloIsosceles({ t: 0, p: 0 }, { t: 2, p: 0 });
    assert.ok(tri);
    ancPerto(tri[2], 1, 1);
    // os dois lados têm o mesmo comprimento: √2
    const l1 = Math.hypot(tri[2].t - tri[0].t, tri[2].p - tri[0].p);
    const l2 = Math.hypot(tri[2].t - tri[1].t, tri[2].p - tri[1].p);
    perto(l1, l2);
    perto(l1, Math.SQRT2);
  });

  test("escada: (0,0) → (4,8) em 2 degraus", () => {
    // degraus: (0,0) → (2,0) → (2,4) → (4,4) → (4,8)
    const e = escada({ t: 0, p: 0 }, { t: 4, p: 8 }, 2);
    assert.ok(e);
    assert.equal(e.length, 5);
    ancPerto(e[0], 0, 0);
    ancPerto(e[1], 2, 0);
    ancPerto(e[2], 2, 4);
    ancPerto(e[3], 4, 4);
    ancPerto(e[4], 4, 8);
  });

  test("retângulo rotacionado: centro (0,0), cantos (2,0) e (0,3)", () => {
    const r = retanguloRotacionado({ t: 0, p: 0 }, { t: 2, p: 0 }, { t: 0, p: 3 });
    assert.ok(r);
    assert.equal(r.length, 4);
    ancPerto(r[0], 0, 0);
    ancPerto(r[1], 2, 0);
    ancPerto(r[2], 2, 3);
    ancPerto(r[3], 0, 3);
  });

  test("degenerado: vértices coincidentes devolvem null", () => {
    assert.equal(trianguloRetangular({ t: 1, p: 1 }, { t: 1, p: 1 }), null);
    assert.equal(trianguloIsosceles({ t: 1, p: 1 }, { t: 1, p: 1 }), null);
    assert.equal(escada({ t: 1, p: 1 }, { t: 1, p: 1 }, 3), null);
    assert.equal(retanguloRotacionado({ t: 0, p: 0 }, { t: 0, p: 0 }, { t: 1, p: 1 }), null);
  });

  test("invariância de escala: todos os vértices escalam linearmente", () => {
    const k = 3;
    const tri = trianguloRetangular({ t: 0, p: 0 }, { t: 1 * k, p: 0 });
    assert.ok(tri);
    ancPerto(tri[2], 0, 1 * k);
    const iso = trianguloIsosceles({ t: 0, p: 0 }, { t: 2 * k, p: 0 });
    assert.ok(iso);
    ancPerto(iso[2], 1 * k, 1 * k);
    const e = escada({ t: 0, p: 0 }, { t: 4 * k, p: 8 * k }, 2);
    assert.ok(e);
    ancPerto(e[2], 2 * k, 4 * k);
    const rr = retanguloRotacionado({ t: 0, p: 0 }, { t: 2 * k, p: 0 }, { t: 0, p: 3 * k });
    assert.ok(rr);
    ancPerto(rr[2], 2 * k, 3 * k);
  });

  test("o agrupador formasGeometricas expõe as quatro formas", () => {
    assert.deepEqual(Object.keys(formasGeometricas).sort(), [
      "escada",
      "retanguloRotacionado",
      "trianguloIsosceles",
      "trianguloRetangular",
    ]);
  });
});

/* ==================================================================== 9) regressão e canal */

describe("segmentosDePreco", () => {
  test("caso numérico: mínimos quadrados sobre (0,2), (1,4), (2,5)", () => {
    // n = 3 ; Σt = 3 ; Σp = 11 ; Σtp = 0·2 + 1·4 + 2·5 = 14 ; Σt² = 5 ; Σp² = 45
    // den = 3·5 − 3² = 6
    // coeficiente = (3·14 − 3·11)/6 = 9/6 = 1,5
    // intercepto = (11 − 1,5·3)/3 = 6,5/3 = 13/6
    // resíduos: 2 − 13/6 = −1/6 ; 4 − 11/3 = 1/3 ; 5 − 31/6 = −1/6
    // Σres² = 1/36 + 1/9 + 1/36 = 1/6 → desvio = √(1/18)
    // sst = 45 − 121/3 = 14/3 ; r² = 1 − (1/6)/(14/3) = 1 − 1/28 = 27/28
    const r = segmentosDePreco([{ t: 0, p: 2 }, { t: 1, p: 4 }, { t: 2, p: 5 }]);
    assert.ok(r);
    perto(r.coeficiente, 1.5);
    perto(r.intercepto, 13 / 6);
    perto(r.desvio, Math.sqrt(1 / 18));
    perto(r.r2, 27 / 28);
  });

  test("degenerado: menos de 2 pontos ou mesmo tempo devolvem null", () => {
    assert.equal(segmentosDePreco([{ t: 1, p: 1 }]), null);
    assert.equal(segmentosDePreco([{ t: 2, p: 1 }, { t: 2, p: 3 }]), null);
    assert.equal(segmentosDePreco([]), null);
  });

  test("invariância de escala: preço × k escala coeficiente, intercepto e desvio", () => {
    const k = 3;
    const a = segmentosDePreco([{ t: 0, p: 2 }, { t: 1, p: 4 }, { t: 2, p: 5 }]);
    const b = segmentosDePreco([{ t: 0, p: 6 }, { t: 1, p: 12 }, { t: 2, p: 15 }]);
    assert.ok(a && b);
    perto(b.coeficiente, a.coeficiente * k);
    perto(b.intercepto, a.intercepto * k);
    perto(b.desvio, a.desvio * k);
    perto(b.r2, a.r2);
  });
});

describe("canalDeRegressao", () => {
  test("caso numérico: canal com 2 desvios sobre a mesma regressão", () => {
    // regressão: p(t) = 1,5·t + 13/6 ; desvio = √(1/18) ; deslocamento = 2·√(1/18)
    const c = canalDeRegressao([{ t: 0, p: 2 }, { t: 1, p: 4 }, { t: 2, p: 5 }], 2);
    assert.ok(c);
    const off = 2 * Math.sqrt(1 / 18);
    ancPerto(c.central.a, 0, 13 / 6);
    ancPerto(c.central.b, 2, 1.5 * 2 + 13 / 6);
    ancPerto(c.superior.a, 0, 13 / 6 + off);
    ancPerto(c.inferior.b, 2, 1.5 * 2 + 13 / 6 - off);
    assert.equal(c.desvios, 2);
    perto(c.reta.coeficiente, 1.5);
  });

  test("degenerado: mesmas condições da regressão devolvem null", () => {
    assert.equal(canalDeRegressao([{ t: 1, p: 1 }]), null);
    assert.equal(canalDeRegressao([{ t: 1, p: 1 }, { t: 1, p: 2 }]), null);
  });

  test("invariância de escala: o canal inteiro escala com os preços", () => {
    const k = 10;
    const pts = [{ t: 0, p: 2 }, { t: 1, p: 4 }, { t: 2, p: 5 }];
    const a = canalDeRegressao(pts);
    const b = canalDeRegressao(pts.map((p) => ({ t: p.t, p: p.p * k })));
    assert.ok(a && b);
    perto(b.superior.a.p, a.superior.a.p * k);
    perto(b.inferior.b.p, a.inferior.b.p * k);
  });
});

/* ==================================================================== 10) medições */

describe("medicaoPorcentual", () => {
  test("caso numérico: 100 → 110 = +10%", () => {
    const m = medicaoPorcentual(100, 110);
    assert.ok(m);
    perto(m.variacao, 10);
    perto(m.percentual, 10);
    assert.equal(m.direcao, "alta");
  });

  test("caso numérico: 200 → 150 = −25%", () => {
    const m = medicaoPorcentual(200, 150);
    assert.ok(m);
    perto(m.variacao, -50);
    perto(m.percentual, -25);
    assert.equal(m.direcao, "baixa");
  });

  test("aceita âncoras além de números", () => {
    const m = medicaoPorcentual({ t: 0, p: 50 }, { t: 10, p: 75 });
    assert.ok(m);
    perto(m.percentual, 50);
  });

  test("degenerado: preço inicial 0 devolve null", () => {
    assert.equal(medicaoPorcentual(0, 110), null);
  });

  test("invariância de escala: o percentual não muda ao multiplicar os preços", () => {
    const a = medicaoPorcentual(100, 110);
    const b = medicaoPorcentual(1000, 1100);
    assert.ok(a && b);
    perto(b.percentual, a.percentual);
  });
});

describe("medicaoDeBarras", () => {
  test("caso numérico: 7200 s com barra de 3600 s = 2 barras", () => {
    const m = medicaoDeBarras({ t: 0, p: 1 }, { t: 7200, p: 2 }, 3600);
    assert.ok(m);
    perto(m.segundos, 7200);
    perto(m.barras, 2);
    perto(m.horas, 2);
    perto(m.dias, 7200 / 86400);
  });

  test("degenerado: duração de barra <= 0 devolve null", () => {
    assert.equal(medicaoDeBarras({ t: 0, p: 1 }, { t: 7200, p: 2 }, 0), null);
    assert.equal(medicaoDeBarras({ t: 0, p: 1 }, { t: 7200, p: 2 }, -60), null);
  });

  test("invariância de escala: tempos × k escalam as barras", () => {
    const k = 3;
    const a = medicaoDeBarras({ t: 0, p: 1 }, { t: 7200, p: 2 }, 3600);
    const b = medicaoDeBarras({ t: 0, p: 1 }, { t: 7200 * k, p: 2 }, 3600);
    assert.ok(a && b);
    perto(b.barras, a.barras * k);
  });
});

/* ==================================================================== 11) risco/retorno */

describe("medidaRiscoRetorno", () => {
  test("caso numérico: entrada 100, stop 90, alvo 120 → R = 2 (long)", () => {
    const r = medidaRiscoRetorno(100, 90, 120);
    assert.ok(r);
    perto(r.risco, 10);
    perto(r.retorno, 20);
    perto(r.razaoR, 2);
    assert.equal(r.direcao, "long");
  });

  test("caso numérico: entrada 100, stop 110, alvo 80 → R = 2 (short)", () => {
    const r = medidaRiscoRetorno(100, 110, 80);
    assert.ok(r);
    perto(r.risco, 10);
    perto(r.retorno, 20);
    perto(r.razaoR, 2);
    assert.equal(r.direcao, "short");
  });

  test("aceita âncoras", () => {
    // entrada 100, stop 95, alvo 115 → risco 5, retorno 15 → R = 3
    const r = medidaRiscoRetorno({ t: 0, p: 100 }, { t: 1, p: 95 }, { t: 2, p: 115 });
    assert.ok(r);
    perto(r.risco, 5);
    perto(r.retorno, 15);
    perto(r.razaoR, 3);
  });

  test("degenerado: stop igual à entrada devolve null", () => {
    assert.equal(medidaRiscoRetorno(100, 100, 120), null);
  });

  test("invariância de escala: os preços × k não alteram R", () => {
    const a = medidaRiscoRetorno(100, 90, 120);
    const b = medidaRiscoRetorno(1000, 900, 1200);
    assert.ok(a && b);
    perto(b.razaoR, a.razaoR);
  });
});

/* ==================================================================== auxiliares */

describe("ancorar", () => {
  test("número vira âncora com o tempo informado", () => {
    const a = ancorar(15, 42);
    assert.ok(a);
    ancPerto(a, 42, 15);
  });

  test("âncora é devolvida intacta", () => {
    const a = ancorar({ t: 7, p: 3 }, 42);
    assert.ok(a);
    ancPerto(a, 7, 3);
  });

  test("valores não finitos devolvem null", () => {
    assert.equal(ancorar(Number.NaN, 1), null);
    assert.equal(ancorar(1, Number.POSITIVE_INFINITY), null);
  });
});
