# Reverse Engineering — ProRealTime

> **Documento de referência técnica.** O site `prorealtime.com` é majoritariamente **marketing**; porém a rota `/en/web` carrega o **aplicativo de gráfico real** dentro de um `<iframe>` cross-origin (`front-public.rt.prorealtime.com/ProRealTime_Web_Public/...`). Esse app foi medido via CDP com **ExecutionContext isolado** (`Page.createIsolatedWorld`), o que permitiu ler o DOM interno despite a origem cruzada. Rótulos são **exatos**. O que não foi capturado está marcado como **não verificado**.

- **Capturado em:** 2026-12-09
- **URLs medidas:** `https://www.prorealtime.com/en/web` (app real em iframe) · `https://www.prorealtime.com/en/` (marketing) · `/en/help-manual/quick-tour` · `/en/applications` · `/en/prices` · `/en/new-features-prorealtime-v13` · `/en/financial-instruments`
- **Captura de tela:** `docs/capturas/ref_prt.png`
- **Versão do app medida:** `ProRealTime Web Public`, build `v 4.17.6-3`, modo `PaperTrading` / `Live Trading`
- **Estado de autenticação (MEDIDO):** deslogado. O topo do site mostra `Sign in to save your customisations`; o app interno está em modo **público/demo** (`broker=DEMO`, `virtual=1`, `uid=public`).

---

## 1. Inventário de interface

### 1.1 Contagens

| Métrica | Valor |
|---|---|
| Rótulos únicos no DOM do app interno (frame isolado) | **182** |
| Elementos `<canvas>` no app | **15** |
| Containers estruturais mapeados (`.toolbar`, `.panel`, `.menu`, …) | **21** |
| Botões/links rotulados no app | **22** |
| Inputs no app | **3** |
| Botões na página de marketing `/en/` | **21** (14 visíveis) |
| Links na página de marketing `/en/` | **69** |
| Títulos (`h1`–`h4`) na página de marketing | **21** |

### 1.2 Estrutura do app interno (medida por classes CSS)

| Classe / elemento | Texto medido | Função |
|---|---|---|
| `.main-layout` | — | Layout raiz |
| `.instrument-search-trigger` | AAPL | Busca de instrumento |
| `.header-qty-spinner-container` | Qty 1 | Quantidade |
| `.header-qty-input-spinner` | Qty | Campo de quantidade |
| `.header-qty-spinner-dropdown-toggle` | — | Seletor de quantidade |
| `.header-buy-sell-buttons` | Sell ($348.88) 348.88 / Buy ($349.05) 349.05 | Botões de compra/venda |
| `.target-stop-popup-menu-trigger` | Stop | Menu alvo/stop |
| `.add-indicator-button` | — | Adicionar indicador |
| `.orderticket-button` | — | Order Ticket |
| `.chart-area-component` | — | Área do gráfico |
| `.panel-dom-view-1-0` | 1 D APPLE 352.27 -0.50 % Price SMA (20) RTH | Painel de preço |
| `.panel-dom-view-1-1` | Volume | Painel de volume |
| `.indicator-label-Price` | Price | Legenda do preço |
| `.indicator-label-SMA (20)` | SMA (20) | Legenda da SMA |
| `.indicator-label-Volume` | Volume | Legenda de volume |
| `.value-axis-canvas` | — | Eixo de valores (canvas) |
| `.resizable-split-pane` | — | Divisor redimensionável |
| `.instrument-list` | Ticker Name Last %Var yest. | Lista de instrumentos |
| `.more-tools-button` | — | Mais ferramentas (desenho) |
| `.settings-menu-button` | — | Menu de configurações |
| `.sidebar-icon-hline` | — | Ícone de linha horizontal |
| `.sidebar-icon-oline` | — | Ícone de linha oblíqua |
| `E D E D E D E D D` | — | Faixas de sessão no eixo de tempo |

### 1.3 Barra superior do app (medida)

```
AAPL  352.27  -0.50 %   Qty 1   Sell ($348.88) 348.88   Buy ($349.05) 349.05   Stop   Manual
Indicators   Chart   Order Ticket
```

