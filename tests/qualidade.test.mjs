import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  detectarBotoesInertes,
  detectarConsoleLogNoBundle,
  detectarDadosFicticios,
  detectarMarcadores,
  detectarSqlMultilinha,
  verificarProjeto,
} from "../scripts/verificacao-qualidade.mjs";

const arquivo = "fixture.ts";

test("detecta Math.random e valor de mercado fixo", () => {
  const achados = detectarDadosFicticios(arquivo, "const x = Math.random(); const lastPrice = 123;");
  assert.equal(achados.length, 2);
  assert.ok(achados.every((achado) => achado.regra === "dados-ficticios"));
});

test("não classifica parâmetros técnicos como candle fictício", () => {
  const achados = detectarDadosFicticios(arquivo, "rsiSeries.createPriceLine({ price: 70 }); const close = 42;");
  assert.equal(achados.length, 0);
});

test("detecta marcadores de trabalho sem confundir atributo placeholder HTML", () => {
  assert.equal(detectarMarcadores(arquivo, "// TODO: revisar").length, 1);
  assert.equal(detectarMarcadores(arquivo, "// FIXME: revisar").length, 1);
  assert.equal(detectarMarcadores(arquivo, '<input placeholder="ativo">').length, 0);
});

test("detecta CREATE TABLE multilinha e preserva CREATE TABLE de uma linha", () => {
  assert.equal(detectarSqlMultilinha(arquivo, 'db.prepare(`CREATE TABLE IF NOT EXISTS x (\n id TEXT\n)`)').length, 1);
  assert.equal(detectarSqlMultilinha(arquivo, 'db.prepare("CREATE TABLE IF NOT EXISTS x (id TEXT)")').length, 0);
});

test("detecta botão sem handler e aceita handler por id, delegação e helper", () => {
  const html = [{ arquivo: "page.astro", texto: '<button id="ok">ok</button><button id="ruim">ruim</button>' }];
  const semHandler = detectarBotoesInertes(html, 'document.getElementById("ok")?.addEventListener("click", () => {});');
  assert.equal(semHandler.length, 1);
  assert.match(semHandler[0].mensagem, /#ruim/);

  const delegacao = detectarBotoesInertes(
    [{ arquivo: "page.astro", texto: '<button data-acao="ok">ok</button>' }],
    'document.querySelectorAll("[data-acao]").forEach((b) => b.addEventListener("click", () => {}));',
  );
  assert.equal(delegacao.length, 0);

  const helper = detectarBotoesInertes(
    [{ arquivo: "page.astro", texto: '<button id="ok">ok</button>' }],
    'acao("ok", () => {});',
  );
  assert.equal(helper.length, 0);
});

test("detecta console.log somente no bundle de produção", () => {
  const achados = detectarConsoleLogNoBundle([{ arquivo: "app.js", texto: "console.log('x')" }]);
  assert.equal(achados.length, 1);
});

test("verificação de projeto integration lê fonte e bundle temporários", async () => {
  const raiz = await mkdtemp(path.join(tmpdir(), "chartix-qualidade-"));
  await mkdir(path.join(raiz, "src"), { recursive: true });
  await mkdir(path.join(raiz, "bundle"), { recursive: true });
  await writeFile(path.join(raiz, "src", "app.ts"), "export const ok = 1;\n");
  await writeFile(path.join(raiz, "bundle", "app.js"), "export const ok = 1;\n");

  const resultado = await verificarProjeto({ raiz, bundleDir: path.join(raiz, "bundle") });
  assert.equal(resultado.ok, true);
  assert.ok(resultado.totalArquivosAnalisados >= 1);
  assert.ok(resultado.totalArquivosBundle >= 1);
});
