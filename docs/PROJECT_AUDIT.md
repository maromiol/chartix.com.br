# PROJECT_AUDIT — Chartix

> Auditoria do ambiente e do projeto existente. Dados medidos em 09/12/2026. Sem estimativas.

## 1. Repositório
- Caminho: `E:\chartix.com.br` · Git local com remoto `maromiol/chartix.com.br` (GitHub).
- Ramo único `main`, deploy automático por push (Cloudflare Pages).
- Último commit medido: `bdafa5b`.
- Cloudflare Pages: projeto `chartix-com-br` · domínio `chartix.com.br` ativo (A → 104.21.10.253 / 172.67.164.219).

## 2. Stack medida
| Item | Medido |
|---|---|
| Front | Astro 5 `output: static` + TypeScript estrito (`tsc --noEmit` verde) |
| Gráfico | motor próprio em Canvas 2D (`src/scripts/engine.ts`, 1.070 linhas) — sem biblioteca de terceiros |
| Desenho | `src/scripts/draw.ts` (764 linhas) — 20 ferramentas |
| Indicadores | `src/scripts/indicadores.ts` (252 linhas) — 11 funções puras + `rsiNiveis` |
| Dados | `src/scripts/market.ts` (409 linhas) — REST Binance + agregação de TF próprio |
| Terminal | `src/components/Motor.astro` (587) + `src/scripts/motor.ts` (1.606) |
| Backend | Cloudflare Pages Functions: `_middleware.ts` (149) + 4 endpoints |
| Banco | Cloudflare D1 (SQLite na borda), 4 tabelas |
| Segurança | cookie de sessão assinado, 401 sem sessão; `public/_headers` com CSP/HSTS/nosniff/frame-ancestors |

## 3. Tamanho medido
`src/` + `functions/` = **7.577 linhas** em 20 arquivos. Build: 5 páginas em ~1,1 s.

## 4. Rotas
`/` (home) · `/chart/` (terminal) · `/demo/` → redireciona · `/motor/` → redireciona · `/roadmap/` (legado).

## 5. Endpoints (todos com sessão)
`POST /api/login` · `POST /api/logout` · `GET/POST/DELETE /api/state` · `GET/POST/PUT/DELETE /api/alerts` · `GET/POST/DELETE /api/layouts` · `GET/POST/PUT/DELETE /api/watchlist`.

## 6. O que pode ser aproveitado
**Tudo**: motor, desenho, indicadores, dados, terminal e backend já são funcionais e medidos. Não há arquivo a descartar; há código legado (`terminal.ts`, `chart.ts`, `drawings.ts`) fora do caminho atual, mantido apenas como referência.

## 7. Estado da interface
Capturas em `docs/capturas/`: home-atual.png e chart-atual.png (1440×900). Avaliação detalhada em `UI_REVIEW_REPORT.md` (agente de UI/UX).

## 8. Testes existentes
- `tsc --noEmit` (tipagem estrita) roda em cada entrega.
- Casos de referência dos indicadores executados em Node (RSI monotônico = 100; EMA inicial = SMA; Bollinger de série constante = 50; ATR constante = 0; WMA(3) = 2,333).
- RSI 1h conferido contra cálculo independente em Python sobre os mesmos 300 candles (65,3 = 65,3).
- Testes manuais de interface via Chrome/CDP (zoom, pan, replay, backtest, MTF, layouts, âncoras).
- **Não há** suíte automatizada (Vitest/Playwright) — lacuna registrada em `TECHNICAL_RISKS.md`.