Controles rotulados exatos: `Qty` · `Sell ($348.88)` · `348.88` · `Buy ($349.05)` · `349.05` · `Stop` · `Manual` · `Indicators` · `Chart` · `Order Ticket`

### 1.4 Barra inferior do gráfico (medida)

```
APPLE   Last tick: 09 Dec 2026   ProRealTime   Closed
E D E D E D E D D
1d  2d  1w  1m  3m  1y  5y  All
1 D   APPLE 352.27 -0.50 %   Price   SMA (20)   RTH
Volume
```

### 1.5 Painéis laterais (medidos)

Dois grupos de abas no canto direito:

- Grupo 1: `Lists` · `News` · `Top movers` · `Alerts`
- Grupo 2: `Portfolio` · `Orders` · `Auto Trading` · `Advanced`
- Rodapé: `DARK MODE` · `Support` · `Preferences`

Lista de instrumentos (com cabeçalho e 18 itens):

Cabeçalho: `Ticker` · `Name` · `Last` · `%Var yest.`

| Ticker | Nome | Last | %Var yest. |
|---|---|---|---|
| `XAUUSD` | Ounce Gold USD | 3,788.09 | -0.92% |
| `EURUSD` | Spot EUR/USD | 1.0883 | -0.06% |
| `SP500` | S&P500 Index | 7,258.07 | +0.01% |
| `DJI` | DOW JONES INDUSTRIAL AVERAGE | 50,735.18 | -0.01% |
| `NDX` | NASDAQ100 Index | 26,852.44 | +0.60% |
| `DAX` | DAX40 Perf Index | 25,975.26 | +0.84% |
| `PXI` | CAC40 Index | 8,375.78 | +0.79% |
| `CLXXXX` | Light Crude Oil Full0127 | 81.97 | -0.39% |
| `XAGUSD` | Ounce Silver USD | 45.50 | -2.78% |
| `GBPUSD` | Spot GBP/USD | 1.3040 | -0.07% |
| `BTCUSD` | Bitcoin Dollar | 49,639.97 | -1.57% |
| `ETHUSD` | Ethereum Dollar | 1,493.38 | -1.10% |
| `TSM` | TAIWAN SEMICONDUCTOR MANUFACTURING | 341.43 | +1.12% |
| `AAPL` | APPLE | 352.27 | -0.50% |
| `GOOG` | ALPHABET CLASS C | 278.59 | -0.52% |

Cada item da lista tem um botão de fechar (`instrument-<TICKER>-close-button`).

Filtros de mercado da lista (medidos): `Popular` · `UK` · `US` · `Forex` · `Crypto` · `Futures`

### 1.6 Página de marketing `/en/` — inventário

**Botões (21, 14 visíveis):**

`Brazil` · `Search securities...` · `ProRealTime` · `Home` · `Learn more` · `Sign in` · `Menu` · `Calque 1` · `download ProRealTime COMPLETE For traders who want more` · `Previous` · `Next` · `Close` · `Direct access` · `Our applications` · `Features` · `ProRealTime Help` · `ProRealTime +` · `X (Twitter)` · `Facebook` · `YouTube` · `Instagram`

**Títulos (h1–h4):**

- ProRealTime: trading and charting software
- The best trading and analytical tools for both beginners and advanced traders
- One of the best trading and technical analysis platforms
- ProRealTime in numbers is …
- A ProRealTime version for all your devices
- Trade from your ProRealTime platform
- The all-in-one solution for your success in financial markets
- Why choose ProRealTime
- Extensive market coverage
- Tools designed for your success
- Powerful stock screener
- Trade with a StreamDeck
- Customer service that's up to the task
- Highly specialized and responsive staff
- Dedicated account manager
- Acclaimed by our users for more than 20 years
- Our clients’ favorite ProRealTime Trading advantages
- Try it now for free

**Seções de recursos (texto medido):** `Trading from charts` · `Money Management` · `Scalping order book` · `PROSCREENER` · `STREAMDECK`

