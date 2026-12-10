# Chartix — Arquitetura de Sistema

> **Fotografia medida em:** 09/12/2026 a 10/12/2026 (BRT), contra o repositório `maromiol/chartix.com.br`
> (branch `main`, HEAD `80bdc71`) e contra o domínio em produção `chartix.com.br`.
>
> **Regra desta política:** toda afirmação de capacidade neste documento tem uma medição
> associada (comando, resposta HTTP ou arquivo). O que não foi medido está escrito
> **"não medido"**. Nenhum número aqui é promessa de capacidade futura.
>
> **Aviso de_snapshot:** o repositório estava sob modificação concorrente durante a coleta
> (commits `7df54db` → `80bdc71` em ~2 h, com `src/scripts/hero.ts` sendo reescrito e
> `src/scripts/heroChart.ts` criado). As contagens de linhas e bytes são do instantâneo
> indicado na seção 2 e podem variar a cada commit.

---

## 1. Resumo executivo

O Chartix é uma plataforma de análise gráfica que roda com **três peças e nenhum servidor
dedicado**:

| Peça | Natureza | Onde vive | Custo |
|---|---|---|---|
| Site | HTML/CSS/JS estático | `dist/` no Cloudflare Pages | US$ 0 no plano Free |
| Backend de borda | Funções por requisição | Pages Functions (runtime Workers) | US$ 0 até 100.000 req/dia |
| Persistência | Banco relacional na borda | Cloudflare D1 (SQLite) | US$ 0 até 5 M rows read/dia |

O motor gráfico é **próprio**, escrito em Canvas 2D, sem biblioteca de charting no bundle
de produção. O cálculo de indicadores é **puro e local** ao navegador. A única fonte de
dados de mercado é a API pública da Binance, chamada **direto do navegador** — o backend
nunca intermedi candles.

**Restrição que define a arquitetura:** o produto precisa permanecer *sem servidor e sem
mensalidade*. Isso elimina qualquer opção que exija máquina, container ou banco gerenciado
pago. Daí decorre a escolha de uma plataforma com **margem gratuita generosa e escala
suficiente para o caso de uso**: Cloudflare Pages + Functions + D1.

---

## 2. Inventário medido do código

Tamanho real dos arquivos-fonte em 10/12/2026 00:53 BRT. A coluna "papel" descreve o que
o arquivo faz hoje no código, conforme leitura do fonte.

### 2.1 Cliente (`src/`)

| Arquivo | Bytes | Linhas | Papel medido | Estado |
|---|---:|---:|---|---|
| `src/scripts/motor.ts` | 62.331 | 1.612 | Orquestrador do terminal: wiring de UI, WebSocket, painéis, replay, backtest, MTF, alertas | **Ativo** — importado por `Motor.astro` |
| `src/scripts/engine.ts` | 37.295 | 1.070 | Motor gráfico próprio em Canvas 2D: candles, volume, eixos, grade, crosshair, escala, zoom/pan | **Ativo** — importado por `motor.ts` |
| `src/scripts/draw.ts` | 22.989 | 764 | Camada de desenho: 19 ferramentas +Fibonacci/Pitchfork/posição comprada, ancoragem em preço/tempo | **Ativo** — importado por `engine.ts` |
| `src/scripts/terminal.ts` | 35.142 | 975 | Terminal anterior baseado em `lightweight-charts` | **Órfão** — nenhuma página ou componente o importa |
| `src/scripts/chart.ts` | 8.800 | 258 | Gráfico anterior baseado em `lightweight-charts` | **Órfão** — nenhuma página ou componente o importa |
| `src/scripts/market.ts` | 11.936 | 410 | Camada de dados: REST Binance (`fetchCandles`, `fetchTicker`), tipos `Candle`/`Ticker`, formatadores | **Ativo** — importado por `engine.ts`, `motor.ts` |
| `src/scripts/indicadores.ts` | 8.689 | 252 | Engine de indicadores **pura**: 12 funções exportadas (SMA, EMA, WMA, RSI, MACD, Bollinger, Estocástico, ATR, VWAP, OBV, ADX, `rsiNiveis`) | **Ativo** — importado por `engine.ts`, `motor.ts` |
| `src/scripts/drawings.ts` | 13.304 | 445 | Camada de desenho **anterior** (subconjunto de `draw.ts`) | **Órfão** — `engine.ts` importa `./draw`, nunca `./drawings` |
| `src/scripts/heroChart.ts` | 3.442 | 111 | Gráfico da home (criado durante esta coleta) | **Ativo** |
| `src/scripts/hero.ts` | 2.066 | 59 | Preço/variação ao vivo da home | **Ativo** |
| `src/components/Motor.astro` | 31.168 | 588 | Markup do terminal (barra, grade de canvases, painéis de config/alertas/layouts/watchlist/MTF) | **Ativo** — usado por `/chart` |
| `src/styles/global.css` | 16.126 | — | Estilos globais | **Ativo** |
| `src/styles/terminal.css` | 10.103 | — | Estilos do terminal | **Ativo** |

