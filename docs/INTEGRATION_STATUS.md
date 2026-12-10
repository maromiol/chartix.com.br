# INTEGRATION_STATUS — Chartix (09/12/2026)

| Integração | Estado | Prova |
|---|---|---|
| GitHub → Cloudflare Pages | integrada | push `bdafa5b` publicado em chartix.com.br |
| Domínio próprio | ativa | A → 104.21.10.253 / 172.67.164.219; 401 sem sessão, 200 com login |
| Pages Functions + D1 | integrada | 4 endpoints medidos em produção |
| WebSocket Binance | integrada | vela em formação atualizando no gráfico |
| REST Binance (candles/ticker) | integrada | 500 candles por painel; ticker 24h na watchlist |
| Sincronização de layout | integrada | toggles Símbolo/Tempo/Míra/Tempo/Janela + propagação de janela |
| Agentes paralelos (docs) | em curso | 4 subagentes: RE (TV), RE (Vela/PRT/OM), arquitetura, UI/UX |

## Pendências de integração
- Publicar tokens do design system (agente 03) no CSS do projeto.
- Aplicar schema-alvo de `DATABASE_ARCHITECTURE.md` (migrações versionadas).
- Mover `motor.ts` para módulos menores (contrato definido em `MODULE_OWNERSHIP.md`).
