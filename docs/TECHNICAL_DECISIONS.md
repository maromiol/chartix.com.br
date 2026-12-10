# TECHNICAL_DECISIONS — ADRs do Chartix (09/12/2026)

| ADR | Decisão | Contexto | Alternativas descartadas | Consequência |
|---|---|---|---|---|
| ADR-001 | Motor gráfico próprio em Canvas 2D | replay, estilo por objeto e multi-pane sob medida | lightweight-charts (Apache-2.0), ECharts, Highcharts Stock | controle total, sem licença; custo: ~1.070 linhas para manter |
| ADR-002 | Cloudflare Pages + D1 como backend | requisito "sem hospedagem/sem mensalidade" | VPS, Railway, Supabase | custo zero; limites de borda; sem servidor de aplicação |
| ADR-003 | Cálculo de indicador no cliente | latência zero e custo de Function | cálculo no servidor | bundle maior, CPU do usuário |
| ADR-004 | REST Binance + WS kline | fonte real com CORS liberado | CoinGecko (sem intraday), fontes pagas | cobre cripto apenas; outras QuoteBox ainda por fazer |
| ADR-005 | Senha única + cookie assinado | operação single-user | OAuth, Clerk | simples; sem multiusuário |
| ADR-006 | Timeframes personalizados por agregação | Binance só serve lista padrão | polling em granularidade menor | candle customizado nasce de base real, sem estimativas |
| ADR-007 | Persistência chave-valor (`estado`) + tabelas dedicadas | flexibility | schema único relacional |duas rotas de escrita; chave-valor acelera Preference |
| ADR-008 | Tabelas criadas no primeiro request | zero migração em repo | migrations versionadas | drift silencioso — risco R6 aberto |
