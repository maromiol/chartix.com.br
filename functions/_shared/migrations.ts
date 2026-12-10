import type { D1 } from "./db.ts";
import * as m001 from "../migrations/0001_schema_base.ts";
import * as m002 from "../migrations/0002_indices.ts";
import * as m003 from "../migrations/0003_integridade.ts";
import * as m004 from "../migrations/0004_historico_alertas.ts";

export interface Migracao {
  versao: number;
  nome: string;
  sql: string[];
}

export const MIGRACOES: Migracao[] = [
  { versao: 1, nome: "schema_base", sql: m001.sql },
  { versao: 2, nome: "indices", sql: m002.sql },
  { versao: 3, nome: "integridade", sql: m003.sql },
  { versao: 4, nome: "historico_alertas", sql: m004.sql },
];

const migracoesEmAndamento = new WeakMap<object, Promise<void>>();

async function aplicarAgora(db: D1): Promise<void> {
  await db
    .prepare("CREATE TABLE IF NOT EXISTS _migracoes (versao INTEGER PRIMARY KEY, nome TEXT NOT NULL, aplicada_em INTEGER NOT NULL)")
    .run();

  const aplicadas = await db
    .prepare("SELECT versao FROM _migracoes")
    .all<{ versao: number }>();
  const existentes = new Set((aplicadas.results || []).map((linha) => linha.versao));

  for (const migracao of MIGRACOES) {
    if (existentes.has(migracao.versao)) continue;
    for (const comando of migracao.sql) {
      await db.prepare(comando).run();
    }
    await db
      .prepare("INSERT OR IGNORE INTO _migracoes (versao, nome, aplicada_em) VALUES (?, ?, ?)")
      .bind(migracao.versao, migracao.nome, Date.now())
      .run();
  }
}

export function aplicarMigracoes(db: D1): Promise<void> {
  const existente = migracoesEmAndamento.get(db as object);
  if (existente) return existente;
  const emAndamento = aplicarAgora(db).catch((erro) => {
    migracoesEmAndamento.delete(db as object);
    throw erro;
  });
  migracoesEmAndamento.set(db as object, emAndamento);
  return emAndamento;
}
