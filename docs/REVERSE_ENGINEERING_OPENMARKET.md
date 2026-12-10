# Reverse Engineering — OpenMarket

> **Documento de referência técnica.** O OpenMarket tem **marketing**, **app de gráfico real** (`/chart`) e **documentação oficial extensa** (`/docs`, `/learn`, e o índice machine-readable `/learn/llms.txt` com 88 KB). Tudo abaixo distingue o que foi **medido no app real**, o que foi **medido na documentação oficial** e o que está **não verificado**. Rótulos do app real são **exatos**; os da documentação são citados no original (inglês) com tradução entre parênteses quando útil.

- **Capturado em:** 2026-12-09
- **URLs medidas:** `https://openmarket.xyz/chart/` (app real, logado como **Guest**/visitante) · `https://openmarket.xyz/` (marketing) · `https://openmarket.xyz/docs` · `https://openmarket.xyz/learn` · `https://openmarket.xyz/learn/charting` · `https://openmarket.xyz/learn/llms.txt` · guias `.md` em `/learn/**`
- **Captura de tela:** `docs/capturas/ref_openmarket.png`
- **Estado de autenticação (MEDIDO):** **modo visitante**. O botão da topbar diz `Modo visitante` e a workspace se chama `Guest Workspace`. Não há sessão; painéis que exigem conta abrem `Entre ou crie uma conta`.
- **Dado de mercado no app (MEDIDO, ao vivo):** `COINBASE BTC-USD`, `49.649,80 +4,67%`, `VOLUME 24H $1.24B`

> **Método:** inventário do app real via CDP (`Runtime.evaluate` na aba `openmarket.xyz/chart/`), captura de tela via `Page.captureScreenshot`, e leitura da documentação oficial via `curl` dos arquivos `.md` e do índice `llms.txt`.

---

## 1. Inventário de interface

### 1.1 Contagens

| Métrica | Valor | Origem |
|---|---|---|
| Controles no DOM do app real (total, incluindo ocultos) | **83** | app real |
| Controles **visíveis** no app real | **44** | app real |
| Itens na rail de ferramentas de desenho (`data-ghost-id`) | **20** | app real |
| Botões na página de marketing `/` | **35** (33 visíveis) | marketing |
| Links na página de marketing `/` | **40** | marketing |
| Botões na página `/docs` | **16** (15 visíveis) | docs |
| Botões na página `/learn` (Help Center) | **25** | docs |
| Ferramentas de desenho documentadas | **99** (9 grupos) | docs oficiais |
| Classes TA documentadas no `wrun` | **52** | docs oficiais |
| Guias documentadas | **40+** | docs oficiais |
| Séries de mercado na landing | **16.000+** | marketing |

### 1.2 Topbar do app real (rótulos exatos medidos)

| Rótulo exato | Observação medida |
|---|---|
| `OpenMarket` | Logo (`svg[role=img]`) |
| `Layouts` | Botão de workspaces (`.top-bar-layouts__btn`) |
| `Layouts abertos` | Nav de abas de workspace (`.workspace-tab-strip`) |
| `Guest Workspace` | Aba ativa (sem conta) |
| `Nova aba` | Abre nova workspace |
| `Super busca` | Busca universal (`Ctrl/Cmd+K`) |
| `Captura de tela` | Botão de screenshot |
| `Modo visitante` | Estado da conta |

### 1.3 Barra de controles do gráfico (rótulos exatos medidos)

| Rótulo exato | Classe CSS | Observação |
|---|---|---|
| `COINBASE BTC-USD` | `.tb-symbol-wrapper` | Símbolo + bolsa (Fonte: Coinbase) |
| `Alterar símbolo` | `div[role=group]` | Troca de símbolo |
| `1m` | — | Chip de intervalo |
| `1h` | — | Chip de intervalo (ativo) |
| `Intervalo` | `.tb-rung.chevron-btn` | Abre a grade de intervalos |
| `Candle` | `.tb-chart-type__trigger` | Seletor de tipo de gráfico |
| `Layout` | `.tb-layout__trigger` | Grade de divisões + sincronia |
| `Indicadores` | `.tb-indicators.has-active` | Biblioteca (o botão é o contador de slots: `1/3`) |
| `Lista de observação` | `.tb-panel-toggle` | Painel lateral |
| `Livro de ofertas` | `.tb-panel-toggle.--engaged` | Painel lateral |
| `Notícias` | `.tb-panel-toggle` | Painel lateral |
| `Alertas` | `.tb-panel-toggle` | Painel lateral |
| `Editor` | `.tb-editor` | Editor wrun |
| `Painéis` | — | Menu de widgets |
| `Gráfico completo` | `.action-btn` | Maximiza o gráfico |
| `Escala automática` | `.price-scale-corner__toggle` | Canto da escala |
| `Escala logarítmica` | `.price-scale-corner__toggle` | Canto da escala |
| `Tempo restante do candle` | `.price-scale-corner__toggle` | Canto da escala |
| `Diminuir zoom` | `.action-btn` | Rodapé do gráfico |
| `Aumentar zoom` | `.action-btn` | Rodapé do gráfico |
| `Rolar para a esquerda` | `.action-btn` | Rodapé do gráfico |
| `Rolar para a direita` | `.action-btn` | Rodapé do gráfico |
| `Redefinir gráfico` | `.action-btn` | Rodapé do gráfico |
| `Desfazer` | `.footer-undo-redo__btn.is-empty` | Rodapé inferior |
| `Refazer` | `.footer-undo-redo__btn.is-empty` | Rodapé inferior |
| `Chat` | — | Rodapé inferior |
| `Sessões de mercado` | `.session-strip-btn` | Rodapé inferior |
| `Ir para a data` | `.footer-go-to-date__btn` | Rodapé inferior |
| `Fuso horário` | `div[role=group]` | Rodapé inferior (valor atual `UTC`) |
| `Ocultar barra de ferramentas` | `.tool-sidebar__hide-btn` | Rail de desenho |
| `Mostrar barra de ferramentas` | `.tool-sidebar__show-tab` | Rail recolhida |

### 1.4 Rail de ferramentas de desenho — 20 itens (medido via `data-ghost-id`)

