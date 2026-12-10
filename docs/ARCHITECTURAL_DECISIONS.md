# Chartix — Decisões Arquiteturais (ADR)

> **Base de evidência:** leitura do código do repositório `marcomiol/chartix.com.br`
> (HEAD `80bdc71`) em 10/12/2026 e do artefato de build em `dist/`.
>
> **Regra editorial desta política:** todo número citado é **medido** (linhas contadas
> com `wc -l`, endpoints contados no código, tabelas lidas do DDL). Quando algo **não
> foi medido** — bundle de biblioteca de terceiros, tempo de execução de script de
> usuário, taxa de quadros do motor — o texto diz **"não medido"** e nenhuma
> estimativa entra como fato.
>
> **Formato de cada ADR:** Contexto · Decisão · Alternativas consideradas ·
> Consequências · Status.
>
> Documentos correlatos: `SYSTEM_ARCHITECTURE.md`, `TECHNOLOGY_SELECTION.md`,
> `DATABASE_ARCHITECTURE.md`, `API_ARCHITECTURE.md`, `MODULE_BOUNDARIES.md`,
> `SCALABILITY_PLAN.md`.

---

## 1. Contexto do projeto e restrições

O Chartix é um terminal de análise gráfica **100% estático**, publicado em
`chartix.com.br`. O usuário abre `/chart/`, o navegador carrega o motor, e o motor
faz o trabalho pesado — desenho, indicadores, replay, backtest — **no cliente**.

### 1.1 Restrições estruturais

| # | Restrição | Origem | Como é respeitada no código |
|---|---|---|---|
| R-1 | **Sem servidor dedicado** | Requisito do produto | `astro.config.mjs:8` — `output: "static"`. Nenhum runtime de aplicação |
| R-2 | **Sem mensalidade** | Requisito do produto | Sem VM, sem container, sem plano pago; edge no free tier |
| R-3 | **Sem credencial de dados pagos** | Requisito do produto | `src/scripts/market.ts:10-11` — só `api.binance.com` e `stream.binance.com`, público, sem chave |
| R-4 | **Publicação via GitHub + Cloudflare Pages** | Requisito do produto | `astro.config.mjs` (`site: "https://chartix.com.br"`, `build.format: "directory"`) + `README.md` (projeto Pages, framework Astro, saída `dist`, `NODE_VERSION=22`) |
| R-5 | **Ambiente privado** | Requisito do produto | `functions/_middleware.ts` — gate global de sessão |

### 1.2 Estado medido do código (10/12/2026, HEAD `80bdc71`)

| Módulo | Arquivo | Linhas | Papel |
|---|---|---|---|
| Motor gráfico | `src/scripts/engine.ts` | **1.070** | `ChartEngine`, `canvas.getContext("2d")` (`:75`), escalas linear/log/percentual (`:224`), até 16 painéis via `motor.ts:957` |
| Camada de desenho | `src/scripts/draw.ts` | **764** | Registro de ferramentas, geometria, estilos, undo/redo |
| Orquestrador / UI | `src/scripts/motor.ts` | **1.612** | Busca, WS, painéis, alertas, layouts, watchlist, replay, backtest |
| Engine de indicadores | `src/scripts/indicadores.ts` | **252** | **12 exports**: `sma`, `ema`, `wma`, `rsi`, `macd`, `bollinger`, `stochastic`, `atr`, `vwap`, `obv`, `adx`, `rsiNiveis` |
| Camada de dados | `src/scripts/market.ts` | **410** | REST Binance, agregação de TF, validação de payload, formatação |
| Terminal (UI do site) | `src/components/Motor.astro` | **588** | Markup do terminal; único island `<script>import "../scripts/motor"</script>` (`:293-295`) |
| Backend de borda | `functions/_middleware.ts` | **149** | Gate de sessão + `/api/login` + `/api/logout` |
| Endpoints | `functions/api/*.ts` | **4 arquivos** (`state` 99, `alerts` 85, `layouts` 80, `watchlist` 76) | **4 recursos**, 6 rotas, 14 combinações método+rota |
| Banco | D1 | **4 tabelas** | `estado`, `alertas`, `layouts`, `watchlist` — DDL com `CREATE TABLE IF NOT EXISTS` dentro de cada função |

**Módulos órfãos medidos** (nenhuma página/componente os importa — verificado por
`grep` de `import`): `src/scripts/terminal.ts` (**975**), `src/scripts/chart.ts`
(**258**), `src/scripts/drawings.ts` (**445**) = **1.678 linhas** sem uso. Os dois
primeiros importam `lightweight-charts` (`chart.ts:13`), que **não** aparece no bundle
de produção (grep por `lightweight` em `dist/_astro/*.js` → 0 ocorrências; 5 arquivos
JS/CSS no `dist/`).

### 1.3 Números de referência do produto (medidos)

| Métrica | Valor | Origem |
|---|---|---|
| Indicadores catalogados no TradingView (sessão logada) | **267 nomes** capturados na 1ª varredura da lista (altura 3.840 px) | `DOCUMENTACAO_TRANSFERENCIA/19_LEVANTAMENTO_TRADINGVIEW.md:43` |
| Ferramentas de desenho no TradingView | **22** | `19_LEVANTAMENTO_TRADINGVIEW.md:99` |
| Ferramentas de desenho no motor Chartix | **19** (`draw.ts:7-27`, união `Tool` com 20 entradas incluindo `"none"`) | `src/scripts/draw.ts` |
| Indicadores implementados no motor | **11** + `rsiNiveis` (12 exports) | `src/scripts/indicadores.ts` |

> A diferença 267 → 11 e 22 → 19 é o **principal passivo de produto** do Chartix e é a
> origem de boa parte das decisões pendentes da §11.

---

## ADR-001 — Motor de gráfico próprio em Canvas 2D, em vez de biblioteca de charting

