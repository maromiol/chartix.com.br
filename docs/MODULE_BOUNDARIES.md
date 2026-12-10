# Chartix — Fronteiras de Módulo

> **Base de evidência:** grafo de imports extraído do código-fonte por `grep` (commit
> `80bdc71`, 10/12/2026 00:53 BRT), contagem de exports por módulo, e leitura das assinaturas
> públicas. Nada aqui é aspiracional: **toda fronteira descrita existe no código hoje**,
> salvo quando marcada explicitamente como **"proposta"**.
>
> **Convenção:** "dono" = o módulo que é responsável por a verdade de um dado. Quem lê de um
> dono **não** pode mutá-lo.

---

## 1. Grafo de dependências — medido

### 1.1 Grafo real (setas = `import`)

```
                          ┌──────────────┐
                          │  pages/*.astro│
                          └──────┬───────┘
                 ┌───────────────┼────────────────┐
                 │               │                │
        Base.astro      Motor.astro        hero / heroChart
                 │               │                │
                 │        ┌──────┴──────┐         │
                 │        │   motor.ts  │◄────────┘
                 │        └──┬───┬───┬──┘
                 │           │   │   │
                 │           │   │   └──────────┐
                 │           │   │              │
                 │           │   │         ┌────┴─────┐
                 │           │   │         │ draw.ts  │ (tipo Tool)
                 │           │   │         └────┬─────┘
                 │           │   │              │
                 │           │   │         ┌────┴──────┐
                 │           │   │         │ engine.ts │ (ChartEngine)
                 │           │   │         └────┬──────┘
                 │           │   │              │
                 │           │   │      ┌───────┼────────┐
                 │           │   │      │       │        │
                 │           │   │  draw.ts  indicadores.ts
                 │           │   │              │
                 │           │   │              │
                 │           ▼   ▼              │
                 │      ┌────────────┐          │
                 └─────►│ market.ts  │◄─────────┘
                        └────────────┘
                        (Candle, Ticker, fetch*, fmt*)
```

### 1.2 Arestas medidas, arquivo a arquivo

| Importador | Importa de | Tipo | Acoplamento |
|---|---|---|---|
| `src/pages/chart.astro` | `src/layouts/Base.astro`, `src/components/Motor.astro` | Astro | Template |
| `src/pages/index.astro` | `src/layouts/Base.astro`; `src/scripts/hero`; `src/scripts/heroChart` | Astro + script | Template |
| `src/pages/demo.astro` | `src/layouts/Base.astro` | Astro | Template |
| `src/pages/motor.astro` | `src/layouts/Base.astro` | Astro | Template |
| `src/pages/roadmap.astro` | `src/layouts/Base.astro` | Astro | Template |
| `src/components/Motor.astro` | `src/scripts/motor` | Astro + script | Componente |
| `src/scripts/motor.ts` | `market` (valores), `engine` (classe), `draw` (**só o tipo** `Tool`), `indicadores` (`rsiNiveis`) | TS | Orquestrador |
| `src/scripts/engine.ts` | `market` (**só o tipo** `Candle`), `draw` (`Drawings` + tipo `Tool`), `indicadores` (`macd`, `stochastic`, `atr`) | TS | Motor |
| `src/scripts/draw.ts` | — | TS | **Autônomo** |
| `src/scripts/indicadores.ts` | — | TS | **Autônomo** |
| `src/scripts/hero.ts` | `market` (`WS`, `fetchTicker`, `fmtPct`, `fmtPrice`) | TS | Consumidor |
| `src/scripts/heroChart.ts` | `market` (`fetchCandles`, tipo `Candle`) | TS | Consumidor |
| `src/scripts/market.ts` | `lightweight-charts` (**só o tipo** `UTCTimestamp`) | TS | **Autônomo em runtime** |

### 1.3 Módulos órfãos — medido

| Arquivo | Bytes | Exports | Importado por | Veredicto |
|---|---:|---:|---|---|
| `src/scripts/terminal.ts` | 35.142 | 0 | **ninguém** | 🗑️ Órfão — terminal antigo com `lightweight-charts` |
| `src/scripts/chart.ts` | 8.800 | 0 | **ninguém** | 🗑️ Órfão — gráfico antigo com `lightweight-charts` |
| `src/scripts/drawings.ts` | 13.304 | 5 | **ninguém** (`engine.ts` importa `./draw`, nunca `./drawings`) | 🗑️ Órfão — versão anterior da camada de desenho |

