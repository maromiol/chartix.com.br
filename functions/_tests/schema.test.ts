import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";

import { MIGRACOES } from "../_shared/migrations.ts";

test("as migrações criam o schema completo em SQLite", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE IF NOT EXISTS _migracoes (versao INTEGER PRIMARY KEY, nome TEXT NOT NULL, aplicada_em INTEGER NOT NULL)");
    for (const migracao of MIGRACOES) {
      for (const sql of migracao.sql) db.exec(sql);
      db.prepare("INSERT INTO _migracoes (versao, nome, aplicada_em) VALUES (?, ?, ?)").run(migracao.versao, migracao.nome, Date.now());
    }
    for (const esperada of ["_migracoes", "estado", "alertas", "alertas_chaves", "alertas_disparos", "layouts", "watchlist"]) {
      const linha = db.prepare("SELECT COUNT(*) AS total FROM sqlite_master WHERE type = 'table' AND name = ?").get(esperada) as { total: number };
      assert.equal(Number(linha.total), 1, `tabela ausente: ${esperada}`);
    }
    for (const esperado of ["ix_alertas_ativo_criado", "ix_watchlist_ordem_max"]) {
      const linha = db.prepare("SELECT COUNT(*) AS total FROM sqlite_master WHERE type = 'index' AND name = ?").get(esperado) as { total: number };
      assert.equal(Number(linha.total), 1, `índice ausente: ${esperado}`);
    }

    assert.throws(() => db.prepare("INSERT INTO alertas_disparos (id, alerta_id, simbolo, condicao, preco, disparado_em) VALUES (?, ?, ?, ?, ?, ?)").run("d1", "a1", "BTCUSDT", "invalida", 10, Date.now()));
    assert.throws(() => db.prepare("INSERT INTO alertas_disparos (id, alerta_id, simbolo, condicao, preco, disparado_em) VALUES (?, ?, ?, ?, ?, ?)").run("d2", "a1", "BTCUSDT", "acima", 0, Date.now()));
  } finally {
    db.close();
  }
});
