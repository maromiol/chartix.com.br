export const sql: string[] = [
  "CREATE TABLE IF NOT EXISTS alertas_disparos (id TEXT PRIMARY KEY, alerta_id TEXT NOT NULL, simbolo TEXT NOT NULL, condicao TEXT NOT NULL CHECK (condicao IN ('acima','abaixo')), preco REAL NOT NULL CHECK (preco > 0), disparado_em INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS ix_alertas_disparos_data ON alertas_disparos (disparado_em DESC)",
];