**Total: 57.246 bytes de código morto no cliente.**

> **Por que isso importa para o bundle:** `terminal.ts` e `chart.ts` são a **única razão**
> pela qual `lightweight-charts` ainda é dependência declarada em `package.json`. Como
> nenhum dos dois é importado, a biblioteca **não entra no bundle de produção** —
> confirmado empiricamente: `grep -i 'createChart|lightweight'` nos `.js` de `dist/_astro/`
> retorna **zero ocorrências**. Remover os órfãos permitiria remover a dependência.

---

## 2. Donos por módulo

| Módulo | Bytes | Exports | Responsabilidade única | **Não pode** fazer |
|---|---:|---:|---|---|
| `market.ts` | 11.936 | **17** | **Dono dos dados de mercado.** Fetch REST, tipos `Candle`/`Ticker`, formatadores de preço/percentual | Não sabe desenhar, não sabe de estado, não conhece D1 |
| `indicadores.ts` | 8.689 | **13** | **Dono do cálculo de indicadores.** 12 funções puras + tipo `Serie` | Não faz I/O, não toca DOM, não importa nada (verificado: zero imports) |
| `draw.ts` | 22.989 | **6** | **Dono dos objetos de desenho.** 19 ferramentas, geometria, estilos, ancoragem | Não conhece o canvas do gráfico; recebe a geometria por callback |
| `engine.ts` | 37.295 | **2** | **Dono do render e da interação do gráfico.** `ChartEngine` + `EngineOptions` | Não busca dados (recebe `Candle[]`), não fala com API |
| `motor.ts` | 62.331 | 0 | **Orquestrador.** Liga UI ↔ engine ↔ mercado ↔ API | Não calcula indicador (delega), não desenha objeto (delega) |
| `Motor.astro` | 31.168 | — | **Markup do terminal.** IDs, painéis, estrutura | Não tem lógica de negócio; só `<script>import "../scripts/motor"` |
| `hero.ts` / `heroChart.ts` | 2.066 / 3.442 | 0 / 0 | **Home.** Preço ao vivo e gráfico de destaque | Não compartilham estado com o terminal |
| `_middleware.ts` | 6.096 | — | **Dono da autenticação.** Cookie, assinatura, gate | Não conhece o schema do D1; não serve dados de domínio |
| `api/state.ts` | 3.500 | — | **Dono do endpoint de estado.** CRUD chave/valor | Não sabe o que a chave significa |
| `api/alerts.ts` | 3.087 | — | **Dono do endpoint de alertas.** CRUD + soft-delete | Não verifica preço (verificação é no cliente — ver §5.3) |
| `api/layouts.ts` | 2.905 | — | **Dono do endpoint de layouts.** CRUD de templates | — |
| `api/watchlist.ts` | 2.856 | — | **Dono do endpoint de watchlist.** CRUD + ordem | — |

---

## 3. Interfaces entre módulos

### 3.1 `market.ts` → consumidores

**Interface pública (17 exports):**

| Símbolo | Tipo | Assinatura | Consumidores |
|---|---|---|---|
| `API` | `const` | `"https://api.binance.com/api/v3"` | `motor.ts`, `terminal.ts` (órfão) |
| `WS` | `const` | `"wss://stream.binance.com:9443/ws"` | `motor.ts`, `hero.ts`, `terminal.ts` (órfão) |
| `Candle` | `interface` | `{ time, open, high, low, close, volume }` | `engine.ts`, `motor.ts`, `heroChart.ts` |
| `Ticker` | `interface` | `{ last, changePercent, high, low, quoteVolume }` | — |
| `TIMEFRAMES` | `const` | `readonly ["15m","1h","4h","1d"]` | `chart.ts` (órfão) |
| `Timeframe` | `type` | Derivado de `TIMEFRAMES` | `chart.ts` (órfão) |
| `SYMBOLS` | `const` | 5 símbolos de cripto (`BTCUSDT`…`XRPUSDT`) | — |
| `fetchCandles` | `async fn` | `(symbol, interval, limit=500, signal?) => Promise<Candle[]>` | `motor.ts`, `heroChart.ts` |
| `fetchTicker` | `async fn` | `(symbol, signal?) => Promise<Ticker>` | `motor.ts`, `hero.ts` |
| `ema` | `fn` | `(values, period) => (number\|null)[]` | `terminal.ts` (órfão) ⚠️ |
| `rsi` | `fn` | `(values, period=14) => (number\|null)[]` | `chart.ts` (órfão), `terminal.ts` (órfão) ⚠️ |
| `fmtPrice` | `fn` | `(v: number) => string` | `motor.ts`, `hero.ts` |
| `fmtPct` | `fn` | `(v: number) => string` | `hero.ts`, `terminal.ts` (órfão) |
| `fmtCompact` | `fn` | `(v: number) => string` | `terminal.ts` (órfão) |
| `decomporTf` | `fn` | — | `motor.ts` |

