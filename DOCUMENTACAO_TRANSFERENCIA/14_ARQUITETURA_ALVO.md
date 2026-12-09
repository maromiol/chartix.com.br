# 14 — ARQUITETURA-ALVO (para ter tudo, sem depender do TradingView)

**Data:** 09/12/2026 · **Decisão do dono:** não comercializar no início, mas deixar preparado; **não usar TradingView como base de gráfico**.

---

## 1. O que "tudo" significa, em camadas

| Camada | Necessidade | Solução | Custo inicial |
|---|---|---|---|
| Renderização | candles, indicadores, desenho, replay, multi-gráfico | motor próprio sobre canvas (ou ECharts Apache-2.0 / uPlot MIT) | R$ 0 |
| Dados | cripto (várias corretoras), B3, EUA, índices, ETFs, on-chain, derivativos | **gateway na borda** (Cloudflare Workers) normalizando provedores públicos | R$ 0 |
| Autenticação | site fechado; depois contas | Access (e-mail OTP) agora; D1 + sessões depois | R$ 0 |
| Persistência | listas, alertas, layouts, planos | D1 (SQL) + KV (sessão/cache) + R2 (arquivos) | R$ 0 (limites) |
| Cobrança | assinatura (quando quiser) | Stripe Checkout + webhook no Worker → libera plano no D1 | % por transação |
| Alertas | preço, indicador, disparo por e-mail/Telegram | Cron Triggers + Queues + e-mail (Resend/MailChannels) | R$ 0 no início |
| Observabilidade | erro, latência, uso | Workers Analytics + Sentry free | R$ 0 |

## 2. Por que gateway na borda (e não tudo no navegador)

Hoje o navegador fala direto com a Binance porque ela libera CORS. Os outros provedores **não liberam**:

| Provedor | CORS medido | Consequência |
|---|---|---|
| Binance / Bybit / OKX | liberado | funciona no cliente |
| Yahoo (B3, EUA, índices) | bloqueado + 429 | exige intermediário |
| KuCoin / Kraken / Coinbase | bloqueado | exige intermediário |
| brapi (B3) | liberado, com token | token não pode ir ao cliente |

O Worker resolve isso: ele busca, normaliza para o mesmo formato `Candle` e entrega ao navegador com cache. **Nenhuma chave vai para o cliente.**

## 3. Formato único (o contrato que evita retrabalho)

```
GET /api/v1/candles?market=br&symbol=PETR4&tf=1d&limit=500
→ { symbol, market, tf, candles: [{ t, o, h, l, c, v }], source, delayed }
```

Todo provedor vira esse contrato. Trocar de fornecedor não muda a interface nem o gráfico.

## 4. Motor de gráfico sem TradingView

- **Opção A (recomendada):** ECharts 5 (Apache-2.0) — candles, eixos, zoom, múltiplos painéis e desenho via `graphic`; independente de marca.
- **Opção B:** uPlot (MIT) — altíssima performance, exige desenhar candles e crosshair à mão.
- **Opção C:** motor próprio em canvas — controle total, maior custo de desenvolvimento.
- **Hoje:** `lightweight-charts` (Apache-2.0, open source). Não é o produto pago do TradingView, não exige conta e não limita indicadores — mas se a decisão é **zero associação**, migrar para A ou B é a troca a fazer, com o custo de reescrever a camada de séries.

## 5. Autenticação e "preparado para vender"

**Agora (não comercial):** portão por senha no Worker (cookie assinado), site fechado para você.

**Quando virar produto:**
1. D1 com `users`, `sessions`, `plans`, `subscriptions`, `watchlists`, `alerts`, `layouts`.
2. Login por e-mail OTP (Access) ou provedor (Google) — sem guardar senha.
3. Autorização por plano em cada rota (`free` = 1 ativo/1 indicador; `pro` = ilimitado), igual ao modelo do ThunderChart.
4. Stripe/Pix → webhook → atualiza `subscriptions` → o Worker libera recursos.

O desenho fica pronto; **nada é cobrado** até você decidir.

## 6. Limites que a arquitetura não resolve (são de licença, não de código)

- **B3 em tempo real** exige contrato com a B3/vendor; dado atrasado (15 min) é gratuito.
- **SOPR, MVRV, fluxo de exchange** são licenciados (Glassnode/CryptoQuant).
- **Opções, bolsas asiáticas, prediction markets**: cada uma é um provedor separado.

## 7. Fases

| Fase | Entrega | Depende de |
|---|---|---|
| 0 | site estático + portão de senha (em curso) | nada |
| 1 | gateway na borda + cripto multi-corretora + B3/EUA via proxy + cache | Workers |
| 2 | motor de gráfico sem TV + multi-gráfico + comparação | fase 1 |
| 3 | D1: contas, listas, alertas persistidos, planos prontos (sem cobrar) | fase 1 |
| 4 | cobrança (Stripe/Pix) e limites por plano | fase 3 |
| 5 | dados licenciados (tempo real B3, on-chain premium) | contrato comercial |
