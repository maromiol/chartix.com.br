# 15 — Referências de mercado e paridade

> Documento de **levantamento medido**, não de intenção. Cada linha traz a origem da informação:
> `medido` = extraído do site/painel ou do código nesta máquina; `a medir` = ainda não foi
> levantado e **não deve ser tratado como requisito**.
>
> Data da medição: 09/12/2026.

## 1. Sites analisados e status do levantamento

| Referência | URL | O que foi medido | Status |
|---|---|---|---|
| TradingView | tradingview.com/chart | Diálogo **Configurações** completo: 7 abas e campos (seção 2) | medido |
| Thunderchart | thunderchart.com | Existe plano por assinatura; páginas `/signup`, `/login` e documentos `#doc-reembolso`, `#doc-privacidade`, `#doc-risco`, `#duvidas` | medido (estrutura) |
| Vela (LuxAlgo) | vela.luxalgo.com/chart | Aplicação de gráfico com URL por layout (`/chart/<id>`) | parcial — funcionalidades **a medir** |
| ProRealTime | prorealtime.com/en/web | Terminal web com conta e dados próprios | parcial — funcionalidades **a medir** |
| OpenMarket | openmarket.xyz/chart | Gráfico com URL por layout (`/chart/<id>`) | parcial — funcionalidades **a medir** |

> Pendência declarada: LuxAlgo, ProRealTime e OpenMarket foram usados como **referência visual**;
> o inventário de funcionalidades deles **não** foi extraído campo a campo. Não inventar requisitos
> a partir deles até haver medição.

## 2. TradingView — inventário do diálogo de Configurações (medido)

Abas encontradas: **Symbol · Status line · Scales and lines · Canvas · Trading · Alerts · Events**.

| Aba | Grupos e campos (texto original do diálogo) |
|---|---|
| Symbol | **Candles**: Color bars based on previous close · Body · Borders · Wick. **Data modification**: Adjust data for dividends. Precision · Timezone · Template |
| Status line | **Instrument**: Logo · Title · Name · Chart values · Bar change values · Volume · Last day change values · Buy/sell buttons. **Indicators**: Titles · Inputs · Values · Background |
| Scales and lines | **Price scale**: Currency and Unit · Visible on mouse over · Scale modes (A and L) · Lock price to bar ratio · Scales placement · Auto. **Price labels & lines**: No overlapping labels · Plus button · Countdown to bar close · Symbol · Value, line · Value according to scale · Indicators and financials · Pre/post/night market · High and low |
| Canvas | **Chart basic styles**: Background (Solid) · Vertical grid lines · Horizontal grid lines · Cursor lines · Watermark · Replay mode. **Scales**: Text size. **Buttons**: Navigation · Pane. **Margins**: Top % · Bottom % · Right bars |
| Trading | Buy/sell buttons · One-click trading · Execution sound · Alarm clock · Notifications · Positions and orders · Reverse position button |
| Alerts | Alert lines · Only active alerts · Alert volume · Automatically hide toasts |
| Events | Eventos corporativos (dividendos, splits) no gráfico |

## 3. O que o Chartix já tem (medido no código)

Arquivos: `src/scripts/engine.ts` (643 linhas), `src/scripts/draw.ts` (541), `src/scripts/motor.ts` (448).

### Gráfico
- Candles desenhados em canvas próprio; **corpo, borda e pavio** ligáveis; cor por vela anterior.
- **Volume** com opção de exibir/ocultar; **EMA** com período configurável (2 séries); **RSI** com período configurável e painel próprio.
- **Crosshair**, faixa de preço, zoom/pan/toque, `ResizeObserver`.
- **Escala logarítmica**, precisão (2/4/6), margens topo/base, **grade horizontal e vertical**, cor de fundo, **marca d'água**.

### Desenho — 19 ferramentas
`trend · ray · hray · hline · vline · cross · channel · pitchfork · triangle · rect · ellipse · fib · fibext · arrow · text · measure · pos · brush` (+ `none`).
Estilo por desenho: **cor, espessura (1–4), traço (sólido/tracejado/pontilhado), opacidade**; aplicação em “novos desenhos” ou no “selecionado”; ímã no preço.

### Análise
- **Replay por data** (calendário + hora), play/pausa, passo, velocidade 1×/2×/4×.
- **Backtest** parametrizado: EMA rápida/lenta, capital inicial, custo % por lado, slippage %; resultados de operações, acertos, capital final, retorno, drawdown máximo e profit factor.

### Produto
- Publicação estática (Astro + GitHub + Cloudflare Pages), **sem servidor**.
- **Login por senha** com cookie assinado; conteúdo protegido (401 sem sessão).
- **Banco D1**: desenhos por ativo/timeframe e configurações do usuário (`config:grafico`), com `localStorage` de reserva.
- Cabeçalhos de segurança em `public/_headers` (CSP, HSTS, nosniff, frame-ancestors).

## 4. Paridade com o TradingView (situação por recurso)

| Recurso do TV | Chartix | Observação |
|---|---|---|
| Cores de alta/baixa, corpo, borda, pavio | tem | medido no painel e no código |
| Cor pela vela anterior | tem | idem |
| Grade H/V, crosshair, watermark | tem | idem |
| Escala logarítmica, precisão, margens | tem | idem |
| Preço/legenda com valores | parcial | eixo de preço sim; legenda OHLC na tela ainda não |
| Timezone / sessões de mercado | ausente | dados vem em UTC da exchange |
| Replay com calendário | tem | abre em data escolhida, play/passo/velocidade |
| Ferramentas de desenho | parcial | 19 de ~35 do TV; faltam Gann, Elliott, XABCD, padrões |
| Estilo por desenho | tem | cor/espessura/traço/opacidade |
| Templates de layout | ausente | salvar/carregar conjunto de configurações |
| Indicadores | parcial | EMA e RSI; TV tem catálogo aberto |
| Backtest | parcial | EMA cross com custos; TV tem estratégia/“Strategy Tester” completo |
| Alertas | ausente | prioridade alta (cabe no D1) |
| Eventos corporativos (dividendos/splits) | ausente | depende de fonte com CORS |
| Trading (ordens) | fora de escopo | sem corretora conectada |
| Multi-chart / múltiplos layouts | ausente | — |

## 5. Backlog priorizado (o que falta, em ordem de valor)

1. **Alertas de preço** (linha + condição + aviso) — persistem no D1.
2. **Templates de configuração** (salvar/carregar layout por usuário).
3. **Legenda OHLC** no topo do gráfico, com valores da vela sob o cursor.
4. **Ferramentas restantes**: Gann, Elliott, XABCD, padrões harmônicos, perfil de volume.
5. **Indicadores**: MACD, Bollinger, Stochastic, ATR, VWAP.
6. **Inventário medido de LuxAlgo / ProRealTime / OpenMarket** — antes de copiar qualquer recurso deles.
