# 07 — INTEGRATIONS

**Data da medição:** 09/12/2026, entre 16:20 e 16:45 (America/Sao_Paulo)
**Método:** `curl` com cabeçalho `Origin: https://chartix.com.br`, verificando `Access-Control-Allow-Origin` e código HTTP; e execução real no navegador.

---

## 1. Fonte usada pelo site: Binance (pública, sem chave)

### 1.1 REST

| Endpoint | Uso | Parâmetros usados |
|---|---|---|
| `GET https://api.binance.com/api/v3/klines` | candles | `symbol`, `interval` (1m,5m,15m,1h,4h,1d), `limit` (160 a 700) |
| `GET https://api.binance.com/api/v3/ticker/24hr` | resumo do ativo | `symbol=BTCUSDT` |
| `GET https://api.binance.com/api/v3/ticker/24hr` | lista de observação | `symbols=["BTCUSDT",…]` (8 itens) |

Resposta de `klines`: array de arrays `[openTime, open, high, low, close, volume, …]`; o site usa os índices 0–5 e divide `openTime` por 1000.

### 1.2 WebSocket

`wss://stream.binance.com:9443/ws/<par>@kline_<intervalo>` — envia a vela corrente; o site atualiza a última vela, o preço, a lista de alertas e o rodapé. Reconecta ao trocar ativo/intervalo e ao sair do replay.

### 1.3 CORS medido

| URL | HTTP | `Allow-Origin` | Conclusão |
|---|---:|---|---|
| `api.binance.com/api/v3/ping` | 200 | `*` | usável no navegador |
| `api.bybit.com/v5/market/time` | 200 | ecoa a origem | usável |
| `www.okx.com/api/v5/public/time` | 200 | ecoa a origem | usável |
| `brapi.dev/api/quote/PETR4` | 200 | `*` | usável (token gratuito para o plano maior) |
| `api.kucoin.com/api/v1/timestamp` | 200 | **sem CORS** | bloqueado no navegador |
| `api.kraken.com/0/public/Time` | 200 | **sem CORS** | bloqueado |
| `api.coinbase.com/v2/time` | 200 | **sem CORS** | bloqueado |
| `query1.finance.yahoo.com/v8/finance/chart/PETR4.SA` | **429** | **sem CORS** | bloqueado |
| `api.coinglass.com/api/futures/liquidation/info` | **000** | — | inacessível |

## 2. Derivativos (Binance Futures, público)

| Endpoint | HTTP | CORS | O que entrega |
|---|---:|---|---|
| `/fapi/v1/premiumIndex` | 200 | `*` | funding rate |
| `/fapi/v1/openInterest` | 200 | `*` | open interest |
| `/futures/data/globalLongShortAccountRatio` | 200 | `*` | long/short por conta |
| `/futures/data/takerlongshortRatio` | 200 | `*` | agressão compra/venda |
| `/fapi/v1/allForceOrders` | **404** | — | **removido pela Binance** (não há histórico de liquidação por REST) |
| `wss://fstream.binance.com/ws/!forceOrder@arr` | conectou | n/a | liquidações ao vivo; **não emitiu evento em 25 s de escuta → NÃO VERIFICADO** |

## 3. On-chain (testado, ainda não integrado)

| Fonte | HTTP | CORS | Conteúdo |
|---|---:|---|---|
| `api.llama.fi/v2/chains` | 200 | `*` | TVL por rede |
| `api.coingecko.com/api/v3/ping` | 200 | `*` | preço/capitalização/dominância |
| `mempool.space/api/blocks/tip/height` | 200 | `*` | rede Bitcoin |
| `api.blockchain.info/stats` | 200 | `*` | estatísticas Bitcoin |
| `api.blockchair.com/bitcoin/stats` | 200 | `*` | endereços/saldo multi-rede |
| `api.etherscan.io/api?module=stats` | 200 | `*` | estatísticas Ethereum (chave gratuita para volume) |
| `community-api.coinmetrics.io/v4/…` | 400 | `*` | exige chave |
| Glassnode / CryptoQuant | — | — | **pago** (SOPR, MVRV, fluxo de exchange, holders) |

## 4. Motor Merkado (fonte de referência, roda local)

14 rotas medidas em `E:\Merkado\backend\app\main.py`:

| Método | Rota | Função |
|---|---|---|
| GET | `/api/health` | saúde |
| GET | `/api/markets` | 9 mercados |
| GET | `/api/symbols` | busca em 287.115 símbolos |
| GET | `/api/quote` | cotação de 1 ativo |
| POST | `/api/quotes` | cotações em lote |
| GET | `/api/candles` | OHLCV normalizado |
| POST | `/api/macd` | MACD sobre candles reais |
| POST | `/api/indicators` | 57 indicadores |
| POST | `/api/indicator` | execução de script Pine-style |
| POST | `/api/ai` | assistente (exige `DEEPSEEK_API_KEY`) |
| POST | `/api/agg-trades` | agregação de trades |
| POST | `/api/vpvr` | perfil de volume |
| POST | `/api/backtest` | backtest/grid/walk-forward |
| WS | `/ws` | ticker + trades grandes |

O Chartix **não chama** o motor: ele é independente e estático. O motor informa o que a análise completa faz; o site demonstra uma fração disso no navegador.

## 5. Cobertura real vs. referência (TradingView)

| Mercado | Fonte disponível | No site | Lacuna |
|---|---|---|---|
| Cripto Binance | REST + WS, CORS `*` | **sim, funcionando** | — |
| Cripto Bybit / OKX | REST com CORS liberado | não implementado | adaptador por exchange |
| Cripto KuCoin/Kraken/Coinbase | sem CORS | não | exige função de borda |
| Ações/FIIs/units B3 | Yahoo via backend local; brapi no navegador | não | Yahoo bloqueia navegador; brapi pede token |
| Ações EUA, índices, ETFs, câmbio, renda fixa | Yahoo via backend local | não | mesmo bloqueio de CORS |
| Futuros B3 (DI, DOL, IND) | nenhuma fonte gratuita localizada | não | lacuna declarada no motor |
| Opções, mercados asiáticos, prediction markets | — | não | fora do escopo |

**Não existe paridade gratuita com o TradingView.** O TV licencia dezenas de bolsas, com tempo real pago. O diferencial do projeto é o catálogo de busca (287.115 símbolos, FinanceDatabase MIT) somado ao motor de análise próprio — não a cobertura de dado.

## 6. Contratos de falha

Toda integração segue a mesma regra: `res.ok` falso → `throw`; o chamador exibe indisponibilidade; nada de valor sintético. Um `console.warn` registra o motivo técnico sem vazar nada.
