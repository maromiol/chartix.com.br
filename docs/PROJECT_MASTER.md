# PROJECT_MASTER — Chartix

## Missão
Plataforma profissional de gráficos, trading e análise de mercado, com identidade própria, motor gráfico próprio, dados reais e operação sem servidor dedicado.

## Referências (medidas em 09/12/2026)
TradingView (br.tradingview.com/chart/RImrlgtS) · ProRealTime · OpenMarket · LuxAlgo Vela · ThunderChart.

## Princípios inegociáveis
1. Verdade acima de apresentação: sem número inventado; fonte indisponível é declarada.
2. Funcionalidade real acima de decoração: botão sem ação não existe.
3. Arquitetura modular: um dono por informação; contratos em `TECHNICAL_DECISIONS.md`.
4. Precisão matemática: indicador com fórmula, aquecimento e teste de referência.
5. Zero regressão: cada entrega prova execução real antes de ser publicada.

## Escopo do produto
Terminal (gráficos, indicadores, desenho, replay, backtest, alertas, watchlist, layouts, scripts), páginas públicas e backend de borda com D1.

## Estado atual (resumo)
Motor, desenho (20 ferramentas), 11+ indicadores, tempo real por WebSocket, multi-painel até 16, replay por data, backtest com custos, alertas e listas em D1, árvore de objetos e janela de dados. Documentos de arquitetura, UI/UX e engenharia reversa em produção por agentes paralelos.

## Critério de pronto do produto
Ver `PROJECT_STATUS.md` (tabela por requisito, com evidência e estado).
