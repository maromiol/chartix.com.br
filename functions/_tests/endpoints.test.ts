import test from "node:test";
import assert from "node:assert/strict";

import { onRequest as stateRequest } from "../api/state.ts";
import { onRequest as alertsRequest } from "../api/alerts.ts";
import { onRequest as watchlistRequest } from "../api/watchlist.ts";

function bancoFalso() {
  const consultas: string[] = [];
  return {
    consultas,
    async batch(statements: { run(): Promise<unknown> }[]) {
      return { results: await Promise.all(statements.map((st) => st.run())) };
    },
    prepare(sql: string) {
      consultas.push(sql);
      const stmt = {
        bind() {
          return stmt;
        },
        async run() {
          return { success: true, meta: { changes: 1 } };
        },
        async all() {
          return { results: [] };
        },
        async first() {
          return null;
        },
      };
      return stmt;
    },
  };
}

function requisicao(url: string, init?: RequestInit): Request {
  return new Request(`https://chartix.com.br${url}`, init);
}

test("estado rejeita JSON malformado com 400", async () => {
  const resposta = await stateRequest({
    request: requisicao("/api/state", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    }),
    env: { DB: bancoFalso() },
  });
  assert.equal(resposta.status, 400);
  assert.equal((await resposta.json() as { erro: string }).erro, "corpo JSON inválido");
});

test("alertas rejeitam preço não finito", async () => {
  const resposta = await alertsRequest({
    request: requisicao("/api/alerts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ simbolo: "BTCUSDT", condicao: "acima", preco: null }),
    }),
    env: { DB: bancoFalso() },
  });
  assert.equal(resposta.status, 400);
  assert.match((await resposta.json() as { erro: string }).erro, /preço/);
});

test("watchlist rejeita símbolo com separador não permitido", async () => {
  const resposta = await watchlistRequest({
    request: requisicao("/api/watchlist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ simbolo: "BTC/USDT" }),
    }),
    env: { DB: bancoFalso() },
  });
  assert.equal(resposta.status, 400);
  assert.match((await resposta.json() as { erro: string }).erro, /símbolo/);
});

test("método não suportado informa header Allow", async () => {
  const resposta = await watchlistRequest({
    request: requisicao("/api/watchlist", { method: "PATCH" }),
    env: { DB: bancoFalso() },
  });
  assert.equal(resposta.status, 405);
  assert.match(resposta.headers.get("allow") || "", /GET/);
});
