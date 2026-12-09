# 16 — Levantamento funcional (ETAPA A)

> Método: navegação real nas páginas públicas + extração do DOM (09/12/2026).
> Nenhum item abaixo foi deduzido de memória: cada linha tem origem medida.
> Onde não houve medição, está escrito **não verificado**.

## 1. TradingView (tradingview.com/chart)

### 1.1 Configurações — medido no diálogo (7 abas)

| Aba | Campos encontrados |
|---|---|
| Symbol | Color bars based on previous close · Body · Borders · Wick · Adjust data for dividends · Precision · Timezone · Template |
| Status line | Logo · Title · Name · Chart values · Bar change values · Volume · Last day change values · Buy/sell buttons · (Indicators) Titles · Inputs · Values · Background |
| Scales and lines | Currency and Unit · Visible on mouse over · Scale modes (A e L) · Lock price to bar ratio · Scales placement · Auto · No overlapping labels · Plus button · Countdown to bar close · Symbol · Value, line · Value according to scale · Indicators and financials · Pre/post/night market · High and low |
| Canvas | Background (Solid) · Vertical grid lines · Horizontal grid lines · Cursor lines · Watermark · Replay mode · Text size · Navigation/Pane buttons · Margins Top % e Bottom % · Right bars |
| Trading | Buy/sell buttons · One-click trading · Execution sound · Alarm clock · Positions and orders · Reverse position button |
| Alerts | Alert lines · Only active alerts · Alert volume · Automatically hide toasts |
| Events | Eventos corporativos no gráfico (dividendos/splits) |

### 1.2 Barra de ferramentas — medido

- Ações presentes no cabeçalho do gráfico: **Indicators, metrics, and strategies** (`open-indicators-dialog`), **Favorite indicators**, **Create alert**, **Bar replay**, **Settings** (`header-toolbar-properties`).
- Ícones de desenho: `drawginmode` (modo desenho), `removeAllDrawingTools` (apagar tudo), além de *Magnet mode*, *Keep drawing*, *Lock drawings*, *Hide all drawings*, *Hide indicator legend*.
- **Catálogo completo de ferramentas de desenho: não verificado nesta rodada** (a barra lateral não expôs os itens ao extrator).
- **Catálogo de indicadores: não verificado** (a lista do diálogo não foi extraída).

## 2. ProRealTime Web (prorealtime.com/en/web) — medido

| Recurso | Texto medido |
|---|---|
| Trading from charts | "Place, manage and monitor your orders directly from charts" |
| Money management | "Automatic quantity based on your risk tolerance, multiple targets and stops, daily loss limit" |
| Scalping order book | "An interface designed for speed" |
| Decision support | "100+ technical indicators, charting tools, price comparisons, create your own indices & spreads" |
| Historical data | "Several years of intraday historical data. Time frames in ticks, seconds, minutes, hours, days" |
| Automatic trend lines | "Trend, support and resistance lines can be drawn automatically" |
| Alertas | "one or multiple conditions, one or multiple time frames… in the platform, via email or on your phone" |
| Ordens em alertas | "Attach your entry or exit orders to alerts" |
| Options | "strikes… bid/ask, open interest, volatility and greeks" |
| Backtesting | "Test and optimize your trading strategies" |
| Screener | "Scan entire markets in real time with ProScreener" |
| Multi-chart | "Display up to 20 simultaneous charts" |

## 3. Vela / LuxAlgo (luxalgo.com) — medido

| Recurso | Texto medido |
|---|---|
| Charting | "every chart type and up to 16 charts in one tab", sincronizados por mercado e timeframe |
| Desenho | "drawing tools in 7 groups" |
| Order flow | "Footprints, volume profiles, TPO, delta and the order book, built from every executed trade" |
| Indicadores | "800+ advanced tools… one search away" |
| Scripts | "Run Pine Script® on Vela" (PineTS) |
| IA | "Quant, our coding agent… writes and repairs indicator and strategy code" |
| Backtest | "from indicator to backtest" |
| Paper | "A $100,000 paper account, free" |
| Alertas | "Price Alerts and Custom Alerts" |
| Corretora | "Connect your broker, trade from the chart" |
| Conteúdo | páginas de mercado: movers, earnings, insider flow, forex, commodities, congress trades, calendário macro |

## 4. OpenMarket (openmarket.xyz) — medido

| Recurso | Texto medido |
|---|---|
| Mercados | "Stocks, crypto, futures, options, forex and prediction markets on one live canvas" |
| Cripto | "perpetuals and spot pairs across 29 venues" |
| Order flow | "Order-book heatmaps, footprints, CVD and liquidation maps" |
| Multi-chart | "Sixteen charts in one view: funding, open interest or CVD" |
| Alertas | "to Telegram, Discord, email or a webhook" |
| Linguagem própria | `wrun`, compilada para WebAssembly, roda no navegador ou na nuvem |
| IA | "Describe an indicator and Kata writes it"; integração com Claude/ChatGPT/Cursor/Codex |
| Dados | funding, open interest, agressão por exchange, níveis do book |

## 5. ThunderChart (thunderchart.com) — medido

| Recurso | Texto medido |
|---|---|
| Indicadores | "Quantos indicadores quiser, no mesmo gráfico" (sem contador) |
| Alertas | "Maior que, menor que ou cruzando um preço… quantos precisar" |
| Mercados | "Ações e índices globais… Apple, NVIDIA, S&P 500, Nasdaq 100" |
| Replay | "O replay esconde o futuro… avance candle a candle, volte quando quiser" |
| Teste | "24h com tudo liberado, sem cartão" |

## 6. Funcionalidades ausentes na referência medida

- Calendário econômico: **citado** pela Vela/LuxAlgo (páginas de mercado), **não observado** em uso.
- Dados fundamentalistas completos (balanços): **não medido** em nenhuma das cinco.
- Integração com corretora: **citada** por Vela, ProRealTime e OpenMarket; **não testada** (exige conta).

> Regra do prompt aplicada: recurso citado em marketing e não observado em uso entra como
> **NÃO VERIFICADO**, nunca como requisito cumprido.
