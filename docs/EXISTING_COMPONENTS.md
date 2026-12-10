# EXISTING_COMPONENTS — inventário do que já existe

> Componentes reutilizáveis do Chartix, medidos em 09/12/2026. Estado: **implementado e testado** = exercitado com saída real; **parcial** = existe mas não cobre tudo.

| Componente | Arquivo | Linhas | Estado | O que entrega |
|---|---|---|---|---|
| ChartEngine | `src/scripts/engine.ts` | 1.070 | implementado e testado | candles, volume, EMA, RSI/MACD/Estocástico/ATR em painel, escala normal/log/percentual, auto-escala, precisão, margens, grade H/V, crosshair, marca d'água, watermark, tipos de gráfico (candle/vazio/Heikin/OHLC/linha/área), zoom/pan, teclado, âncoras, atualização incremental ao vivo, múltiplos painéis, janela sincronizada |
| Drawings | `src/scripts/draw.ts` | 764 | implementado e testado | 20 ferramentas, estilo por objeto (cor, espessura, traço, opacidade, preenchimento, extensão E/D), âncoras arrastáveis, borracha, undo/redo, duplicar, bloquear, ocultar, frente/trás, serialização estável |
| Indicadores | `src/scripts/indicadores.ts` | 252 | implementado e testado | SMA, EMA, WMA, RSI (Wilder), MACD, Bollinger, Estocástico, ATR, VWAP, OBV, ADX, `rsiNiveis` (preço projetado para níveis 30/70) |
| Dados | `src/scripts/market.ts` | 409 | implementado e testado | candles REST, ticker 24h, timeframes padrão + **personalizados por agregação** (45m = 15m×3, 2d = 1d×2), limites e validação |
| Terminal (UI) | `src/components/Motor.astro` + `motor.ts` | 2.193 | implementado e testado | barra superior, busca de ativo, timeframes favoritos, barra de ferramentas por grupos, menu de layouts 1–16 com sincronização, cabeçalho OHLC, barra flutuante de objeto arrastável, árvore de objetos, janela de dados, lista, alertas, layouts, replay por data, backtest parametrizado, tabela RSI MTF |
| Backend | `functions/` | 404 | implementado e testado | sessão assinada, 4 endpoints com validação, D1 com `estado`, `alertas`, `layouts`, `watchlist` |
| Home | `src/pages/index.astro` | 215 | parcial | landing com preço real da Binance; **precisa de redesign** (pedido explícito do usuário) |
| Legado | `terminal.ts`, `chart.ts`, `drawings.ts` | 1.678 | não usado | mantido só como referência; remover após穩 — ver `BLOCKERS.md` |