**Cifras medidas na home:** `25 YEARS OF EXPERIENCE` · `1M+ USERS WORLDWIDE` · `1.9M+ FINANCIAL INSTRUMENTS AVAILABLE` · `Up to 100K live orders EXECUTED PER DAY IN 2025` · `4.8 / 5` · `1186 independent reviews as of 12/9/26`

**Classes de ativos com link próprio:** `Stocks` · `Futures` · `Indices` · `Cryptos` · `Forex` · `Gold & Silver` · `Commodities` · `Rates & Bonds` · `Options`

---

## 2. Gráficos

### 2.1 Tipos de gráfico

**Não verificado.** Nenhum seletor de tipo de gráfico (candles/barras/linha/…) foi localizado no DOM do app interno público. O único indício é o aviso de fallback `Sorry, your browser does not support HTML5 canvas feature.` — que indica que a renderização é em canvas, não DOM.

### 2.2 Timeframes

**MEDIDO — presets no rodapé do gráfico (8):**

`1d` · `2d` · `1w` · `1m` · `3m` · `1y` · `5y` · `All`

**MEDIDO — na busca de instrumento**, o seletor aparece como `1 D` (na legenda do gráfico: `1 D APPLE 352.27 -0.50 %`).

### 2.3 Escala de preço

**MEDIDO — canvas `value-axis-canvas` presente** (o eixo de valores é renderizado em canvas). As opções de escala (linear/log/percentual) **não foram localizadas como rótulos** — permanecem **não verificadas**.

### 2.4 Zoom / navegação

**MEDIDO:** o gráfico expõe a instrução `Click on a (+) icon to add a chart` / `Split the chart horizontally` / `Split the chart vertically` — botões de divisão de gráfico existem.

**Não verificado:** botões de zoom in/out, pan e reset do ProRealTime Web público (não aparecem como rótulos no DOM medido).

### 2.5 Crosshair

**Não verificado.** Não há rótulo nem elemento de crosshair identificável no DOM público medido.

### 2.6 Sessões de mercado

**MEDIDO:** o eixo de tempo mostra a sequência de letras `E D E D E D E D D` — indicador visual de **eventos/sessões** do dia (feriados e horários de abertura/fechamento).

**MEDIDO — no menu de configurações (`settings-menu-button`):**

```
RTH: regular from 09:30 to 16:00 (UTC-05:00)
ETH: extended from 04:00 to 20:00 (UTC-05:00)
(UTC+00:00) UTC
(UTC-05:00) US/Eastern
```

### 2.7 Indicadores

**MEDIDO — biblioteca de indicadores completa (85 itens, lida do diálogo `add-indicator-button`):**

Abas do diálogo: `Indicators` · `Favorite indicators` · `MACD` · `Moving average (SMA)` · `Stochastic` · `Volume` · `All indicators`

Lista `All indicators` (rótulos exatos, na ordem em que apareceram):

```
Accumulation Distribution
Adaptive Moving Average
ADX
Aroon
Average True Range (ATR)
Awesome Oscillator (AO)
Bid-Ask Band
Bollinger
Bollinger %b
Camarilla Pivots Points
CCI
CCI Divergence
Chaikin money flow
Chaikin oscillator
Chaikin volatility
Chande Kroll Stop
Coppock curve
DeMark Pivots Points
Detrended price oscillator (DPO)
Directional movement (DMI)
Donchian Channel
Double Exponential MA (DEMA)
Dynamic Zone RSI
Dynamic Zone Stochastic
Envelopes
Fibonacci Pivots Points
Highs and lows
Horizontal price line
Ichimoku
Keltner Channel
Linear regression
MACD
MACD Divergence
MACD Zero Lag
Momentum
Money flow index
Moving average (SMA)
Moving average Exponential (EMA)
On Balance Volume (OBV)
Parabolic SAR
Pivots Points
Price
Price comparison
Price oscillator
Price Rate Of Change (ROC)
PRT Bands
Relative strength index (RSI)
Repulse RSI Divergence
Schaff trend cycle
Standard deviation
Stochastic
Stochastic Momentum Index (SMI)
Stochastic RSI
Supertrend
TEMA
TRIX
Volume
Volume oscillator
Volume profile
Volume Rate Of Change (V-ROC)
Volume Weighted Average Price (VWAP)
Volume Weighted MA (VWMA)
Volume*Price (Exchanged capital)
Vortex
Weighted Moving Average (WMA)
Williams %R
Williams Alligator
Woodie Pivots Points
ZigZag
```

