#!/usr/bin/env node
/**
 * Gera um build isolado para não disputar a pasta dist/ com outros agentes.
 * Uso: node scripts/verificacao-build.mjs
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ASTRO = path.join(RAIZ, "node_modules", "astro", "astro.js");
const saida = mkdtempSync(path.join(tmpdir(), "chartix-build-"));
const resultado = spawnSync(process.execPath, [ASTRO, "build", "--outDir", saida], {
  cwd: RAIZ,
  encoding: "utf8",
  shell: false,
});

if (resultado.stdout) process.stdout.write(resultado.stdout);
if (resultado.stderr) process.stderr.write(resultado.stderr);
if (resultado.status !== 0) {
  console.error(`RESULTADO: FALHOU — build isolado terminou com código ${resultado.status}.`);
  process.exit(resultado.status ?? 1);
}
console.log(`RESULTADO: APROVADO — build isolado gerado em ${saida}.`);
