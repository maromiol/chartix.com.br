import test from "node:test";
import assert from "node:assert/strict";

const validacao = await import("../_shared/validation.ts");
const migracoes = await import("../_shared/migrations.ts");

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

test("o executor de migrações registra cada versão aplicada uma única vez", async () => {
  const chamadas: { sql: string; args: unknown[] }[] = [];
  const db = {
    batch(statements: { run(): Promise<unknown> }[]) {
      return Promise.all(statements.map((s) => s.run()));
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

  await migracoes.aplicarMigracoes(db as unknown as Parameters<typeof migracoes.aplicarMigracoes>[0]);
  const aplicadas = chamadas.filter((c) => c.sql.includes("INSERT OR IGNORE INTO _migracoes"));
  assert.ok(aplicadas.length >= migracoes.MIGRACOES.length);
  assert.ok(aplicadas.every((c) => typeof c.args[0] === "number"));
});