### 2.2 Backend de borda (`functions/`)

| Arquivo | Bytes | Linhas | Papel medido |
|---|---:|---:|---|
| `functions/_middleware.ts` | 6.096 | 149 | Portão de sessão: cookie HMAC-SHA256, 401 sem sessão, rotas `/api/login` e `/api/logout` |
| `functions/api/state.ts` | 3.500 | 99 | CRUD genérico chave/valor em D1 |
| `functions/api/alerts.ts` | 3.087 | 85 | Alertas de preço em D1 |
| `functions/api/layouts.ts` | 2.905 | 80 | Templates de configuração em D1 |
| `functions/api/watchlist.ts` | 2.856 | 76 | Lista de acompanhamento em D1 |

### 2.3 Configuração e publicação

| Item | Valor medido |
|---|---|
| `astro.config.mjs` | `output: "static"`, `site: "https://chartix.com.br"`, `build.format: "directory"`, `compressHTML: true`, `integrations: [sitemap()]` |
| `package.json` | `astro ^5.1.1`, `lightweight-charts 4.2.0`, `@astrojs/sitemap ^3.2.1`, `typescript ^5.5.3` |
| Rotas publicadas | 5: `/`, `/chart`, `/demo`, `/motor`, `/roadmap` (`/demo` e `/motor` redirecionam via `<meta refresh>` para `/chart/`) |
| Verificação de tipos | `npx tsc -p tsconfig.json --noEmit` → **exit 0** (medido, sem erros) |

---

## 3. Camadas do sistema