| # | `data-ghost-id` | Ícone (lucide) |
|---|---|---|
| 0 | `toolbar-item-` | `search` |
| 1 | `toolbar-item-cursor` | `crosshair` |
| 2 | `toolbar-item-lines` | `` |
| 3 | `toolbar-item-gannFib` | `` |
| 4 | `toolbar-item-patterns` | `` |
| 5 | `toolbar-item-forecastMeasure` | `` |
| 6 | `toolbar-item-freehand` | `paintbrush` |
| 7 | `toolbar-item-shape` | `square` |
| 8 | `toolbar-item-arrows` | `arrow-right` |
| 9 | `toolbar-item-annotations` | `type` |
| 10 | `toolbar-item-` | `` |
| 11 | `toolbar-item-Ruler` | `ruler` |
| 12 | `toolbar-item-magnet` | `` |
| 13 | `toolbar-item-` | `` |
| 14 | `toolbar-item-` | `pen-tool` |
| 15 | `toolbar-item-` | `sliders-horizontal` |
| 16 | `toolbar-item-` | `lock-open lucide-unlock` |
| 17 | `toolbar-item-` | `eye-off` |
| 18 | `toolbar-item-` | `trash lucide-trash-2` |
| 19 | `toolbar-item-` | `star` |

**Não verificado:** os nomes exatos dos 20 ícones no rail — eles são **sem texto** (só `data-ghost-id` e ícone SVG). Em 9 deles o `data-ghost-id` está **vazio**. Os nomes vêm da documentação oficial (seção 3).

### 1.5 Painéis laterais (medidos)

**Livro de ofertas** (`.side-panel-container`), texto medido:

```
Livro de ofertas
Book   Delta   DOM
[Fonte: Coinbase]
```

Botões do painel: `Adicionar um painel` · `Fechar painel` · `Book` · `Delta` · `DOM` · `Fonte: Coinbase`

**Alertas** (`.side-panel-container`), texto medido:

```
Alertas
Ativo   Histórico
Entre para ver seus alertas
Seus alertas ficam salvos na sua conta.  Entrar
Ativo 0   Pausado 0   Total 0
Configurações
```

Botões do painel: `Adicionar alerta` · `Selecionar para excluir` · `Configurações` · `Ativo` · `Histórico` · `Entrar` · `Redefinir` · `Fechar`

**Lista de observação** — MEDIDO (painel aberto): exige conta. Texto: `Entre ou crie uma conta` / `Um e-mail. Enviamos um código, sem senha.` / `E-mail` / `Receber código por e-mail` / `Entrar com uma senha em vez disso` / `Ou continue com` / `Chave de acesso` / `Google` / `X` / `Ao continuar, você concorda com os Termos de Serviço e a Política de Privacidade do OpenMarket e consente em receber e-mails essenciais do serviço.`

**Notícias** — MEDIDO (painel aberto): cabeçalho `Fique à frente do mercado` e em seguida o mesmo prompt de login.

### 1.6 Painel inferior do gráfico (medido)

```
O 48788.24  H 48854.39  L 48508.80  C 48677.28  -110.95 (-0.23%)  Vol 442.60
1 indicador
VWAP 49177.94
A   L
1h
BTC-USD Bitcoin
Chat
TYO fecha em 4h
UTC
01:21:12
97ms
```

### 1.7 Super busca (`Ctrl/Cmd+K`) — conteúdo medido

Campo: `Buscar na plataforma`. Seções e itens (texto exato):

```
VER UM MERCADO
  Bitcoin   Binance · perpétuos, spot, todas as exchanges   Abrir
  NVDA      NASDAQ · ações dos EUA, horário estendido       Abrir
VER O FLUXO DE ORDENS
  Mapa de calor do livro de ofertas
      Liquidez em repouso antes de o preço chegar lá         DESATIVADO
  Footprint de volume
      Compras e vendas em cada preço dentro de cada candle   Adicionar
  Modo Tape
      O gráfico vira um Tape ao vivo do livro e de cada negócio  DESATIVADO
  CONFIGURAR E ESQUECER
  Alertas
      Alertas de preço, indicador e desenho, 24/7           Abrir
  Replay
      Volte anos no tempo; livro de ofertas e indicadores em sincronia  Início
  Divisões
      Até 16 gráficos, cada um com o próprio mercado         Abrir
CRIAR O SEU
  Novo indicador em wrun
      TypeScript, roda no seu navegador ou na nuvem           Abrir
APRENDER
  Abrir a documentação   O manual, com busca                 Abrir
  Fale conosco         Uma pessoa responde, com o seu gráfico anexado  Abrir
Mover      Abrir esc      Fechar
```

### 1.8 Marketing — `https://openmarket.xyz/`

**Botões (35):** `OpenMarket home` · `Primary navigation` · `Docs` · `Language` · `English` · `简体中文` · `Español` · `हिन्दी` · `日本語` · `한국어` · `Русский` · `Türkçe` · `Sign in` · `Download` · `Toggle navigation` · `Mobile navigation` · `Download the OpenMarket mobile app` · `Download on the App Store` · `Get OpenMarket on Google Play` · `Live prices across markets, with the change over 24 hours` · `See` · `Ask` · `Build` · `Act` · `Watch` · `View on X: Miles Deutscher` · `View on X: Roan` · `View on X: Luckshury` · `Product` · `Learn` · `Community` · `Theme` · `Dark` · `Light` · `Risk disclosure`

**Seções de mercado (headings):** `Crypto` · `Memecoins` · `US stocks` · `Futures` · `Options` · `Forex` · `Prediction markets` · `Economic data`

**Números medidos no marketing:** `4,000+ perpetuals and spot pairs across 29 venues` · `5,500+ stocks and ETFs listed on NYSE and Nasdaq` · `7 venues crypto and CME options in one chain` · `1,200+ currency pairs, plus gold and silver` · `5,600+ series from 40 publishers` · `16,000+ markets and data series` · `29 crypto venues, trade by trade` · `80+ built-in indicators` · `24/7 order flow and liquidations`

**Promessas de produto (medidas):** `See` (order-book heatmaps, footprints, CVD and liquidation maps) · `Ask` (encontre qualquer mercado/indicador/ferramenta; descreva um indicador e o **Kata** escreve) · `Build` (escreva sua lógica de mercado em `wrun`; roda no navegador ou na nuvem) · `Act` (alertas de preço/odds/seu script → Telegram, Discord, email ou webhook) · `Watch` (`Sixteen charts in one view`)

**Downloads (medidos):** `macOS` / `Apple silicon` · `macOS` / `Intel` · `Linux` / `.deb` · `Linux` / `AppImage` · `All downloads›` · `Open app›`

