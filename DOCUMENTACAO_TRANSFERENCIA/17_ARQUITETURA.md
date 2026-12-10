# 17 — Arquitetura (ETAPA C)

## 1. Princípio

Site **estático** (Astro) + **backend de borda** (Cloudflare Pages Functions) + **banco D1**.
Nada de servidor dedicado: o que precisa de estado vai para Functions/D1; o que é cálculo
(indicadores, desenho, backtest) roda no navegador.

## 2. Camadas

| Camada | Tecnologia | Onde vive | Responsabilidade |
|---|---|---|---|
| Publicação | Astro 5 `output: static` | Cloudflare Pages | HTML/CSS/JS, 5 rotas |
| Interface | Astro + CSS próprio | `src/pages`, `src/components` | layout, painéis, formulários |
| Motor gráfico | Canvas 2D próprio (`engine.ts`, 643 l.) | navegador | candles, eixos, zoom/pan, crosshair, escala log, marca d'água |
| Desenho | `draw.ts` (541 l., 19 ferramentas) | navegador | ancoragem em preço/tempo, estilo por objeto |
| Indicadores | `indicadores.ts` (funções puras) | navegador | SMA, EMA, WMA, RSI, MACD, Bollinger, Estocástico, ATR, VWAP, OBV, ADX |
| Dados | `market.ts` → Binance REST | navegador | candles e ticker; falha declarada, nunca inventada |
| API | Pages Functions (`functions/api/*`) | borda Cloudflare | estado, alertas, layouts |
| Banco | D1 (SQLite na borda) | Cloudflare | persistência por usuário |
| Segurança | middleware de sessão (cookie assinado) + `_headers` | borda | 401 sem sessão, CSP, HSTS |

## 3. Banco de dados (D1) — estado atual

```sql
-- estado genérico (desenhos por ativo/timeframe, configuração do gráfico)
CREATE TABLE estado (
  chave TEXT PRIMARY KEY,        -- ex.: "desenho:BTCUSDT:1h", "config:grafico"
  valor TEXT NOT NULL,           -- JSON
  atualizado_em INTEGER NOT NULL
);

-- alertas de preço
CREATE TABLE alertas (
  id TEXT PRIMARY KEY,           -- uuid
  simbolo TEXT NOT NULL,
  condicao TEXT NOT NULL,        -- acima | abaixo
  preco REAL NOT NULL,
  criado_em INTEGER NOT NULL,
  disparado_em INTEGER,          -- null = ainda não disparou
  ativo INTEGER NOT NULL DEFAULT 1
);

-- layouts (templates de configuração)
CREATE TABLE layouts (
  nome TEXT PRIMARY KEY,
  dados TEXT NOT NULL,           -- JSON da configuração
  atualizado_em INTEGER NOT NULL
);
```

### 3.1 Tabelas previstas (ainda não criadas)

| Tabela | Para quê | Depende de |
|---|---|---|
| `watchlists` / `watchlist_itens` | listas de acompanhamento com ordem e notas | — |
| `backtest_execucoes` | histórico de backtests (parâmetros + métricas) | — |
| `candles_cache` | cache de OHLCV para reduzir chamadas à exchange | política de retenção |
| `usuarios` / `sessoes` | multi-usuário (hoje há uma senha única) | decisão de produto |
| `scripts` | indicadores/estratégias salvos pelo usuário | FASE 4 |

## 4. API implementada (medida)

| Rota | Métodos | Prova |
|---|---|---|
| `/api/login`, `/api/logout` | POST | 303 com cookie; 401 sem sessão |
| `/api/state` | GET, POST, DELETE | `POST` → `{"ok":true,...,"bytes":8}`; `GET` devolve o valor |
| `/api/alerts` | GET, POST, PUT, DELETE | `POST` → id uuid; `GET` lista; `PUT` marca disparo |
| `/api/layouts` | GET, POST, DELETE | `POST` → `{"ok":true,"nome":"teste"}`; `GET` lista |

## 5. Fluxo de dados (gráfico)

```
Binance REST ──► market.ts ──► engine.setData(candles)
                                   │
                                   ├─► indicadores.ts (EMA/RSI/…)
                                   ├─► draw.ts (objetos ancorados)
                                   └─► render (canvas)

usuário ──► painel ──► /api/state | /api/alerts | /api/layouts ──► D1
                                   └─ fallback localStorage (offline)
```

## 6. Decisões registradas

1. **Motor próprio em canvas** em vez de biblioteca: controle total de estilo e de replay.
2. **D1** em vez de servidor: mantém custo zero e o requisito “sem hospedagem”.
3. **Cálculo no cliente**: indicador e backtest não consomem cota de Function.
4. **Falha de fonte é visível**: sem dado ⇒ “Fonte indisponível”, nunca número estimado.
5. **Um dono por informação**: períodos EMA/RSI vivem no painel de configuração e no D1.
