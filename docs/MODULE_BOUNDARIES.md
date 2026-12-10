# Chartix — Fronteiras de Módulo

> **Base de evidência:** grafo de imports e assinaturas extraídos do HEAD `ffa4693` em 10/12/2026. **Dono** significa o módulo responsável pela verdade do dado; consumidores não devem mutá-la. Trechos propostos são explicitamente rotulados.

## 1. Grafo publicado (HEAD `ffa4693`)

```text
pages/*.astro
├─ index.astro ── hero.ts ─────────► market.ts
│              └─ heroChart.ts ─────► market.ts
└─ chart.astro ── Motor.astro ─────► motor.ts
                                  ├─ market.ts
                                  ├─ indicadores.ts
                                  ├─ draw.ts (só tipo Tool)
                                  └─ engine.ts
                                       ├─ market.ts (só tipo Candle)
                                       ├─ draw.ts (Drawings + Tool)
                                       └─ indicadores.ts (macd, stochastic, atr)

functions/_middleware.ts ── gate global
functions/api/{state,alerts,layouts,watchlist}.ts ── D1
```

| Importador | Importa de | Natureza | Regra |
|---|---|---|---|
| `pages/chart.astro` | `layouts/Base.astro`, `components/Motor.astro` | Template | Página monta shell |
| `pages/index.astro` | `layouts/Base.astro`, `hero`, `heroChart` | Template | Página monta home |
| `components/Motor.astro` | `scripts/motor` | Bootstrap | Não contém regra de domínio |
| `scripts/motor.ts` | `market`, `engine`, `draw`, `indicadores`, `provedores` | Orquestração | Único falante HTTP `/api` |
| `scripts/engine.ts` | `market`, `draw`, `indicadores` | Motor | Recebe dados; não busca rede |
| `scripts/draw.ts` | — | Geometria/objetos | Autônomo |
| `scripts/indicadores.ts` | — | Cálculo | Autônomo |
| `scripts/hero.ts` | `market` | Consumidor | Sem estado do terminal |
| `scripts/heroChart.ts` | `market` | Consumidor | Sem estado do terminal |
| `scripts/market.ts` | `lightweight-charts` (**só tipo**) | Dados | Acoplamento de tipo externo |
| `functions/_middleware.ts` | — | Auth | Não conhece schema D1 |
| `functions/api/*.ts` | — no HEAD | Endpoints | Autônomos entre si |

## 2. Donos por arquivo

| Arquivo | Linhas | Dono de | Pode consumir | Não pode fazer |
|---|---:|---|---|---|
| `src/scripts/market.ts` | 410 | Contrato `Candle`/`Ticker`, acesso Binance, timeframes, formatação | Nenhum módulo interno | Desenhar, persistir, calcular indicador canônico |
| `src/scripts/indicadores.ts` | 252 | Cálculo de indicadores (SMA/EMA/WMA/RSI/MACD/Bollinger/estocástico/ATR/VWAP/OBV/ADX/níveis) | Nenhum | I/O, DOM, estado global |
| `src/scripts/draw.ts` | 764 | Ferramentas, estilo, geometria, serialização de objetos | Recebe `ctx` + `Geo` via API | Conhecer o motor/canvas ou fazer rede |
| `src/scripts/engine.ts` | 1.070 | Render, interação, escalas, janelas, subindicadores | `Candle[]`, `Drawings`, funções puras | Buscar dados, chamar `/api`, persistir |
| `src/scripts/motor.ts` | 1.644 | Estado/orquestração do terminal | Todos os módulos cliente | Criar segunda fonte de verdade |
| `src/components/Motor.astro` | 590 | Markup e IDs do terminal | `motor.ts` | Lógica de negócio |
| `src/scripts/hero.ts` | 59 | Ticker/variação da home | `market.ts` | Compartilhar estado do terminal |
| `src/scripts/heroChart.ts` | 111 | Gráfico destacado | `market.ts` | Compartilhar estado do terminal |
| `src/scripts/provedores.ts` | 184 | Contrato `ProvedorDados`, registro de fontes, cache local e qualidade do dado | `market.ts` | Implementar REST da Binance fora de `market.ts` |
| `functions/_middleware.ts` | 149 | Sessão, assinatura, login/logout, gate | Web APIs | Schema D1, dados de domínio |
| `functions/api/state.ts` | 99 | Endpoint de estado genérico | D1 | Interpretar semântica de cada chave |
| `functions/api/alerts.ts` | 85 | Endpoint de alertas | D1 | Verificar preço no servidor |
| `functions/api/layouts.ts` | 80 | Endpoint de layouts | D1 | Orquestrar terminal |
| `functions/api/watchlist.ts` | 76 | Endpoint de watchlist | D1 | Buscar ticker |

### 2.1 Módulos órfãos no HEAD

