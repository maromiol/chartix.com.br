# TECHNICAL_RISKS — Chartix (09/12/2026)

| # | Risco | Impacto | Evidência | Mitigação | Status |
|---|---|---|---|---|---|
| R1 | Sem suíte automatizada de testes | regressão silenciosa | só `tsc` + testes manuais | Vitest para indicadores/API + Playwright para fluxos do terminal | **aberto** |
| R2 | `motor.ts` com 1.606 linhas | alto acoplamento | arquivo único concentra UI, estado, sync, WS, painéis | separar em módulos (dados, painéis, sync, objeto) sem mudar comportamento | **aberto** |
| R3 | Código legado em `src/scripts/` (1.678 linhas) | confusão e peso de build | `terminal.ts`, `chart.ts`, `drawings.ts` não usados | remover em commit isolado após confirmar que nada importa | **aberto** |
| R4 | Fonte única de dados (Binance) | indisponibilidade e concentração | REST + WS só Binance | abstração de provedor (`market.ts` já isola) + fallback por fonte secundária | **parcial** |
| R5 | Sem backtest contra referência externa | erro de cálculo passa | validado só por casos sintéticos e 1 conferência Python | comparar com biblioteca de referência (ex.: pandas-ta) em suíte | **aberto** |
| R6 | D1 sem migrações versionadas | drift de schema | tabelas criadas por `CREATE TABLE IF NOT EXISTS` no primeiro request | arquivo `migrations/` numerado + endpoint de migração | **aberto** |
| R7 | Autenticação de senha única | sem multiusuário | `_middleware.ts` com cookie assinado | tabela `usuarios` + hash + rotação de sessão | **planejado** |
| R8 | Streaming em múltiplos painéis | conexões/cota | 1 WS por painel hoje | 1 WS compartilhado com fan-out interno | **aberto** |
| R9 | Replay × WebSocket |futuro vazamento de dados | replay congelaupdates, mas WS segue aberto | fechar o WS ao entrar em replay | **aberto** |
| R10 | UI sem design system formal | acabamento inconsistente | tokens ad-hoc em `Base.astro` | aplicar `DESIGN_SYSTEM.md` + tema claro | **em curso (agente UI/UX)** |
| R11 | Scripts/Pine não existem | gap de produto | roadmap exige editor de scripts | sandbox no navegador com limites (Fase 7) | **não iniciado** |
| R12 | Sem order flow (footprint/CVD) | gap de produto | Binance REST não entrega aggressor por trade | avaliar fonte com CORS; senão declarar limitação | **não iniciado** |