### 1.9 Docs (`https://openmarket.xyz/docs`)

**Botões (16):** `Documentation home` · `Doc sections` · `Switch to light theme` · `Search documentation` · `Using an agent?` · `Open navigation` · `Documentation sections` · `Use the platform` · `Build with data` · `Script the charts` · `Footer` · `Discord` · `Feedback` · `Dismiss` · `Copy URL` · `Risk disclosure`

**Estrutura medida:** `POPULAR API` → `Quickstart` · `Authentication` · `WebSocket` · `wrun reference` — com as badges `1 unified endpoint`, `40+ guides`, `52 TA classes`, `Sandbox v1.1.0`.

**`WHAT’S NEW` (medido):** `Indicator templates, toolbar declutter, and report-status polish` — `July 2026` — `RELEASE NOTES →`

**Seções `Get started`:** `Create your account` · `Open a chart, learn the interface, and save a workspace.` · `Stream data in 5 minutes` · `Write your first indicator` · `Explore the API`

**Seções `Explore the API`:** `API Quickstart` · `Authentication` · `REST API` · `WebSocket` · `Parameters & Enums` · `Releases`

**Seções `Use the platform`:** `Getting Started` · `Terminal` · `Charting` · `Order Flow` · `Options` · `Referrals`

**Seções `Script the charts` (wrun):** `Core Concepts` · `Function Library` · `Quick Reference` · `Strategies` · `FAQ`

**Exemplo de API (medido, exibido na página):** `curl api.kiyotaka.ai/v1/points?type=candles` → `200 OK · 38 ms`

**Blog (medido, 3 posts visíveis):** `OpenMarket Is Working Toward SOC 2 Type II and ISO 27001` (December 8, 2026) · `Trade 1,000+ CFD Markets With Your cTrader Broker` (November 30, 2026) · `Trade From the Chart With Your Broker` (November 24, 2026)

### 1.10 Help Center (`https://openmarket.xyz/learn`)

**Botões (25):** `Documentation home` · `Doc sections` · `Switch to light theme` · `Search documentation` · `Using an agent?` · `Plans & data` (5 articles) · `Account & billing` (11 articles) · `Data & symbols` (25 articles) · `Chart` (62 articles) · `Indicators` (44 articles) · `Drawings & tools` (24 articles) · `Alerts` (10 articles) · `Scripting` (17 articles) · `Screener & watchlist` (3 articles) · `Options & derivatives` (18 articles) · `Mobile` (24 articles) · `Desktop apps` (1 article) · `Trading & brokers` (20 articles) · `API & agents` (6 articles) · `Known issues` (3 open) · `User guide sections` · `Footer` · `Dismiss` · `Copy URL` · `Risk disclosure`

**Perguntas populares (medidas):** `How do I create my own indicator?` · `How do I save my chart or layout?` · `Is there bar replay in the phone app?` · `How do I create or add my own indicator in the phone app?` · `How do I change the time zone or use a 12-hour clock?` · `How do I show several charts on one screen (split view)?` · `Where are the drawing tools in the phone app?` · `Can my drawings show in all my layouts?`

**Known issues (medidos):** `CME futures data can lag, freeze or show gaps` · `Indicator settings or templates may not save` · `Some indicators may not load or update live`

**Guides (medidos):** `Getting started` · `Order flow` (sub: `Footprint`, `TPO (Market Profile)`, `Indicators`, `Drawing tools`, `wrun`, `OpenMarket Plus`)

**Frase medida sobre desenho:** `Drawing tools — 99 tools in nine groups, with favorites, magnet snapping, and per-tool styling.`

---

## 2. Gráficos

> Nesta seção, o que vem do **app real** é marcado `[APP]`; o que vem da **documentação oficial** é marcado `[DOC]`.

### 2.1 Tipos de gráfico

**[DOC]** Quinze tipos: `candles` · `hollow candles` · `Heikin Ashi` · `OHLC bars` · `volume candles` · `columns` · `high-low` · `spline` · `marker line` · `step line` · `HLC area` · `area` · `baseline` + os dois nativos de order flow: `footprint` e `TPO`.

**[APP]** O seletor existe e é rotulado `Candle` (`.tb-chart-type__trigger`), mas o **menu não foi aberto** — a lista de tipos no app real permanece **não verificada**.

### 2.2 Timeframes

**[APP] — 16 chips de intervalo montados no DOM, rótulos exatos (`title`):**

`1 segundo` · `5 segundos` · `15 segundos` · `30 segundos` · `1 minuto` · `5 minutos` · `15 minutos` · `30 minutos` · `1 hora` · `4 horas` · `1 dia` · `1 semana` · `1 mês` · `3 meses` · `6 meses` · `1 ano`

No rodapé do gráfico o intervalo ativo aparece como `1h`.

**[DOC]** `digits switch intervals` (dígitos trocam o intervalo).

### 2.3 Escala de preço

**[APP] — três toggles no canto da escala, rótulos exatos:**

`Escala automática` · `Escala logarítmica` · `Tempo restante do candle`

### 2.4 Zoom, navegação e redefinição

**[APP] — botões do rodapé, rótulos exatos:**

`Diminuir zoom` · `Aumentar zoom` · `Rolar para a esquerda` · `Rolar para a direita` · `Redefinir gráfico` · `Ir para a data`

### 2.5 Crosshair

**Não verificado.** Nenhum rótulo de crosshair foi encontrado no DOM do app real nem na documentação oficial consultada.

### 2.6 Sincronização

**[APP] — dropdown `Layout` (`.tb-layout__dropdown`), texto medido:**

```
DIVISÕES        1  2  3  4  5  6  8  9  12  16
TRINITY
PERSONALIZADO
SINCRONIA
  Símbolo       DESL.
  Intervalo     DESL.
  Cruz          LIG.
  Tempo         DESL.
  Escala de preço  DESL.
  A sincronia só tem efeito quando o layout tem dois ou mais gráficos.
APARÊNCIA
  Padrão | Limpo
  A aparência limpa só tem efeito quando o layout tem dois ou mais gráficos.
```

**[DOC]** A grade vai até `4x4` (16 gráficos); layouts maiores rodam cada gráfico mais leve.

### 2.7 Indicadores

**[DOC] — biblioteca oficial em 8 categorias (nomes da própria biblioteca):**

