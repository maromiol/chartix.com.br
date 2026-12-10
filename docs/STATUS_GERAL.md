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

## Retorno de 10/12/2026

- Suíte: **394 testes, 0 falhas** (13 arquivos de teste, comando único `tests/rodar.testes.mjs`).
- `tsc --noEmit`: **0 erros**; `astro build`: **5 páginas, sem erro**.
- Módulos novos: indicadores avançados, ferramentas, order flow, gestão de risco, screener e qualidade de dados.
- Interface: painéis de Fluxo, Screener, selo de qualidade, overlays com 13 indicadores e métricas de risco no backtest.
- Indicadores e ferramentas agora vêm com teste de fórmula (casos de referência calculados à mão).
