# Chartix — Plano de Escalabilidade

> **Base:** HEAD `ffa4693`, medido em 10/12/2026; documentação oficial de Cloudflare/Binance. Separamos três categorias: **(M) medido no Chartix**, **(O) limite oficial de plataforma**, **(N) não medido**. Projeções não são tratadas como medição.

## 1. Resumo

| Recurso | Valor | Tipo/fonte |
|---|---:|---|
| Candles na carga inicial por painel | 500 | M — `motor.ts:88` no snapshot final |
| Limite aceito por `fetchCandles` | 1.000 | M — `market.ts:34,75-84` |
| Candles por requisição MTF | 300 | M — `motor.ts:833` no snapshot final |
| Painéis simultâneos | 16 | M — `motor.ts:971` no snapshot final |
| Candles replicados em 16 painéis | 8.000 | M derivado — 16×500 |
| Mensagens Binance `kline_1m` | 0,4128 msg/s | M — 12 msgs/26,649 s |
| Intervalo WS médio/mín/máx | 1.999,6/1.970/2.035 ms | M |
| FPS com 16 painéis | **não medido** | N |
| Memória real com 16 painéis | **não medido** | N |
| Requests Workers Free | 100.000/dia | O |
| CPU Workers Free | 10 ms/invocação | O |
| Rows lidas D1 Free | 5.000.000/dia | O |
| Rows escritas D1 Free | 100.000/dia | O |
| D1 Free: banco / conta | 500 MB / 5 GB | O |
| D1 Paid excedente | US$ 0,001/milhão lidas; US$ 1,00/milhão escritas | O |
| Workers Paid | base US$ 5/mês; 10 M req/mês inclusas | O |

## 2. Limites oficiais da plataforma

### 2.1 Workers / Pages Functions

| Limite | Free | Paid/Standard |
|---|---:|---:|
| Requisições | 100.000/dia | 10 M/mês incluídas + US$ 0,30/milhão excedente |
| CPU | 10 ms/invocação | 30 M ms/mês incluídos; padrão 30 s/invocação |
| Memória | 128 MB | 128 MB |
| Subrequests | 50/invocação | 10.000/invocação |
| Conexões simultâneas | 6 | 6 |
| Variáveis | 64/Worker, 5 KB cada | 128/Worker |
| Tamanho do script | 64 MiB | 64 MiB |

Pages Functions contam contra a cota Workers. Requests a assets estáticos servidos pelo Workers Static Assets são gratuitas; no Pages, Pages Functions usam o plano Workers.

### 2.2 D1

| Limite | Free | Paid |
|---|---:|---:|
| Rows lidas | 5 M/dia | 25 B/mês incluídos + US$ 0,001/milhão |
| Rows escritas | 100.000/dia | 50 M/mês incluídos + US$ 1,00/milhão |
| Storage | 5 GB/conta | 5 GB incluídos + US$ 0,75/GB-mês |
| Banco | 500 MB | 10 GB |
| Bancos/conta | 10 | 100.000 incluídos |
| Queries/Worker | 50 | 1.000 |
| Resultado de query | 50 MB | 50 MB |
| Duração de query | 30 s | 30 s |

D1 cobra rows **varridas**, não apenas retornadas; índice reduz rows lidas, mas acrescenta escrita da linha de índice. Cada banco é single-threaded.

### 2.3 Pages e armazenamento auxiliar

| Recurso | Limite oficial relevante |
|---|---|
| Pages Free | 500 builds/mês; 20.000 arquivos/site; timeout de build 20 min |
| Workers KV Free | 100.000 reads/dia; 1.000 writes/dia; 1 GB storage |
| R2 Free | 10 GB-mês storage; 1 M Class A/mês; 10 M Class B/mês; egress grátis |

## 3. Motor gráfico

### 3.1 Candles por painel

| Métrica | Valor | Evidência |
|---|---:|---|
| Carga inicial | 500 | `motor.ts:88` no snapshot final |
| Máximo aceito | 1.000 | `market.ts:34,75-84` |
| MTF por timeframe | 300 | `motor.ts:833` no snapshot final |
| Payload de 500 candles | 89.952 bytes | requisição Binance medida em 10/12/2026 |
| Candles copiados para 16 painéis | 8.000 | 16×500, derivado do código |

Para timeframe personalizado, `market.ts:148-151` busca `limit × fator` e agrega no cliente. Portanto, o teto lógico de uma requisição base pode ser influenciado pelo fator; a validação atua no limite solicitado antes da decomposição. Com 500 e fator >2, a chamada interna pode pedir mais de 1.000. **Impacto de payload/cota para esse caso: não medido.**

### 3.2 Painéis simultâneos