**Contexto.** O terminal precisa de: candles com escala linear/logarítmica/percentual,
volume, crosshair, **até 16 painéis simultâneos**, replay, e **19 ferramentas de
desenho ancoradas em preço e tempo** com estilo por objeto, âncoras arrastáveis e
undo/redo. As ferramentas ancoradas em preço/tempo não existem em nenhuma biblioteca
de charting: são a parte mais específica do produto e a que mais depende do modelo de
coordenadas do motor (`draw.ts` recebe `Geo` por callback: `xOfTime`, `yOfPrice`).
A restrição R-2 (sem mensalidade) elimina qualquer biblioteca com licença comercial.

**Decisão.** Motor próprio em **Canvas 2D**, com render e interação 100% controlados
pelo projeto.

- `src/scripts/engine.ts` — **1.070 linhas**; `getContext("2d")` em `:75`;
  `setEscala("linear" | "log" | "percent")` em `:224`; `setSubIndicador(...)` em `:255`.
- `src/scripts/draw.ts` — **764 linhas**; 19 ferramentas; classe `Drawings` (`:77`).
- Orquestração em `src/scripts/motor.ts` — **1.612 linhas**; grade de até 16 painéis
  (`nGrade = Math.max(1, Math.min(16, n))`, `:957`).
- Zero dependência de charting no bundle de produção (grep por `lightweight` em
  `dist/_astro/*.js` → **0**).

**Alternativas consideradas.**

| Opção | Licença | Peso no bundle | Ferramentas ancoradas em preço/tempo | 16 painéis | Veredicto |
|---|---|---|---|---|---|
| **Canvas 2D próprio** (`engine.ts`) | Própria | **0 B** (já escrito) | ✅ 19 já implementadas | ✅ `nGrade` 1–16 | ✅ **Escolhida** |
| `lightweight-charts` | Apache-2.0 | **não medido** neste projeto (módulo órfão; fora do bundle) | ❌ não oferece | ⚠️ 16 instâncias | ❌ Rejeitada — já foi abandonada |
| Apache ECharts | Apache-2.0 | **não medido** | ⚠️ exige camada de sobreposição | ⚠️ | ❌ Rejeitada — peso desproporcional ao terminal enxuto |
| Highcharts Stock | **Comercial** | **não medido** | ⚠️ exige camada | ⚠️ | ❌ Rejeitada — **licença comercial viola R-2** |
| D3 | ISC | **não medido** | ❌ não é lib de charting | — | ❌ Rejeitada — seria reimplementar `engine.ts` sobre manipulação de DOM/SVG |

**Consequências.**

- **Prós.** Controle total do pixel; ferramentas de desenho viram código do projeto,
  não adaptação; sem licença a pagar; bundle de produção sem lib de charting.
- **Contras.** **60.284 bytes** de código próprio (`engine.ts` 37.295 B + `draw.ts` 22.989 B = 1.834 linhas)
  para manter; `draw.ts` é o maior gap do projeto (19 de 22 ferramentas do TradingView);
  taxa de quadros efetiva do motor **não medida**.
- **Dívida herdada.** `lightweight-charts` continua declarado em `package.json:15`
  (`"lightweight-charts": "4.2.0"`) e ainda é importado por 2 módulos órfãos
  (`terminal.ts`, `chart.ts`) — **1.233 linhas** de código legado.

**Status.** ✅ **Aceito** (vigente em produção). Pendência associada: remoção do
resíduo `lightweight-charts` — decisão pendente **1**.

---

## ADR-002 — Engine de indicadores como funções puras no cliente, em vez de backend

**Contexto.** O motor calcula indicadores sobre séries de candles já carregadas no
navegador. O cálculo é determinístico: mesma entrada, mesma saída. O plano Workers
Free dá **10 ms de CPU por requisição** (limite oficial), e o resultado seria
inteiramente determinado por dados que o cliente **já tem em memória**.

**Decisão.** Engine de indicadores em **funções puras de TypeScript**, executadas no
cliente, em `src/scripts/indicadores.ts` (**252 linhas**, **12 exports**): `sma`,
`ema`, `wma`, `rsi`, `macd`, `bollinger`, `stochastic`, `atr`, `vwap`, `obv`, `adx`,
`rsiNiveis`. Nenhuma dependência externa; nenhuma chamada de rede.

**Alternativas consideradas.**

| Opção | Onde roda | Determinismo | Custo de CPU | Veredicto |
|---|---|---|---|---|
| **Funções puras em TS** (`indicadores.ts`) | Cliente | Total | Medido em `TECHNOLOGY_SELECTION.md` §4: EMA20 0,034 ms · RSI14 0,047 ms · ADX14 0,125 ms · `stochastic` 0,326 ms (N=1000) | ✅ **Escolhida** |
| Biblioteca JS (ex.: `technicalindicators`) | Cliente | Total | **não medido** | ❌ Dependência a mais para 11 indicadores já implementados |
| Cálculo na Function | Borda | Total | ≤ **10 ms CPU/req** (limite oficial) | ❌ Consome cota de Worker para resultado que o cliente já pode calcular |
| Python/Rust → WASM | Cliente | Total | Toolchain + ganho irrelevante frente a décimos de milissegundo | ❌ Custo de build sem ganho medido |

**Consequências.**

- **Prós.** Zero custo de borda por cálculo; sem cota de Worker consumida; latência
  zero (sem ida e volta); recálculo instantâneo a cada candle novo.
- **Contras.** O motor **não** pode ser usado por outro cliente sem reimplementar a
  engine; paridade com o TradingView precisa ser provada por testes — hoje há
  **suíte automatizada: não existe** (`docs/TECHNICAL_RISKS.md` R1); backtest contra
  biblioteca de referência externa: **não medido** (R5).
- Custo de CPU por quadro com 16 painéis × 11 indicadores é de ordem de dezenas de
  milissegundos — **número de FPS não medido** (`SCALABILITY_PLAN.md` §6.5).