| Categoria | Indicadores nomeados |
|---|---|
| **Trending** | Funding Rate · Open Interest · Liquidations · DVOL (Deribit Volatility Index) · Long Short Ratio (Futures) · Volume Ratio |
| **Exchange Metrics** | Binance Reserve Ratio · Put/Call Ratio · Binance Treasury Balance · Binance Futures Insurance Balance · Binance Delivery Insurance Balance · Binance Margin Long Short User Ratio · Binance Margin Long Short Ratio · Bybit LTV · Bybit Loan Borrow Rate · Bybit Lending Rate · Bybit Margin Borrow Rate |
| **Options & Derivatives** | Order Book Heatmap · Hyperliquid Liquidation Heatmap · Hyperliquid TP/SL Heatmap · Implied Volatility · Premium Index Kline · Funding Rate · Aggregated Funding Rate |
| **Lending & Margin** | Margin Rates · Bitfinex Active Credit Size · Bitfinex Credit Size · Bitfinex Funding Size · Bitfinex Margin Rate · Bitfinex Long & Short Positions |
| **Market Analysis** | Cumulative Volume Delta · Volume Delta · Buy Sell Volume Ratio · Volume Ratio · Skew · Turnover Ratio · Order Book Heatmap · DVOL |
| **Institutional Metrics** | CME Open Interest · Aggregated Open Interest · ETF Premium Rate · ETF Holding (lista continua no doc) |

**[DOC] — MECÂNICA DA BIBLIOTECA:**

- Abre pelo botão `Indicators` na topbar (que **é o contador de slots**), pela tecla `/`, ou pelo super search `Ctrl/Cmd+K`.
- Lista única pesquisável: indicadores oficiais + scripts da comunidade lado a lado, ordenados por **kScore** (score de qualidade da comunidade) por padrão; ordenações `Name` e `Recent` a um toque.
- A busca entende abreviações (`rsi`, `vrvp`) e os **6 idiomas do app**.
- Botões redondos acima da lista: favoritos / só oficiais / só comunidade / seus scripts.
- `Add` adiciona imediatamente; `Shift` + clique adiciona a **todos os gráficos do layout**.
- **Legenda (legend row)** no topo-esquerdo do gráfico: engrenagem (ajustes), olho (esconde sem remover, o slot continua ocupado), cruz (remove), três pontos (mais ações, ex.: adicionar alerta).

**[APP]** O botão `Indicadores` aparece na topbar com o contador `1/3` e a classe `.tb-indicators.has-active`. O indicador aplicado na captura é `VWAP` (valor `49177.94`). O **conteúdo da biblioteca não foi lido** (o clique abriu o super search em vez do diálogo) — permanece **não verificado** no app.

### 2.8 Painéis

**[APP]** Widgets do terminal (documentados) e botões de toggle medidos na topbar: `Lista de observação` · `Livro de ofertas` · `Notícias` · `Alertas` · `Editor` · `Painéis`.

**[DOC] — Widgets disponíveis:**

| Categoria | Widgets |
|---|---|
| 📊 Order Flow & Liquidity | Tape · Order Book · Order Book Delta · Order Book DOM (Depth of Market) |
| 📉 Analytics & Stats | Volume Stats · Liquidity Stats · Market Stats |
| ⚡ Activity Tracking | Trade & Liquidations |

**[APP]** Botões dos painéis: `Adicionar um painel` · `Fechar painel` (presentes em todos os painéis laterais).

### 2.9 Histórico

**[APP]** Botão `Ir para a data` (`.footer-go-to-date__btn`) e `Sessões de mercado` (`.session-strip-btn`) no rodapé. O rodapé mostra `TYO fecha em 4h` (fim de sessão da bolsa de Tóquio) e `UTC`.

**[DOC]** `Replay` — `Volte anos no tempo; livro de ofertas e indicadores em sincronia` (visível no super busca medido, com ação `Início`).

---

## 3. Ferramentas de desenho

> **[DOC]** A lista nominal das 99 ferramentas só existe na documentação oficial (`/learn/charting/drawing-tools.md`). No app real os botões são **sem rótulo** (ver 1.4).

### 3.1 Contagem por grupo (documentada)

| # | Grupo | Nº |
|---|---|---|
| 1 | Lines, Channels and Pitchforks | **17** |
| 2 | Fibonacci and Gann | **15** |
| 3 | Chart Patterns, Elliott Waves and Cycles | **14** |
| 4 | Forecasting, Volume-Based and Ranges | **12** |
| 5 | Freehand | **3** |
| 6 | Shapes and Curves | **9** |
| 7 | Arrows | **17** |
| 8 | Text, Notes and Labels | **10** |
| 9 | Emoji | **2** |

Soma: **99**.

### 3.2 Lista completa por grupo (nomes da documentação)

**1. Lines, Channels and Pitchforks (17)**

- *Lines*: Trend Line · Ray · Info Line · Extended Line · Trend Angle · Horizontal Line · Horizontal Ray · Vertical Line · Cross Line
- *Channels*: Parallel Line · Regression Trend · Flat Top/Bottom · Disjoint Channel
- *Pitchforks*: Pitchfork · Schiff Pitchfork · Modified Schiff Pitchfork · Inside Pitchfork

**2. Fibonacci and Gann (15)**

- *Fibonacci*: Fibonacci Retracement · Fibonacci Trend · Fib Channel · Fib Time Zone · Fib Speed Resistance Fan · Trend-Based Fib Time · Fib Circles · Fib Spiral · Fib Speed Resistance Arcs · Fib Wedge · Pitchfan
- *Gann*: Gann Box · Gann Square Fixed · Gann Square · Gann Fan

**3. Chart Patterns, Elliott Waves and Cycles (14)**

- *Chart Patterns*: XABCD Pattern · Cypher Pattern · Head and Shoulders · ABCD Pattern · Triangle Pattern · Three Drives Pattern
- *Elliott Waves*: Elliott Impulse Wave · Elliott Correction Wave · Elliott Triangle Wave · Elliott Double Combo · Elliott Triple Combo
- *Cycles*: Cyclic Lines · Time Cycles · Sine Line

**4. Forecasting, Volume-Based and Ranges (12)**

- *Forecasting*: Long Position · Short Position · Forecast · Ghost Feed · Bar Pattern · Sector
- *Volume-Based*: Anchored VWAP · Fixed Range Volume Profile
- *Ranges*: Price Range · Date Range · Date and Price Range · **Measure** (botão próprio na rail)

