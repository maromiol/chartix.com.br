# AGENT_ASSIGNMENTS — Chartix (09/12/2026)

| Agente | Escopo | Artefatos | Estado |
|---|---|---|---|
| 00 CTO/orquestrador | direção, integração, aprovação | PROJECT_MASTER/STATUS, este quadro | ativo |
| 01 PM + engenharia reversa | medições das 4 referências | REVERSE_ENGINEERING_*.md, FEATURE_MATRIX | **em paralelo (delegado)** |
| 02 Arquiteto | stack, banco, API, limites | SYSTEM_ARCHITECTURE, TECHNOLOGY_SELECTION, DATABASE_ARCHITECTURE, API_ARCHITECTURE, MODULE_BOUNDARIES, SCALABILITY_PLAN, ARCHITECTURAL_DECISIONS | **em paralelo (delegado)** |
| 03 UI/UX sênior | design system próprio, revisão visual | DESIGN_SYSTEM, UI_UX_SPECIFICATION, COMPONENT_LIBRARY, INTERACTION_GUIDELINES, RESPONSIVE_DESIGN, UI_REVIEW_REPORT | **em paralelo (delegado)** |
| 04 Frontend | interface do terminal e home | `src/components`, `src/pages` | ativo (coordenador) |
| 05 Motor gráfico | canvas, escalas, multi-pane | `src/scripts/engine.ts` | ativo (coordenador) |
| 06 Dados de mercado | abstração de provedor, WS/REST, sessões | `src/scripts/market.ts` | parcial |
| 07 Indicadores | biblioteca pura + testes | `src/scripts/indicadores.ts` | parcial (11 de ~30) |
| 08 Scripting | linguagem própria, sandbox | — | não iniciado |
| 09 Ferramentas de desenho | 20+ ferramentas, estilo, camadas | `src/scripts/draw.ts` | parcial (20 de ~35 do TV) |
| 10 Order flow | footprint, CVD, volume profile | — | dependente de fonte |
| 11 Backtest/replay | métricas, Sharpe, curva de capital | `motor.ts` | parcial |
| 12 Trading/paper | simulador, risco | — | não iniciado |
| 13 Screener/alertas | condições, watchlists | `functions/api/alerts.ts`, `watchlist.ts` | parcial |
| 14 Backend/banco | D1, APIs, migrações | `functions/**` | parcial (4 tabelas) |
| 15 Performance | benchmarks | — | não iniciado |
| 16 QA | suíte automatizada | — | não iniciado |
| 17 Segurança | auditoria | cabeçalhos + sessão | parcial |
| 18 DevOps | CI, deploy, backup | GitHub→Pages | ativo |
| 19 Auditor/benchmark | paridade contínua | FEATURE_MATRIX | em curso |

Limite real de delegação nesta máquina: 4 subagentes em paralelo (medido nesta sessão).