**Status.** ✅ **Aceito**. Pendências associadas: suíte de testes e medição de FPS —
decisões pendentes **10** e item de §6 do plano de escalabilidade.

---

## ADR-003 — Cloudflare D1 como banco de dados

**Contexto.** O Chartix persiste 4 entidades relacionais com chave primária: estado
do gráfico (desenhos por ativo/timeframe, configuração), alertas de preço, layouts de
terminal e watchlist. O backend é stateless e roda na borda. Não há servidor, não há
sistema de arquivos persistente, não há chave de API, e o custo de repouso deve ser
zero.

**Decisão.** **Cloudflare D1** (SQLite na borda), com **4 tabelas** criadas por
`CREATE TABLE IF NOT EXISTS` dentro de cada função, sob flag de módulo `schemaOk`:

| Tabela | Chave | Colunas | DDL |
|---|---|---|---|
| `estado` | `chave` TEXT PK | 3 | `functions/api/state.ts:37` |
| `alertas` | `id` TEXT PK (UUID) | 7 | `functions/api/alerts.ts:27` |
| `layouts` | `nome` TEXT PK | 3 | `functions/api/layouts.ts:27` |
| `watchlist` | `simbolo` TEXT PK | 2 | `functions/api/watchlist.ts:26` |

Cota oficial do plano Free: **5 M rows read/dia**, **100.000 rows written/dia**,
**5 GB storage**, até 10 bancos.

**Alternativas consideradas.**

| Opção | Modelo | Cota Free | Serve ao Chartix? | Veredicto |
|---|---|---|---|---|
| **Cloudflare D1** | SQLite relacional na borda | 5 M read · 100 k write · 5 GB | ✅ 4 tabelas com PK | ✅ **Escolhido** |
| SQLite local (arquivo) | Arquivo em disco | US$ 0 | ❌ Não há servidor para hospedar o arquivo; e o browser não tem disco do servidor | ❌ |
| PostgreSQL | Relacional, servidor | — | ❌ Viola R-1 (exige VM/managed); custo de repouso não zero | ❌ |
| Redis | Chave/valor em memória | — | ❌ Viola R-1 (exige servidor) | ❌ |
| ClickHouse | Colunar analítico | — | ❌ Viola R-1 e desproporcional ao volume (4 tabelas de usuário) | ❌ |
| Cloudflare R2 | Objetos (S3-like) | 10 GB storage, sem egress | ⚠️ Excessivo para dados relacionais; candidato natural para `candles_cache`, **que não existe** | ❌ (reconsiderar se o cache existir) |
| Workers KV | Chave/valor eventual | 1.000 read/dia · 1.000 write/dia | ❌ Cota **20× menor** que D1 e consistência eventual inadequada a estado | ❌ |
| Durable Objects | Estado com coordenação | Limites próprios | ❌ Modelo single-threaded por objeto; não relacional | ❌ |

**Consequências.**

- **Prós.** Custo de repouso zero; 4 tabelas relacionais com PK sem depender de
  nada pago; o modelo de cobrança (rows read/written) torna indexação uma decisão de
  **custo**, não só de velocidade.
- **Contras.**
  - **Sem migrações versionadas**: hoje o schema nasce em `CREATE TABLE IF NOT EXISTS`
    no primeiro request. Não há `migrations/`, não há `wrangler.toml`, não há trilha
    de mudança de schema (`docs/TECHNICAL_RISKS.md` R6 — aberto).
  - **Sem índices explícitos**: só os `sqlite_autoindex_*` das PKs.
  - `GET /api/state` sem `chave` lê a tabela inteira, sem `LIMIT` (medido em
    `SCALABILITY_PLAN.md` §4.1).
  - Sem integridade referencial: nenhuma FK, nenhum CHECK.
  - Sem identidade por usuário: todas as sessões veem o **mesmo** D1 (consequência
    direta do ADR-005).

**Status.** ✅ **Aceito**. Pendências associadas: migrações versionadas e índices —
decisão pendente **3**; multiusuário — decisão pendente **6**.

---

## ADR-004 — Cloudflare Pages Functions como backend stateless

**Contexto.** O Chartix precisa de 4 recursos REST autenticados com escrita em D1.
O site é estático; o backend existe apenas para persistência e gate de acesso. A
plataforma de hospedagem é Cloudflare Pages (publicação GitHub → Pages).

**Decisão.** **Pages Functions** — a pasta `functions/` do repositório vira rota
automaticamente, com **5 arquivos** e **489 linhas**:

| Arquivo | Linhas | Rotas |
|---|---|---|
| `functions/_middleware.ts` | **149** | `/api/login` (POST), `/api/logout` (GET) + **gate global** de sessão |
| `functions/api/state.ts` | **99** | GET, POST, DELETE |
| `functions/api/alerts.ts` | **85** | GET, POST, PUT, DELETE |
| `functions/api/layouts.ts` | **80** | GET, POST, DELETE |
| `functions/api/watchlist.ts` | **76** | GET, POST, PUT, DELETE |

Total: **6 rotas**, **14 combinações método+ruta**. Runtime: **TypeScript com Web APIs
padrão** (`crypto.subtle`, `Request`, `Response`, `TextEncoder`) — nenhuma dependência
de runtime nativo.

**Alternativas consideradas.**

| Opção | Ambiente | Início | CPU Free | Integração com Pages | Veredicto |
|---|---|---|---|---|---|
| **Pages Functions** | Runtime Workers | — | 10 ms/req | Automática: `functions/` vira rota | ✅ **Escolhida** |
| Cloudflare Worker (standalone) | Runtime Workers | ~1 s (limite oficial) | 10 ms/req | Exige `assets` binding + migração | ⚠️ Resolve um problema que o Chartix não tem hoje |
| Servidor Node.js / Python / Rust | VM / container | — | Conforme plano | — | ❌ Viola R-1 e R-2 |
| Backend do Astro (`output: "server"`) | Node ou adapter | — | Depende do adapter | — | ❌ Introduz runtime que o Pages Free não hospeda nativamente |
| Supabase / Firebase Functions | — | — | Free tier limitado | — | ⚠️ Cota menor e modelo de dados próprio |