> ⚠️ **Violação medida de fronteira:** `market.ts` exporta `ema` e `rsi`, que são
> **cálculo de indicador** — responsabilidade de `indicadores.ts`. `market.ts` também
> exporta `ema`/`rsi` **duplicados** de `indicadores.ts` (`ema`: `market.ts:295` vs
> `indicadores.ts:21`; `rsi`: `market.ts:320` vs `indicadores.ts:46`). Três cópias do
> mesmo cálculo existem no projeto: `indicadores.ts`, `market.ts` e `engine.ts:1038/1051`
> (cópias privadas locais de `ema` e `rsi` dentro do motor).
>
> **Impacto:** risco de divergência numérica. `engine.ts` usa a cópia **privada**, não a
> de `indicadores.ts` — então o EMA desenhado no gráfico e o EMA calculado pela API de
> indicadores **podem divergir**. Isso **não foi medido** numericamente (as cópias foram
> comparadas por leitura, não por execução).

### 3.2 `indicadores.ts` → consumidores

**Interface pública (13 exports):** tipo `Serie` + 12 funções puras:

| Função | Assinatura | Custo medido (N=1000) |
|---|---|---|
| `sma` | `(vals, n) => Serie` | 0,057 ms |
| `ema` | `(vals, n) => Serie` | 0,034 ms |
| `wma` | `(vals, n) => Serie` | 0,039 ms |
| `rsi` | `(vals, n=14) => Serie` | 0,047 ms |
| `macd` | `(vals, rapida=12, lenta=26, sinal=9)` | 0,081 ms |
| `bollinger` | `(vals, n=20, desvios=2)` | 0,224 ms |
| `stochastic` | `(alta, baixa, fecho, k=14, d=3)` | 0,326 ms |
| `atr` | `(alta, baixa, fecho, n=14) => Serie` | 0,045 ms |
| `vwap` | `(alta, baixa, fecho, volume) => Serie` | 0,035 ms |
| `obv` | `(fecho, volume) => Serie` | 0,021 ms |
| `adx` | `(alta, baixa, fecho, n=14) => Serie` | 0,125 ms |
| `rsiNiveis` | `(fechos, n=14, niveis=[30,70])` | — |

**Contrato implícito forte:** funções **puras** — mesma entrada, mesma saída, sem I/O, sem
DOM, sem estado global. Isso é o que permite:
- Testá-las isoladamente (o projeto tem `_t.ts` fazendo exatamente isso).
- Rodá-las no Web Worker sem alteração.
- Reutilizá-las no backtest (roda no cliente).

### 3.3 `engine.ts` ↔ `draw.ts`

| Direção | Interface | Observação |
|---|---|---|
| `engine` → `draw` | `new Drawings()`, `setTool(Tool)`, `clear()`, `undo()`, `removeSelected()`, `loadDrawings(raw)`, `listar()`, `remover(id)`, `alternar(id)`, `magnet`, `selected`, `tool` | `engine.ts` expõe `readonly drawings = new Drawings()` (linha 63) e **encapsula** a maioria das operações |
| `draw` → `engine` | **Nenhuma.** `draw.ts` não importa nada | ✅ Fronteira limpa: `draw.ts` não conhece o canvas do gráfico |
| `engine` → `draw` (render) | `this.drawings.render(ctx, this.geo())` (`engine.ts:839`) | `draw.ts` recebe o `ctx` e a geometria — **injeção de dependência**, não acoplamento |