**5. Freehand (3)**

`Brush` · `Highlighter` · `Path`

**6. Shapes and Curves (9)**

- *Shapes*: Rectangle · Rotated Rectangle · Ellipse · Circle · Triangle
- *Curves*: Polyline · Arc · Curve · Double Curve

**7. Arrows (17)**

- *Arrows*: Arrow Marker · Arrow · Arrow Mark Left · Arrow Mark Right · Arrow Mark Top · Arrow Mark Bottom · Flag Mark
- *Stylized*: Momentum · Flow · Emphasis · Whisper · Subtle · Divergence · Journey · Fork · 3 Paths · Burj

**8. Text, Notes and Labels (10)**

- *Text and Notes*: Text · Anchored Text · Note · Anchored Note · Callout
- *Labels*: Price Label · Price Note · Signpost · Comment
- *Content*: Image

**9. Emoji (2)**

O botão `Emoji` abre um picker com duas abas: `Emoji` e `Icon`.

### 3.3 Ajustes das ferramentas de desenho

**[DOC] — Barra rápida (*quick bar*):** ao selecionar um desenho, abre uma barra flutuante no ponto do clique com: amostras de cor (a atual + as 2 mais recentes + `+` que abre o picker completo), espessura da linha, estilo da linha, um lock por desenho, uma engrenagem para os ajustes completos, e um botão de descarte. A barra é arrastável, some enquanto você arrasta o desenho e dispensa com `Escape`.

**[DOC] — Painel completo por ferramenta (abre pela engrenagem ou duplo clique):**

- Ferramentas de texto: cor da fonte, tamanho e o texto em si.
- Ferramentas Fibonacci: grade completa de níveis (visibilidade, valor e cor por nível) + estilo da linha de tendência, opacidade do fundo, inverter e formato dos rótulos.
- Ferramentas de linha: cor, largura, estilo e posição do texto.
- Ferramentas de posição: tamanho da conta e risco.
- Botão de reset restaura os defaults da família.

**[DOC] — Persistência do estilo:** o estilo editado vale para o próximo desenho da mesma família.

### 3.4 Ações globais da rail

**[DOC]** A rail contém: seletor de cursor (Crosshair ou Arrow), os 9 grupos, `Measure`, o ímã, `Stay in drawing mode`, um lock, show/hide, o globo de sync, um botão de limpeza e uma estrela que alterna a strip de favoritos. Chevron no rodapé colapsa a rail; aba fina na borda esquerda traz de volta.

**Ímã (3 modos, documentado):** `Off` · `Weak magnet` · `Strong magnet`. Clicar alterna entre off e weak; `Ctrl/Cmd` durante o desenho força snap forte ou desliga.

**Shift e Align 45° (documentado):** `Shift` mantém linha em passos de 45°, caixa quadrada e movimento reto; no celular existe o tile `Align 45°`.

**Sincronização de desenhos (documentado) — 3 escopos:**

| Escopo | Efeito |
|---|---|
| `This chart only` | só o gráfico onde você desenhou (default) |
| `All charts in this layout` | todo gráfico do layout no mesmo símbolo |
| `All my layouts` | o mesmo símbolo em todos os layouts, com_changes ao vivo |

Menu do globo: `New drawings show on`. Sincronização só funciona em layouts salvos **com sessão iniciada**.

---

## 4. Alertas, replay, screener, watchlists, volume profile, order flow, backtesting, personalização

### 4.1 Alertas

**[APP] — painel `Alertas` medido:** `Ativo` · `Histórico` · `Adicionar alerta` · `Selecionar para excluir` · `Configurações` · `Redefinir` · `Fechar` · contadores `Ativo 0` / `Pausado 0` / `Total 0`. Em modo visitante mostra `Entre para ver seus alertas` / `Seus alertas ficam salvos na sua conta.`

**[DOC]** Botão direito em qualquer preço do gráfico (ou o sino) arma um alerta de preço: acima ou abaixo, único ou repetido, com expiração opcional e entrega por webhook. **200 alertas de preço ativos + 5 alertas de indicador no plano gratuito; o Plus sobe para 500 e 50.**

### 4.2 Replay

**[APP] — medido no super busca:** entrada `Replay` com descrição `Volte anos no tempo; livro de ofertas e indicadores em sincronia` e ação `Início`.

**[DOC]** Existe bar replay no app web; no **app de celular** há pergunta aberta no Help Center (`Is there bar replay in the phone app?`).

**Não verificado:** o painel de replay do app real — não foi aberto.

### 4.3 Screener

**[DOC] — categoria do Help Center:** `Screener & watchlist` com **3 artigos**.

**[DOC] — marketing:** a landing cita `Watch` / `Sixteen charts in one view: funding, open interest or CVD across the whole board.` e o **Academy** tem `Master market mechanics and advanced trading strategies.`

**Não verificado:** a existência de um screener operable no app real — nenhum controle de screener foi encontrado no DOM medido.

### 4.4 Watchlists

**[DOC]** `Watchlist` é um painel ao lado do gráfico, aberto pela topbar ou pelo menu `Panels`: preços ao vivo para cripto, ações, futuros, forex, metais, séries econômicas e prediction markets, em **até 50 listas de 250 símbolos cada**, com seções, bandeiras, notas e **importador do TradingView**.

**[APP] — medido:** o botão `Lista de observação` existe na topbar (`.tb-panel-toggle`), mas ao abrir em modo visitante mostra o prompt de login (`Entre ou crie uma conta` / `Um e-mail. Enviamos um código, sem senha.`). O **conteúdo da watchlist** permanece **não verificado**.

### 4.5 Volume profile

**[DOC]** `Session Volume Profile (SVP)` — desenha quanto foi negociado em cada preço em cada sessão, com POC e value area; escolher as sessões é configurável.

**[DOC]** `Fixed Range Volume Profile` — ferramenta de desenho (grupo *Forecasting, Volume-Based and Ranges*), disponível em exchanges suportadas e gráficos de símbolo único.

**[DOC]** `Volume Profile` também aparece na biblioteca de indicadores (seção *Lending & Margin* da tabela da secção 2.7 referencia `Volume profile` em `All indicators` do ambiente).

**Não verificado:** os parâmetros do SVP e do Fixed Range Volume Profile (o documento `settings-reference` do SVP não foi lido).

