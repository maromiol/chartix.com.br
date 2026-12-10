export const sql: string[] = [
  "CREATE INDEX IF NOT EXISTS ix_estado_atualizado ON estado (atualizado_em)",
  "CREATE INDEX IF NOT EXISTS ix_alertas_ativo_criado ON alertas (ativo, criado_em DESC)",
  "CREATE INDEX IF NOT EXISTS ix_layouts_atualizado ON layouts (atualizado_em DESC)",
  "CREATE INDEX IF NOT EXISTS ix_watchlist_ordem ON watchlist (ordem, simbolo)",
  "CREATE INDEX IF NOT EXISTS ix_watchlist_ordem_max ON watchlist (ordem DESC)",
];