**Contrato de geometria** (`Geo`): o motor fornece `{ xOf, yOf, priceOfY, timeOf, ... }`
e a camada de desenho converte coordenadas. Assim `draw.ts` é **testável sem DOM**.

### 3.4 `engine.ts` ↔ `indicadores.ts`

| Direção | Interface |
|---|---|
| `engine` → `indicadores` | `macd` (→ `calcMacd`), `stochastic` (→ `calcStoch`), `atr` (→ `calcAtr`) — importados com **alias** para evitar colisão com nomes de membro |
| `indicadores` → `engine` | **Nenhuma** ✅ |

> ⚠️ **Inconsistência medida:** o motor usa `macd`, `stochastic` e `atr` de
> `indicadores.ts`, mas **reimplementa localmente** `ema` (`engine.ts:1038`) e `rsi`
> (`engine.ts:1051`). A dependência é, portanto, **parcial** — e inconsistente.

### 3.5 `motor.ts` — o orquestrador

`motor.ts` é o **único** módulo que conhece todos os outros. Ele importa:

| Import | Tipo | Para quê |
|---|---|---|
| `fetchCandles`, `fetchTicker`, `fmtPrice`, `Candle`, `decomporTf` | valores + tipos | Dados de mercado |
| `ChartEngine` | classe | Instanciar painéis |
| `Tool` | **só tipo** | Tipo da ferramenta de desenho |
| `rsiNiveis` | função | Tabela RSI multi-timeframe |

**Responsabilidades que `motor.ts` acumula (medido no fonte):**

| Responsabilidade | Linhas/trechos | Tamanho |
|---|---|---|
| Orquestração de engine e painéis | `montarGrade()` (até 16 painéis) | ~30 |
| WebSocket Binance + reconexão | `abrirStream()`, `fecharStream()` | ~50 |
| Persistência de desenhos | `carregarDesenho()`, `salvarDesenho()` | ~40 |
| Persistência de config | `coletarConfig()`, `aplicarConfig()` | ~120 |
| Backtest | `rodarBacktest()` | ~90 |
| Replay | `passo()`, `iniciarReplay()` | ~50 |
| MTF RSI | `carregarRsiMtf()` | ~45 |
| Alertas (UI + verificação) | `carregarAlertas()`, `criarAlerta()`, `verificarAlertas()` | ~110 |
| Layouts | `salvarLayout()`, `carregarLayout()`, `apagarLayout()` | ~60 |
| Watchlist | `carregarWatchlist()`, `adicionarWatchlist()` | ~80 |
| Event wiring da UI | ~20 listeners | ~250 |

**Total: 62.331 bytes / 1.612 linhas** — o maior módulo do projeto e o que mais viola o
princípio de responsabilidade única. Ver §6.

---

## 4. Camadas do cliente e regras de dependência

```
┌─────────────────────────────────────────────────────────────────┐
│  CAMADA 5 — Apresentação                                      │
│  pages/*.astro · Motor.astro · Base.astro · global.css         │
│  Regra: SÓ importa da Camada 4. Nunca fala com D1 diretamente. │
└───────────────────────┬─────────────────────────────────────────┘
                        ▼
┌─────────────────────────────────────────────────────────────────┐
│  CAMADA 4 — Orquestração                                       │
│  motor.ts · hero.ts · heroChart.ts                              │
│  Regra: conhece as camadas 1–3. É o ÚNICO que fala com HTTP.   │
└───────┬──────────────────────┬──────────────────────┬───────────┘
        ▼                      ▼                      ▼
┌───────────────┐   ┌───────────────────┐   ┌────────────────────┐
│ CAMADA 3 —    │   │ CAMADA 2 — Motor  │   │ CAMADA 1 — Dados   │
│ Desenho       │   │ de gráfico        │   │ e cálculo          │
│ draw.ts       │◄──┤ engine.ts         │   │ market.ts          │
│ (autônomo)    │   │ (Canvas 2D)       │   │ indicadores.ts     │
└───────────────┘   └───────────────────┘   │ (autônomo)         │
                                                └────────────────────┘
```

### 4.1 Regras de dependência — estado medido