```
┌──────────────────────────────────────────────────────────────────────────┐
│  BORDA — Cloudflare Pages (CDN global)                                   │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │  Estático: dist/  (HTML, CSS, JS)  — 15 arquivos, 161.388 bytes     │  │
│  └────────────────────────────────────────────────────────────────────┘  │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │  functions/_middleware.ts  ── portão de sessão (HMAC-SHA256)        │  │
│  │    • POST /api/login   → 303 + Set-Cookie (30 dias, HttpOnly)      │  │
│  │    • GET  /api/logout  → 303 + limpeza do cookie                    │  │
│  │    • sem sessão válida → 401 (HTML)                                │  │
│  │    ⚠ aplica-se também a /_astro/*, /robots.txt e /sitemap*.xml      │  │
│  └────────────────────────────────────────────────────────────────────┘  │
│                                                                          │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐           │
│  │ /api/state │ │ /api/alerts│ │ /api/layout│ │ /api/watchl│           │
│  │            │ │            │ │ s          │ │ ist        │           │
│  └─────┬──────┘ └─────┬──────┘ └─────┬──────┘ └─────┬──────┘           │
│        └──────────────┴──────────────┴──────────────┘                   │
│                              binding `DB`                               │
│  ┌────────────────────────────────────────────────────────────────────┐  │
│  │  Cloudflare D1 — 4 tabelas: estado · alertas · layouts · watchlist │  │
│  └────────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────┘
            ▲                                    ▲
            │ HTML/CSS/JS                      │ REST + WebSocket
            │ (estático)                       │ (direto do navegador)
┌───────────┴────────────────────────────────────┴────────────────────────┐
│  NAVEGADOR — 100% do cálculo                                               │
│                                                                          │
│   market.ts ──REST Binance──► Candle[]                                     │
│       │                                                              │
│       ▼                                                              │
│   motor.ts (orquestrador)                                                │
│       ├─► engine.ts  (ChartEngine — Canvas 2D, 1 instância por painel)   │
│       │      ├─► draw.ts       (objetos ancorados em preço/tempo)        │
│       │      └─► indicadores.ts (funções puras, sem DOM, sem I/O)        │
│       ├─► /api/state · /api/alerts · /api/layouts · /api/watchlist       │
│       └─► localStorage (fallback offline de desenhos e config)          │
│                                                                          │
│   WebSocket Binance: wss://stream.binance.com:9443/ws/<sym>@kline_<tf>    │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Fluxo de dados — carga de um gráfico

### 4.1 Sequência medida

| # | Passo | Onde | Evidência |
|---|---|---|---|
| 1 | Browser baixa HTML + 3 assets de `/chart/` | CDN Pages | `dist/chart/index.html` referencia `chart.BTTrc1fw.css`, `chart.C71mEkDS.css`, `Motor...BbPSD7pa.js` |
| 2 | `motor.ts` chama `fetchCandles(sym, tf, 500)` | Binance REST | `motor.ts:82` — limite fixo **500** candles na carga |
| 3 | Binance devolve JSON de 500 candles | Binance | `GET /api/v3/klines?limit=500` → **89.942 bytes** de payload (medido), `x-mbx-used-weight-1m` += **2** por chamada (medido) |
| 4 | `engine.setData(candles)` distribui para todos os painéis | Canvas | `motor.ts:82-84` — `for (const p of paineis) p.setData(candles.slice())` |
| 5 | `indicadores.ts` calcula séries localmente | CPU do navegador | benchmark medido: EMA20 = **0,034 ms**, RSI14 = **0,047 ms**, ADX14 = **0,125 ms** para N=1000 |
| 6 | `draw.ts` renderiza objetos ancorados | Canvas | `engine.ts:839` — `this.drawings.render(ctx, this.geo())` |
| 7 | WebSocket abre `wss://stream.binance.com:9443/ws/<sym>@kline_<tf>` | Binance | `motor.ts:856`; reconexão com backoff fixo de 3 s em `motor.ts:923` |
| 8 | Cada mensagem substitui/aumenta a vela em formação | Canvas | `motor.ts:835-838` |

### 4.2 Cadência do WebSocket — medida

Medição real de 25 s contra `wss://stream.binance.com:9443/ws/btcusdt@kline_1m`:

| Métrica | Valor medido |
|---|---|
| Mensagens recebidas | 11 em 25,0 s |
| Taxa | **0,439 msg/s** |
| Intervalo médio entre mensagens | **1.998 ms** |
| Intervalo mínimo / máximo | 1.933 ms / 2.026 ms |

