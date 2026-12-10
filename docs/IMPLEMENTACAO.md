# IMPLEMENTAÇÃO — Chartix

> Como rodar, testar e validar a versão atual. Todos os comandos são Windows/Node (`E:/Tools/node/node.exe`).

## 1. Requisitos

- Node 26 LTS em `E:\Tools\node\node.exe` (sem PATH; passar caminho absoluto).
- Git com token em `C:/Users/Marcos/AppData/Local/hermes/secrets/` (askpass) — o valor do token **nunca** vai para o código ou para o log.
- Conta Cloudflare (conta `9c86a4fe28bfd21286ddbe87f2adf730`), projeto Pages `chartix-com-br`, banco D1 `chartix` (id `3b79b80f-e965-43d1-904f-173eabf868c0`).
- Domínio `chartix.com.br` com nameservers `ethan.ns.cloudflare.com` / `martha.ns.cloudflare.com`.

## 2. Desenvolvimento local

```bash
cd E:/chartix.com.br
E:/Tools/node/node.exe node_modules/astro/astro.js dev --port 4321   # dev
E:/Tools/node/node.exe node_modules/astro/astro.js build             # build estático
```

Verificação de tipos (sem emitir nada):

```bash
cd E:/chartix.com.br && E:/Tools/node/node.exe node_modules/typescript/bin/tsc -p tsconfig.json --noEmit
```

## 3. Publicação

```bash
cd E:/chartix.com.br
git add -A && git commit -m "..." && git push origin main
```

O Cloudflare Pages faz o build automático a cada push no branch `main`. Verificação após o deploy (publicado há ~50 s):

```bash
SEC="C:/Users/Marcos/AppData/Local/hermes/secrets"; JAR="$SEC/.ck"
rm -f "$JAR"
curl -s -o /dev/null -c "$JAR" -X POST --data-urlencode "senha=$(cat "$SEC/chartix_senha.txt")" https://chartix.com.br/api/login
curl -s -b "$JAR" https://chartix.com.br/chart/ | grep -o 'id="canvas"\|id="m-side"' | sort -u
```

## 4. Testes

| Suíte | Comando | O que cobre |
|---|---|---|
| Indicadores | `E:/Tools/node/node.exe --experimental-strip-types tests/indicadores.test.ts` | RSI, EMA, WMA, Bollinger, ATR, MACD e níveis V.RSI 30/70 |
| Referências do motor | `E:/Tools/node/node.exe --experimental-strip-types tests/motor-referencia.test.ts` | casos que já passavam (RSI monotônico = 100, EMA inicial = SMA, ATR constante = 0, WMA = 2,333) |
| Estratégias/backtest | `E:/Tools/node/node.exe --experimental-strip-types tests/estrategias.test.ts` | entradas/saídas, stop/alvo/trailing, custos e ausência de look-ahead |
| Verificador de qualidade | `E:/Tools/node/node.exe scripts/verificacao-qualidade.mjs` | botões inertes, `Math.random` em código de exibição, TODO/FIXME, `console.log` no bundle, SQL multilinha no D1 |

## 5. Validação manual (obrigatória antes de fechar entrega)

1. Abrir `https://chartix.com.br/chart` e entrar com a senha.
2. Confirmar no rodapé do gráfico: `Binance · N candles · atraso Xs`.
3. Trocar o timeframe (barra de favoritos) e o tipo de gráfico; confirmar que o eixo e a vela mudam.
4. Desenhar uma linha de tendência, mover a âncora, alterar cor/espessura na barra flutuante, fechar e reabrir a página → o desenho deve persistir.
5. Abrir **RSI MTF** e conferir 9 linhas com V.RSI 30/70 e setas de Cor.
6. Rodar o backtest com capital 5.000 e EMA 9/50 → conferir 5 operações, 4.712,21 e −5,76%.
7. Abrir o **Replay**, escolher uma data, dar play e avançar passos → o gráfico não pode mostrar a vela seguinte.
8. Criar um alerta de preço, recarregar e confirmar que ele continua na lista.
9. Trocar para 4 gráficos e confirmar que todos recebem a vela ao vivo.
10. Observar o console: zero erros.