**Consequências.**

- **Prós.** Zero infraestrutura; o gate de sessão é aplicado **globalmente**, sem
  repetição por rota; deploy é o mesmo push que publica o site.
- **Contras.**
  - **O gate é o gargalo real**: ele roda antes de `next()` **para todos os assets
    estáticos**, e cada invocação conta na cota de 100.000 req/dia do Workers
    (`SCALABILITY_PLAN.md` §3). A mitigação avaliada é `_routes.json` excluindo
    `/_astro/*` — **não implementada**.
  - Limite de **10 ms de CPU por requisição** — apertado para qualquer trabalho
    heavier que CRUD (reforça ADR-002 e ADR-008).
  - Erro de API sem sessão devolve **HTML** (a tela de login) em vez de JSON: o
    cliente JSON quebra ao parsear (medido em `TECHNOLOGY_SELECTION.md` §8).

**Status.** ✅ **Aceito**. Pendência associada: `_routes.json` — decisão pendente **9**.

---

## ADR-005 — Autenticação por cookie assinado + senha única, em vez de OAuth

**Contexto.** O produto é um **ambiente privado com um único operador**. O requisito
é "quem não tem a senha não entra", não "identidade federada". Toda requisição —
inclusive assets — passa por um gate único.

**Decisão.** **Cookie assinado com HMAC-SHA256 + senha única**, implementado em
`functions/_middleware.ts` (**149 linhas**):

| Elemento | Valor medido |
|---|---|
| Segredo | Variável de ambiente `CHARTIX_SENHA_V2` ou `CHARTIX_SENHA` — **nunca no código** (`_middleware.ts:113`) |
| Algoritmo | HMAC-SHA256 via `crypto.subtle` (`assinar()`, `_middleware.ts:24-33`) |
| Formato do cookie | `chartix_sessao = <exp>.<sig>` (base64url) — `COOKIE`, `_middleware.ts:14` |
| Validade | **30 dias** (`DIAS = 30`, `_middleware.ts:15`) |
| Atributos | `HttpOnly; Secure; SameSite=Strict; Path=/` |
| Comparação | Tempo constante (`iguais()`, `_middleware.ts:35-39`) |
| Rotação | Trocar a senha **desloga todas as sessões** — mitigação já existente |
| Rotas tratadas no próprio middleware | `/api/login` (POST, `:116`), `/api/logout` (GET, `:135`) |

**Alternativas consideradas.**

| Opção | Custo | Complexidade | Alcance | Veredicto |
|---|---|---|---|---|
| **Cookie assinado HMAC-SHA256** | US$ 0 | Baixa — 149 linhas | Total (bloqueia tudo) | ✅ **Escolhida** |
| OAuth / OIDC (Google, GitHub) | US$ 0 | Média — redirect + callback + lib | Parcial (depende do provedor) | ⚠️ Necessário **quando** houver multiusuário |
| Cloudflare Access | US$ 0 (até 50 usuários) | Muito baixa — 0 linhas | Total | ⚠️ Alternativa mais simples se a política "tudo privado" se mantiver |
| API key por cliente | US$ 0 | Média | Parcial | ❌ Seria uma chave no browser — sem valor de segurança |
| Sem autenticação | US$ 0 | Nenhuma | Total | ❌ Inviável: o estado persistido é global |

**Consequências.**

- **Prós.** Custo zero, zero dependência externa, zero cadastro, zero rastreamento;
  cookie `HttpOnly` não é legível por JavaScript.
- **Contras (medidas).**
  - **Sem rate limit no login**: só há `setTimeout(400 ms)` após falha
    (`_middleware.ts:131`); nenhum contador → superfície de força bruta ilimitada.
  - **Sem identidade de usuário**: o cookie não carrega `sub`; todos os operadores
    compartilham as mesmas 4 tabelas. **Impede multiusuário.**
  - **Sem revogação granular**: a revogação é global (trocar a senha).
  - **Resposta HTML em erro de API**: quebra clientes JSON.

**Status.** ✅ **Aceito** para o cenário de senha única. ⚠️ **Rever quando houver
multiusuário** — decisão pendente **6**; rate limit e JSON de erro — decisão pendente **2**.

---

## ADR-006 — Persistência do estado do gráfico em D1, com fallback em localStorage

**Contexto.** O terminal precisa preservar entre sessões: desenhos por ativo e
timeframe, configuração do gráfico (tipo, escala, cores, periods EMA/RSI), layouts de
terminal e watchlist. A escrita tem de ser tolerante a falha de rede — perder o
trabalho do usuário porque a borda estava fora do ar é inaceitável.

**Decisão.** **D1 como armazenamento primário, `localStorage` como fallback local.**

Fluxo medido no código:

| Dado | Caminho | Referência |
|---|---|---|
| Desenhos (chave por ativo+TF) | `GET /api/state?chave=...` na carga → `POST /api/state` ao salvar; em falha, `localStorage` | `src/scripts/motor.ts:33`, `:46`, `:50` |
| Configuração do gráfico | `localStorage` (`CFG_KEY = "config:grafico"`) + espelho em D1 | `motor.ts:409`, `:417`, `:451`, `:457` |
| Layouts | `GET/POST/DELETE /api/layouts` | `motor.ts:725`, `:748`, `:788` |
| Alertas | `GET/POST/DELETE /api/alerts` | `motor.ts:615`, `:650`, `:665` |
| Watchlist | `GET/POST/DELETE /api/watchlist` | `motor.ts:1232`, `:1275`, `:1285` |

