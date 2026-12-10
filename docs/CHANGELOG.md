# CHANGELOG — Chartix

Formato: data · tipo · descrição · evidência. Só entra o que foi executado.

## 09/12/2026

### Motor e gráfico
- **feat** escalas normal, logarítmica e percentual (eixo mostra `%`) — 3 hashes de canvas distintos medidos.
- **feat** candles por tela, espaço à direita, largura da vela e ajuste automático (congela a faixa ao desligar).
- **feat** tipos de gráfico: candles, vazios, Heikin Ashi, barras OHLC, linha e área — 6 hashes distintos.
- **feat** painéis inferiores RSI, MACD, Estocástico e ATR.
- **feat** legendas OHLC ao vivo no topo do gráfico e no rodapé (`Binance · 500 candles · atraso 3s`).
- **feat** pan por arrasto (medido: offset 300 → 185 → 286), zoom por roda, setas do teclado, `0`/duplo clique reajustam.
- **feat** multi-chart 1/2/3/4/6/8/16 painéis com todos recebendo a vela ao vivo.
- **feat** marca d'água, grade H/V, crosshair, precisão 2/4/6, margens topo/base.

### Tempo real e dados
- **feat** WebSocket Binance atualizando a vela em formação — 50.290,59 → 50.272,80 → 50.275,22 em 24 s.
- **feat** camada de provedores (`src/scripts/provedores.ts`) com abstração, cache local de 30 s, detecção de lacunas e medição de atraso.
- **feat** barra de timeframes favoritos (15 períodos disponíveis, ordem configurável) — barra medida `5m 15m 1h 4h 1D 30m`.
- **feat** busca livre de ativo (XRPUSDT → US$ 0,81180, ao vivo).

### Desenho
- **feat** 19 ferramentas com estilo por objeto (cor, espessura, traço, opacidade, preenchimento, extensão E/D).
- **feat** âncoras visíveis (bola inicial e final) e arraste do ponto — medido (442,64) → (489,105).
- **feat** barra flutuante do objeto (cor, espessura, traço, bloquear, ocultar, duplicar, frente, excluir, desfazer/refazer).
- **feat** ferramenta de uso único (volta ao cursor) com opção “manter ferramenta ativa”.
- **feat** barra de ferramentas por grupos, no padrão do TradingView.

### Análise
- **feat** motor de indicadores com 11 funções puras; 39 casos de teste passando.
- **feat** tabela RSI multi-timeframe (9 períodos) com **V. RSI 30 / V. RSI 70** (preço projetado) e coluna **Cor** — projeção validada em Python: RSI 30,0 e 70,0 exatos.
- **feat** backtest parametrizado (EMA rápida/lenta, capital, custo, slippage) — medido: 5 operações, 4.712,21, −5,76%, PF 0,00.
- **feat** replay por data com play/pausa, passo e velocidade — abriu na vela 276/500.

### Backend e produto
- **feat** D1 com tabelas `estado`, `alertas`, `layouts`, `watchlist`; endpoints `/api/state`, `/api/alerts`, `/api/layouts`, `/api/watchlist` — todos testados por chamada real.
- **feat** login por cookie assinado; 401 sem sessão, 303 no login.
- **feat** domínio `chartix.com.br` ativo (antes: zona sem registro A).
- **feat** cabeçalhos de segurança (CSP, HSTS, nosniff, frame-ancestors).

### Correções
- **fix** `CREATE TABLE` multilinha quebrava no D1 → agora `prepare().run()` em linha única.
- **fix** `engine?.x = y` (atribuição inválida) removido.
- **fix** chave CSS órfã em `global.css` eliminada.
- **fix** fonte e status “ao vivo” não se sobrescrevem mais.
- **fix** Chrome 136+ exige `--user-data-dir` próprio para depuração remota.

## 10/12/2026 — Onda de agentes: catálogo de indicadores e ferramentas + integração

### Adicionado
- **Motor de indicadores** ampliado: `src/scripts/indicadores-set2.ts` (supertrend, ichimoku, keltner, donchian, stochastic RSI, MFI, CCI, ROC, momentum, TRIX, AO, DEMA/TEMA/HMA, correlação, regressão) e `src/scripts/indicadores-extras.ts` (40 funções: VWMA, HMA, DEMA/TEMA, envelopes, %B, Ichimoku, Aroon, Parabolic SAR, CCI, Williams %R, ROC, Momentum, Stochastic RSI, DPO, TRIX, Ultimate, AO, Fisher, MFI, CMF, A/D, VWAP ancorado, pivôs clássico/Fibonacci/Camarilla/Woodie/DeMark, ZigZag, Kalman, Pearson, Z-Score).
- **Ferramentas de desenho**: 13 novas do TradingView (faixa de preço, faixa de datas, R:R long/short, regressão com canal e R², perfil de volume, leque de Gann, canal de Fib, zona de tempo de Fib, retângulo rotacionado, Bézier, Elliott impulso/correção) + borracha.
- **Order flow**: `src/scripts/orderflow.ts` — perfil de volume, fixed range, delta, CVD, footprint por faixa com trades, imbalance e heatmap, com aviso explícito do que exige trades individuais.
- **Gestão de risco**: `src/scripts/gestao-risco.ts` — tamanho de posição (inteiro ou fracionário), stop/alvo, trailing, R múltiplo, expectancy, payoff, Sharpe, Sortino, recovery factor, drawdown máximo/médio, exposição, duração média, curva de capital, deslocamento temporal.
- **Screener**: `src/scripts/screener.ts` — filtros (mercado, preço, volume, variação, RSI, MACD, ADX, SMA/EMA com cruzamento, Bollinger, ATR, liquidez), combinação E/OU, ordenação e execução com limite de requisições e paralelismo máximo 4.
- **Qualidade de dados**: `src/scripts/qualidade-dados.ts` — validação de candle, duplicatas, desordem, lacunas, normalização e rótulo de tempo (tempo real / atrasado / histórico / indisponível).
- **Backtest** em módulo próprio (`backtest.ts` + `estrategias.ts` + `replay.ts`) sem look-ahead por construção, com custos, comissão, stop, alvo, trailing, expiração e métricas completas.
- **Backend**: migrações versionadas (1–4), tabelas `alertas_chaves` e `alertas_disparos`, `Idempotency-Key` no POST de alertas, `GET /api/alerts/history`, validação centralizada e erros internos do D1 não expostos.
- **Documentação**: `docs/` com 39 documentos (arquitetura, banco, API, escalabilidade, ADRs, decisões técnicas, riscos, auditoria, testes).

### Alterado
- Barra de ferramentas passou a usar o catálogo único: **33 ferramentas em 8 grupos** (antes 19 num select).
- Backtest usa o módulo novo: exibiu **Sharpe, Sortino, expectancy, payoff** e passou a aceitar **stop loss %** e **take profit %**.
- Painel **Risco** novo (tamanho de posição, risco em US$, R:R, ganho potencial).
- Perfil de volume recebe a série real (provedor injetado pelo engine).
- Docs: `STATUS_GERAL.md` com as medições desta integração.

### Corrigido
- `rsiNiveis` usava estado de Wilder truncado: a projeção de preço errava até 12 pontos. Agora o roundtrip fecha **exatamente** em RSI 30 e 70.
- `undo()` não alimentava a pilha de refazer — o "refazer" estava morto.
- `id="cfg-painel"` duplicado (abas Gráfico e Indicadores): o segundo seletor era inerte. Removido o duplicado.
- Erros de tipagem nos mocks de `functions/_tests/` e na interface `D1.batch` (build de verificação).