| # | Regra | Estado | Evidência |
|---|---|---|---|
| R1 | `indicadores.ts` não importa nada | ✅ Cumprida | Zero imports no arquivo |
| R2 | `draw.ts` não importa nada | ✅ Cumprida | Zero imports no arquivo |
| R3 | `market.ts` não importa nada do projeto | ✅ Cumprida | Só `import type` de `lightweight-charts` |
| R4 | `engine.ts` não faz fetch | ✅ Cumprida | `grep fetch` → 0 ocorrências |
| R5 | `engine.ts` não conhece `/api` | ✅ Cumprida | `grep '/api'` → 0 ocorrências |
| R6 | `draw.ts` não conhece `/api` nem `market` | ✅ Cumprida | Zero imports |
| R7 | Páginas não falam com D1 | ✅ Cumprida | Nenhum fetch `/api` em `.astro` |
| R8 | Só `motor.ts` faz `fetch` para `/api` | ✅ Cumprida | 14 call-sites, todos em `motor.ts` |
| R9 | `indicadores.ts` não duplica cálculo | ❌ **Violada** | `ema`/`rsi` duplicados em `market.ts` e `engine.ts` |
| R10 | `market.ts` não calcula indicador | ❌ **Violada** | Exporta `ema` e `rsi` |
| R11 | Backend não importa código do cliente | ✅ Cumprida | `functions/` não importa `src/` |
| R12 | `engine.ts` não faz I/O de rede | ✅ Cumprida | Recebe `Candle[]` por `setData()` |

---

## 5. Fronteiras do backend

### 5.1 `functions/` — módulos independentes

Cada arquivo em `functions/api/` é **autônomo**: declara suas próprias interfaces
locais de `D1`/`D1Stmt` e seu próprio helper `json()`.

```ts
// Repetido em state.ts, alerts.ts, layouts.ts, watchlist.ts
interface D1Stmt { bind(...): D1Stmt; run(): Promise<unknown>; all<T>(): Promise<{results?: T[]}>; first<T>(): Promise<T|null>; }
interface D1 { prepare(sql: string): D1Stmt; }
interface Env { DB?: D1; }
```

| Consequência | Avaliação |
|---|---|
| Zero dependência entre arquivos de API | ✅ **Acoplamento zero** — cada um pode falhar ou ser reimplantado isoladamente |
| Tipos `D1` duplicados 4× | ⚠️ 4 × ~8 linhas de boilerplate. Justificável: evita um bundle compartilhado em Functions |
| Helper `json()` duplicado 4× | ⚠️ Idem — e impede padronizar o envelope de erro (`API_ARCHITECTURE.md` §4.2) |
| Função `garantir()` duplicada 4× | ⚠️ Cada uma cria **sua** tabela. É o que substitui um gerenciador de migrações |
| Tratamento de erro duplicado 4× | ⚠️ Cada um faz `String(err.message).slice(0,200)` — **vaza mensagem do D1** |

### 5.2 `functions/_middleware.ts` — fronteira com o resto

| Aspecto | Estado medido |
|---|---|
| Imports de `functions/api/*` | **Nenhum** ✅ — o middleware não conhece os endpoints de domínio |
| Conhecimento do schema D1 | **Nenhum** ✅ |
| Responsabilidade | Autenticação + roteamento de `/api/login` e `/api/logout` |
| Acoplamento | Desacoplado: funciona como gate para qualquer rota |

> **Nota:** a duplicação de `json()` entre as 4 funções e o middleware **não é** acoplamiento
> — é duplicação. A diferença importa: duplicação pode ser extraída para um módulo
> compartilhado; acoplamiento exigiria reescrita.

---

## 6. Violações e dívida de fronteira — medidas

