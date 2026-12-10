#!/usr/bin/env node
/**
 * Executa a checagem de tipos do projeto sem instalar dependências.
 * Uso: node scripts/verificacao-tipos.mjs
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TSC = path.join(RAIZ, "node_modules", "typescript", "bin", "tsc");
const resultado = spawnSync(process.execPath, [TSC, "-p", "tsconfig.json", "--noEmit"], {
  cwd: RAIZ,
  encoding: "utf8",
  shell: false,
});

if (resultado.stdout) process.stdout.write(resultado.stdout);
if (resultado.stderr) process.stderr.write(resultado.stderr);
if (resultado.status !== 0) {
  console.error(`RESULTADO: FALHOU — tsc terminou com código ${resultado.status}.`);
  process.exit(resultado.status ?? 1);
}
console.log("RESULTADO: APROVADO — tsc terminou sem erros.");