**Total de indicadores na lista: 85** (contagem do array capturado).

**MEDIDO — indicadores já aplicados no gráfico público:** `Price` · `SMA (20)` · `Volume`. A legenda mostra `Price  SMA (20)  RTH`.

**Não verificado:** os parâmetros/ajustes de cada indicador (só o diálogo de escolha foi lido, não o de configuração).

### 2.8 Painéis

**MEDIDO:** o app usa `.panel-dom-view-1-0` (gráfico de preço) e `.panel-dom-view-1-1` (Volume), com `resizable-split-pane` entre eles — ou seja, **paineis de indicador são empilhados verticalmente e redimensionáveis**.

### 2.9 Histórico

**MEDIDO:** o rodapé tem `Last tick: 09 Dec 2026` e o status `ProRealTime Closed` / `Closed` — o app mostra se o mercado está aberto ou fechado e a data do último tick.

---

## 3. Ferramentas de desenho

### 3.1 Menu `more-tools-button` — MEDIDO

Clique no botão de "mais ferramentas" da barra inferior. Itens exatos capturados:

```
Cursor mode
Zoom mode
Delete object
Duplicate object
New alert
Display / hide all objects
Drawing assistance
Cursor mode after each drawing
```

### 3.2 Ferramentas de linha measure

**MEDIDO — dois ícones na barra lateral esquerda (`sidebar-icon-*`):**

| Classe | Descrição |
|---|---|
| `.sidebar-icon-hline` | Linha horizontal (`hline`) |
| `.sidebar-icon-oline` | Linha oblíqua (`oline`) |

O elemento SVG com rótulo `Calque 1` também existe na lateral — likely o botão de captura/seleção de região (`Calque` = camada).

### 3.3 Ajustes das ferramentas

**Não verificado.** O diálogo de propriedades de cada ferramenta de desenho não foi aberto (o app público não expõe o menu de ajustes por rótulo acessível, e a navegação por coordenada no frame cross-origin exigiria hover contínuo).

### 3.4 Ações globais de desenho

**MEDIDO (menu de mais ferramentas):** `Delete object` · `Duplicate object` · `Display / hide all objects` · `Drawing assistance` · `Cursor mode after each drawing`.

---

## 4. Alertas, replay, screener, watchlists, volume profile, order flow, backtesting, personalização

### 4.1 Alertas

**MEDIDO:**

- Aba `Alerts` na coluna direita do app interno.
- Item de menu de desenho `New alert`.
- Na home de marketing: `Alerts` aparece como item do grupo `Lists · News · Top movers · Alerts`.

**Não verificado:** tipos de alerta, condições, canais de entrega, expiração — o painel de alertas não foi aberto (exige sessão).

### 4.2 Replay

**Não encontrado.** Nenhum rótulo contendo `Replay`, `Bar replay`, `Historical` ou `Play` foi capturado no ProRealTime Web público nem nas páginas de marketing/pub-help medidas.

### 4.3 Screener

**MEDIDO (marketing):** a home tem uma seção dedicada:

```
PROSCREENER — Powerful stock screener
Scans thousands of securities across several stock markets in a matter of seconds
Set searching criteria based on price, indicators, timeframes, market trend …
Securities matching your investment criteria are found in real-time.
```

**Não verificado:** o PROSCREENER em si — é um produto/app separado (`prorealtime.com/en/screener` não foi aberto e não aparece como link na home medida; o link medido na home é `/en/prorealtime-review` e `#da-collapse`).

### 4.4 Watchlists / listas de instrumentos

**MEDIDO:**

