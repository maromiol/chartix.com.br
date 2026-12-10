# Chartix — Arquitetura de Sistema

> **Base de evidência:** repositório `E:/chartix.com.br`, HEAD `ffa4693` mais a árvore de trabalho em 10/12/2026 (BRT), e documentação oficial de Cloudflare/Binance. O repositório recebeu alterações concorrentes durante a coleta; números de linhas são do snapshot final conferido. Limite de plataforma é rotulado **limite oficial**; o que não foi medido aparece como **“não medido”**.

## 1. Visão executiva

O Chartix tem três camadas de execução:

1. **Navegador:** Astro entrega HTML/CSS; TypeScript busca candles, calcula indicadores e renderiza em Canvas 2D.
2. **Mercado externo:** REST e WebSocket da Binance são acessados diretamente pelo navegador; o backend não intermedia candles.
3. **Borda:** Pages Functions expõe HTTP/JSON e D1 guarda estado, alertas, layouts e watchlist.

```text
Navegador
├─ Astro/HTML/CSS estático
├─ motor.ts ── ChartEngine (engine.ts) ── Drawings (draw.ts)
│    ├─ market.ts ─────── REST Binance
│    ├─ indicadores.ts ── cálculo puro no cliente
│    └─ /api/* ─────────► Pages Functions ──► D1
└─ WebSocket Binance ───► candle em formação
```

O requisito dominante é **sem servidor dedicado e sem mensalidade**. Isso favorece edge computing, estado pequeno e processamento gráfico local.

## 2. Componentes e responsáveis

| Camada | Caminho | Responsabilidade | Evidência |
|---|---|---|---|
| Site | `src/pages/*.astro` | Rotas `/`, `/chart/`, `/demo/`, `/motor/`, `/roadmap/` | `astro.config.mjs`: `output: "static"`; build gerou 5 rotas |
| Shell do terminal | `src/components/Motor.astro` | Markup, IDs e painéis | 590 linhas no snapshot final; importa `../scripts/motor` |
| Orquestração | `src/scripts/motor.ts` | Estado, painéis, WebSocket, replay, backtest, MTF e `/api` | 1.644 linhas no snapshot final |
| Motor gráfico | `src/scripts/engine.ts` | Render/interação em Canvas 2D | 1.070 linhas; `getContext("2d")` em `engine.ts:75` |
| Desenho | `src/scripts/draw.ts` | Ferramentas, estilo, geometria, âncoras | 764 linhas; `Tool` em `draw.ts:7-27` |
| Dados | `src/scripts/market.ts` | `Candle`, REST Binance, timeframes, formatação | 410 linhas; `API`/`WS` em `market.ts:10-11` |
| Provedores/cache | `src/scripts/provedores.ts` | Contrato de provedor, registro de fontes e cache local | 184 linhas no working tree; importado por `motor.ts` |
| Indicadores | `src/scripts/indicadores.ts` | 12 funções puras + tipo `Serie` | 252 linhas; 13 exports |
| Home | `src/scripts/hero.ts`, `heroChart.ts` | Ticker/variação e gráfico destacado | 59 e 111 linhas |
| Sessão | `functions/_middleware.ts` | Gate, login/logout, cookie HMAC | 149 linhas |
| API | `functions/api/state.ts`, `alerts.ts`, `layouts.ts`, `watchlist.ts` | CRUD dos quatro recursos | 99, 85, 80 e 76 linhas |
| Banco | Cloudflare D1, binding `DB` | SQLite relacional na borda | queries em `functions/api/*.ts` |
| Publicação | GitHub → Cloudflare Pages | Build de `dist/` | `README.md`, `astro.config.mjs` |

### 2.1 `lightweight-charts` está no manifesto, mas não no caminho de produção

| Fato | Evidência |
|---|---|
| Dependência declarada | `package.json`: `lightweight-charts: 4.2.0` |
| Código legado importa a biblioteca | `src/scripts/chart.ts:13`; `src/scripts/terminal.ts:6-11` |
| Legado não é importado pelo site | grafo de imports de `src/` não encontrou consumidor |
| Produção usa motor próprio | `Motor.astro` → `motor.ts` → `engine.ts` |
| Motor usa Canvas 2D | `engine.ts:75` |
| Biblioteca não aparece no bundle | após `npm run build`, `grep 'lightweight|createChart' dist/_astro/` encontrou 0 arquivos |

**Conclusão:** o motor Canvas próprio é o usado em produção; `lightweight-charts` é resíduo declarado/legado.

## 3. Camadas e regras de dependência

```text
Apresentação: pages/*.astro + Motor.astro
                    │
Orquestração: motor.ts
        ├──────────┼────────────┐
        ▼          ▼            ▼
market.ts       engine.ts      /api/* → Pages Functions → D1
                    │
                  draw.ts
market.ts ───────────► Binance REST/WS
indicadores.ts: funções puras, sem DOM/rede
```

