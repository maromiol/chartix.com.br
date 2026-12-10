import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";

import { onRequest as stateRequest } from "../api/state.ts";
import { onRequest as alertsRequest } from "../api/alerts.ts";
import { onRequest as historyRequest } from "../api/alerts/history.ts";

class AdaptadorSqlite {
  readonly db = new DatabaseSync(":memory:");

  prepare(sql: string) {
    let valores: unknown[] = [];
    const db = this.db;
    return {
      bind(...novos: unknown[]) {
        valores = novos;
        return this;
      },
      async run() {
        const statement = db.prepare(sql);
        statement.run(...(valores as never[]));
        return { success: true };
      },
      async all<T>() {
        const statement = db.prepare(sql);
        const linhas = statement.all(...(valores as never[]));
        return { results: linhas as T[] };
      },
      async first<T>() {
        const statement = db.prepare(sql);
        const linha = statement.get(...(valores as never[]));
        return (linha as T | undefined) ?? null;
      },
    };
  }

  async batch(statements: { run(): Promise<unknown> }[]) {
    return { results: await Promise.all(statements.map((statement) => statement.run())) };
  }
}

function requisicao(url: string, init?: RequestInit): Request {
  return new Request(`https://chartix.com.br${url}`, init);
}

test("estado grava e lê de volta no SQLite", async () => {
  const db = new AdaptadorSqlite();
  try {
    const gravacao = await stateRequest({
      request: requisicao("/api/state", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chave: "config:grafico", valor: "{\"janela\":20}" }),
      }),
      env: { DB: db as never },
    });
    assert.equal(gravacao.status, 200);

    const leitura = await stateRequest({
      request: requisicao("/api/state?chave=config%3Agrafico"),
      env: { DB: db as never },
    });
    const corpo = await leitura.json() as { chave: string; valor: string };
    assert.equal(corpo.chave, "config:grafico");
    assert.equal(corpo.valor, "{\"janela\":20}");
  } finally {
    db.db.close();
  }
});

test("alerta com idempotency-key retorna o mesmo id e registra disparo", async () => {
  const db = new AdaptadorSqlite();
  try {
    const init = {
      method: "POST",
      headers: { "content-type": "application/json", "Idempotency-Key": "chave-teste-001" },
      body: JSON.stringify({ simbolo: "BTCUSDT", condicao: "acima", preco: 100 }),
    };
    const primeira = await alertsRequest({ request: requisicao("/api/alerts", init), env: { DB: db as never } });
    const segunda = await alertsRequest({ request: requisicao("/api/alerts", init), env: { DB: db as never } });
    const a = await primeira.json() as { id: string };
    const b = await segunda.json() as { id: string; repetido: boolean };
    assert.equal(a.id, b.id);
    assert.equal(b.repetido, true);

    const disparo = await alertsRequest({
      request: requisicao("/api/alerts", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: a.id }),
      }),
      env: { DB: db as never },
    });
    assert.equal(disparo.status, 200);

    const historico = await historyRequest({
      request: requisicao(`/api/alerts/history?alerta_id=${a.id}`),
      env: { DB: db as never },
    });
    const itens = (await historico.json() as { itens: { alerta_id: string }[] }).itens;
    assert.equal(itens.length, 1);
    assert.equal(itens[0].alerta_id, a.id);
  } finally {
    db.db.close();
  }
});