O `POST /api/state` valida: chave obrigatória (≤120 caracteres) e valor ≤ **200.000
bytes** (`functions/api/state.ts:76`, `:78`).

**Alternativas consideradas.**

| Opção | Latência | Resiliência | Veredicto |
|---|---|---|---|
| **D1 primário + localStorage fallback** | Imediata no cache local, sincronizada quando a rede responde | ✅ Não perde trabalho | ✅ **Escolhida** |
| Só `localStorage` | Imediata | ⚠️ Perde ao limpar o navegador; não sincroniza entre dispositivos | ❌ Insuficiente |
| Só D1 | Depende da rede | ❌ Falha de rede = perda de estado | ❌ |
| IndexedDB | Imediata | ⚠️ Não sincroniza; complexidade maior sem ganho medido | ❌ |

**Consequências.**

- **Prós.** O usuário nunca perde o desenho por indisponibilidade da borda; o cache
  local permite abrir o terminal e desenhar antes da primeira resposta da API.
- **Contras.**
  - **Duas fontes de verdade** — sem resolução de conflito documentada entre o valor
    local e o valor no D1; qual prevalece é **não medido**.
  - O fallback em `localStorage` é **por navegador**; não é backup nem sincronização.
  - O payload máximo de 200 KB por chave limita o volume de desenhos serializados.

**Status.** ✅ **Aceito**. Observação pendente: a semântica de resolução de conflito
local↔D1 **não foi medida** — entra na decisão pendente **5** (revisão do modelo de
estado e de identidade).

---

## ADR-007 — WebSocket Binance para preço ao vivo, em vez de SSE ou polling

**Contexto.** O terminal mostra a vela em formação e o preço ao vivo. A fonte pública
disponível sem chave é a Binance, que publica REST (`api/v3`) e streaming
(`wss://stream.binance.com:9443/ws`). O servidor do Chartix **não** tem dados de
mercado — ele não emite nada para o cliente.

**Decisão.** **WebSocket direto do navegador → Binance**, com polling REST como
fallback para ativos sem stream.

| Elemento | Valor medido | Referência |
|---|---|---|
| Endpoint WS | `wss://stream.binance.com:9443/ws` | `src/scripts/market.ts:11` |
| Assinatura usada | `/<symbol>@kline_<tf>` | `motor.ts:893` |
| Cadência entre mensagens | **1.998 ms** (mín. 1.933 ms · máx. 2.026 ms, 25 s / 11 mensagens) | `TECHNOLOGY_SELECTION.md` §7.1 |
| Custo de API REST durante sessão ao vivo | **0 requisições** | idem |
| Fallback por polling | `GET /api/v3/ticker/price` | `motor.ts:696` |
| Consulta de candles | `GET /api/v3/klines?limit=300` | `motor.ts:819` |
| Timers de polling | 15 s (preço), 30 s (derivação) | `motor.ts:717`, `:849` |
| Backoff de reconexão | **fixo 3 s**, sem jitter, sem teto | `motor.ts:923` (`setTimeout(abrirStream, 3000)`) |
| Conexões simultâneas | 1 WS **por painel** (até 16) | `motor.ts:957` + `TECHNICAL_RISKS.md` R8 |

**Alternativas consideradas.**

| Opção | Bidirecional | Overhead por mensagem | Latência | Complexidade | Veredicto |
|---|---|---|---|---|---|
| **WebSocket** | Sim | Baixo (quadro binário) | **1.998 ms** (medido) | Média | ✅ **Escolhida** |
| SSE | Só servidor→cliente | Maior (headers por conexão) | Similar | Baixa | ⚠️ **Não se aplica**: não há servidor de mercado no caminho |
| Polling REST | Ida e volta | Maior (HTTP completo) | Pior | Baixa | ⚠️ Mantido **apenas** como fallback de ativos sem WS |

**Consequências.**

- **Prós.** Zero requisições REST na sessão ao vivo; a cota de 100.000 req/dia do
  Workers **não se aplica** ao WS do navegador (não passa pela borda do Chartix);
  latência de 2 s, suficiente para o candles de 1 m em diante.
- **Contras (medidas).**
  - **Backoff fixo de 3 s sem jitter**: uma queda longa da Binance gera
    reconexões sincronizadas (*thundering herd*). A documentação da Binance informa
    desconexão forçada escalando de 2 min a 3 dias de banimento de IP.
  - **1 WS por painel** → até 16 conexões simultâneas no mesmo browser.
  - O WS **não abre** para símbolos que não terminam em `USDT`; o código não faz
    fallback de provedor e exibe "atualização por consulta (fonte sem WebSocket para
    este ativo)".
  - **Replay × WS**: o replay congela os updates, mas o WS **segue aberto** — risco de
    vazamento de dado futuro (`docs/TECHNICAL_RISKS.md` R9, aberto).

**Status.** ✅ **Aceito**. Pendências associadas: backoff com jitter e fechamento do
WS no replay — decisão pendente **2**; WebSocket compartilhado com fan-out — decisão
pendente **9**.

---

## ADR-008 — Execução de scripts de usuário no navegador (sandbox), em vez de worker isolado

**Contexto.** O roadmap do produto exige um runtime de scripts do usuário (indicadores
escritos pelo usuário, replay, backtest). A restrição R-1/R-2 elimina backend
dedicado. O Worker da Cloudflare Free dá **10 ms de CPU por requisição** — um
backtest com 500 candles × 11 indicadores, mais serialização, não cabe nesse
orçamento de forma confiável, porque o orçamento é *por requisição*, não por minuto.
**Nenhuma das opções deste ADR foi implementada nem medida.**

**Decisão.** **Recomendação (não implementada): sandbox no navegador**, via Web
Worker + `<iframe sandbox>`, com o runtime de scripts dentro do sandbox e o cálculo
fora do `main thread`. Complemento aceito: **WASM (Rust/Python→WASM)** para o núcleo
de cálculo.

**Alternativas consideradas.**