| Regra | Estado medido |
|---|---|
| `engine.ts` não busca candles | Não há `fetch`; recebe `Candle[]` por `setData()` |
| `engine.ts` não conhece `/api` | 0 ocorrências |
| `draw.ts` não importa módulo interno | Grafo: zero |
| `indicadores.ts` não importa módulo interno | Grafo: zero |
| Só `motor.ts` chama `/api` | 14 call-sites concentrados no orquestrador |
| Backend não importa `src/` | Zero imports do cliente |

## 4. Fluxos principais

### 4.1 Carga do gráfico

| # | Passo | Evidência |
|---:|---|---|
| 1 | Solicita candles (com cache local de 30 s) | `motor.ts:82-91`; `binance.candles(..., 500)` |
| 2 | Valida/normaliza OHLCV | `market.ts:38-166`; default 500, máximo 1.000 (`market.ts:33-34,75-84`) |
| 3 | `ChartEngine` recebe dados | `motor.ts:92-93`; demais painéis recebem cópia |
| 4 | Restaura desenhos/config | `motor.ts:94-98` |
| 5 | Abre WebSocket | `motor.ts:98,900-938` |
| 6 | Atualiza vela e redesenha painéis | `motor.ts:886-898,891` |

### 4.2 Persistência publicada no HEAD

| Recurso | Chave | Operações |
|---|---|---|
| Estado genérico | `estado.chave` | `GET` chave/tudo, `POST` upsert, `DELETE` |
| Alertas | `alertas.id` | Listar ativos, criar, marcar disparado, desativar |
| Layouts | `layouts.nome` | Listar, obter, salvar/upsert, apagar |
| Watchlist | `watchlist.simbolo` | Listar, adicionar, reordenar, apagar |

As quatro rotas executam `CREATE TABLE IF NOT EXISTS` no acesso. No working tree de 10/12 há `functions/migrations/` e `functions/_shared/migrations.ts`, mas não estão versionados no HEAD `ffa4693`; por isso não são tratados como estado publicado.

### 4.3 Autenticação

- Segredo: `CHARTIX_SENHA_V2` ou `CHARTIX_SENHA` (`_middleware.ts:113`).
- Cookie `chartix_sessao=<exp>.<sig>` (`_middleware.ts:14,120-126`).
- HMAC-SHA256 via WebCrypto (`_middleware.ts:24-33`).
- 30 dias; `HttpOnly; Secure; SameSite=Strict` (`_middleware.ts:15,126`).
- Comparação da assinatura em tempo constante (`_middleware.ts:35-40`).
- Erro de senha aguarda 400 ms (`_middleware.ts:131`), mas **não há rate limit persistente**.

## 5. Publicação e operação

| Item | Valor/estado |
|---|---|
| Build | `npm run build`; medido exit 0 em 10/12/2026 |
| Rotas | 5 |
| Arquivos em `dist/` | 15 |
| Total `dist/` | 163.622 bytes medidos |
| Bundle do terminal | 71,58 kB raw / 20,98 kB gzip medidos |
| Backend/banco | Pages Functions / D1 |
| CI/CD | GitHub→Pages; `NODE_VERSION=22` no `README.md` |
| Monitoramento | **não medido**; nenhum bundle de observabilidade encontrado |

### 5.1 Modos de falha

| Falha | Comportamento | Fonte |
|---|---|---|
| Binance indisponível | “fonte indisponível — sem dado estimado” | `market.ts:38-40`; `motor.ts:97-100` |
| Payload inválido | Validação e exceção | `market.ts:87-134` |
| WebSocket cai | Reconexão após 3 s, sem jitter | `motor.ts:920-924` |
| D1 indisponível | Erro HTTP; mensagem truncada em 200 caracteres | `functions/api/*.ts` |
| Cookie inválido | Login, HTTP 401 | `_middleware.ts:145-148` |

## 6. Restrições arquiteturais

1. O gate é global; assets também podem atravessar o Worker.
2. O estado não tem identidade de usuário; cookie autentica o ambiente.
3. `market.ts` implementa a Binance; `src/scripts/provedores.ts` registra Yahoo/BRAPI como indisponíveis por falta de credencial, sem fallback ativo.
4. O motor é imperativo/stateful; uma migração para React/Vue exigiria reescrever a orquestração.
5. Não há fila, cache distribuído ou processamento assíncrono no backend publicado.

## 7. Referências externas

- Pages limits: <https://developers.cloudflare.com/pages/platform/limits/>
- Workers limits/pricing: <https://developers.cloudflare.com/workers/platform/limits/> · <https://developers.cloudflare.com/workers/platform/pricing/>
- D1 limits/pricing: <https://developers.cloudflare.com/d1/platform/limits/> · <https://developers.cloudflare.com/d1/platform/pricing/>
- Binance WS/REST: <https://developers.binance.com/docs/binance-spot-api-docs/web-socket-streams> · <https://developers.binance.com/docs/binance-spot-api-docs/rest-api/limits>