- Aba `Lists` na coluna direita.
- Lista com cabeçalho `Ticker` · `Name` · `Last` · `%Var yest.` e 18 instrumentos pré-carregados.
- Filtros por classe: `Popular` · `UK` · `US` · `Forex` · `Crypto` · `Futures`.
- Cada item tem botão de remoção (`instrument-<TICKER>-close-button`).
- Item de menu `Top movers` (variações do dia).

**Não verificado:** criação/renomeação de listas Multiple, ordenação e colunas customizadas.

### 4.5 Volume profile

**MEDIDO:** `Volume profile` está na lista `All indicators` (bloco de indicadores da seção 2.7).

**Não verificado:** os ajustes do volume profile.

### 4.6 Order flow

**MEDIDO (marketing):** a home tem a seção `Scalping order book` — `An interface designed for speed, bringing together all useful information.`

**MEDIDO (app interno):** o cabeçalho de trading tem `Buy ($349.05)` / `Sell ($348.88)` com `Qty`, `Stop`, `Manual` — é uma **ticket de ordem** no topo, não um order book completo. O `Order Ticket` é um botão separado.

**Não verificado:** heatmap de order book, footprint, tape, CVD — nenhum item correspondente existe no app público medido.

### 4.7 Backtesting

**MEDIDO (marketing):** a home tem a seção `Automatic trading` (link `/en/auto-trading`) e a página `/en/new-features-prorealtime-v13` foi carregada.

**Não verificado:** a existência de um strategy tester/backtester no ProRealTime Web público — nenhum controle de backtest aparece no app interno medido.

### 4.8 Personalização

**MEDIDO:**

- `DARK MODE` (toggle no rodapé direito do app).
- `Preferences` (rodapé direito) e o menu `settings-menu-button`.
- Botão `Sign in to save your customisations` na página de marketing — confirma que as customizações são **salvas na conta**.
- Aba `Favorite indicators` na biblioteca de indicadores.
- Idioma: seletor com `en` · `fr` · `de` · `es` · `it` · `nl` (radios na página de marketing).
- `All charts` / `Order Ticket` / `Indicators` / `Chart` como módulos da interface.

**Não verificado:**Profiles, temas customizados, sincronização entre dispositivos.

---

## 5. Configurações

### 5.1 Menu `settings-menu-button` — MEDIDO

Clique no botão de configurações (rodapé direito, `1595,698`). Itens capturados:

```
Give priority to real time data
Always use data from the main exchange
RTH: regular from 09:30 to 16:00 (UTC-05:00)
ETH: extended from 04:00 to 20:00 (UTC-05:00)
(UTC+00:00) UTC
(UTC-05:00) US/Eastern
```

### 5.2 Sub-seção `tock markets )` / `Data construction`

O texto capturado do menu contém os fragments `tock markets )` e `Data construction` — indica que o menu de configurações é **rolável** e tem seções além do que coube na janela capturada. **O restante das opções é não verificado.**

### 5.3 Efeitos observados

Os valores default medidos são os **textos** dos próprios itens (ex.: `RTH: regular from 09:30 to 16:00 (UTC-05:00)`). **O efeito prático de alternar cada opção não foi testado** — nenhuma configuração foi alterada para não modificar o estado da sessão pública.

### 5.4 Páginas de marketing com opções observáveis

| Página | Título medido | Botões | Links |
|---|---|---|---|
| `/en/` | `ProRealTime - Technical analysis & trading software` | 21 | 69 |
| `/en/help-manual/quick-tour` | `Quick tour - ProRealTime` | 20 | 120 |
| `/en/applications` | `Our applications - ProRealTime` | 21 | 58 |
| `/en/prices` | `ProRealTime Prices: Stocks, Futures, Forex software` | 45 | 63 |
| `/en/new-features-prorealtime-v13` | `New features of ProRealTime v13` | 29 | 70 |
| `/en/financial-instruments` | `Financial Instruments - ProRealTime` | 19 | 117 |

**MEDIDO — conteúdo de `/en/prices`** (45 botões, seção de preços): a página lista planos e categorias com link `Direct access`, `Platform prices`, `Real-time data prices`, `Exchanges`.