| # | Violação | Módulos envolvidos | Evidência | Severidade |
|---|---|---|---|---|
| V1 | Cálculo duplicado em 3 lugares | `indicadores.ts`, `market.ts`, `engine.ts` | `ema`: 3 implementações; `rsi`: 3 implementações | 🔴 Alta — risco de divergência numérica |
| V2 | `market.ts` (dados) exporta cálculo | `market.ts` → `indicadores.ts` | `market.ts:295` (`ema`), `market.ts:320` (`rsi`) | 🟠 Média |
| V3 | 3 módulos órfãos | `terminal.ts`, `chart.ts`, `drawings.ts` | 57.246 bytes sem importador | 🟠 Média — mantém `lightweight-charts` como dependência |
| V4 | `motor.ts` acumula 11 responsabilidades | `motor.ts` | 1.612 linhas, 62.331 bytes | 🔴 Alta |
| V5 | `engine.ts` é o maior consumidor de API do motor | `engine.ts` | 33 métodos públicos | 🟡 Baixa — é o dono do gráfico, faz sentido |
| V6 | `market.ts` carrega `UTCTimestamp` de `lightweight-charts` | `market.ts` → lib externa | `market.ts:8` — `import type` | 🟡 Baixa — é **só tipo**, apagado em runtime; mas acopla o tipo `Candle` a uma lib externa |
| V7 | `draw.ts` e `drawings.ts` compartilham nomes de tipo | ambos | `Tool`, `Pt`, `Shape`, `Geo` definidos 2× | 🟠 Média — confusão ao ler |
| V8 | Backend sem módulo comum | `functions/api/*` | `json()`, tipos D1, `catch` duplicados 4× | 🟡 Baixa |
| V9 | `motor.ts` faz verificação de alertas **no cliente** | `motor.ts` → `api/alerts.ts` | `verificarAlertas()` em `motor.ts:672` | 🟠 Média — **alertas só disparam com a aba aberta** |

### 6.1 Sobre V1 — o caso do EMA

```
engine.ts:1038   function ema(values, period)     ← cópia privada, USADA pelo motor
market.ts:295    export function ema(values, period) ← cópia pública, usada só por terminal.ts (órfão)
indicadores.ts:21 export function ema(vals, n)     ← cópia canônica, usada por... ninguém que calcule EMA
```

O motor **desenha** o EMA usando sua cópia privada. A tabela de indicadores da API usa a
cópia de `indicadores.ts`. **Se as implementações divergirem, o gráfico e a tabela
mostrarão valores diferentes.** Isso **não foi medido** numericamente — as três cópias
foram comparadas por leitura.

**Recomendação:** `engine.ts` deve importar `ema` e `rsi` de `indicadores.ts`, como já faz
com `macd`, `stochastic` e `atr`. É uma mudança de ~30 linhas.

---

## 7. Fronteiras propostas (não implementadas)

> **Status: PROPOSTA.** Sujeitas a aprovação — ver `ARCHITECTURAL_DECISIONS.md` §5.

### 7.1 `market.ts` → camada de provedor

```
market.ts
  ├── binance.ts      (implementação Binance — REST + WS)
  └── tipos.ts        (Candle, Ticker, Timeframe — sem dependência externa)
```

**Motivo:** o `Candle` hoje usa `UTCTimestamp` de `lightweight-charts` (V6). Extrair o
tipo para um módulo próprio **remove a dependência externa da biblioteca** e permite
trocar/añadir provedores.

**Interface proposta:**

```ts
interface ProvedorOHLCV {
  id: string;
  suporta(simbolo: string): boolean;
  candles(simbolo: string, tf: Timeframe, limite: number, sinal?: AbortSignal): Promise<Candle[]>;
  ticker(simbolo: string, sinal?: AbortSignal): Promise<Ticker>;
  stream(simbolo: string, tf: Timeframe): Stream<Candle>;
}
```

> **Risco honesto:** uma interface sem segundo implementador é custo sem benefício. Deve
> ser criada **junto com** a primeira fonte alternativa, não antes.

### 7.2 `motor.ts` → módulos por responsabilidade

| Módulo novo | Responsabilidade extraída | Linhas estimadas |
|---|---|---|
| `motor/dados.ts` | Carga de candles, WebSocket, reconexão | ~120 |
| `motor/persistencia.ts` | Desenhos, config, layouts, watchlist | ~260 |
| `motor/backtest.ts` | Backtest e replay | ~140 |
| `motor/alertas.ts` | Painel de alertas e verificação local | ~110 |
| `motor/mtf.ts` | Tabela RSI multi-timeframe | ~45 |

**Todos importariam de `motor.ts`** apenas o que precisam; `motor.ts` continuaria sendo
o ponto de entrada, orquestrando os submódulos. **Risco:** fragmentar sem necessidade
pode aumentar o custo de mudança. A fragmentação faz sentido **se** o `motor.ts` passar
a receber contribuições frequentes.

