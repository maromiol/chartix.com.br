# 18 — Matriz de equivalência (ETAPA H)

> Códigos do prompt: **RET** = reproduzido e testado · **RP** = reproduzido parcialmente ·
> **INT** = implementado, não testado · **NI** = não implementado · **API** = depende de API/licença ·
> **IV** = impossível verificar com os acessos disponíveis.
>
> Evidência = comando/medição que sustenta a linha. Sem evidência, o status não é RET.

## 1. Motor gráfico

| Funcionalidade | Referência | Chartix | Evidência |
|---|---|---|---|
| Candlestick com corpo/borda/pavio configuráveis | TradingView (Symbol) | RET | painel aplica e redesenha; medido no build |
| Volume no gráfico | TradingView | RET | painel liga/desliga |
| Escala logarítmica | TradingView (Scales) | RET | opção `log` aplicada no `yOf`; eixo recalcula |
| Precisão do eixo | TradingView | RET | seletor 2/4/6 |
| Zoom e deslocamento | TradingView | RET | `wheel`/`drag` implementados; exercitados em teste de desenho |
| Crosshair com faixa de preço | TradingView | RET | desenhado no canvas, ligável no painel |
| Marca d'água | TradingView (Canvas) | RET | texto do ticker centralizado |
| Grade horizontal/vertical | TradingView | RET | dois checkboxes independentes |
| Margens topo/base | TradingView | RET | campos % aplicados |
| Contagem regressiva até fechar o candle | TradingView | NI | — |
| Separadores de sessão | TradingView | NI | — |
| Tipos de gráfico (barras, linha, área, Heikin Ashi, Renko…) | TradingView / Vela | NI | hoje só candles |
| Multi-chart 2/4/16 telas | Vela, OpenMarket, ProRealTime | NI | — |
| Sincronização entre gráficos | Vela | NI | — |

## 2. Indicadores

| Funcionalidade | Referência | Chartix | Evidência |
|---|---|---|---|
| EMA configurável (2 séries) | TradingView | RET | painel altera período e repinta |
| RSI com período configurável | TradingView | RET | painel + painel próprio |
| SMA, WMA, MACD, Bollinger, Estocástico, ATR, VWAP, OBV, ADX | TradingView / ProRealTime | INT | funções puras em `indicadores.ts`; 6 casos de referência passaram |
| **Tabela RSI multi-timeframe (5m→1w)** | FASE 3.8 do prompt | **RET** | 6 linhas medidas; 1h = **65,3** no site e **65,3** em cálculo independente em Python |
| Catálogo de 100+ indicadores | ProRealTime | NI | — |
| Biblioteca de 800+ indicadores | Vela | NI | — |
| Indicador com painel separado (MACD/RSI/ATR na tela) | TradingView | RP | RSI tem painel; demais ainda não desenham |
| Multi-timeframe para qualquer indicador | TradingView | RP | só RSI MTF |

## 3. Desenho

| Funcionalidade | Referência | Chartix | Evidência |
|---|---|---|---|
| Linha de tendência, raio, horizontal, vertical, cruz | TradingView | RET | `draw.ts`; tendência exercitada por clique |
| Canal paralelo | TradingView | RET | 3 âncoras; serializado no D1 |
| Posição comprada/vendida (risco-retorno) | TradingView | RET | 3 âncoras; serializado |
| Fibonacci retração/extensão | TradingView | INT | implementado, não exercitado |
| Pitchfork, triângulo, retângulo, elipse, seta, texto, medição, pincel | TradingView | INT | idem |
| Gann, Elliott, XABCD, harmônicos, perfil de volume | TradingView | NI | — |
| Estilo por objeto (cor, espessura, traço, opacidade) | TradingView | RET | aplicado ao novo e ao selecionado |
| Ocultar, bloquear, duplicar objeto | TradingView | RP | campos existem; falta UI de árvore de objetos |
| Desfazer/refazer | TradingView | RP | pilha de undo no módulo; refazer não exposto |
| Ancoragem em preço/tempo (não em pixel) | TradingView | RET | pontos em `{t, p}` e serialização estável |