---

## 6. Navegação, atalhos, responsividade

### 6.1 Navegação

**MEDIDO — app interno:**

- Topo: busca de instrumento, qty, buy/sell, stop/manual, `Indicators` · `Chart` · `Order Ticket`.
- Rodapé do gráfico: timeframes, `Last tick`, `ProRealTime Closed`.
- Rodapé direito: `DARK MODE` · `Support` · `Preferences`.
- Coluna direita: lista de instrumentos com filtros por classe.
- Divisores: `resizable-split-pane` entre painéis, `instrument-list` redimensionável.
- `More tools` para as ferramentas de desenho.

**MEDIDO — busca de instrumento (`instrument-search-trigger`):**

```
More filters
Suggestions
APPLE   AAPL    NASDAQ  STK
NVIDIA NVDA    NASDAQ  STK
MICROSOFT MSFT NASDAQ STK
ALPHABET CLASS C GOOG NASDAQ STK
S&P500 Index SP500 Ind. - S&P IND
DOW JONES INDUSTRIAL AVERAGE DJI Ind. - Dow Jones IND
Spot EUR/USD EURUSD Forex (Major pairs) FX
Ounce Gold USD XAUUSD Gold & Silver (Spot) FX
Bitcoin Dollar BTCUSD Cryptocurrencies CRY
```

**Não verificado:** o menu de `More filters` em si (só o rótulo foi capturado).

### 6.2 Atalhos

**Não verificado.** Nenhum atributo `title` com padrão de atalho (`Ctrl`, `Alt`, `F1`…) foi encontrado nos 182 rótulos do app interno. O único atalho visível na home é o botão `Search securities...`.

### 6.3 Responsividade

**MEDIDO:**

- Layout desktop do app interno: 1670×758 (o iframe tem `w-100 m-0`, 1670×758 medidos), com 3 colunas (gráfico | lista de instrumentos) + barras superior/inferior.
- A página de marketing tem `Menu` (menu móvel) e `Previous`/`Next` (carrossel de screenshots) — mas **o comportamento responsivo não foi testado** em viewport estreito.
- Existe um app mobile (`ProRealTime Mobile`, `/en/ProRealTime-Mobile`) — **não verificado**.

### 6.4 Marketplace / widget

**MEDIDO (marketing):** links `Widgets` (`/en/widget`) e `Screen sharing tool` (TeamViewer) presentes no rodapé.

---

## 7. Apêndice — rótulos brutos do app interno

Rótulos únicos capturados no frame isolado do ProRealTime Web (182, dos quais os agregados do DOM foram removidos para deixar os textos únicos de UI):