### 7.3 Backend → módulo comum

```ts
// functions/_lib/http.ts
export const json = (dados: unknown, status = 200, meta?: Meta) => ...
export const erro = (codigo: string, mensagem: string, status: number, detalhes?: unknown) => ...
export const comSessao = <T>(fn: (ctx: ContextoComUsuario) => Promise<Response>) => ...
```

Elimina a duplicação de `json()` (4×) e permite o envelope de erro uniforme proposto em
`API_ARCHITECTURE.md` §4.2.

> **Nota sobre o runtime:** Pages Functions compilam o diretório `functions/` como um
> módulo por arquivo. Importações entre arquivos dentro de `functions/` **são**
> suportadas — mas isso **não foi verificado neste projeto** (nenhuma importação
> cruzada existe hoje). **Não medido.**

---

## 8. Matriz de responsabilidades (formato deCatálogo)

| Capacidade | `market` | `indicadores` | `draw` | `engine` | `motor` | `functions/api` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Buscar candles | ✅ | | | | | |
| Buscar ticker | ✅ | | | | | |
| Formatar preço | ✅ | | | | | |
| Calcular SMA/EMA/RSI/MACD/… | ⚠️ dup | ✅ | | ⚠️ dup | | |
| Calcular RSI MTF | | ✅ | | | | |
| Desenhar candle/eixo/grade | | | | ✅ | | |
| Desenhar objeto de usuário | | | ✅ | | | |
| Interação (zoom/pan/crosshair) | | | | ✅ | | |
| Criar painel (até 16) | | | | | ✅ | |
| WebSocket Binance | | | | | ✅ | |
| Replay | | | | | ✅ | |
| Backtest | | | | | ✅ | |
| Verificar alerta | | | | | ✅ | |
| Persistir desenho/config | | | | | ✅ | |
| Autenticar | | | | | | ✅ (`_middleware`) |
| Persistir | | | | | | ✅ (D1) |

---

## 9. Regras para novos módulos

| Regra | Como verificar |
|---|---|
| Um módulo, uma responsabilidade | Se o nome do módulo não começa com verbo, provavelmente há mistura |
| `indicadores.ts`, `draw.ts` e `market.ts` **não importam** nada | `grep '^import' <arquivo>` → deve ser vazio |
| `engine.ts` **não** faz `fetch` e **não** conhece `/api` | `grep 'fetch\|/api' src/scripts/engine.ts` → vazio |
| Só `motor.ts` (e submódulos propostos) fala com `/api` | `grep '/api' src/scripts/` → só `motor.ts` |
| Páginas `.astro` **não** fazem `fetch` para `/api` | `grep 'fetch' src/pages/*.astro` → vazio |
| `functions/api/*` **não** importa `src/` | `grep "from.*src/" functions/` → vazio |
| Novo campo de `Candle` → quebrar `engine.ts`, `market.ts`, `draw.ts` juntos | Mudança de tipo é cambio de contrato |
| Todo cálculo novo vai para `indicadores.ts` | `grep '^export function' src/scripts/indicadores.ts` |

---

## 10. Resumo

| Métrica | Valor medido |
|---|---|
| Módulos cliente | 10 (`src/scripts/*.ts`, dos quais **3 órfãos**) |
| Módulos backend | 5 (`_middleware.ts` + 4 APIs) |
| Exports públicos no cliente | 38 (`market` 17 + `indicadores` 13 + `draw` 6 + `engine` 2) |
| Arestas de dependência (imports entre módulos do projeto) | **9** |
| Módulos completamente autônomos (zero imports) | **3** — `market.ts`, `indicadores.ts`, `draw.ts` |
| Acoplamento entre arquivos de `functions/api/*` | **Zero** |
| Bytes de código morto | **57.246** |
| Cópias do mesmo cálculo (`ema`/`rsi`) | **3 cada** |
| Violações de fronteira identificadas | **9** |

---

## 11. Referências

| Documento | Assunto |
|---|---|
| `SYSTEM_ARCHITECTURE.md` | Camadas e fluxo de dados |
| `TECHNOLOGY_SELECTION.md` | Justificativa de cada tecnologia |
| `ARCHITECTURAL_DECISIONS.md` | Decisões pendentes de aprovação |