## 6. Onde mexer

| Arquivo | Responsabilidade |
|---|---|
| `src/scripts/engine.ts` | motor de gráfico em canvas (desenho, eixos, escalas, painéis) |
| `src/scripts/draw.ts` | ferramentas de desenho, estilo e serialização |
| `src/scripts/indicadores.ts` | funções puras de indicadores |
| `src/scripts/market.ts` | acesso validado à Binance (candles, ticker, agregação) |
| `src/scripts/provedores.ts` | abstração de provedor, cache com TTL, qualidade e atraso |
| `src/scripts/motor.ts` | orquestração da interface: painéis, WebSocket, configurações |
| `src/components/Motor.astro` | marcação e estilos do terminal |
| `functions/api/*.ts` | backend de borda (estado, alertas, layouts, lista) |
| `functions/_middleware.ts` | sessão e cabeçalhos de segurança |

## 7. Limitações conhecidas

- Só cripto (Binance) como fonte com dado ao vivo.
- Sem order flow: a Binance REST não entrega book aggregated nem agressão por trade.
- Sem autenticação por usuário: uma senha define a sessão.
- D1 sem migrações versionadas até a entrega da FRENTE A.
- O motor é Canvas 2D: com 16 painéis e muitas séries a CPU sobe — medir FPS é pendência da FRENTE J.


## Atualização 10/12/2026 — módulos dos agentes integrados ao terminal

| Entrega | Arquivo | Linhas | Testes |
|---|---|---|---|
| Indicadores avançados | `src/scripts/indicadores-set2.ts` | 877 | `tests/indicadores-set2.test.ts` |
| Ferramentas (Gann, Elliott, XABCD, formas) | `src/scripts/ferramentas-set2.ts` | 768 | `tests/ferramentas-set2.test.ts` |
| Order flow e volume profile | `src/scripts/orderflow.ts` | 858 | `tests/orderflow.test.ts` |
| Gestão de risco e métricas | `src/scripts/gestao-risco.ts` | 363 | `tests/gestao-risco.test.ts` |
| Screener | `src/scripts/screener.ts` | 390 | `tests/screener.test.ts` |
| Qualidade de dados | `src/scripts/qualidade-dados.ts` | 686 | `tests/qualidade-dados.test.ts` |

**Suíte única:** `node --experimental-strip-types tests/rodar.testes.mjs` → 394 testes, 0 falhas.
**Tipagem:** `npx tsc -p tsconfig.json --noEmit` → 0 erros.

### Integrações na interface (medidas no navegador)

- **Fluxo**: perfil de volume de 24 faixas com POC 60.146,20, delta da última vela e CVD acumulado;
  o aviso de aproximação (OHLCV não traz agressão) fica visível no painel.
- **Screener**: 54 ativos passaram nos filtros (var. 24h ≥ 1% e RSI ≤ 65) em 23,3 s, com 150 requisições
  e paralelismo limitado; o truncamento do universo é declarado no rodapé.
- **Qualidade de dados**: selo no rodapé do gráfico (`dados íntegros · tempo real`).
- **Backtest**: operações, acertos, capital final, retorno, drawdown, profit factor, expectativa (R),
  payoff, Sharpe e Sortino anualizados, recovery factor, exposição e duração média.
  R usa unidade sintética de 1% (a estratégia de cruzamento de EMA não define stop) e a duração
  das operações é a real em barras; anualização por `períodos/ano ÷ duração média`.
- **Overlays**: 13 indicadores desenhados sobre o preço (Bollinger, VWAP, Supertrend, Donchian,
  Keltner, Envelopes, Ichimoku, SAR, HMA, DEMA, TEMA, VWMA, Regressão) com valores na legenda.