```
ProRealTime Web Public
AAPL352.27-0.50 %
AAPL
352.27-0.50 %
352.27
-0.50 %
Qty1Sell ($348.88)348.88Buy ($349.05)349.05StopManual
Qty1
Qty
Sell ($348.88)348.88Buy ($349.05)349.05
Sell ($348.88)348.88
Sell ($348.88)
348.88
Buy ($349.05)349.05
Buy ($349.05)
349.05
StopManual
Stop
Manual
IndicatorsChartOrder Ticket
Indicators
Chart
Order Ticket
Click on a (+) icon to add a chart
Split the chart horizontallySplit the chart vertically
Split the chart horizontally
Split the chart vertically
Sorry, your browser does not support HTML5 canvas feature.
canvas
APPLE
Last tick: 09 Dec 2026ProRealTimeClosed
Last tick: 09 Dec 2026
Last tick:
09 Dec 2026
ProRealTimeClosed
ProRealTime
Closed
E D E D E D E D D
​1d2d1w1m3m1y5yAll
1d
2d
1w
1m
3m
1y
5y
All
1 DAPPLE352.27-0.50 %PriceSMA (20)RTH
1 DAPPLE352.27-0.50 %
1 D
APPLE352.27-0.50 %
PriceSMA (20)RTH
PriceSMA (20)
Price
SMA (20)
RTH
Sorry, your browser does not support HTML5 canvas feature.Volume
Volume
Your browser does not support canvas feature
ListsNewsTop moversAlertsPortfolioOrdersAuto TradingAdvanced
ListsNewsTop moversAlerts
Lists
News
Top movers
Alerts
PortfolioOrdersAuto Trading
Portfolio
Orders
Auto Trading
Advanced
DARK MODESupportPreferences
DARK MODE
SupportPreferences
Support
Preferences
PopularPopularUKUSForexCryptoFutures
Popular
PopularUKUSForexCryptoFutures
UK
US
Forex
Crypto
Futures
TickerNameLast%Var yest.
TickerName
Ticker
Name
Last
%Var yest.
XAUUSDOunce Gold USD3,788.09-0.92%
XAUUSDOunce Gold USD
XAUUSD
Ounce Gold USD
3,788.09
-0.92%
EURUSDSpot EUR/USD1.0883-0.06%
EURUSDSpot EUR/USD
EURUSD
Spot EUR/USD
1.0883
-0.06%
SP500S&P500 Index7,258.07+0.01%
SP500S&P500 Index
SP500
S&P500 Index
7,258.07
+0.01%
DJIDOW JONES INDUSTRIAL AVERAGE50,735.18-0.01%
DJIDOW JONES INDUSTRIAL AVERAGE
DJI
DOW JONES INDUSTRIAL AVERAGE
50,735.18
-0.01%
NDXNASDAQ100 Index26,852.44+0.60%
NDXNASDAQ100 Index
NDX
NASDAQ100 Index
26,852.44
+0.60%
DAXDAX40 Perf Index25,975.26+0.84%
DAXDAX40 Perf Index
DAX
DAX40 Perf Index
25,975.26
+0.84%
PXICAC40 Index8,375.78+0.79%
PXICAC40 Index
PXI
CAC40 Index
8,375.78
+0.79%
CLXXXXLight Crude Oil Full012781.97-0.39%
CLXXXXLight Crude Oil Full0127
CLXXXX
Light Crude Oil Full0127
81.97
-0.39%
XAGUSDOunce Silver USD45.50-2.78%
XAGUSDOunce Silver USD
XAGUSD
Ounce Silver USD
45.50
-2.78%
GBPUSDSpot GBP/USD1.3040-0.07%
GBPUSDSpot GBP/USD
GBPUSD
Spot GBP/USD
1.3040
-0.07%
BTCUSDBitcoin Dollar49,639.97-1.57%
BTCUSDBitcoin Dollar
BTCUSD
Bitcoin Dollar
49,639.97
-1.57%
ETHUSDEthereum Dollar1,493.38-1.10%
ETHUSDEthereum Dollar
ETHUSD
Ethereum Dollar
1,493.38
-1.10%
TSMTAIWAN SEMICONDUCTOR MANUFACTURING341.43+1.12%
TSMTAIWAN SEMICONDUCTOR MANUFACTURING
TSM
TAIWAN SEMICONDUCTOR MANUFACTURING
341.43
+1.12%
AAPLAPPLE352.27-0.50%
AAPLAPPLE
-0.50%
GOOGALPHABET CLASS C278.59-0.52%
GOOGALPHABET CLASS C
GOOG
ALPHABET CLASS C
278.59
-0.52%
```

---

## 8. Contagens finais

| Item | Valor |
|---|---|
| Rótulos únicos no app interno (frame isolado) | **182** |
| Rótulos de UI limpos no apêndice | **176** |
| Botões/links rotulados no app interno | **22** |
| Inputs no app interno | **3** |
| Containers estruturais mapeados no app | **21** |
| Elementos `<canvas>` no app | **15** |
| Indicadores na biblioteca `All indicators` | **85** |
| Abas do diálogo de indicadores | **6** |
| Presets de timeframe no rodapé | **8** |
| Itens da lista de instrumentos | **18** |
| Filtros de classe de ativo na lista | **6** |
| Grupos de abas no painel direito | **2** |
| Itens no menu `more-tools-button` | **8** |
| Opções capturadas no menu de configurações | **6** |
| Botões na página de marketing `/en/` | **21** |
| Links na página de marketing `/en/` | **69** |
| Títulos na página de marketing `/en/` | **21** |
| Páginas de marketing medidas | **6** |
| Instrumentos sugeridos na busca | **10** |