| Opção | Isolamento | Custo | Latência | Limite relevante | Veredicto |
|---|---|---|---|---|---|
| **Sandbox no navegador** (Web Worker + `<iframe>`) | Isolado do DOM principal, sujeito a CSP | US$ 0 | Baixa | Limite de CPU do Workers **não se aplica** | ✅ **Recomendada** |
| WASM (Rust/Python→WASM) no browser | Isolado por runtime | US$ 0 | Baixa | Sem limite de CPU do Workers | ✅ Complementar |
| Function da Cloudflare (worker isolado) | Isolado por runtime | US$ 0 até 100.000 req/dia | Média | **10 ms CPU/req** — insuficiente para backtest pesado | ⚠️ Só para scripts leves |
| `node:vm` dentro da Function | **Não é sandbox de segurança** — escape conhecido | US$ 0 | Média | 10 ms | ❌ Não é isolamento |
| Backend dedicado | Isolado | **Pago** | — | — | ❌ Viola R-2 |

**Consequências.**

- **Prós.** Custo zero; sem limite de CPU de borda; mantém o requisito de "sem
  servidor"; backtest e replay **já rodam no cliente** hoje (`motor.ts` executa
  backtest local sobre `candles`).
- **Contras.**
  - **Não medido:** tempo de execução de um script de usuário em sandbox; comportamento
    sob laço infinito; consumo de memória. **Requer protótipo antes de qualquer
    compromisso.**
  - O `iframe sandbox` muda a política de CSP e exige um canal de mensagens explícito
    entre o sandbox e a UI do terminal.
  - Sem isolamento em runtime nativo, scripts de usuário **não** podem ser executados
    com a confiança de um backend real.

**Status.** ⏳ **Proposto — não implementado**. O ADR registra a direção recomendada;
a execução depende da aprovação do protótipo — decisão pendente **8**.

---

## ADR-009 — Site estático Astro + TypeScript, em vez de React, Next ou Vite puro

**Contexto.** O Chartix publica 5 rotas (`index`, `chart`, `demo`, `motor`, `roadmap`),
precisa de `sitemap` e de `build.format: "directory"`, e o terminal é um **island de
canvas imperativo**: 1 instância de `ChartEngine` por painel, gerenciada por
`motor.ts` (**1.612 linhas**) — não é um modelo de estado declarativo.

**Decisão.** **Astro 5 + TypeScript**, `output: "static"`.

| Elemento | Valor medido | Referência |
|---|---|---|
| Versão instalada | Astro **5.18.2** (declarado `^5.1.1`) | `package.json:14`, `node_modules/astro/package.json` |
| TipoScript | `^5.5.3`, devDependency | `package.json:19` |
| Modo de build | `output: "static"`, `build.format: "directory"`, `compressHTML: true` | `astro.config.mjs:8-13` |
| Sitemap | `@astrojs/sitemap ^3.2.1` | `package.json:16` |
| Rotas publicadas | 5 (`/`, `/chart/`, `/demo`, `/motor`, `/roadmap`); `demo` e `motor` são páginas de redirecionamento (`meta refresh`) | `src/pages/` |
| Island | 1 `<script>import "../scripts/motor"</script>` | `src/components/Motor.astro:293-295` |
| Bundle do terminal | **71.579 bytes** raw (arquivo `Motor.astro_astro_type_script_index_0_lang.*.js` no `dist/`) | `dist/_astro/` |
| React no bundle | **ausente** — grep por `createChart`/`lightweight` em `dist/_astro/*.js` → 0 | medido |
| `dist/` | **15 arquivos** (5 HTML, 2 CSS, 3 JS, favicon, robots, 2 sitemap, `_headers`) | `dist/` |

**Alternativas consideradas.**

| Opção | Server-side | Bundle JS | TypeScript | Custo | Veredicto |
|---|---|---|---|---|---|
| **Astro 5 `output: static`** | Não | Mínimo — só o island | Nativo | US$ 0 | ✅ **Escolhida** |
| Next.js (App Router) | Sim (SSR por padrão) | Maior — runtime React | Nativo | US$ 0 em host estático, mas exige runtime | ❌ Traz runtime que o Chartix não usa |
| Vite puro | Não | Controle total | Via plugin | US$ 0 | ⚠️ É builder, não framework: não gera sitemap nem rotas de diretório |
| React (SPA) | Não | Maior | Nativo | US$ 0 | ❌ Terminal de canvas é imperativo; React adiciona ciclo de renderização sem ganho |
| Svelte/Solid/Vue | Não | Variável | Variável | US$ 0 | ⚠️ Viável, mas exigiria reescrever `motor.ts` sem ganho funcional medido |

**Consequências.**

- **Prós.** Build determinístico e estático; sitemap e rotas no mesmo build; o motor
  fica isolado do framework (TypeScript puro, sem modelo de estado imposto);
  publicação = um push.
- **Contras.** Islands do Astro são deliberados: qualquer página que precise de
  interatividade paga o custo de um `<script>` próprio; não há servidor para SSR
  (irrelevante para o produto atual, que é privado e estático).

**Status.** ✅ **Aceito**.

---

## ADR-010 — Abstração de provedor de dados para múltiplas corretoras

**Contexto.** Hoje o Chartix lê **uma** fonte: Binance. Isso é coerente com R-3
(sem credencial de dados pagos) e cobre cripto spot/futuros. Mas a fonte é única e
o REST está **acoplado** à Binance dentro da camada de dados — o que torna
qualquer segunda corretora um retrabalho, não uma configuração.

**Decisão (proposta, não implementada).** Isolar o fornecedor atrás de um contrato
mínimo em `src/scripts/market.ts`, usando o tipo `Candle` (`market.ts:13`) como
tipo canônico — que é exatamente o que `engine.ts` consome.

