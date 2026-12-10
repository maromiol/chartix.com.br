export const sql: string[] = [
  "CREATE TABLE IF NOT EXISTS estado (chave TEXT PRIMARY KEY, valor TEXT NOT NULL, atualizado_em INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS alertas (id TEXT PRIMARY KEY, simbolo TEXT NOT NULL, condicao TEXT NOT NULL, preco REAL NOT NULL, criado_em INTEGER NOT NULL, disparado_em INTEGER, ativo INTEGER NOT NULL DEFAULT 1)",
  "CREATE TABLE IF NOT EXISTS layouts (nome TEXT PRIMARY KEY, dados TEXT NOT NULL, atualizado_em INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS watchlist (simbolo TEXT PRIMARY KEY, ordem INTEGER NOT NULL)",
];
