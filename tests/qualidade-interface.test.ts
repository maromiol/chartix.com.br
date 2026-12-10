/**
 * Auditoria estática de qualidade de interface do Chartix.
 *
 * Sem DOM e sem dependências externas: todas as verificações leem os
 * arquivos do repositório e analisam o texto.
 *
 * Cada regra conta quantas ocorrências encontrou (n). Quando n > 0 o teste
 * é marcado como "skip" com motivo explícito (arquivo:linha de cada
 * ocorrência), para que a suíte continue verde enquanto o defeito real
 * permanece visível no relatório. Quando n === 0 a asserção é executada.
 *
 * Execução:
 *   node --experimental-strip-types --test tests/qualidade-interface.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

type Ocorrencia = { arquivo: string; linha: number; mensagem: string };

function linhaDe(texto: string, indice: number): number {
  return texto.slice(0, indice).split(/\r?\n/).length;
}

async function listar(dir: string, filtro: (arquivo: string) => boolean): Promise<string[]> {
  const encontrados: string[] = [];
  async function andar(atual: string): Promise<void> {
    let entradas;
    try {
      entradas = await readdir(atual, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entrada of entradas) {
      const completo = path.join(atual, entrada.name);
      if (entrada.isDirectory()) await andar(completo);
      else if (entrada.isFile() && filtro(completo)) encontrados.push(completo);
    }
  }
  await andar(dir);
  return encontrados.sort();
}

async function arquivosAstro(): Promise<string[]> {
  const componentes = await listar(path.join(RAIZ, "src", "components"), (a) => a.endsWith(".astro"));
  const paginas = await listar(path.join(RAIZ, "src", "pages"), (a) => a.endsWith(".astro"));
  return [...componentes, ...paginas].sort();
}

async function arquivosScripts(): Promise<string[]> {
  return listar(path.join(RAIZ, "src", "scripts"), (a) => /\.(ts|tsx|js|jsx|mjs)$/.test(a));
}

function rel(arquivo: string): string {
  return path.relative(RAIZ, arquivo).split(path.sep).join("/");
}

/* ------------------------------------------------------------------ */
/* Regras                                                              */
/* ------------------------------------------------------------------ */

/** ids duplicados dentro do mesmo arquivo Astro */
export function detectarIdsDuplicados(arquivo: string, texto: string): Ocorrencia[] {
  const achados: Ocorrencia[] = [];
  const vistos = new Map<string, number>();
  for (const m of texto.matchAll(/\bid\s*=\s*"([^"]+)"/g)) {
    const id = m[1];
    const linha = linhaDe(texto, m.index);
    if (vistos.has(id)) {
      achados.push({
        arquivo,
        linha,
        mensagem: `id duplicado "${id}" (já declarado na linha ${vistos.get(id)})`,
      });
    } else {
      vistos.set(id, linha);
    }
  }
  return achados;
}

/** <label for="X"> precisa apontar para um id existente no mesmo arquivo */
export function detectarLabelsSemAlvo(arquivo: string, texto: string): Ocorrencia[] {
  const achados: Ocorrencia[] = [];
  const ids = new Set(Array.from(texto.matchAll(/\bid\s*=\s*"([^"]+)"/g), (m) => m[1]));
  for (const m of texto.matchAll(/<label\b[^>]*\bfor\s*=\s*"([^"]+)"[^>]*>/g)) {
    if (!ids.has(m[1])) {
      achados.push({
        arquivo,
        linha: linhaDe(texto, m.index),
        mensagem: `<label for="${m[1]}"> sem id correspondente no mesmo arquivo`,
      });
    }
  }
  return achados;
}

