#!/usr/bin/env node
/**
 * Runner da suíte de testes do motor de indicadores do Chartix.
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
];

const faltando = ARQUIVOS.filter((a) => !existsSync(a));
if (faltando.length > 0) {
  console.error("Arquivos de teste ausentes:");
  for (const a of faltando) console.error(`  - ${a}`);
  process.exit(1);
}

const node = process.execPath;
const args = ["--experimental-strip-types", "--test", ...ARQUIVOS];

console.log("Chartix — suíte de testes dos indicadores");
console.log(`node ${process.version}`);
console.log(`arquivos: ${ARQUIVOS.length}\n`);

const resultado = spawnSync(node, args, { stdio: "inherit", cwd: raiz });

if (resultado.error) {
  console.error(`Falha ao executar o runner: ${resultado.error.message}`);
  process.exit(1);
}

process.exit(resultado.status ?? 1);