```ts
// Contrato mínimo — NÃO implementado (proposta)
interface ProvedorOHLCV {
  id: string;                        // "binance"
  supports(symbol: string): boolean;
  candles(symbol: string, tf: Timeframe, limite: number, sinal?: AbortSignal): Promise<Candle[]>;
  ticker(symbol: string): Promise<Ticker>;
  stream(symbol: string, tf: Timeframe): Stream<Candle>;
}
```

| Camada hoje | Estado medido |
|---|---|
| `market.ts` REST | Acoplado: `API = "https://api.binance.com/api/v3"` (`market.ts:10`) |
| `market.ts` WS | Acoplado: `WS = "wss://stream.binance.com:9443/ws"` (`market.ts:11`) |
| Filtro de símbolo | `motor.ts:888` — WS só para `/USDT$/`; sem fallback de provedor |
| Tipo `Candle` | Canônico e já desacoplado de preço/tempo do motor (`market.ts:13`) |

**Alternativas consideradas (fontes de dados).**

| Fonte | Cobertura | Latência | Custo | CORS | Veredicto |
|---|---|---|---|---|---|
| **Binance REST + WS** (atual) | Cripto spot/futuros | 2 s no candle (medido) | US$ 0 | Permitido (medido: chamadas do browser funcionam) | ✅ **Mantida** |
| Yahoo Finance | Ações/índices | Minutos | US$ 0 | Bloqueado no browser (não testado com sucesso neste projeto) | ❌ |
| Alpha Vantage / Finnhub | Ações | Minutos | Free tier com chave | Variável | ⚠️ Exige chave — viola R-3 |
| Polygon / Twelve Data | Ações/cripto | Segundos | **Pago** | Permitido | ❌ Viola R-2 |
| Dados próprios (coleta própria) | Total | Total | Custo de coleta + hospedagem | — | ❌ Viola R-1 |

**Alternativas de arquitetura (dentro do Chartix).**

| Opção | Veredicto |
|---|---|
| **Interface de provedor sobre `Candle`** | ✅ Recomendada — o tipo canônico já existe; custo de implementação baixo |
| Adapter por URL (trocar a constant `API`) | ⚠️ Mais simples, mas não cobre WS, timeframes e formatos divergentes |
| Fork do `market.ts` por corretora | ❌ Duplica 410 linhas por fonte; divergência silenciosa |
| Sem abstração (status quo) | ⚠️ Aceitável **enquanto houver uma só fonte real**; o custo de manter uma interface não usada é real |

**Consequências.**

- **Prós.** Habilita ações/índices depois sem reescrever o motor; permite fallback de
  fonte; o `Candle` já desacopla o motor da Binance.
- **Contras.**
  - **Não há segundo provedor real hoje.** A abstração só se paga quando existir um.
  - O `Candle` atual carrega o **timestamp em segundos UTC** e `UTCTimestamp` de
    `lightweight-charts` (`market.ts:14`) — herança do módulo órfão que o ADR-001
    deixou para trás.
  - **Múltiplas corretoras ≠ múltiplos mercados**: B3/ações exigiriam outra fonte, e
    a fonte gratuita com CORS adequado **não foi medida**.

**Status.** ⏳ **Proposto — não implementado**. Depende da aprovação — decisão
pendente **7**.

---

## 11. Decisões pendentes de aprovação do orquestrador

As 10 decisões abaixo **não foram implementadas**. Cada uma traz a pergunta a
aprovar e a recomendação baseada na evidência medida. A ordem é por impacto
(custo/segurança primeiro).

1. **Remover o resíduo `lightweight-charts` e os 3 módulos órfãos.** *Pergunta:* aprovar a
   remoção de `src/scripts/terminal.ts` (975), `src/scripts/chart.ts` (258) e
   `src/scripts/drawings.ts` (445) — **1.678 linhas** sem `import` em nenhuma página —
   e da dependência `"lightweight-charts": "4.2.0"` (`package.json:15`)? *Recomendação:*
   **aprovar**. Verificado por `grep` de imports: nenhum consumidor; `lightweight-charts`
   não aparece no bundle de produção (`dist/_astro/*.js`, 0 ocorrências); o motor
   próprio cobre as funções restantes (`docs/TECHNICAL_RISKS.md` R3 — aberto).

2. **Endurecer o login e normalizar o erro da API.** *Pergunta:* aprovar (a) rate limit
   no `/api/login` — hoje há só `setTimeout(400 ms)` após falha, sem contador
   (`_middleware.ts:131`) — e (b) resposta **JSON** `401 {erro}` em rotas de API em vez
   de HTML, hoje quebrando clientes JSON? *Recomendação:* **aprovar ambos**, junto com
   **backoff exponencial com jitter** na reconexão do WS (hoje fixo em 3 s, `motor.ts:923`)
   e **fechamento do WS ao entrar em replay** (hoje o WS segue aberto durante o replay —
   `docs/TECHNICAL_RISKS.md` R9). São os quatro pontos de segurança e de robustez
   abertos com custo baixo e escopo pequeno.

3. **Adotar migrações versionadas e índices no D1.** *Pergunta:* aprovar a criação de
   `migrations/` numerado + endpoint de migração, substituindo o
   `CREATE TABLE IF NOT EXISTS` no primeiro request, e a adição de índices explícitos
   nas 4 tabelas? *Recomendação:* **aprovar**. Hoje não há `wrangler.toml` nem
   `migrations/`; só existem os `sqlite_autoindex_*` das PKs; e a regra de cobrança do
   D1 é *rows read/written* — indexar é decisão de **custo**, não só de velocidade
   (`docs/TECHNICAL_RISKS.md` R6 — aberto; `SCALABILITY_PLAN.md` §4).

4. **Definir a política de estado e resolução de conflito local↔D1.** *Pergunta:* ao
   abrir o terminal, se `localStorage` e D1 divergirem, **qual prevalece** e como o
   usuário é avisado? *Recomendação:* **aprovar um protocolo explícito** (última
   escrita vence, com aviso) e documentá-lo. Hoje as duas fontes existem
   (`motor.ts:33`/`:50` para desenhos, `:409`/`:457` para a config) e a semântica de
   conflito **não foi medida** — não pode ser deixar implícita.