| Arquivo | Linhas | Bytes | Importador | Estado |
|---|---:|---:|---|---|
| `src/scripts/terminal.ts` | 975 | 35.142 | nenhum | Legado `lightweight-charts` |
| `src/scripts/chart.ts` | 258 | 8.800 | nenhum | Legado `lightweight-charts` |
| `src/scripts/drawings.ts` | 445 | 13.304 | nenhum | Versão anterior de `draw.ts` |

Total: **57.246 bytes órfãos**. `lightweight-charts` não entra no bundle atual, mas continua no `package.json` por causa do legado.

## 3. Interfaces entre módulos

### 3.1 `market.ts` → consumidores

| Símbolo | Contrato | Consumidores |
|---|---|---|
| `Candle` | `{ time, open, high, low, close, volume }` | `engine.ts`, `motor.ts`, `heroChart.ts` |
| `Ticker` | `{ last, changePercent, high, low, quoteVolume }` | `motor.ts`, `hero.ts` |
| `fetchCandles(symbol, interval, limit=500, signal?)` | `Promise<Candle[]>`; limite 1..1.000 | `motor.ts`, `heroChart.ts` |
| `fetchTicker(symbol, signal?)` | `Promise<Ticker>` | `motor.ts`, `hero.ts` |
| `decomporTf(tf)` | `{base,fator,rotulo} | null` | `motor.ts` |
| `agregarCandles(base,fator)` | `Candle[]` | interno/exportado |
| `fmtPrice`, `fmtPct`, `fmtCompact` | Texto formatado | `motor.ts`, `hero.ts`, legado |
| `API`, `WS` | Endpoints Binance | `motor.ts`, `hero.ts`, legado |

`Candle.time` usa `UTCTimestamp` de `lightweight-charts` (`market.ts:8,14,127`). É import de tipo, sem runtime, mas amarra o contrato à biblioteca.

### 3.2 `indicadores.ts` → consumidores

| Família | Assinatura resumida | Contrato |
|---|---|---|
| Médias | `sma/ema/wma(vals,n)` | `Serie = (number|null)[]` |
| Momento | `rsi(vals,n=14)`, `macd(vals,12,26,9)`, `adx(alta,baixa,fecho,n=14)` | Puro; mesma entrada/saída |
| Volatilidade | `bollinger(vals,n=20,desvios=2)`, `atr(alta,baixa,fecho,n=14)` | Puro |
| Estocástico | `stochastic(alta,baixa,fecho,k=14,d=3)` | Puro |
| Volume | `vwap(alta,baixa,fecho,volume)`, `obv(fecho,volume)` | Puro |
| RSI MTF | `rsiNiveis(fechos,n=14,niveis=[30,70])` | Retorna valor e níveis |

Consumidores: `engine.ts` importa `macd`, `stochastic`, `atr`; `motor.ts` importa `rsiNiveis`.

### 3.3 `engine.ts` ↔ `draw.ts`

| Direção | Interface |
|---|---|
| Engine → Drawings | `new Drawings()`, `setTool`, `clear`, `undo`, `removeSelected`, `loadDrawings`, `listar`, `remover`, `alternar`, `magnet`, `selected`, `tool` |
| Engine → Drawings (render) | `drawings.render(ctx, geo)`; geometria injetada |
| Drawings → Engine | Nenhum import |

`draw.ts` conhece apenas `CanvasRenderingContext2D` e o contrato `Geo` (`xOfTime`, `yOfPrice`, `priceOfY`, `timeAtX`), portanto pode ser testado sem o motor.

### 3.4 `engine.ts` ↔ `market.ts`

A fronteira é somente o tipo `Candle`. O motor recebe arrays por `setData(data)` e os substitui/atualiza por `atualizarVela(c)`. Não conhece REST, URL, status HTTP ou Binance.

### 3.5 `motor.ts` → frontend

| Capacidade | Interface externa |
|---|---|
| Dados | `fetchCandles`, `fetchTicker`, `fmtPrice`, `decomporTf`, `Candle` |
| Gráfico | `new ChartEngine(canvas, options)`, `setData`, `atualizarVela`, `setEscala`, `setSubIndicador`, `setReplay`, métodos de desenho |
| Ferramentas | Tipo `Tool` |
| RSI MTF | `rsiNiveis` |
| API do projeto | `fetch('/api/state'...)`, `/api/alerts`, `/api/layouts`, `/api/watchlist` |
| Tempo real | `new WebSocket(...)` direto à Binance |

## 4. Fronteiras do backend no HEAD

Cada rota em `functions/api/` declara localmente `D1`, `D1Stmt`, `Env`, helper `json()` e `garantir(db)`. Consequências:

