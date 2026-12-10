# 19 — Levantamento visual do TradingView (logado, 09/12/2026)

> Sessão real em `br.tradingview.com/chart/RImrlgtS/` (BTCUSDT, conta maromiol), janela 1670×818.
> Cada seção abaixo foi extraída do DOM com rolagem dos painéis. Onde a extração não alcançou,
> está escrito **não alcançado** — não há inferência.

## 1. Configurações — 7 abas (texto original em PT)

### Símbolo
Colorir barra de acordo com o fechamento anterior · Corpo · Contorno · Pavio ·
Modificação dos dados · Precisão (Padrão) · Fuso horário (UTC-3 São Paulo) · Modelo

### Linha de Status (rolagem 754px/644px)
**Instrumento**: Logo · Título · Nome · Status de abertura do mercado · Valores do gráfico ·
Variação de valores de barra · Volume · Valores da mudança do último dia · Botões Compra/Venda.
**Indicadores**: Títulos · Valores · Fundo.

### Escalas e linhas (967px/644px)
**Escala de preço**: Moeda e Unidade · Sempre visível · Modos de escala (A e L) · Fixar razão preço por barra · Fixação da escala · Auto.
**Legendas & linhas de preços**: Sem legendas sobrepostas · Botão “+” · Contagem para fechamento · Valor, linha · Valor de acordo com a escala · Indicadores e dados financeiros · Máxima e Mínima · Ocultados · Bid e ask.
**Escala de tempo**: Dias da semana na legenda · Formato da data (seg. 29/09/97) · Formato das horas (24 horas) · Salvar posição da borda esquerda ao alterar intervalo.

### Canvas (873px/644px)
Fundo (Sólido) · Linhas verticais da grade · Linhas horizontais da grade · Divisores de painel ·
Linha do cursor · Marca d’água (Cotação, Tempo gráfico, Descrição, Modo replay) ·
Escalas (Texto 12, Linhas) · Botões (Navegação, Painel) · Margens (Em cima, Em baixo, Direita em barras).

### Trade (1073px/644px)
Botões Compra/Venda · Negociação com um clique · Som de execução · Alarme · Mostrar apenas rejeições ·
Posições e ordens · Botão de posição reversa · Controles de negociação · Projetar ordem ·
Valor de lucros e prejuízos (Posições/Dinheiro) · Brackets · Marcas e etiquetas de execução ·
Linhas de preço estendidas.

### Alertas
Linhas de alerta · Somente alertas ativos · Volume do alerta · Ocultar automaticamente os toasts.

### Eventos
Ideias · Somente Minhas Ideias · Eventos econômicos · Somente futuros · Anúncios de eventos ·
Últimas notícias · Novas notificações.

## 2. Diálogo de indicadores

- Lista rolada até o fim: **altura 3.840 px**, **267 nomes capturados** na primeira varredura
  (a lista continua além — paginação por rolagem infinita).
- Colunas: **Nome · Autor · Boosts**; abas laterais: Todos · Indicadores · Estratégias · Mais.
- Exemplos medidos: Bandas de Bollinger, AlphaTrend, Auto Harmonic Patterns V2, Candlestick Patterns
  Identified, Chandelier Exit, Clusters Volume Profile [LuxAlgo], CVD, CM Williams Vix Fix,
  CME Gap Finder, Crypto Fear and Greed Index, Double/Top/Bottom patterns, Elliott wave,
  EMA Ribbon, FVG, Fixed Range Volume Profile, entre outros.

## 3. Barra lateral de desenho (esquerda)

8 grupos medidos (data-name): `cursors`, `trend-line`, `gann-and-fibonacci`, `patterns`,
`prediction-and-measurement`, `geometric-shapes`, `annotation`, `font-icons`.
Rótulos: Cursores · Ferramentas de tendência · Ferramentas de Gann e Fibonacci · Padrões ·
Ferramentas de previsão e medição · Formas geométricas · Ferramentas de anotação · Ícones.

Controles fixos: **Ímãs** (magnet-button) · **Continue desenhando** · **Bloquear desenhos e indicadores** ·
**Ocultar todos os desenhos** · **Remover objetos** · **Medir** · **Aumentar/Diminuir zoom** · **Intervalo de IA**.

Ferramentas favoritas declaradas pelo TV (data-name): Ray, HorzRay, HorzLine, TrendLine,
ParallelChannel, FibRetracement, TrendBasedFibExtension, VertLine, PriceRange, RiskRewardLong,
RiskRewardShort, Arrow, DateRange, BezierQuadro, Rectangle, Ellipse, FixedRangeVolumeProfile,
GannFan, RegressionTrend, RotatedRectangle, ElliottImpulse, ElliottCorrection.

> Flyouts internos de cada grupo: **não alcançados** — o TradingView abre por hover de mouse real
> e o painel não expôs os itens ao evento sintético. Pendente de captura por coordenada.

## 4. Barra lateral direita (painéis)

Lista de observação e detalhes/notícias · Alertas · **Árvore de objetos e janela de dados** ·
AI Copilot · Rastreadores · Rastreador Pine · Editor Pine · Calendários · News Flow · Portfólio ·
Gráficos Fundamentalistas · Curvas de Rendimento · Opções · Mapas de Macro · Comunidade · Notificações.

## 5. Barra superior

Busca rápida · Comparar símbolos · **Intervalos**: 1m · 3m · 5m · 15m · 1h · 2h · 4h · 12h · 1D · 3D · 1S · 1Mês · 3Meses · 6Meses · 12Meses ·
**Estilo da barra**: Velas · Heiken Ashi · Linha · Máxima-Mínima · Estilo da Barra ·
Indicadores, métricas e estratégias · Indicadores favoritos e modelos · Criar um alerta ·
Replay de Barras · Desfazer · Refazer · Configuração do layout · Gerenciar layouts ·
Configurações · Modo tela cheia · Captura de tela · Publicar ideia.

## 6. Rodapé da área do gráfico

Seletor de período: **1D · 5D · 1M · 3M · 6M · YTD · 1A · 5A · Todos** ·
**A** (escala automática) · **L** (escala logarítmica) · relógio **UTC-3**.

## 7. Linha de status do gráfico (medida)

`Bitcoin / TetherUS · 1S · Binance · Abertura · Dados indicativos · Get real-time` +
`50.054,02 · +3.625,28 (+7,81%) · Vol 115,67 K` + `VENDA 0,01 / COMPRA` +
legenda do indicador `RSI MULTI TIMEFRAME PRO - LIVE v11` + `Vol · BTC 115,67 K / 134,1 K`.

## 8. Lacunas do nosso terminal frente a este levantamento

| Item do TV | Chartix hoje | Falta |
|---|---|---|
| 7 abas de Configurações | 5 abas (Gráfico, Tempo, Indicadores, Backtest, Desenho) | abas Status line e Eventos; campos de escala de tempo |
| Barra lateral com 8 grupos | barra com 7 grupos | executar os flyouts e completar as 22 ferramentas TV (temos 19) |
| Barra direita com 16 painéis | Lista e Alertas | Árvore de objetos, Janela de dados, Calendários, Portfólio |
| Estilos de barra (Heiken, Linha, Máx-Mín) | 6 tipos | “Máxima-Mínima” |
| Intervalos até 12 meses | até 1 mês | 3M/6M/12M |
| Legenda de indicadores múltipla | OHLC + legenda única | lista de indicadores com valores |
| Árvore de objetos | não existe | ocultar/bloquear/reordenar por lista |
