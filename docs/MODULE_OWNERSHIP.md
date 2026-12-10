# MODULE_OWNERSHIP — quem mexe em quê (09/12/2026)

| Módulo | Arquivos | Responsável | Contrato de entrada/saída |
|---|---|---|---|
| Motor gráfico | `src/scripts/engine.ts` | Agente 05 | recebe `Candle[]` + `EngineOptions`; emite desenho e `legenda()` |
| Desenho | `src/scripts/draw.ts` | Agente 09 | recebe `Pt` (tempo,preço); emite `Shape[]` serializáveis |
| Indicadores | `src/scripts/indicadores.ts` | Agente 07 | funções puras `(number[]) => (number|null)[]`; sem DOM |
| Dados | `src/scripts/market.ts` | Agente 06 | `fetchCandles/fetchTicker`; erros explícitos, nunca dado estimado |
| Terminal (UI) | `src/components/Motor.astro`, `src/scripts/motor.ts` | Agente 03/04 | consome engine+drawings+market; não altera cálculo |
| Backend | `functions/**` | Agente 14 | contratos REST em `API_ARCHITECTURE.md` |
| Banco | schema D1 | Agente 14 | tabelas `estado`, `alertas`, `layouts`, `watchlist` |
| Conteúdo | `src/pages/**`, `src/layouts/**` | Agente 03/04 | páginas estáticas; home em revisão |
| Documentação | `docs/**`, `DOCUMENTACAO_TRANSFERENCIA/**` | Agente 00 | uma fonte de verdade por tema; data de medição em cada seção |

Regra: contrato compartilhado (EngineOptions, Shape, Candle, contratos REST) só muda com registro em `TECHNICAL_DECISIONS.md`.