| Aspecto | Estado | Avaliação |
|---|---|---|
| Acoplamento entre APIs | Zero | Cada rota é independente |
| Tipos D1 duplicados | 4× | Dívida de boilerplate |
| `json()` duplicado | 4× | Respostas sem envelope comum |
| Criação de schema | 4× `CREATE TABLE IF NOT EXISTS` | Schema não versionado no HEAD |
| Tratamento de erro | 4× `catch`; mensagem truncada | Potencial vazamento de detalhe do D1 |
| Middleware → APIs | Nenhum import | Gate desacoplado do domínio |

### 4.1 Working tree não publicado

Em 10/12/2026 há módulos novos não versionados: `functions/_shared/{db,http,migrations,validation}.ts`, `functions/migrations/` e `src/scripts/provedores.ts`. Eles mudam a fronteira proposta, mas não são o estado do HEAD. Uma medição de typecheck do working tree completo falha; não usar essa falha para descrever o HEAD publicado.

## 5. Violações medidas no HEAD

| # | Violação | Evidência | Impacto |
|---:|---|---|---|
| V1 | EMA em 3 lugares | `engine.ts` privado; `market.ts:295`; `indicadores.ts:21` | Risco de divergência numérica |
| V2 | RSI em 3 lugares | `engine.ts` privado; `market.ts:320`; `indicadores.ts:46` | Idem |
| V3 | Dados também calculam indicador | `market.ts:271-375` | Dono incorreto |
| V4 | `motor.ts` acumula ~11 responsabilidades | 1.644 linhas | Mudanças acopladas |
| V5 | `Candle` depende do tipo da lib não usada | `market.ts:8` | Dependência conceitual residual |
| V6 | 3 módulos órfãos | 57.246 B | Manutenção e dependência residual |
| V7 | Tipos duplicados no backend | 4× `D1/D1Stmt/Env` | Boilerplate |
| V8 | Alertas verificados no cliente | função `verificarAlertas` no orquestrador | Só dispara com aba aberta |
| V9 | `GET /api/state` sem `LIMIT` | `functions/api/state.ts:67` | Rows lidas crescem com a tabela |

**Divergência numérica:** as cópias foram comparadas por leitura; equivalência numérica **não foi medida**.

## 6. Regras para novos módulos

| Regra | Verificação |
|---|---|
| `engine.ts` não faz rede nem conhece `/api` | `grep 'fetch\|/api' src/scripts/engine.ts` |
| `draw.ts` e `indicadores.ts` não importam módulos internos | `grep '^import' <arquivo>` |
| Só orquestradores falam `/api` | `grep '/api' src/scripts/` |
| `.astro` não fala D1/API | `grep 'fetch' src/pages/*.astro` |
| Backend não importa `src/` | `grep 'from.*src/' functions/` |
| Novo indicador nasce em `indicadores.ts` | `grep '^export function' src/scripts/indicadores.ts` |
| Novo campo de `Candle` é contrato de sistema | typecheck de `market`, `engine`, `draw`, consumidores |

## 7. Fronteiras propostas (não implementadas)

### 7.1 Provider layer — já existe no working tree, mas não no HEAD

```text
market.ts
├─ tipos.ts       Candle/Ticker/Timeframe sem lib externa
└─ binance.ts     REST/WS Binance
src/scripts/provedores.ts
├─ ProvedorDados  interface e registro
├─ binance       adaptador ativo
├─ CacheLocal    cache local com TTL
└─ qualidade    análise de lacunas e atraso
```

**Estado:** `src/scripts/provedores.ts` já implementa o contrato, o adaptador Binance, o cache e o registro de fontes sem credencial; ele ainda não está versionado no HEAD. Yahoo/BRAPI permanecem indisponíveis, sem credencial.

### 7.2 Dividir `motor.ts`

| Módulo candidato | Responsabilidade a extrair |
|---|---|
| `motor/dados.ts` | candles, WebSocket, reconexão |
| `motor/persistencia.ts` | desenhos, config, layouts, watchlist |
| `motor/backtest.ts` | backtest/replay |
| `motor/alertas.ts` | painel e verificação de alertas |
| `motor/mtf.ts` | tabela RSI multi-timeframe |

Não há medição de linhas por módulo proposto; não registrar estimativas como fato.

### 7.3 Backend comum

Extrair `functions/_shared/http.ts`, `db.ts`, `validation.ts` e migrações versionadas. O working tree já contém protótipos, mas a integração/validação no backend publicado não está medida.

## 8. Resumo verificável

| Métrica | Valor |
|---|---:|
| Módulos cliente `.ts` no HEAD | 10 |
| Módulos cliente adicionais no working tree | 1 (`provedores.ts`) |
| Módulos cliente órfãos | 3 |
| Rotas backend no HEAD | 5 |
| Exports ativos: `market` + `indicadores` + `draw` + `engine` | 17 + 13 + 6 + 2 = 38 |
| Bytes órfãos | 57.246 |
| Cópias de EMA/RSI | 3 cada |
| Violações listadas | 9 |