### 4.6 Order flow

**[DOC] — suíte completa (mapa oficial `order-flow.md`):**

| Pergunta | Ferramenta | Onde vive |
|---|---|---|
| Quem dominou dentro de cada candle | Footprint | Indicators, ou o tipo de gráfico footprint |
| Onde o mercado aceita/rejeita valor | TPO / Market Profile | Indicators |
| Onde está a liquidez em repouso agora | Orderbook heatmap | Botão Heatmap na topbar |
| O livro vivo, ordem por ordem | Orderbook panel e DOM | Barra lateral direita |
| Ordens de mercado agressivas | Tape (Time & Sales) | Widgets da workspace |
| Pressão compradora vs. vendedora | CVD e indicadores de delta | Indicators |

**[DOC] — ferramentas individuais:**

- `Footprint` — volume de compra/venda em cada nível de preço, delta, imbalances e POC. Tem `playbook` (absorption, stacked imbalances, exhaustion, unfinished auctions, delta divergence) e `settings-reference` (display modes, imbalance detection, cell filters, value area e POC, stats rows, marcadores de liquidação, cores).
- `TPO` — letras, POC, value area e estrutura; `playbook` (value-area rotation, a regra dos 80%, poor extremes, single prints, initial balance) e `settings-reference` (General, Color, Profile, Volume).
- `Order book heatmap` — o livro desenhado atrás dos candles; tem settings e o `Magnifier`.
- `CVD`, `Volume Delta` e `CVD Flow Dominance` — três leituras de compra contra venda (spot vs. perp).
- `Delta Bubbles Pro` — bolha no busiest price de cada barra, marcadores long/short, zonas de reação e painel de delta.

**[APP] — medido:** o livro de ofertas real tem as abas `Book` / `Delta` / `DOM` e o chip `Fonte: Coinbase`. O super busca expõe `Mapa de calor do livro de ofertas` (DESATIVADO) e `Footprint de volume` (Adicionar) e `Modo Tape` (DESATIVADO).

### 4.7 Backtesting

**[DOC]** A seção `Strategies` da documentação do `wrun` diz: `Turn an indicator into a strategy and read the tester.`

**[DOC]** A API REST tem endpoints de dados para `Candles`, `Open Interest`, `Funding Rate`, `Liquidations`, `Volume Profile`, `TPO / Market Profile`, `Orderbook Heatmap`, `Liquidation Heatmap` (ADV), `TP/SL Heatmap` (ADV), `Bitcoin Dominance` (ADV), `Implied Volatility` (ADV), `Skew` (ADV), `Polymarket Analytics` (ADV) e `Metadata & Discovery`.

**[APP]** Nenhum controle de strategy tester foi encontrado no DOM do app real — permanece **não verificado** no app.

### 4.8 Personalização

**[DOC] — aparência em 3 camadas:**

1. **Modo claro/escuro** — botão sol/lua na topbar; também no menu de perfil (`Dark Theme`), no mobile (`Appearance` → `Dark`/`Light`) e no super search (digitar `dark`). **Light mode é feature de membro**: como visitante, abre o prompt de login.
2. **Tema de cores (8)** — `Volt` · `Percept` (default) · `Seoul` · `Shanghai` · `Classic` · `Sourgum` · `Carbon` · `Quartz`. Cada tema define fundo, candles, cores de volume, paleta de linhas dos indicadores e tints bid/ask do orderbook, com variante para claro e escuro. Botão de dois pontos na topbar, dropdown `Color Theme` no perfil, ou super search pelo nome.
3. **Overrides por gráfico** — cores manuais por gráfico; **trocar de tema nunca sobrescreve uma cor custom**.

**`Shuffle colors`** (documentado): cria um tema aleatório e aplica em todos os gráficos de uma vez — botão de dado no `Color Theme` do perfil; no mobile fica no topo da lista; no super search digitando `shuffle`.

**[DOC] — Workspaces (personalização estrutural):**

- Um workspace = símbolos + intervalos + grade + indicadores + desenhos + widgets. Na UI, workspaces são chamados **layouts** (botão `Layouts`).
- **Não existe botão de save**: cada mudança é gravada ~1 segundo depois, na conta, e sobrevive a reloads.
- Aba de workspace: clique troca · `Ctrl/Cmd`-clique abre em nova aba · arrastar reordena · duplo clique renomeia · `×` fecha a aba (o workspace continua salvo) · botão direito: `Pin tab` · `Duplicate` · `Close other tabs`.
- Menu `Layouts` (ou tecla `.`): busca, `Open tabs`, `Recently used`, `New layout`, `Publish current workspace`, `Open layout…`, `Explore layouts`.
- Gerenciador `My Layouts` (ou `Shift+T`): busca, visão grade/lista, estrelas, e por card: `Open` · `Rename` · `Duplicate` · `Share` · `Export` · `Delete`. Export salva JSON importável depois.
- **Limites: 10 workspaces no plano gratuito; 50 no Plus.**

**[DOC] — persistence de desenhos:** cada desenho pertence ao gráfico e ao símbolo; troca de símbolo troca os desenhos; `Show on` limita por intervalo.

**[APP] — medido:** botão `Theme` na landing com opções `Dark` / `Light`; botão `Switch to light theme` na documentação.

---

## 5. Configurações

### 5.1 Configurações medidas no app real

**[APP] — o dropdown `Layout` é o único menu de configuração aberto com sucesso, e ele contém:**

| Seção | Opção | Valor medido |
|---|---|---|
| `DIVISÕES` | contagem de gráficos | `1` `2` `3` `4` `5` `6` `8` `9` `12` `16` |
| `TRINITY` | preset | — |
| `PERSONALIZADO` | layout manual | — |
| `SINCRONIA` | `Símbolo` | `DESL.` |
| `SINCRONIA` | `Intervalo` | `DESL.` |
| `SINCRONIA` | `Cruz` | `LIG.` |
| `SINCRONIA` | `Tempo` | `DESL.` |
| `SINCRONIA` | `Escala de preço` | `DESL.` |
| `APARÊNCIA` | `Padrão` / `Limpo` | — |

**Efeitos documentados no próprio menu (texto medido):**

- `A sincronia só tem efeito quando o layout tem dois ou mais gráficos.`
- `A aparência limpa só tem efeito quando o layout tem dois ou mais gráficos.`

