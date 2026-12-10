import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const validacao = await import("../functions/_shared/validation.ts");
const migracoes = await import("../functions/_shared/migrations.ts");

const RAIZ = new URL("../", import.meta.url);

async function fonte(relativa: string): Promise<string> {
  return readFile(new URL(relativa, RAIZ), "utf8");
}

test("a validação de chave rejeita vazio, espaço nas bordas e tamanho excessivo", () => {
  assert.equal(validacao.validarChave(" ").ok, false);
  assert.equal(validacao.validarChave("x".repeat(121)).ok, false);
  const resultado = validacao.validarChave("config:grafico");
  assert.equal(resultado.ok, true);
  assert.equal(resultado.valor, "config:grafico");
});

test("a validação de símbolo normaliza e limita o formato", () => {
  const resultado = validacao.validarSimbolo(" btc-usdt ");
  assert.equal(resultado.ok, true);
  assert.equal(resultado.valor, "BTCUSDT");
  assert.equal(validacao.validarSimbolo("").ok, false);
  assert.equal(validacao.validarSimbolo("BTC/USDT").ok, false);
});

test("a validação de preço exige número finito e positivo", () => {
  assert.equal(validacao.validarPreco(10).ok, true);
  assert.equal(validacao.validarPreco(Number.NaN).ok, false);
  assert.equal(validacao.validarPreco(Number.POSITIVE_INFINITY).ok, false);
  assert.equal(validacao.validarPreco(0).ok, false);
  assert.equal(validacao.validarPreco("10").ok, false);
});

test("as migrações são versionadas, únicas e crescentes", () => {
  const versoes = migracoes.MIGRACOES.map((m) => m.versao);
  assert.ok(versoes.length >= 4);
  assert.equal(new Set(versoes).size, versoes.length);
  assert.deepEqual([...versoes].sort((a, b) => a - b), versoes);
});

test("as migrações criam todas as tabelas com CREATE TABLE em uma linha", async () => {
  const arquivos = [
    "functions/migrations/0001_schema_base.ts",
    "functions/migrations/0003_integridade.ts",
    "functions/migrations/0004_historico_alertas.ts",
  ];
  for (const arquivo of arquivos) {
    const texto = await fonte(arquivo);
    const tabelas = [...texto.matchAll(/CREATE TABLE[^"\n]+/gi)];
    assert.ok(tabelas.length > 0, arquivo);
    assert.ok(tabelas.every((tabela) => !tabela[0].includes("\n")), arquivo);
  }
});

test("nenhum endpoint D1 cria tabela com SQL multilinha", async () => {
  const arquivos = [
    "functions/api/state.ts",
    "functions/api/alerts.ts",
    "functions/api/layouts.ts",
    "functions/api/watchlist.ts",
  ];
  for (const arquivo of arquivos) {
    const texto = await fonte(arquivo);
    const comandos = [...texto.matchAll(/prepare\(([\s\S]*?)\)/g)];
    for (const comando of comandos) {
      const sql = comando[1].replace(/[`"']/g, "").trim();
      if (/CREATE TABLE/i.test(sql)) {
        assert.ok(!sql.includes("\n"), `${arquivo}: CREATE TABLE multilinha`);
      }
    }
  }
});

test("o executor de migrações registra cada versão aplicada uma única vez", async () => {
  const chamadas: { sql: string; args: unknown[] }[] = [];
  const db = {
    async batch() {
      return { results: [] };
    },
    prepare(sql: string) {
      return {
        bind(...args: unknown[]) {
          chamadas.push({ sql, args });
          return this;
        },
        async run() {
          return { success: true };
        },
        async first() {
          return null;
        },
        async all() {
          return { results: [] };
        },
      };
    },
  };

  await migracoes.aplicarMigracoes(db);
  const aplicadas = chamadas.filter((c) => c.sql.includes("INSERT OR IGNORE INTO _migracoes"));
  assert.ok(aplicadas.length >= migracoes.MIGRACOES.length);
  assert.ok(aplicadas.every((c) => typeof c.args[0] === "number"));
});