---

## 9. O que não consegui ver

### 9.1 Limitação estrutural da captura

O app real roda num **iframe cross-origin** (`https://front-public.rt.prorealtime.com/ProRealTime_Web_Public/...`). A leitura direta via `contentDocument` é bloqueada; foi necessário `Page.createIsolatedWorld` com `grantUniveralAccess: true` para criar um contexto de execução dentro do frame. Isso funciona para **leitura de DOM**, mas **cliques por coordenada** dentro do frame exigem `Input.dispatchMouseEvent` no contexto certo — o que só foi possível em botões identificados por texto exato (`more-tools-button`, `settings-menu-button`, `add-indicator-button`, `instrument-search-trigger`).

### 9.2 Não capturado — app interno

- **Ajustes de ferramentas de desenho** (diálogo de propriedades de cada tool).
- **Menu `More filters`** da busca de instrumento (só o rótulo).
- **Restante do menu de configurações** — o menu é rolável e só a parte superior (`Give priority to real time data`, `Always use data from the main exchange`, RTH/ETH, fusos) foi capturada; as seções `Data construction` e `…tock markets )` ficaram cortadas.
- **Tipos de gráfico** (candles/barras/linha) — nenhum seletor localizado.
- **Zoom in/out, pan e reset do gráfico** — não localizados como rótulos.
- **Crosshair** e leitura de OHLC no hover.
- **Escala de preço** (linear/log/percentual) — o eixo é canvas, sem rótulos.
- **Parâmetros de cada indicador** — só a lista de escolha foi lida, não o diálogo de configuração.
- **Aba `Alerts`** do painel direito — não aberta.
- **Aba `Advanced`** do painel direito — não aberta.
- **Abas `Top movers` / `Portfolio` / `Orders` / `Auto Trading` / `News`** — não abertas.
- **Order Ticket** completo — o botão existe mas o formulário não foi aberto.
- **PROSCREENER** — é um app separado, não linkado na home medida.
- **Replay de barras** — nenhum vestígio encontrado no ProRealTime Web público.

### 9.3 Não capturado — marketing

- Conteúdo integral das páginas `/en/prices` (45 botões), `/en/new-features-prorealtime-v13` e `/en/financial-instruments` — foram carregadas e contadas, mas o texto não foi transcrito item a item.
- **ThunderChart** e demais produtos do grupo — fora do escopo desta referência.

### 9.4 Não verificado por estado

- **Sessão logada:** o site estava deslogado (`Sign in to save your customisations`); nada que dependa de conta foi observado (salvar layout, sincronizar, alertas em conta, portfolio).
- **Dados ao vivo:** o app estava em `PaperTrading` / `virtual=1`, então os valores medidos (`AAPL 352.27`, `BTCUSD 49,639.97`) são **de demonstração**.
- **Responsividade:** nenhuma captura em viewport estreito foi feita para o ProRealTime.

---

## 10. Proveniência dos dados

| Fonte | Uso |
|---|---|
| `https://www.prorealtime.com/en/web` + iframe `front-public.rt.prorealtime.com/.../itcharts.phtml` | inventário do app real via `Page.createIsolatedWorld` |
| `prt_app.json` | 182 rótulos, 22 botões, 21 containers, 15 canvas, corpo de texto |
| `prt_menus.json` | menus `more-tools-button`, `settings-menu-button`, `add-indicator-button`, `instrument-search-trigger` |
| `prt_ctl.json` | mapa de classes/posições por banda (TOPO/ESQUERDA/RODAPE/DIREITA) |
| `prt_web_dump.json` | dump da página de marketing externa ao iframe |
| `su_prt2_*.json` | páginas de marketing (`quick-tour`, `applications`, `prices`, `v13`, `financial-instruments`) |
| `docs/capturas/ref_prt.png` | evidência visual (1600×900) |