Isso confirma a documentação da Binance ("Update Speed: 1000ms for `1s`, 2000ms for the other
intervals"): para timeframes ≥ 1 m, a atualização do candle em formação é **2 s**, não
tempo real de tick.

> **Distinção importante:** "ao vivo" no Chartix significa *"o candle em formação é
> atualizado a cada 2 s"*, **não** streaming de cada negócio. O rodapé mostra a origem e o
> horário do último update (`motor.ts` escreve `ao vivo · HH:MM:SS`), mas não há rótulo de
> atraso em ms.

### 4.3 Carga de indicadores multi-timeframe (RSI MTF)

`motor.ts:804` define `TFS_MTF = ["1m","3m","5m","15m","1h","4h","1d","1w","1M"]` — **9
timeframes**. O carregamento (`motor.ts:819`) faz **9 requisições REST independentes**, uma por
timeframe, com `limit=300`:

```
GET https://api.binance.com/api/v3/klines?symbol={sym}&interval={tf}&limit=300
```

Custo medido: cada chamada soma **2** ao peso de 1 minuto → **18 de peso** por atualização completa
da tabela MTF. O painel se auto-atualiza a cada **30 s** (`motor.ts:849`), e só quando
visível (`if (!p.hidden)`).

---

## 5. Camada de persistência

O D1 é acessado **exclusivamente** pelas quatro funções em `functions/api/`. Nenhuma
página, componente ou script do cliente fala com o D1 diretamente.

| Tabela | Chave primária | Linhas | Origem da chave |
|---|---|---|---|
| `estado` | `chave TEXT` | — | `chave: valor` genérico (ex.: `desenho:BTCUSDT:1h`, `config:grafico`) |
| `alertas` | `id TEXT` (UUID) | — | Gerado em `crypto.randomUUID()` |
| `layouts` | `nome TEXT` | — | Nome digitado pelo usuário |
| `watchlist` | `simbolo TEXT` | — | Símbolo normalizado em maiúsculas |

### 5.1 Padrão de criação de schema — medido

Cada arquivo de API abre com uma função `garantir(db)` que executa
`CREATE TABLE IF NOT EXISTS ...` sob um flag de módulo (`schemaOk`). Isso significa:

- **Não há arquivo de migração versionado** no repositório (verificado: nenhum
  `migrations/`, nenhum `wrangler.toml`).
- O schema é criado no primeiro acesso a cada tabela, por isolate.
- Pelo modelo de cobrança do D1, **operações DDL podem consumir rows lidas e
  escritas** (documentação de preços do D1, item 3).

> Esta é uma fragilidade estrutural: o schema de produção não é declarativo nem
> auditável. Está detalhada em `DATABASE_ARCHITECTURE.md` §5 e é uma das decisões
> pendentes de aprovação.

---

## 6. Segurança — o que está implementado e o que está medido

### 6.1 Mecanismo de sessão

| Aspecto | Implementação (medido em `functions/_middleware.ts`) |
|---|---|
| Segredo | `env.CHARTIX_SENHA_V2 \|\| env.CHARTIX_SENHA` — nunca no código |
| Assinatura | HMAC-SHA256 via WebCrypto (`crypto.subtle`), chave importada do segredo |
| Formato do cookie | `chartix_sessao = <exp>.<sig>`, `exp` = epoch ms, `sig` = base64url |
| Validade | **30 dias** (`DIAS = 30`), cookie `Max-Age` = 2.592.000 s |
| Atributos | `HttpOnly; Secure; SameSite=Strict; Path=/` |
| Comparação | Comparação de tempo constante (`iguais()`, laço XOR sobre cada byte) |
| Resistência a brute force | **Ausente.** Há atraso de 400 ms após senha incorreta (`_middleware.ts:131`), mas **não há rate limit, bloqueio por IP nem contador de tentativas** — medido por leitura do fonte |
|rotação | Suportada via `CHARTIX_SENHA_V2` (prioritário sobre `CHARTIX_SENHA`) |

### 6.2 Comportamento observado em produção

| Requisição | Resultado medido |
|---|---|
| `GET https://chartix.com.br/` | **401**, 0,157 s |
| `GET https://chartix.com.br/chart/` | **401**, 0,137 s |
| `GET /api/state` (sem sessão) | **401**, `content-type: text/html`, `cache-control: no-store`, `x-robots-tag: noindex` |
| `GET /api/login` (sem sessão) | **401** |
| `GET /robots.txt` | **401** — devolve o HTML de login, não o `robots.txt` |
| `GET /sitemap-index.xml` | **401** — o sitemap **não é acessível** a crawlers |
| `GET /_astro/*.js` (sem sessão) | **401** |
| `GET /_astro/chart.B8CIFJmf.css` (hash antigo, já em cache) | **200**, `cf-cache-status: HIT`, `Age: 8739 s` — servido pela borda **antes** do middleware |

### 6.3 Consequências arquiteturais medidas

Três consequências que decorrem diretamente do comportamento acima:

1. **O gate de autenticação consome invocações de Worker para assets estáticos.** O
   middleware na raiz de `functions/` aplica-se a "toda a aplicação, incluindo na frente
   de arquivos estáticos" (documentação do Pages). Uma carga de `/chart/` gera
   **4 invocações** (1 HTML + 3 assets) contra o orçamento de 100.000 req/dia do plano
   Free, e não 1. Detalhado em `SCALABILITY_PLAN.md` §3.
2. **O sitemap publicado é inalcançável.** `GET /sitemap-index.xml` devolve 401 com o HTML
   de login. O `@astrojs/sitemap` está instalado e gera os arquivos, mas o portão os
   bloqueia. Consequência direta: a instalação não é indexável por search engines.
3. **Existe uma janela em que assets ficam públicos.** Um asset já aquecido no cache da
   borda é servido com **200 sem sessão** (`Age: 8739 s`). Assets novos ou com query
   string vajam ao Worker e recebem 401. O portão é, portanto, aplicado no Worker, não
   no cache — e o cache pode reter respostas anteriores.

---

## 7. Publicação

| Etapa | Mecanismo | Medido |
|---|---|---|
| Origem | GitHub `maromiol/chartix.com.br`, branch `main` | `git remote -v` confirmado |
| Build | `npm run build` → `astro build` → `dist/` | `dist/` com **15 arquivos**, **161.388 bytes** |
| Hospedagem | Cloudflare Pages, projeto `chartix-com-br` | `chartix-com-br.pages.dev` responde **401** (gate ativo) |
| Domínio | `chartix.com.br` | responde **401** sem sessão, **200** para asset em cache |
| CI/CD | Build automático do Pages a cada push ao `main` | `README.md` descreve `NODE_VERSION=22`, output `dist` |
| Limite de builds | **500/mês** no plano Free | Documentação oficial do Pages |

### 7.1 Tamanho do bundle (medido)

| Arquivo | Raw | Gzip |
|---|---:|---:|
| `index.html` | 11.508 B | **3.996 B** |
| `chart/index.html` | 24.592 B | **4.892 B** |
| `Motor...BbPSD7pa.js` (bundle do terminal) | 71.579 B | **20.991 B** |
| `market.4r3gqoQp.js` | 3.427 B | 1.511 B |
| `chart.BTTrc1fw.css` | 12.347 B | 3.509 B |
| `chart.C71mEkDS.css` | 16.845 B | 2.534 B |
| `index...B-8Jh7aU.js` | 1.125 B | 712 B |
| **`dist/` total** | **161.388 B** | — |

---

## 8. Onde a arquitetura ainda é fragile

| Fragilidade | Evidência | Impacto |
|---|---|---|
| Módulos órfãos | `drawings.ts`, `terminal.ts`, `chart.ts` — nenhum importado (verificado por `grep` de imports) | ~57 KB de código morto; `terminal.ts`+`chart.ts` são a única razão pela qual `lightweight-charts` ainda é dependência declarada |
| Schema de produção não versionado | `CREATE TABLE IF NOT EXISTS` dentro das funções; sem `migrations/` nem `wrangler.toml` | Mudança de schema não é auditável nem reversível |
| Leitura total de tabela | `state.ts:67` — `SELECT chave, valor FROM estado` sem `LIMIT` nem índice além da PK | Cresce com o volume; em D1, rows lidas = linhas varridas |
| Rate limit inexistente | Sem limitador em `/api/login` nem nas APIs | Superfície de brute force e de abuso de cota |
| Sem versionamento de API | Rotas `/api/state`, `/api/alerts`… sem prefixo de versão | Mudança de contrato quebra clientes silenciosamente |
| Resposta HTML em erro de API | `GET /api/state` sem sessão devolve `text/html` | Cliente JSON recebe HTML e falha ao parsear |
| Sitemap bloqueado | `GET /sitemap-index.xml` → 401 | SEO inerte |

---

## 9. Documentos relacionados

| Documento | Assunto |
|---|---|
| `TECHNOLOGY_SELECTION.md` | Comparação de tecnologias com justificativa |
| `DATABASE_ARCHITECTURE.md` | Schema D1 atual, schema-alvo, migrações, índices, retenção |
| `API_ARCHITECTURE.md` | Endpoints existentes e contrato proposto |
| `MODULE_BOUNDARIES.md` | Dono de cada módulo e interfaces entre eles |
| `SCALABILITY_PLAN.md` | Limites medidos, projeções e mitigação |
| `ARCHITECTURAL_DECISIONS.md` | ADRs e as 10 decisões pendentes de aprovação |
