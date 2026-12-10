#!/usr/bin/env node
/**
 * Runner da suíte de testes do Chartix.
 *
 * Executa APENAS os arquivos de teste dos indicadores (base + extras), sem
 * depender de qualquer pacote externo — só o runner nativo do Node.
 *
 *   E:/Tools/node/node.exe --experimental-strip-types tests/rodar.testes.mjs
 *
 * Saída: resumo por suíte e código de saída 1 se houver qualquer falha.
 */

import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { existsSync } from "node:fs";

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = join(aqui, "..");

const ARQUIVOS = [
  join(raiz, "tests", "indicadores.test.ts"),
  join(raiz, "tests", "indicadores-extras.test.ts"),
  join(raiz, "tests", "indicadores-set2.test.ts"),
  join(raiz, "tests", "ferramentas-set2.test.ts"),
  join(raiz, "tests", "orderflow.test.ts"),
  join(raiz, "tests", "gestao-risco.test.ts"),
  join(raiz, "tests", "screener.test.ts"),
  join(raiz, "tests", "qualidade-dados.test.ts"),
  join(raiz, "tests", "draw.test.ts"),
  join(raiz, "tests", "metricas.test.ts"),
  join(raiz, "tests", "replay.test.ts"),
  join(raiz, "tests", "estrategias.test.ts"),
  join(raiz, "tests", "backtest.test.ts"),
];

const faltando = ARQUIVOS.filter((a) => !existsSync(a));
if (faltando.length > 0) {
  console.warn("Arquivos de teste ausentes (ignorados):");
  for (const a of faltando) console.warn(`  - ${a}`);
}
const EXISTENTES = ARQUIVOS.filter((a) => existsSync(a));

const node = process.execPath;
const args = ["--experimental-strip-types", "--test", ...EXISTENTES];

console.log("Chartix — suíte de testes dos indicadores");
console.log(`node ${process.version}`);
console.log(`arquivos: ${EXISTENTES.length}\n`);

const resultado = spawnSync(node, args, { stdio: "inherit", cwd: raiz });

if (resultado.error) {
  console.error(`Falha ao executar o runner: ${resultado.error.message}`);
  process.exit(1);
}

process.exit(resultado.status ?? 1);