| Métrica | Valor | Fonte |
|---|---:|---|
| Limite | 16 | `motor.ts:971`: clamp 1..16 |
| Instâncias | 1 `ChartEngine` por painel | `motor.ts:981-991` |
| Opções de grade | 16, 9, 4, 1 | UI em `Motor.astro`/`motor.ts` |
| FPS efetivo | **não medido** | requer navegador/GPU |
| Memória efetiva | **não medido** | requer navegador |

### 3.3 Atualizações por segundo

Medição fresca de 10/12/2026 contra `wss://stream.binance.com:9443/ws/btcusdt@kline_1m`:

| Métrica | Valor |
|---|---:|
| Mensagens | 12 |
| Duração | 26,649 s |
| Taxa | 0,4128 msg/s |
| Intervalo médio | 1.999,6 ms |
| Mínimo / máximo | 1.970 / 2.035 ms |

Cada mensagem chama `atualizarVela` em todos os painéis (`motor.ts:891`). Logo:

| Painéis | Redesenhos derivados/s |
|---:|---:|
| 1 | 0,413 |
| 4 | 1,651 |
| 16 | 6,605 |

Esses são **redesenhos derivados**, não FPS. Tempo de `draw()` e FPS: **não medido**.

### 3.4 CPU de indicadores

Benchmark anterior registrado, N=1.000 candles:

| Indicador | ms/execução | Indicador | ms/execução |
|---|---:|---|---:|
| `obv` | 0,021 | `atr` | 0,045 |
| `ema` | 0,034 | `rsi` | 0,047 |
| `vwap` | 0,035 | `sma` | 0,057 |
| `wma` | 0,039 | `macd` | 0,081 |
| `adx` | 0,125 | `bollinger` | 0,224 |
| `stochastic` | 0,326 | — | — |

Custo real de um ciclo completo em 16 painéis: **não medido**; multiplicar benchmarks por quantidade de indicadores não substitui medição do motor.

## 4. WebSocket e REST Binance

### 4.1 Transporte

| Métrica | Valor | Fonte |
|---|---:|---|
| Conexões WS/sessão | 1 | `motor.ts:870,907-909` |
| Ativos sem WS | somente `*USDT` | `motor.ts:901-904` |
| Reconexão | 3 s fixos, sem jitter | `motor.ts:935-938` |
| Intervalo para klines ≥1m | ~2 s medidos | §3.3 |
| Latência do tick individual | **não medido** | stream é candle, não trade |
| Conexões simultâneas para muitos usuários | **não medido** | NAT/IP compartilhado |

### 4.2 Consumo REST por sessão

| Evento | Chamadas/hora | Peso/hora |
|---|---:|---:|
| Candles iniciais, limit 500 (cache local de 30 s pode repetir a chamada em reload) | 1 por carga sem cache | 2 |
| MTF visível: 9 timeframes a cada 30 s | 9×120 = 1.080 | 2.160 |
| Vigia de ticker a cada 15 s | 240 | 240 (1 por chamada, segundo especificação da Binance) |
| Watchlist/ticker 24h a cada 20 s | 180 | 180 |
| **Total com MTF aberto** | **~1.501** | **~2.582** |

Sem MTF aberto: **~421 chamadas/hora**, peso **~422**. Esses são **derivados do código e dos limites da Binance**; não são tráfego medido em produção.

Para Vários usuários atrás do mesmo IP, o limite Binance é compartilhado. Capacidade multiusuário/NAT: **não medido**.

## 5. Pages Functions e gate de autenticação

### 5.1 Requisições por carga

A estrutura de produção medida anteriormente é: `/chart/` referencia 3 assets + 1 HTML; favicon pode ser mais 1. Logo, uma carga fria pode invocar o Functions 5 vezes.

| Cenário | Invocações/carga | Cargas/dia no Free (100.000) |
|---|---:|---:|
| Assets frios + favicon | 5 | 20.000 |
| Assets cache + favicon | 2 | 50.000 |
| Tudo em cache | 1 | 100.000 |

O comportamento exato após cache é dependente de configuração/CF: **não medido novamente nesta coleta**. A observação de produção registrada no repositório é que assets frios recebem 401 e um asset antigo aquecido retornou 200.

### 5.2 Mitigação

`functions/_routes.json` excluindo `/_astro/*`, `favicon.svg`, `robots.txt` e `sitemap*.xml` do Functions reduziria a invocação de página para uma, ao custo de tornar assets públicos. O arquivo não existe no HEAD e o efeito **não foi medido**.

## 6. Custo D1

### 6.1 Rows por operação (modelo de cobrança oficial)

| Operação | Rows lidas | Rows escritas |
|---|---:|---:|
| `GET /api/state?chave=` por PK | 1 | 0 |
| `GET /api/state` global, sem `LIMIT` | N (tabela inteira) | 0 |
| `GET /api/alerts` com `LIMIT 200` e filtro sem índice | ≤200 retornadas, varredura pode ser N | 0 |
| `GET /api/layouts` com `LIMIT 100` | ≤100 retornadas, varredura pode ser N | 0 |
| `GET /api/watchlist` | N | 0 |
| `POST /api/state` upsert | 0* | 1 + linhas de índice se houver |
| `POST /api/alerts` | 0 | 1 |
| `DELETE /api/alerts` (soft delete) | 0 | 1 |