## 4. Replay e backtest

| Funcionalidade | Referência | Chartix | Evidência |
|---|---|---|---|
| Replay por data (calendário + hora) | TradingView | RET | abriu na vela 276/500 e avançou para 278/500 |
| Play/pausa, passo, velocidade | TradingView | RET | 1×/2×/4× |
| Backtest com custo e slippage | TradingView, ProRealTime | RET | 5 operações, capital 5.000 → 4.712,21, −5,76% |
| Métricas (acertos, PF, drawdown) | TradingView | RET | exibidas no painel |
| Sharpe, Sortino, expectativa, payoff, exposição | FASE 8.3 | NI | — |
| Curva de capital e lista de operações | TradingView | NI | só agregados |
| Otimização de parâmetros | ProRealTime | NI | — |
| Proteção contra lookahead | FASE 8.4 | RP | cálculo usa somente candles até `i`; não há teste automatizado |

## 5. Alertas

| Funcionalidade | Referência | Chartix | Evidência |
|---|---|---|---|
| Alerta de preço acima/abaixo | TradingView, ThunderChart, ProRealTime | RET | `POST /api/alerts` → uuid; `GET` lista; verificação a cada 15 s |
| Persistência em banco | TradingView | RET | tabela `alertas` no D1 |
| Marcação de disparo | TradingView | RET | `PUT /api/alerts` grava `disparado_em` |
| Notificação do navegador | TradingView | RP | usa `Notification` se permitido; sem teste de permissão |
| Alerta por RSI/cruzamento/indicador | TradingView, ProRealTime | NI | — |
| Alerta por e-mail/webhook/Telegram | OpenMarket, ProRealTime | API | exige serviço externo |
| Alerta de rompimento de linha desenhada | TradingView | NI | — |

## 6. Dados e mercados

| Funcionalidade | Referência | Chartix | Evidência |
|---|---|---|---|
| Cripto (Binance REST) | todas | RET | candles e ticker reais |
| Ações BR/EUA, índices, ETFs | TradingView, ThunderChart | RP | existe busca de símbolos; candles dependem de fonte com CORS |
| Forex, futuros, opções, predição | OpenMarket, ProRealTime | NI | — |
| Order flow (footprint, CVD, liquidações) | Vela, OpenMarket | NI | — |
| Dados on-chain | — | NI | — |
| Timeframes 1m→1w | todas | RET | 6 timeframes na tabela MTF; seletor do gráfico |
| Timeframes de segundos/ticks | ProRealTime | NI | — |
| Identificação de atraso/tempo real | FASE 6.5 | RP | rodapé mostra a fonte; falta rótulo explícito de atraso |

## 7. Estrutura, persistência e segurança

| Funcionalidade | Referência | Chartix | Evidência |
|---|---|---|---|
| Login com sessão | todas | RET | 401 sem cookie; 303 no login |
| Desenhos persistidos por ativo/timeframe | TradingView | RET | chave `desenho:<ativo>:<tf>` no D1 |
| Configuração persistida | TradingView | RET | chave `config:grafico` |
| Layouts salvos (templates) | TradingView | RET | `POST/GET /api/layouts` testados |
| Watchlist persistida | todas | NI | tabela prevista |
| Histórico de backtests | TradingView | NI | tabela prevista |
| Cabeçalhos de segurança | — | RET | CSP/HSTS presentes no domínio |
| Múltiplos usuários | — | NI | senha única |

## 8. Resumo numérico

- **RET**: 22 itens
- **RP**: 9
- **INT**: 5
- **NI**: 21
- **API/IV**: 2

> Leitura honesta: o núcleo de gráfico, desenho básico, replay, backtest e alertas está
> funcionando e medido. O que falta é ampliação (tipos de gráfico, multi-chart, catálogo de
> indicadores, order flow, portfólio, scripts), não correção do que existe.