5. **Decidir entre continuar com senha única ou abrir multiusuário.** *Pergunta:*
   aprovar a criação das tabelas `usuarios` e `sessoes` (previstas no schema-alvo de
   `DATABASE_ARCHITECTURE.md`) com hash de senha e rotação de sessão, migrando do
   cookieHMAC atual para um cookie com `sub`? *Recomendação:* **aprovar o schema, mas
   não a migração ainda**. O bloqueio atual é concreto: sem `sub` no cookie, **todos os
   operadores compartilham as mesmas 4 tabelas** (`docs/TECHNICAL_RISKS.md` R7 —
   planejado). Se o produto for seguir privado e mono-operador, o ADR-005 permanece
   correto e o custo é zero.

6. **Implementar ou rejeitar a abstração de provedor de dados (ADR-010).** *Pergunta:*
   aprovar a interface `ProvedorOHLCV` sobre o tipo `Candle` em `market.ts`, antes de
   existir uma segunda fonte real? *Recomendação:* **rejeitar por enquanto, com
   prazo**. O `Candle` já é canônico (`market.ts:13`), mas **não há segundo provedor**;
   o custo de manter uma interface não usada é real. Se a decisão for adiar, registrar
   que a segunda fonte também depende de CORS — e o CORS do Yahoo Finance **não foi
   testado com sucesso** neste projeto.

7. **Prototipar o sandbox de scripts de usuário no navegador (ADR-008).** *Pergunta:*
   aprovar um protótipo de Web Worker + `<iframe sandbox>` com medição de tempo de
   execução, consumo de memória e comportamento sob laço infinito, **antes** de
   qualquer compromisso de produto? *Recomendação:* **aprovar o protótipo, não o
   produto**. Nada foi implementado nem medido; o Worker da Cloudflare Free com
   **10 ms de CPU por requisição** é insuficiente para backtest pesado, e backtest e
   replay **já rodam no cliente** hoje — que é exatamente a direção do sandbox.

8. **Escapar o gate de autenticação para assets estáticos.** *Pergunta:* aprovar a
   criação de `_routes.json` excluindo `/_astro/*` das Pages Functions, para que o
   gate de sessão não seja invocado em cada asset estático? *Recomendação:* **aprovar**.
   Medido: o middleware roda **antes** de `next()` para **todas** as requisições, e
   cada invocação conta na cota de 100.000 req/dia do Workers; o gate é o gargalo
   real de custo do backend (`SCALABILITY_PLAN.md` §3). Exige cuidado para não expor
   rotas `/api/*`.

9. **Unificar o WebSocket com fan-out interno e medir o custo real do backtest.** *Pergunta:*
   substituir as **16 conexões WS simultâneas** (1 por painel, `motor.ts:957`) por **1
   conexão compartilhada** com distribuição interna, e medir o custo de CPU de um
   backtest completo para validar ou refute o orçamento de 10 ms do ADR-008?
   *Recomendação:* **aprovar**, com o fan-out primeiro (é a parte com evidência de
   custo: 16 conexões × 2 s de cadência) e a medição de backtest como condição para
   liberar o ADR-008 (`docs/TECHNICAL_RISKS.md` R8 — aberto).

10. **Criar a suíte automatizada de testes e medir a taxa de quadros do motor.**
    *Pergunta:* aprovar Vitest para `indicadores.ts` e as 4 funções de API, e Playwright
    para os fluxos do terminal — e, em paralelo, instrumentar FPS do `ChartEngine`?
    *Recomendação:* **aprovar os dois, indicadores primeiro**. Hoje a verificação é
    `tsc --noEmit` + teste manual; a paridade com o TradingView (267 indicadores
    catalogados contra **11** implementados) não está provada por suíte, e a
    comparação com biblioteca de referência externa **não foi medida**
    (`docs/TECHNICAL_RISKS.md` R1 e R5). O **FPS do motor não foi medido** — é o
    número que decide se Canvas 2D continua bastando ou se o motor precisa de
    WebGL (`SCALABILITY_PLAN.md` §6.3 e §6.5).

---

## 12. Índice de evidências

| Evidência | Caminho | Como verificar |
|---|---|---|
| Motor gráfico, 1.070 linhas, canvas 2D | `src/scripts/engine.ts` | `wc -l src/scripts/engine.ts` |
| Ferramentas de desenho, 19 | `src/scripts/draw.ts:7-27` | `grep -A 25 'export type Tool'` |
| Orquestrador, 1.612 linhas | `src/scripts/motor.ts` | `wc -l src/scripts/motor.ts` |
| 12 exports de indicadores | `src/scripts/indicadores.ts` | `grep 'export function' src/scripts/indicadores.ts` |
| Endpoints e métodos | `functions/api/*.ts` | `grep 'method ===' functions/api/*.ts` → 4 GET, 4 POST, 2 PUT, 4 DELETE |
| Tabelas D1 | `functions/api/*.ts` | `grep 'CREATE TABLE IF NOT EXISTS' functions/api/*.ts` → 4 |
| Gate de sessão | `functions/_middleware.ts` | `wc -l` → 149; `assinar()` HMAC-SHA256 |
| Módulos órfãos | `src/scripts/{terminal,chart,drawings}.ts` | `grep -rn 'from "./terminal"\|from "./chart"\|from "./drawings"' src` → 0 |
| 267 indicadores / 22 ferramentas do TradingView | `DOCUMENTACAO_TRANSFERENCIA/19_LEVANTAMENTO_TRADINGVIEW.md:43`, `:99` | leitura do levantamento |
| Configuração estática | `astro.config.mjs` | `output: "static"` em `:8` |