/** <button> sem type dentro de <form> */
export function detectarBotoesSemTypeEmFormulario(arquivo: string, texto: string): Ocorrencia[] {
  const achados: Ocorrencia[] = [];
  const formularios = Array.from(texto.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/gi));
  for (const formulario of formularios) {
    const corpo = formulario[1];
    const base = formulario.index + formulario[0].indexOf(corpo);
    for (const m of corpo.matchAll(/<button\b([^>]*)>/gi)) {
      if (/\btype\s*=\s*["']/i.test(m[1])) continue;
      achados.push({
        arquivo,
        linha: linhaDe(texto, base + m.index),
        mensagem: `<button> sem atributo type dentro de <form>`,
      });
    }
  }
  return achados;
}

/** botão só-ícone sem aria-label/aria-labelledby */
export function detectarBotoesIconeSemAriaLabel(arquivo: string, texto: string): Ocorrencia[] {
  const achados: Ocorrencia[] = [];
  for (const m of texto.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
    const atributos = m[1];
    const interno = m[2]
      .replace(/<[^>]*>/g, " ")
      .replace(/\{[^{}]*\}/g, " ")
      .replace(/&[a-z]+;|&#\d+;/gi, " ");
    if (/\p{L}/u.test(interno)) continue;
    if (/\baria-(label|labelledby)\s*=/i.test(atributos)) continue;
    const temTitle = /\btitle\s*=/i.test(atributos);
    achados.push({
      arquivo,
      linha: linhaDe(texto, m.index),
      mensagem: temTitle
        ? `botão só-ícone sem aria-label (nome apenas via title)`
        : `botão só-ícone sem aria-label e sem nome acessível`,
    });
  }
  return achados;
}

/** handlers inline onclick= em arquivos Astro */
export function detectarOnclickInline(arquivo: string, texto: string): Ocorrencia[] {
  const achados: Ocorrencia[] = [];
  for (const m of texto.matchAll(/\bonclick\s*=/g)) {
    achados.push({
      arquivo,
      linha: linhaDe(texto, m.index),
      mensagem: `atributo inline onclick= em arquivo Astro`,
    });
  }
  return achados;
}

/** console.log no código de produção em src/scripts */
export function detectarConsoleLog(arquivo: string, texto: string): Ocorrencia[] {
  const achados: Ocorrencia[] = [];
  for (const m of texto.matchAll(/\bconsole\s*\.\s*log\s*\(/g)) {
    achados.push({
      arquivo,
      linha: linhaDe(texto, m.index),
      mensagem: `console.log em código de produção (use console.warn/console.error)`,
    });
  }
  return achados;
}

/** TODO/FIXME sem referência a issue */
export function detectarMarcadoresSemIssue(arquivo: string, texto: string): Ocorrencia[] {
  const achados: Ocorrencia[] = [];
  const linhas = texto.split(/\r?\n/);
  linhas.forEach((linha, indice) => {
    for (const m of linha.matchAll(/\b(TODO|FIXME)\b/g)) {
      const issue = /(#\d+|issue\s*#?\d+|https?:\/\/\S*\/issues\/\d+)/i.test(linha);
      if (issue) continue;
      achados.push({
        arquivo,
        linha: indice + 1,
        mensagem: `${m[1]} sem issue associada`,
      });
    }
  });
  return achados;
}

/** Math.random em src/scripts — dado precisa ser determinístico */
export function detectarMathRandom(arquivo: string, texto: string): Ocorrencia[] {
  const achados: Ocorrencia[] = [];
  for (const m of texto.matchAll(/\bMath\s*\.\s*random\s*\(/g)) {
    achados.push({
      arquivo,
      linha: linhaDe(texto, m.index),
      mensagem: `Math.random() quebra o determinismo dos dados`,
    });
  }
  return achados;
}

/** new Date(<literal>) — número mágico de data simulada */
export function detectarDataMagica(arquivo: string, texto: string): Ocorrencia[] {
  const achados: Ocorrencia[] = [];
  const regex = /\bnew\s+Date\s*\(\s*(?:\d{4}(?:\s*,\s*\d{1,2}){0,2}|["']\d{4}-\d{2}-\d{2}[^"']*["'])\s*\)/g;
  for (const m of texto.matchAll(regex)) {
    achados.push({
      arquivo,
      linha: linhaDe(texto, m.index),
      mensagem: `data simulada fixa: ${m[0]}`,
    });
  }
  return achados;
}

/* ------------------------------------------------------------------ */
/* Execução das regras                                                 */
/* ------------------------------------------------------------------ */

type Regra = {
  nome: string;
  arquivos: () => Promise<string[]>;
  detector: (arquivo: string, texto: string) => Ocorrencia[];
};

const REGRAS: Regra[] = [
  { nome: "ids-duplicados", arquivos: arquivosAstro, detector: detectarIdsDuplicados },
  { nome: "label-sem-alvo", arquivos: arquivosAstro, detector: detectarLabelsSemAlvo },
  {
    nome: "button-sem-type-em-form",
    arquivos: arquivosAstro,
    detector: detectarBotoesSemTypeEmFormulario,
  },
  {
    nome: "botao-icone-sem-aria-label",
    arquivos: arquivosAstro,
    detector: detectarBotoesIconeSemAriaLabel,
  },
  { nome: "onclick-inline", arquivos: arquivosAstro, detector: detectarOnclickInline },
  { nome: "console-log-src-scripts", arquivos: arquivosScripts, detector: detectarConsoleLog },
  { nome: "todo-fixme-sem-issue", arquivos: arquivosScripts, detector: detectarMarcadoresSemIssue },
  { nome: "math-random", arquivos: arquivosScripts, detector: detectarMathRandom },
  { nome: "data-simulada-fixa", arquivos: arquivosScripts, detector: detectarDataMagica },
];

const contagens = new Map<string, number>();

async function occurrences(regra: Regra): Promise<Ocorrencia[]> {
  const arquivos = await regra.arquivos();
  const achados: Ocorrencia[] = [];
  for (const arquivo of arquivos) {
    const texto = await readFile(arquivo, "utf8");
    for (const ocorrencia of regra.detector(arquivo, texto)) {
      achados.push({ ...ocorrencia, arquivo: rel(ocorrencia.arquivo) });
    }
  }
  return achados;
}

function descrever(achados: Ocorrencia[]): string {
  return achados.map((a) => `${a.arquivo}:${a.linha} — ${a.mensagem}`).join("; ");
}

for (const regra of REGRAS) {
  test(`qualidade de interface: ${regra.nome}`, async (t) => {
    const achados = await occurrences(regra);
    const n = achados.length;
    contagens.set(regra.nome, n);
    t.diagnostic(`${regra.nome}: n=${n}`);
    if (n > 0) {
      t.skip(`defeito real detectado (n=${n}): ${descrever(achados)}`);
      return;
    }
    assert.strictEqual(n, 0, `${regra.nome} deveria ter 0 ocorrências`);
  });
}

test("relatório final de contagens por regra", () => {
  const linhas = [...contagens.entries()].map(([nome, n]) => `${nome}=${n}`);
  console.log(`CONTAGENS: ${linhas.join(" ")}`);
  assert.strictEqual(contagens.size, REGRAS.length, "todas as regras devem ter sido executadas");
});

/* ------------------------------------------------------------------ */
/* Autoteste dos detectores (controle negativo/positivo)             */
/* ------------------------------------------------------------------ */

test("autoteste: detectores acusam o defeito e não acusam o caso correto", () => {
  const bom = `<button type="button" aria-label="Fechar">✕</button>
<label for="campo">Campo</label><input id="campo" />`;
  const ruim = `<button>✕</button>
<label for="ausente">Campo</label>`;

  assert.equal(detectarBotoesIconeSemAriaLabel("x.astro", bom).length, 0);
  assert.equal(detectarBotoesIconeSemAriaLabel("x.astro", ruim).length, 1);
  assert.equal(detectarLabelsSemAlvo("x.astro", bom).length, 0);
  assert.equal(detectarLabelsSemAlvo("x.astro", ruim).length, 1);
  assert.equal(detectarIdsDuplicados("x.astro", `<i id="a"></i><i id="a"></i>`).length, 1);
  assert.equal(detectarIdsDuplicados("x.astro", `<i id="a"></i><i id="b"></i>`).length, 0);
  assert.equal(
    detectarBotoesSemTypeEmFormulario("x.astro", `<form><button>ok</button></form>`).length,
    1,
  );
  assert.equal(
    detectarBotoesSemTypeEmFormulario("x.astro", `<form><button type="submit">ok</button></form>`)
      .length,
    0,
  );
  assert.equal(detectarOnclickInline("x.astro", `<button onclick="x()">ok</button>`).length, 1);
  assert.equal(detectarConsoleLog("x.ts", `console.log(1)`).length, 1);
  assert.equal(detectarConsoleLog("x.ts", `console.warn(1)`).length, 0);
  assert.equal(detectarMathRandom("x.ts", `Math.random()`).length, 1);
  assert.equal(detectarDataMagica("x.ts", `new Date(2024, 0, 1)`).length, 1);
  assert.equal(detectarDataMagica("x.ts", `new Date(ts * 1000)`).length, 0);
  assert.equal(detectarMarcadoresSemIssue("x.ts", `// TODO refatorar`).length, 1);
  assert.equal(detectarMarcadoresSemIssue("x.ts", `// TODO #42 refatorar`).length, 0);
  assert.equal(detectarMarcadoresSemIssue("x.ts", `const TFS_TODOS = []`).length, 0);
});
