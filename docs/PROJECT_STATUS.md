# PROJECT_STATUS — Chartix (09/12/2026)

Estados: Aprovado · Em testes · Em desenvolvimento · Planejado · Não iniciado · Dependente de fonte.

| Requisito | Módulo | Estado | Evidência |
|---|---|---|---|
| Candles com estilo por vela | engine | Aprovado | painel de configuração com corpo/borda/pavio/cor por vela anterior |
| Tempo real (WS Binance) | motor | Aprovado | fechamento 50.290,59 → 50.272,80 → 50.275,22 em 24 s |
| Escalas normal/log/percentual | engine | Aprovado | hashes distintos de canvas; eixo em % no modo percentual |
| Timeframes 1m→1M + personalizados | market | Aprovado | 45m agregado de 15m×3 (primeira vela alinhada em 900s) |
| Timeframes favoritos | terminal | Aprovado | barra montada pelo usuário; salvo em `config:grafico` |
| Multi-painel 1–16 com sincronização | engine/terminal | Aprovado | 4/16/2/1 painéis medidos; toggles Símbolo/Tempo/Míra/Tempo/Janela |
| 20 ferramentas de desenho | draw | Aprovado | 19 anteriores + borracha; âncoras arrastáveis (442→489 px) |
| Estilo por objeto | draw | Aprovado | cor/espes.ura/traço/opacidade/preenchimento/extensão |
| Barra flutuante de objeto | terminal | Aprovado | arrastável, posição persistida, ajustes avançados |
| Árvore de objetos + janela de dados | terminal | Aprovado | painéis com ocultar/bloquear e valores por indicador |
| RSI multi-timeframe (9 TF) | terminal | Aprovado | V.RSI 30/70 (projeção validada: RSI 30,0 e 70,0) e coluna Cor |
| Replay por data | terminal | Aprovado | abriu vela 276/500 e avançou a 278/500 |
| Backtest com custos | terminal | Aprovado | 5 operações, capital 5.000 → 4.712,21 (−5,76%) |
| Alertas de preço em D1 | backend | Aprovado | POST/GET/PUT/DELETE medidos |
| Watchlist em D1 | backend | Aprovado | BTCUSDT/ETHUSDT com ordem 1 e 2 |
| Layouts salvos (templates) | backend | Aprovado | POST/GET/DELETE medidos |
| Autenticação | backend | Aprovado | 401 sem sessão; 303 no login |
| Indicadores: 11 funções puras | indicadores | Aprovado | 6 casos de referência + conferência Python do RSI |
| Indicadores adicionais (HMA, VWMA, Ichimoku, Keltner…) | indicadores | Planejado | — |
| Order flow (footprint/CVD) | dados | Dependente de fonte | Binance REST não entrega aggressor por trade |
| Screener | produto | Não iniciado | — |
| Editor de scripts (Pine-like) | produto | Não iniciado | sandbox no navegador planejado |
| Paper trading | produto | Não iniciado | — |
| Home profissional | conteúdo | Em desenvolvimento | redesenho em curso com o design system |
| Tema claro | UI | Planejado | tokens em DESIGN_SYSTEM.md |
| Suíte automatizada (Vitest/Playwright) | QA | Não iniciado | risco R1 |
| Multiusuário | backend | Não iniciado | senha única hoje |
