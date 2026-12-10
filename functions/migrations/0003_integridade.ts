export const sql: string[] = [
  "CREATE TABLE IF NOT EXISTS alertas_chaves (chave TEXT PRIMARY KEY, alerta_id TEXT NOT NULL, criado_em INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS ix_alertas_chaves_alerta ON alertas_chaves (alerta_id)",
];
