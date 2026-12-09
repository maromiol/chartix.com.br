# 03 — FUNCTIONAL SPEC

**Data:** 09/12/2026 · **Código de referência:** `src/scripts/*.ts`, `src/pages/*.astro`

---

## 1. Telas

### 1.1 Home `/`
Seções: herói (título, subtítulo, dois CTAs, nota de fonte) + cartão de gráfico ao vivo; faixa de quatro números (287.115 símbolos, 57 indicadores, 9 mercados, 0 servidores); recursos do motor (6 cartões); “como funciona sem hospedagem” (3 passos + chamada de custo); CTA final.

Regra: o cartão do herói busca **candles de 1h (160) + ticker de 24h** em paralelo; se qualquer um falhar, mostra “Fonte indisponível agora” e o gráfico fica vazio.

### 1.2 Terminal `/chart`
Workspace em três colunas: trilha de desenho (54 px), palco do gráfico (flexível), dock (316 px). Barra superior com busca, intervalos, estilo, indicadores, replay e tela cheia. Rodapé com conexão, relógio UTC e faixas de período.

### 1.3 Demo `/demo`
Versão reduzida e estável: 400 candles, EMA 20/50 e RSI 14, seletor de 5 pares e 4 intervalos. Serve para apresentar sem a densidade do terminal.

### 1.4 Roadmap `/roadmap`
Duas tabelas: estado do motor (12 áreas, com arquivo de referência) e cobertura (mercados e on-chain), com a lacuna de cada fonte.

---

## 2. Regras funcionais do terminal

### RF-1 — Carregamento de candles
`fetchCandles(símbolo, intervalo, 700)` → `GET https://api.binance.com/api/v3/klines?symbol=<S>&interval=<I>&limit=700`.
Conversão: `time = floor(openTime / 1000)` (segundos), `open/high/low/close/volume` numéricos.

### RF-2 — Intervalos
`1m, 5m, 15m, 1h, 4h, 1d`. Valor inicial: `1h` (ou o salvo). Trocar intervalo refaz a busca e reabre o WebSocket.

### RF-3 — Estilo
Ciclo `candles → linha → área`. Trocar estilo remove e recria as séries; o volume, as sobreposições e os desenhos são reaplicados.

### RF-4 — Indicadores de sobreposição
- EMA 20, 50, 200: `k = 2/(n+1)`, semente = média simples dos primeiros `n`; valores ausentes viram `null` e não são plotados.
- Bollinger 20/2: média simples + 2 desvios-padrão populacionais.
- VWAP: acumulado de `preço típico × volume` dividido pelo volume acumulado; recomeça no início da amostra carregada.

### RF-5 — Oscilador
Estados: `none → rsi → macd → none`.
- RSI 14 por suavização de Wilder.
- MACD 12/26/9: linha, sinal e histograma; histograma colorido por sinal.
O painel aparece só quando o estado ≠ `none` e sincroniza o intervalo lógico com o gráfico principal.

### RF-6 — Volume
Histograma na escala `vol` (margens 0,84 / 0), cor verde quando `close ≥ open` e vermelha caso contrário.

### RF-7 — Desenho
Ferramentas: `none, trend, ray, hline, rect, fib`.
- `hline`: um clique cria a linha e encerra.
- Demais: primeiro clique grava a âncora A; segundo clique grava B e encerra.
- **Ímã:** se a distância vertical até o fechamento de algum candle for **< 10 px**, o preço é substituído por esse fechamento.
- Conversão pixel → dado: `coordinateToTime(x)` e `coordinateToPrice(y)`; âncoras guardam `{time, price}` e são redesenhadas em qualquer mudança de escala.
- Fibonacci: níveis 0, 23,6%, 38,2%, 50%, 61,8%, 78,6%, 100%; 50% destacado em âmbar.

### RF-8 — Alertas
Criar: preço > 0 no campo; grava `{id, symbol, price}`. Disparo: quando o preço cruza o valor em qualquer direção (`prev < alvo ≤ agora` ou `prev > alvo ≥ agora`). Ao disparar: _toast_ de 6 s e remoção do alerta. Alertas só valem para o símbolo atual.

### RF-9 — Replay
Ativar: `índice = max(40, floor(total × 0,55))`, timer de `900 ms / velocidade`. Passo avança um candle; ao chegar ao fim, para. Play/pausa por espaço, passo por seta direita, saída restaura o modo ao vivo e reabre o WebSocket. Durante o replay, mensagens de WebSocket são ignoradas.

### RF-10 — Lista de observação
Oito símbolos padrão; `GET /ticker/24hr?symbols=["…"]` a cada 20 s. Ordenação: símbolo (alfabética), variação (desc), volume (desc). Clique numa linha troca o ativo.

### RF-11 — Faixas de período
`1D, 7D, 1M, 3M, 1A, Tudo`. Calcula barras por `milissegundos do período / duração do intervalo`, limitado a `[20, total]`, e aplica intervalo lógico `{from: total-barras, to: total+2}`. `Tudo` chama `fitContent()`.

### RF-12 — Persistência
Chave `chartix.terminal.v1`, gravada a cada mudança relevante. Conteúdo: `symbol, tf, type, osc, ind{ema,bb,vwap}, watch[], alerts[]`. Leitura faz merge com os padrões; JSON inválido cai nos padrões.

---

## 3. Contratos de dados

### 3.1 `Candle` (interno)
```ts
interface Candle {
  time: UTCTimestamp; // segundos
  open: number; high: number; low: number; close: number; volume: number;
}
```

### 3.2 `Ticker` (interno)
```ts
interface Ticker { last: number; changePercent: number; high: number; low: number; quoteVolume: number }
```
Derivado de `/ticker/24hr` (`lastPrice`, `priceChangePercent`, `highPrice`, `lowPrice`, `quoteVolume`) com `Number()`.

### 3.3 Entrada bruta da Binance (`/klines`)
Array de arrays: `[openTime, open, high, low, close, volume, closeTime, quoteVolume, trades, …]`. Campos usados: índices 0 a 5.

---

## 4. Estados de interface

| Estado | Onde aparece | Texto/efeito |
|---|---|---|
| carregando | rodapé do terminal | “carregando BTCUSDT…” com ponto âmbar |
| sucesso | rodapé | “BTCUSDT · 1h · 700 candles” com ponto verde |
| erro REST | rodapé/painel | “fonte indisponível — sem dado estimado” |
| erro WebSocket | rodapé | “ao vivo indisponível (snapshot válido)” |
| alerta disparado | canto inferior direito | toast 6 s |
| tela cheia bloqueada | toast | “Tela cheia bloqueada pelo navegador.” |

## 5. Teclado

| Tecla | Ação |
|---|---|
| espaço (replay ativo) | play/pausa do replay |
| seta direita (replay ativo) | avança um candle |
| Esc | volta ao cursor e desarma o desenho |
| Enter (busca) | carrega o ticker digitado (adiciona `USDT` quando ausente) |

## 6. Acessibilidade implementada

- `aria-pressed` em todos os botões de estado (intervalo, indicador, ferramenta, abas, ordenação, período).
- `aria-label` em busca, lista de resultados, alertas e ferramentas.
- `role="status"` + `aria-live="polite"` na mensagem do demo.
- Alvo mínimo de 44 px na lista e 32–40 px na barra (abaixo do ideal de 44 na barra, registrado em `11_KNOWN_ISSUES.md`).
- Foco visível global (`:focus-visible`, contorno de 2 px).