**[APP] — botão `Configurações` do painel `Alertas`:** abre o diálogo de configurações de alertas (controles `Redefinir` / `Fechar` presentes). O **conteúdo** do diálogo **não foi lido** — permanece **não verificado**.

### 5.2 Configurações documentadas

**[DOC] — perfil / preferências (caminhos citados na documentação):**

| Onde | O quê |
|---|---|
| Menu de perfil (desktop) | `Dark Theme` (toggle), `Color Theme` (dropdown), `Shuffle colors` (dado), `Keyboard shortcuts` |
| Menu de perfil → `Account Settings` | `Profile` (usuário e e-mail, não editáveis) e `Security` (senha, passkeys, 2FA, `Sign out` de cada dispositivo) |
| Mobile → `Appearance` | `Dark`/`Light` + lista de Color Theme |
| Super search `Ctrl/Cmd+K` | `dark`, `shuffle`, `align`, `new drawings` |
| Painéis | `Watchlist`, `Trade` (tecla `T`), `News`, `Panéis` |

### 5.3 Efeitos observados

Os **defaults** medidos no app real: `Símbolo = DESL.`, `Intervalo = DESL.`, `Cruz = LIG.`, `Tempo = DESL.`, `Escala de preço = DESL.`, `Fuso horário = UTC`, `Intervalo = 1h`, `Tema = escuro` (padrão do tema do app), `Workspace = Guest Workspace`.

**Não verificado:** o **efeito prático** de alternar cada opção — nenhuma configuração foi alterada (mudança de estado persistente no app de um terceiro).

---

## 6. Navegação, atalhos, responsividade

### 6.1 Atalhos de teclado

**[DOC] — mapa oficial:**

| Ação | Atalho |
|---|---|
| Trend Line | `Alt+T` |
| Horizontal Line | `Alt+H` |
| Vertical Line | `Alt+V` |
| Cross Line | `Alt+C` |
| Fibonacci Retracement | `Alt+F` |
| Horizontal Ray | `Alt+J` |
| Note | `Alt+N` |
| Rectangle | `Alt+Shift+R` |
| Measure | `Shift` + arrastar no gráfico |
| Apagar desenho selecionado | `Backspace` / `Delete` |
| Copiar / colar desenho | `Ctrl/Cmd+C` / `Ctrl/Cmd+V` |
| Undo / redo | `Ctrl/Cmd+Z` / `Ctrl/Cmd+Y` |
| Esconder todos os desenhos | `Ctrl/Cmd+Alt+H` |
| Mover desenho selecionado | Setas (`Shift` = 10px) |
| Super search | `Ctrl/Cmd+K` |
| Abrir biblioteca de indicadores | `/` |
| Trocar de intervalo | dígitos |
| Abrir ticket de trade | `T` |
| Abrir menu de layouts | `.` |
| Abrir gerenciador de layouts | `Shift+T` |
| Sair do modo de desenho | `Escape` / botão direito / escolher outra ferramenta |

**[DOC]** `O mapa completo de atalhos vive no menu de perfil, em Keyboard shortcuts: pesquisável, com slot primário e secundário por comando, todos reatribuíveis.`

**[APP] — medido:** o texto do rodapé mostra `Busque ou pergunte algo Ctrl+K`, confirmando o atalho de super search no app real.

### 6.2 Navegação

**[APP] — estrutura medida:**

```
Topbar:  OpenMarket | Layouts | [Guest Workspace] Nova aba | Super busca | Captura de tela | Modo visitante
Barra do gráfico:  símbolo | 1m 1h | Intervalo | Candle | Layout | Indicadores(1/3) |
                 Lista de observação | Livro de ofertas | Notícias | Alertas | Editor | Painéis
Rail esquerda:  20 ferramentas de desenho
Rodapé:  Desfazer | Refazer | Chat | Sessões de mercado | Ir para a data | Fuso horário | latência
```

**[DOC] — navegação da biblioteca:** `Indicators` na topbar (é o contador de slots), tecla `/`, ou super search.

### 6.3 Responsividade

**[DOC] — regras medidas na documentação:**

- **Celular:** o app existe para Android (Google Play) e iPhone/iPad (App Store), e também funciona no navegador do celular. No celular: `Appearance` no menu de perfil, `Align 45°` no lugar do `Shift`, grade de até **2×2** para desenho, e o globe vira o tile `Sync`.
- **Desktop:** existe app para macOS (Apple silicon e Intel) e Linux (`.deb` e `AppImage`), em **beta**. **Não há download para Windows** — no Windows usa-se o navegador.
- **Light mode** é feature de membro (bloqueia visitante).
- **Sincronização de layouts** entre site e app de celular: sim, com a mesma conta.
- **Plano gratuito: 1 dispositivo por vez.**

**[APP]** O app real foi medido em 1670×818 (DPR 1). **Não foi medida** a responsividade em viewport estreito.

### 6.4 Marketplace / comunidade

**[DOC] — `Hub`:** `Discover and manage community-built indicators and suites.`

**[DOC] — `Academy`:** `Master market mechanics and advanced trading strategies.`

**[DOC] — `OpenMarket Plus`:** `What free includes, exactly what Plus unlocks, and which limits traders hit first.`

---

## 7. Apêndice — rótulos brutos do app real

Rótulos **não visíveis** presentes no DOM do app real (capturados por `om_deep.json`), que revelam a estrutura interna:

```
Hide
Settings
Remove indicator
Mais
Operar
?
Mais ferramentas
Limpar o símbolo atual
Abrir busca completa
futures
cme
usdc
forex
hl
binance
spot
perp
stocks
usdt
commodities
bybit
crypto
mais
Todos
Ações
Futuros
Cripto
Forex
Commodities
Índices
Previsões
Economia
1 minuto
5 minutos
15 minutos
30 minutos
1 hora
4 horas
1 dia
1 semana
1 segundo
5 segundos
15 segundos
30 segundos
1 mês
3 meses
6 meses
1 ano
Biblioteca de indicadores
Redimensionar o diário
Redimensionar a lista de observação e os painéis
Adicionar ativo à lista de observação
Abrir visão avançada
Fechar lista de observação
Filtrar ativos
Em alta
Em baixa
Exibição
Exibição da lista de observação
Dados da lista de observação
Preços
Financeiro
Agrupar lista de observação
Classe de ativo
Nenhum
Ordenar lista de observação
Colunas
Preço
Variação
Variação %
Volume
Buscar nesta lista de observação
Último
% dia
Minimizar detalhes do ativo
Redimensionar detalhes do ativo
```