`*`upsert pode ler a PK durante a operação; o detalhe de `rows_read` retornado pelo D1 remoto é **não medido**.

### 6.2 Latência

Latência do D1 remoto: **não medida** (sem credencial Wrangler). Latência SQLite local só serve como proxy de complexidade e não deve ser publicada como latência de produção.

### 6.3 Projeção por perfil

Premissa explícita: 8 sessões de 1 h/usuário/dia; 414 rows lidas e 3 escritas por sessão, conforme modelo anterior. **Não é medição de produção.**

| Usuários | Rows lidas/dia | % de 5 M | Rows escritas/dia | % de 100 k |
|---:|---:|---:|---:|---:|
| 1 | 3.312 | 0,07% | 40 | 0,04% |
| 100 | 331.200 | 6,6% | 4.000 | 4,0% |
| 500 | 1.656.000 | 33,1% | 20.000 | 20,0% |
| 1.000 | 3.312.000 | 66,2% | 40.000 | 40,0% |

Com 5 invocações de página/sessão + 9 chamadas API/sessão, 1.000 usuários × 8 sessões = 112.000 requests/dia, acima do Free. É uma **projeção**, não capacidade validada.

## 7. Custo financeiro

| Plano/item | Preço oficial |
|---|---:|
| Pages + Workers + D1 Free | US$ 0/mês dentro das cotas |
| Workers Paid | US$ 5/mês base; 10 M req/mês incluídas |
| D1 excedente | US$ 0,001/milhão rows lidas; US$ 1,00/milhão rows escritas |
| D1 storage excedente | US$ 0,75/GB-mês |
| R2 Free | 10 GB-mês; 1 M Class A; 10 M Class B/mês |

Custo real do Chartix: **não medido** porque não há dashboard de usage consultado.

## 8. Mitigações priorizadas

| # | Mitigação | Gargalo | Evidência do ganho | Estado |
|---:|---|---|---|---|
| M1 | `_routes.json` para assets públicos | Requests Workers | Projeção 5→1 invocação/carga | Proposta, não testada |
| M2 | Suspender polling de ticker quando WS estiver ativo | Peso Binance | Remove 240 calls/h derivados | Proposta |
| M3 | Índice de alertas/layouts + `LIMIT` no estado | Rows lidas D1 | Reduz varredura conforme plano D1 | Proposta |
| M4 | Backoff exponencial com jitter | Reconexão em massa | Evita sincronia de 3 s | Proposta |
| M5 | Rate limit no login | Brute force | Capacidade real depende do store | Proposta |
| M6 | Migrar schema versionado | Auditabilidade | Estado atual é DDL em runtime | Working tree não publicado |
| M7 | `usuario_id`/identidade | Multiusuário | Estado atual é global | Proposta |
| M8 | Benchmark de 16 painéis | Desempenho | FPS/memória hoje **não medidos** | Proposta |

## 9. Gatilhos

| Gatilho | Limite | Ação |
|---|---:|---|
| Requests Workers | 70% de 100.000/dia | Auditar M1/M2; avaliar Paid |
| Rows lidas D1 | 70% de 5 M/dia | Auditar M3 |
| Rows escritas D1 | 70% de 100 k/dia | Auditar índices |
| Storage D1 | 70% de 5 GB | Auditar retenção |
| Peso Binance | 70% de 6.000/min | Auditar M2/cache |
| FPS 16 painéis | <30 FPS | Medir e avaliar WebGL; base atual **não medida** |
| Latência D1 | >200 ms | Medir; base atual **não medida** |

## 10. O que este documento não afirma

- Não afirma FPS, memória ou estabilidade com 16 painéis: **não medido**.
- Não afirma latência remota do D1: **não medido**.
- Não afirma tráfego ou custo real em produção: **não medido**.
- Não afirma “1.000 usuários suportados”: é apenas projeção com premissas.
- Não transforma limites oficiais de plataforma em capacidade já alcançada pelo Chartix.

## 11. Referências

- Workers pricing/limits: <https://developers.cloudflare.com/workers/platform/pricing/> · <https://developers.cloudflare.com/workers/platform/limits/>
- D1 pricing/limits: <https://developers.cloudflare.com/d1/platform/pricing/> · <https://developers.cloudflare.com/d1/platform/limits/>
- Pages limits: <https://developers.cloudflare.com/pages/platform/limits/>
- Binance WS/REST: <https://developers.binance.com/docs/binance-spot-api-docs/web-socket-streams> · <https://developers.binance.com/docs/binance-spot-api-docs/rest-api/limits>
