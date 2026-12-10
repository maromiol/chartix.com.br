# STATUS GERAL — Chartix

> Atualizado em 09/12/2026. Estados: NÃO INICIADO · EM DESENVOLVIMENTO · IMPLEMENTADO · EM TESTES · APROVADO · BLOQUEADO.
> Só entra como APROVADO o que foi executado e medido. Fonte das medições: build local, navegador (Chrome/CDP) e API de produção.

## 1. Visão geral

| Módulo | Estado | Evidência de execução |
|---|---|---|
| Site estático Astro + GitHub + Cloudflare Pages | **APROVADO** | `https://chartix.com.br` responde 401 sem sessão e 200 com login; `chartix-com-br.pages.dev` idem |
| Login por cookie assinado + middleware | **APROVADO** | `POST /api/login` → 303; sem cookie → 401 |
| Motor gráfico em canvas (candles, volume, crosshair, marca d'água) | **APROVADO** | render medido em `chartix.com.br/chart` (candle/vazia/heikin/barra/linha/área com hashes de canvas distintos) |
| Escalas linear / log / percentual | **APROVADO** | três modos medidos; eixo percentual mostra `%` |
| Candles por tela, margem direita, largura da vela, auto-escala | **APROVADO** | `bars=60` e `bars=200` medidos; auto-escala congela faixa (`auto:false, fixo:true`) |
| Multi-chart 1/2/3/4/6/8/16 | **APROVADO** | 16 painéis → 16 canvas medidos |
| Preço ao vivo (WebSocket Binance) | **APROVADO** | fechamento da vela em formação: 50.290,59 → 50.272,80 → 50.275,22 em 24 s |
| Fonte e atraso de dados visíveis | **APROVADO** | “Binance · 500 candles · atraso 3s” medido; 2ª carga com cache |
| Ferramentas de desenho (19) com estilo por objeto | **EM TESTES** | criação e estilo medidos para 3 ferramentas; as demais declaradas, não exercitadas uma a uma |
| Âncoras arrastáveis e extensão E/D | **APROVADO** | âncora movida de (442,64) para (489,105) |
| Ferramenta de uso único + "manter ativa" | **APROVADO** | após criar: `tool: none` |
| Multi-timeframe RSI (9 períodos) com V.RSI 30/70 e Cor | **APROVADO** | 1h exibiu 65,3; projeção validada em Python: preço projetado → RSI 30,0 e 70,0 exatos |
| Painéis inferiores RSI / MACD / Estocástico / ATR | **EM TESTES** | troca sem erro de JS; valores não conferidos contra referência |
| Motor de indicadores (11 funções puras) | **APROVADO** | 6 casos de referência passaram; RSI 1h = 65,3 igual ao cálculo independente |
| Backtest com custo e slippage | **APROVADO** | EMA 9/50, capital 5.000 → 5 operações, 4.712,21, −5,76%, PF 0,00 |
| Replay por data, play/pausa/passo/velocidade | **APROVADO** | abriu na vela 276/500 e avançou a 278/500 |
| Alertas de preço no D1 | **APROVADO** | `POST /api/alerts` → id; `GET` lista; `PUT` marca disparo |
| Layouts (templates) no D1 | **APROVADO** | `POST /api/layouts` → `{"ok":true}`; `GET` lista |
| Lista de observação no D1 | **APROVADO** | `GET /api/watchlist` devolveu BTCUSDT (1) e ETHUSDT (2) |
| Árvore de objetos, janela de dados, dock lateral | **EM TESTES** | painéis abrem e listam indicadores; ícones da barra lateral conferidos |
| Timeframes favoritos configuráveis | **APROVADO** | barra mudou para `5m 15m 1h 4h 1D 30m` e persistiu `"tfs":"5m,15m,1h,4h,1d,30m"` |
| Cabeçalho OHLC ao vivo + barra flutuante do objeto | **APROVADO** | OHLC `50.431,94 | 50.434,99 | 50.047,00 | 50.073,61 | −0,71%`; cor do objeto alterada para `#ff0000` e aplicada |
| Order flow (footprint, CVD, liquidações) | **NÃO INICIADO** | depende de feed agregado; a Binance REST não entrega agressão por trade |
| Screener | **NÃO INICIADO** | — |
| Paper trading / painel de operações | **NÃO INICIADO** | — |
| Usuários e perfis (multiusuário) | **NÃO INICIADO** | hoje há senha única |
| Eventos corporativos (dividendos/splits) | **NÃO INICIADO** | — |
| Catálogo de indicadores (100+/800+) | **NÃO INICIADO** | 267 nomes capturados no TV como referência |

## 2. Entregas

| Entrega | Estado | Observação |
|---|---|---|
| ENTREGA 1 — Fundação | **APROVADO** | arquitetura, backend D1, autenticação, ambiente executável |
| ENTREGA 2 — Chart profissional | **APROVADO** | gráficos, dados, timeframes, navegação, escalas, layout, persistência |
| ENTREGA 3 — Análise técnica | **EM TESTES** | indicadores, desenho e alertas basicamente prontos; falta bateria de testes por indicador |
| ENTREGA 4 — Recursos avançados | **EM DESENVOLVIMENTO** | replay e backtest prontos; volume profile, screener e estratégias em curso |
| ENTREGA 5 — Trading | **NÃO INICIADO** | — |
| ENTREGA 6 — Produto comercial | **NÃO INICIADO** | — |

## 3. Riscos abertos

1. **Dados**: apenas Binance (cripto). Ações, forex, opções e futuros dependem de provedor com CORS ou credencial — hoje **não há** fallback; a interface mostra “fonte indisponível”.
2. **Cota da exchange**: 1.200 req/min; o cache local de 30 s reduz recargas repetidas.
3. **D1**: sem migrações versionadas ainda; tabelas criadas no bootstrap do endpoint.
4. **Concorrência de edição**: agentes disjoint por arquivo reduzem risco, mas `Motor.astro`/`motor.ts` são pontos de encontro — integração é feita pelo orquestrador.

## Retorno de 10/12/2026 (integração final da onda de agentes)

- Suíte: **408 testes, 0 falhas** (14 arquivos de teste, `node --experimental-strip-types --test tests/*.test.ts`).
- `tsc --noEmit`: **0 erros**; `astro build`: **5 páginas, sem erro**.
- **Barra de ferramentas**: passou a usar o catálogo único de `draw.ts` → **33 ferramentas** em 8 grupos (Cursores, Linhas e canais, Gann e Fibonacci, Padrões, Previsão e medição, Formas geométricas, Anotação, Borracha e modos), incluindo as 13 novas do TV (faixa de preço, faixa de datas, R:R long/short, regressão, perfil de volume, leque de Gann, canal de Fib, zona de tempo de Fib, retângulo rotacionado, Bézier, Elliott impulso/correção).
- **Backtest** passou a usar o módulo `backtest.ts` (sem look-ahead por construção): métricas novas **Sharpe, Sortino, expectancy, payoff**, além de retorno, drawdown, PF e capital final; entrada de **stop loss %** e **take profit %**. Medido no navegador: `6 operações · 16,7% acertos · 9.593,49 capital final · −4,07% retorno · −7,63% drawdown · 0,49 PF · −0,30 Sharpe · −0,45 Sortino · −0,007 expectancy · 2,45 payoff`.
- **Painel de Risco** novo: tamanho de posição por regra de risco (com modo fracionário para cripto), valor da posição, risco em US$, R:R e ganho potencial. Medido: `0,103677 unidades · US$ 4.999,99 · risco US$ 100,00 · R:R 2,00 · ganho US$ 200,00`.
- **Overlays**: 13 indicadores sobre o preço (Bollinger, VWAP, Supertrend, Donchian, Keltner, Envelopes, Ichimoku, SAR, HMA, DEMA, TEMA, VWMA, Regressão) — verificado por hash de canvas distinto em cada ativação.
- **Painéis de oscilador**: 12 opções (RSI, MACD, Estocástico, ATR, ADX, CCI, MFI, ROC, Williams %R, TRIX, AO, Ultimate) — ADX verificado com alteração de canvas.
- **Correção de defeito**: havia dois elementos com `id="cfg-painel"` (abas Gráfico e Indicadores); o segundo era inerte. O duplicado foi removido e ficou apenas o seletor completo da aba Indicadores.
- **Perfil de volume** passou a receber a série real (provedor injetado pelo engine), antes exibia "sem série de dados".

### Verificação independente das métricas de risco

O verificador JEV classificou a matemática de `gestao-risco.ts` como **REVISAR** (hipótese sem
medição independente). Conferi por fora, com uma implementação separada em Python (não usa o módulo):

| Métrica | Independente (Python) | Módulo TS | Resultado |
|---|---:|---:|---|
| Sharpe (8 retornos) | 0,299572 | 0,299572 | igual |
| Sortino (8 retornos) | 0,617213 | 0,617213 | igual (desvio downside canônico, relativo a zero) |
| Drawdown máximo (equity 100→130) | −0,333333 | −0,333333 | igual |
| Expectancy (2R, −1R, +1R, −1R) | 0,25 | 0,25 | igual |
| Payoff (mesma amostra) | 1,5 | 1,5 | igual |

Ressalva: a conferência cobre esta amostra e os casos de referência dos testes; não é prova de
adequância universal fora deles.

### QA de runtime medido (navegador real, /chart)

| Medição | Resultado |
|---|---|
| Erros de console (console.error, window.onerror, unhandledrejection) em 9 s com WebSocket ativo | **0** |
| Quadros por segundo do navegador durante a execução | **61 FPS** |
| Candles no motor | **500** |
| Heap JS usado | **2 MB** |

O motor redesenha a vela em formação a cada tick do `kline_1h` sem travar a interface.

## Retorno de 10/12/2026 (onda 3: objetos, paper, alertas de indicador, calendário, acessibilidade)

### Entregue e medido
- **Painéis no terminal**: Árvore de objetos, Janela de dados, Objetos, Paper trading, Screener, Fluxo, Risco, Calendário, Lista, Alertas (preço + indicador), Config, Layouts, RSI MTF, Backtest, Replay.
- **Barra de ferramentas**: **36 ferramentas** em 8 grupos (XABCD, Caixa de Gann e Leque de Fibonacci incluídos, com a geometria pura de `ferramentas-set2.ts`).
- **Alertas de indicador**: RSI (nível e cruzamento 30/70), MACD (cruzamento da linha de sinal), ADX e ATR, com histerese (só rearma quando a condição volta a ser falsa).
- **Paper trading**: motor de posições virtuais com stop/take/trailing automático, P&L realizado e não realizado, equity, histórico e métricas — endpoint `POST/GET /api/paper` (medido **200** em produção).
- **Calidade de dados**: validação de candle, duplicatas, desordem, lacunas e rótulo de tempo (`tempo real` ≤ 60 s, `atrasado` ≤ 1 h, `histórico`, `indisponível`).
- **Suíte**: **497 testes, 0 falha**; `tsc --noEmit` limpo; build com 5 páginas.

### Defeitos encontrados e corrigidos (por mim, não pelos agentes)
1. **Números em inglês dentro do canvas** — eixo de preço, legendas, etiquetas das ferramentas e tabela MTF usavam `toFixed` (ponto decimal). Agora usam `fmtNum` (pt-BR): conferido visualmente na captura (`48.242,28`, `48.644,28`, `48.508,23`, `490,5`).
2. **Código morto**: `src/styles/terminal.css` (436 linhas) e `src/scripts/terminal.ts` (975 linhas) sem nenhum call site — removidos (1.411 linhas).
3. **Painéis sem gatilho**: Árvore de objetos e Janela de dados existiam no DOM, mas não tinham botão na barra — adicionados com `data-side`, reaproveitando o wiring existente.
4. **Calendário: 502 da borda** — causa medida: sem timeout, a origem pendurada estoura o wall time da Function. Correções: timeout de 3 s por requisição (AbortController), URL alternativa da semana seguinte, cache de reserva **no D1** (compartilhado entre isolates — a origem cai com frequência) e header `x-versao` para diagnóstico. Verificado em produção: `200`, `x-versao: 2`, `x-cache: miss`.
5. **Falso alarme de deploy**: os deploys do Pages estão levando ~10 min; medi o 502 como falha de código quando o build antigo ainda era o vivo. O deploy real cai e o endpoint passa a responder.

### Ressalva de medição
- O status "pending" do GitHub não reflete o deploy do Pages (todos os commits ficam "pending" sem status); a verificação correta é ler a resposta do endpoint em produção.