---

## 8. Contagens finais

| Item | Valor | Origem |
|---|---|---|
| Controles no DOM do app real (total) | **83** | app |
| Controles visíveis no app real | **44** | app |
| Itens da rail de ferramentas | **20** | app |
| Rótulos ocultos capturados no DOM | **52** | app |
| Botões no marketing `/` | **35** | marketing |
| Links no marketing `/` | **40** | marketing |
| Botões em `/docs` | **16** | docs |
| Botões em `/learn` | **25** | docs |
| Ferramentas de desenho (9 grupos) | **99** | docs |
| Maior grupo de desenho | **17 (Linhas e Setas)** | docs |
| Menor grupo de desenho | **2 (Emoji)** | docs |
| Opções de intervalo no app | **16** | app |
| Opções de divisão no menu Layout | **12** | app |
| Opções de sincronia no menu Layout | **5** | app |
| Abas do livro de ofertas | **3** | app |
| Temas de cor documentados | **8** | docs |
| Categorias da biblioteca de indicadores | **8** | docs |
| Widgets do terminal documentados | **8** | docs |
| Ferramentas de order flow documentadas | **6** | docs |
| Limite de workspaces (free / Plus) | **10 / 50** | docs |
| Limite de alertas de preço (free / Plus) | **200 / 500** | docs |
| Limite de alertas de indicador (free / Plus) | **5 / 50** | docs |
| Limite de listas de observação | **50 listas × 250 símbolos** | docs |
| Idiomas do app | **6 + 2 (EN/zh/es/hi/ja/ko/ru/tr → medidos 9 na landing)** | app/marketing |
| Séries de mercado | **16.000+** | marketing |
| Indicadores embutidos | **80+** | marketing |

---

## 9. O que não consegui ver

### 9.1 Bloqueado por modo visitante

O app estava em `Modo visitante` / `Guest Workspace`. Não foram observados o interior de:

- **Lista de observação** — o painel abre o prompt `Entre ou crie uma conta`.
- **Notícias** — mesmo prompt de login.
- **Alertas** funcionais — só o painel vazio (`Ativo 0 / Pausado 0 / Total 0`) e o botão `Entrar`.
- **Trade ticket / conta** — o app tem o botão `Operar` (oculto no DOM) mas nada foi aberto.
- **Editor `wrun`** — o botão `Editor` existe (`.tb-editor`, `aside[aria-label=Editor]`); o painel não foi aberto.
- **Persistência de workspace** — nada persiste sem sessão (confirmado pela documentação).
- **Light mode** — feature de membro; como visitante abre o login.
- **Marketplace de layouts (`Explore layouts`) e Hub de scripts comunitários.**

### 9.2 Não aberto / sem conteúdo renderizado

- **Biblioteca de indicadores do app real.** O clique em `Indicadores` abriu o **super search** (que é a busca `Ctrl+K`) em vez do diálogo da biblioteca. A lista de indicadores do app real permanece **não verificada** — a lista da seção 2.7 vem da **documentação oficial**.
- **Menu do seletor de tipo de gráfico** (`Candle`): a lista de tipos no app real não foi lida.
- **Diálogo de configurações de alertas** — só os botões `Redefinir` / `Fechar` foram vistos.
- **Diálogo de ajustamento de cada ferramenta de desenho** (no app real).
- **Menu `More filters`** da busca de mercados.
- **`Painéis` (menu de widgets)** — não aberto.
- **`Sessões de mercado`** e **`Ir para a data`** — não abertos.
- **Fuso horário** — o seletor mostra `UTC`; a lista de fusos não foi aberta.

### 9.3 Não explorado

- **Crosshair** — nenhum rótulo encontrado no app nem na documentação consultada.
- **Screener** — nenhum controle no app real; a doc só confirma a categoria `Screener & watchlist` (3 artigos) e o `Academy`.
- **Strategy tester** — só citado no doc do `wrun` (`Strategies`); nenhum controle no app real.
- **Backend da API** — só a documentação e o exemplo `curl api.kiyotaka.ai/v1/points?type=candles` foram lidos. **Nenhuma chamada autenticada foi feita** (exige API key).
- **Responsividade em viewport estreito** — não medida no app real.
- **App desktop (macOS/Linux)** e **app de celular** — não instalados nem medidos.
- **`llms.txt` completo** — foram lidos os 88 KB do índice; o texto de cada guia `.md` foi lido para 15 guias, não para todos.

### 9.4 Ruído observado

- As páginas `/docs/chart` e `/docs/drawings-tools` retornaram **HTTP 500** (`Failed to fetch dynamically imported module: https://openmarket.xyz/_nuxt/DT-FPF_W.js`) — falha de build do Nuxt no servidor, não do cliente. O conteúdo equivalente está em `/learn/charting` e `/learn/charting/drawing-tools.md`, que funcionaram.
- `/docs/indicators` retornou `Page not found` com o menu lateral da API renderizado — a rota de indicadores do **chart** não existe em `/docs` (o equivalente é `/learn/indicators`).

---

## 10. Proveniência dos dados

| Fonte | Uso |
|---|---|
| `https://openmarket.xyz/chart/` (aba real, CDP 9222) | inventário do app: 83 controles, rail de 20 tools, menus, painéis |
| `dump_om_chart.json` | dump de 83 controles com posição/classe |
| `om_deep.json` / `om_deep2.json` | mapa de aria-labels, embeds, containers, tabelas |
| `om_tools.json` / `om_tools2.json` | 20 tools com `data-ghost-id` e ícone SVG |
| `om_lib6.json` | conteúdo do super search (seções, itens, ações) |
| `om_p1.json`, `om_watchlist.json`, `om_news.json`, `om_alerts2.json` | painéis laterais |
| `su_om3_*.json` | páginas de marketing e `/docs` |
| `su_om4_*.json` | `/learn`, `/learn/charting`, `/learn/drawings-tools` |
| `om_llms.txt` (88.589 bytes) | índice machine-readable das 40+ guias |
| `omdocs/*.md` (15 guias) | charting, drawing-tools, themes, workspaces, indicators, alerts, terminal, watchlist, order-book, order-flow, footprint, tpo, heatmap, cvd, svp |
| `docs/capturas/ref_openmarket.png` | evidência visual (1600×900) |
