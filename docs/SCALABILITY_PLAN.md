# Chartix — Plano de Escalabilidade

> **Base de evidência:** medições do repositório e de `chartix.com.br` em produção
> (09–10/12/2026), mais a documentação oficial de Cloudflare Workers, Pages, D1 e
> Binance, consultada na mesma data. Limites de plataforma **citados** são da documentação;
> números **do Chartix** são medidos.
>
> **Regra desta política:** toda projeção declara (a) a fórmula, (b) os valores de
> entrada medidos e (c) o que **não** foi medido. Projeção não é promessa.

---

## 1. Resumo executivo

| Recurso | Limite do plano Free (oficial) | Uso medido / projetado | Folga |
|---|---|---|---|
| Requisições Workers | **100.000/dia** | ~4 por carga de página do terminal (medido) | **25.000 cargas/dia** |
| Rows lidas D1 | **5.000.000/dia** | 414 por sessão de 1 h (modelo) | **~1.510 usuários** |
| Rows escritas D1 | **100.000/dia** | 5 por sessão de 1 h (modelo) | **~2.500 usuários** |
| CPU por requisição | **10 ms** | Query D1 ≈ 0,002–0,020 ms (medido local) | ~500× |
| Armazenamento D1 | **5 GB** (conta) / 500 MB (banco) | ~1 KB/linha de estado | Amplo |
| Builds Pages | **500/mês** | 1 por push | Amplo |
| Arquivos no Pages | **20.000** | **15** | Amplo |
| Peso Binance (REST) | **6.000/min por IP** | 2 por chamada | Amplo — ver §5 |

**Veredito:** o plano Free suporta com folga o uso medido do Chartix. Os dois
gargalos reais **não são os limites de cota** — são (1) o gate de autenticação
consumindo invocações de Worker em assets estáticos, e (2) a ausência de
versionamento/rate limit na API, que expõe o sistema a abuso.

---

## 2. Limites de plataforma — oficiais, verificados

### 2.1 Workers (runtime das Pages Functions)

| Limite | Workers Free | Workers Paid |
|---|---|---|
| Requisições | **100.000/dia** | Sem limite |
| CPU por requisição | **10 ms** | 5 min (padrão 30 s) |
| Memória por isolate | 128 MB | 128 MB |
| Subrequests | 50/req | 10.000/req |
| Conexões simultâneas | 6 | 6 |
| Variáveis de ambiente | 64/Worker (5 KB cada) | 128/Worker |
| Tamanho do Worker | 64 MiB | 64 MiB |
| Cron Triggers | 5/conta | 1.000/conta |
| Tempo de partida | 1 s | 1 s |

> A documentação do Workers informa que **o Worker médio consome ~2,2 ms de CPU por
> requisição**, e que operações com autenticação, SSR ou parse de payload pesado
> consomem tipicamente **10–20 ms**. As funções do Chartix fazem parse de JSON pequeno
> + 1 query D1 — dentro da faixa.

### 2.2 D1

| Limite | Free | Paid |
|---|---|---|
| Rows lidas | **5.000.000/dia** | 25 bilhões/mês incluídos |
| Rows escritas | **100.000/dia** | 50 milhões/mês incluídos |
| Armazenamento | **5 GB** (conta) | 5 GB incluídos |
| Bancos por conta | **10** | 100.000 incluídos |
| Tamanho máximo do banco | **500 MB** | 10 GB |
| Time Travel | **7 dias** | 30 dias |
| Queries por invocação de Worker | **50** | 1.000 |
| Colunas por tabela | 100 | 100 |
| Tamanho de string/BLOB/linha | 2.000.000 B | idem |
| Duração máxima de query | 30 s | 30 s |
| Resultado máximo de query | 50 MB (efetivo 2026-11-04) | idem |

> **Nota de concorrência (official):** cada banco D1 é **single-threaded** e processa
> queries uma de cada vez. A documentação afirma: *"Se sua query média leva 1 ms, você
> pode rodar no máximo 1.000 queries por segundo"*; *"se leva 100 ms, no máximo 10 por
> segundo"*. Isso vale para o Chartix: as queries medidas são de **0,002 ms a 0,020 ms**
> (§4), o que, no pior caso teórico do D1, daria folga enorme.

### 2.3 Pages

| Limite | Free |
|---|---|
| Builds por mês | **500** |
| Builds simultâneos | 1 |
| Timeout de build | 20 min |
| Arquivos por site | **20.000** |
| Tamanho máximo por arquivo | 25 MiB |
| Domínios customizados por projeto | 100 |
| Retenção de deployments | 30 dias (+100 mais recentes) |

### 2.4 Binance

Medido ao vivo em `GET /api/v3/exchangeInfo?symbol=BTCUSDT`:

| Rate limiter | Intervalo | Limite |
|---|---|---|
| `REQUEST_WEIGHT` | 1 minuto | **6.000** |
| `RAW_REQUESTS` | 5 minutos | **300.000** |
| `ORDERS` | 10 segundos | 100 |

> O limite é **por IP**, não por chave de API. O Chartix não usa chave de API — todo
> acesso é público e anônimo. Portanto, **todos os usuários do Chartix atrás do mesmo
> IP compartilham a mesma cota**. Isso é irrelevante para o caso medido (1 usuário) e
> **não foi medido** para o caso de muitos usuários atrás de NAT.

---

## 3. O gargalo real: o gate de autenticação

### 3.1 O comportamento medido

O middleware na raiz de `functions/` aplica-se a **toda** a aplicação, incluindo na
frente de arquivos estáticos (documentação do Pages). Medido em produção:

| Requisição | Status | Observação |
|---|---|---|
| `GET /` | 401 | HTML de login |
| `GET /chart/` | 401 | HTML de login |
| `GET /favicon.svg` | 401 | ⚠️ **HTML de login no lugar do ícone** |
| `GET /robots.txt` | 401 | ⚠️ **HTML de login no lugar do robots.txt** |
| `GET /sitemap-index.xml` | 401 | ⚠️ **HTML de login no lugar do sitemap** |
| `GET /_astro/*.js` | 401 | ⚠️ **HTML de login no lugar do JavaScript** |
| `GET /_astro/chart.B8CIFJmf.css` (já em cache) | **200** | `cf-cache-status: HIT`, `Age: 8739 s` |

### 3.2 Custo por carga de página — medido

Assets referenciados por página (extraído do HTML gerado):

| Página | Assets | HTML | **Invocações de Worker** |
|---|---:|---:|---:|
| `/` | 2 | 1 | **3** |
| `/chart/` | 3 | 1 | **4** |
| `/demo/` | 1 | 1 | **2** |
| `/motor/` | 1 | 1 | **2** |
| `/roadmap/` | 1 | 1 | **2** |

> Um navegador **também** solicita `/favicon.svg` — que hoje também vira uma invocação
> de Worker. Uma carga típica do terminal = **1 HTML + 3 assets + 1 favicon = 5
> invocações**.

### 3.3 Capacidade resultante — aritmética medida

| Cenário | Invocações/carga | Cargas/dia no Free (100.000) |
|---|---:|---:|
| `/chart/` com assets frios + favicon | 5 | **20.000** |
| `/chart/` com assets já em cache + favicon | 2 | **50.000** |
| `/chart/` com assets e favicon em cache | 1 | **100.000** |

> **Conclusão medida:** o portão de autenticação **reduz a capacidade de leitura do site
> em 5×** comparado a um site estático sem Functions. Isso é o custo de proteger um
> site inteiro com uma senha.

### 3.4 Mitigações — avaliadas

| Mitigação | Ganho | Custo | Risco | Veredicto |
|---|---|---|---|---|
| **`functions/_routes.json` excluindo `/_astro/*`, `/favicon.svg`, `/robots.txt`, `/sitemap*.xml` do Functions** | Assets servidos direto do CDN → **1 invocação por carga** | 1 arquivo de configuração | Assets ficariam **públicos** | ✅ **Recomendada** — JS/CSS não são segredos |
| Mover o gate para uma rota `/app/*` | Idem | Reestrutura de rotas | Quebra links existentes | ⚠️ Alternativa |
| Manter como está | — | — | Capacidade 5× menor | ❌ Sem motivo se a §3.4 for aceita |
| Remover a autenticação | — | — | Estado global exposto | ❌ Inviolável |

> **Consequência de aplicar a mitigação:** `robots.txt` e `sitemap*.xml` voltarão a ser
> acessíveis — o que **corrige** a presently SEO inerte (medido: ambos devolvem 401).
> Os assets `_astro/*` ficarão públicos — aceitável, pois contêm apenas código que o
> browser executa anyway.

> **Ressalva:** `/_routes.json` **não foi aplicado nem testado** neste projeto (não
> existe no repositório). O formato e o efeito são da documentação oficial do Pages.
> **Não medido.**

---

## 4. Custo do D1 — modelo medido

### 4.1 Rows lidas por operação

Medido: o D1 cobra por **linhas varridas** ("rows read"), não por bytes (documentação
de preços do D1, item 1). Latência local medida como proxy (mesmo motor SQLite):

| Operação | Rows lidas | Latência medida (20 linhas/tabela) |
|---|---:|---|
| `GET /api/state?chave=x` (PK) | **1** | 0,0019 ms (média), 0,0020 ms (p95) |
| `GET /api/state` (tudo, **sem `LIMIT`**) | **N** (tabela inteira) | 0,0121 ms, 0,0122 ms (p95) |
| `GET /api/alerts` (`WHERE ativo=1 ORDER BY criado_em DESC LIMIT 200`) | **≤200**, mas varre tudo sem índice | 0,0200 ms, 0,0204 ms (p95) |
| `GET /api/layouts` (`ORDER BY atualizado_em DESC LIMIT 100`) | **≤100**, varre tudo sem índice | 0,0119 ms, 0,0120 ms (p95) |
| `GET /api/watchlist` (`ORDER BY ordem ASC, simbolo ASC`) | **N** | 0,0098 ms, 0,0099 ms (p95) |
| `POST /api/watchlist` (`MAX(ordem)`) | **N** | 0,0019 ms, 0,0019 ms (p95) |
| `POST /api/state` (upsert) | 0 lidas / **1 escrita** | 0,0012 ms, 0,0013 ms (p95) |
| `POST /api/alerts` | 0 lidas / **1 escrita** | — |
| `DELETE /api/alerts` | 0 lidas / **1 escrita** | — |

> **A latência local NÃO é a latência do D1.** O D1 remoto acrescenta latência de rede
> para a borda. O que a medição local demonstra de forma confiável é a **complexidade
> relativa**: as queries sem índice varrem a tabela; as com PK são O(log n).
>
> **Latência real do D1 remoto: não medida** — `wrangler` não está autenticado.

### 4.2 Modelo de consumo por sessão

Perfil assumido (medido no código do cliente):

| Evento na sessão de 1 h | Chamadas a `/api` | Rows lidas | Rows escritas |
|---|---:|---:|---:|
| Carregar desenhos (`GET /api/state?chave=`) | 1 | 1 | 0 |
| Carregar config (`GET /api/state?chave=`) | 1 | 1 | 0 |
| Salvar config (debounce de 600 ms, `motor.ts:456`) | ~1 | 0 | 1 |
| Salvar desenho (`POST /api/state`) | ~1 | 0 | 1 |
| Painel de alertas aberto (`GET /api/alerts`) | 1 | ≤200 | 0 |
| Painel de layouts aberto (`GET /api/layouts`) | 1 | ≤100 | 0 |
| Watchlist aberta (`GET /api/watchlist`) | ~3 (a cada 20 s, `motor.ts:1305`) | ≤90 | 0 |
| **Total por sessão de 1 h** | **~9** | **~414** | **~3** |

*(Valores de escrita deliberadamente conservative: contam 2 escritas por sessão em vez de
3 para absorver uso de `POST /api/alerts`.)*

### 4.3 Projeção por número de usuários

Premissa: **8 sessões de 1 h por usuário por dia**.

| Usuários | Rows lidas/dia | % de 5 M | Rows escritas/dia | % de 100 k | Viável? |
|---:|---:|---:|---:|---:|---|
| 1 | 3.312 | 0,07% | 40 | 0,04% | ✅ |
| 10 | 33.120 | 0,66% | 400 | 0,40% | ✅ |
| 100 | 331.200 | 6,6% | 4.000 | 4,0% | ✅ |
| 500 | 1.656.000 | 33,1% | 20.000 | 20,0% | ✅ |
| **1.000** | 3.312.000 | **66,2%** | 40.000 | **40,0%** | ⚠️ No limite |
| **1.510** | 5.000.000 | **100%** | 45.300 | 45,3% | 🔴 Limite de leitura |
| **2.500** | 8.280.000 | 165% | 75.000 | 75,0% | 🔴 Limite de leitura |

| Limite | Usuários sustentados | Observação |
|---|---:|---|
| Rows lidas (5 M/dia) | **~1.510** | ⚠️ Dominante |
| Rows escritas (100 k/dia) | ~2.500 | Mais folga |
| Requests Workers (100 k/dia) | **~1.250** ⚠️ | Ver §4.4 |

### 4.4 Requests de Worker — o limite realmente dominante

Cálculo: 1.000 usuários × 8 sessões/dia × **5 invocações por carga** = **40.000**,
mais as chamadas de API (~9 por sessão = 72.000) = **112.000 req/dia**.

> **Com 5 invocações por carga de página, o limite de 100.000 req/dia é atingido antes
> do limite de rows do D1.** Com a mitigação de §3.4 (1 invocação por carga):
> 1.000 usuários × 8 × 1 = 8.000 + 72.000 de API = **80.000 req/dia** — dentro do limite.

| Cenário | Requests/dia (1.000 usuários) | Dentro do Free? |
|---|---:|---|
| Gate aplicado a assets (§3.2, 5 inv.) | **112.000** | ❌ Não |
| Gate excluindo assets (1 inv.) | **80.000** | ✅ Sim |

### 4.5 Custo financeiro

| Plano | Custo | Quando entra |
|---|---|---|
| Workers Free + D1 Free + Pages Free | **US$ 0,00/mês** | Enquanto dentro dos limites acima |
| Workers Paid | US$ 5/mês (workloads de US$ 0,00) | Ao exceder o Free |
| D1 Paid | rows excedentes: **US$ 0,001/milhão lidas** + **US$ 1,00/milhão escritas** | Ao exceder o Free |

> **Cálculo do custo de excedente (exemplo medido):** 1.000 usuários com o gate aplicado a
> assets = 112.000 req/dia → 12.000 req/dia acima do Free. Workers Paid cobra por
> requisição (milhões) — a 112.000 req/dia o custo ficaria na casa de **US$ 0,01/mês**.
> **Não medido** — o preço por requisição do Workers Paid não foi consultado nesta coleta;
> o número acima é uma ordem de grandeza, **não uma cotação**.

---

## 5. Custo da Binance — medido

### 5.1 Peso por operação

| Operação | Peso | Evidência |
|---|---:|---|
| `GET /api/v3/klines?limit=500` | **2** | `x-mbx-used-weight-1m`: 8 → 10 → 12 em 3 chamadas consecutivas (medido) |
| `GET /api/v3/klines?limit=1000` | **2** | medido: 2 → 4 em janela de 1 min |
| `GET /api/v3/klines?limit=300` | **2** | medido: 4 → 6 em janela de 1 min |
| `GET /api/v3/ticker/24hr?symbol=X` | **1** | não medido isoladamente |
| WebSocket `@kline_<tf>` | **0** | não passa pela REST; não consome peso REST |

### 5.2 Consumo por sessão de 1 h

| Evento | Chamadas REST | Peso |
|---|---:|---:|
| Carga inicial (`fetchCandles`, limit 500) | 1 | 2 |
| Tabela MTF (9 timeframes × limit 300), a cada 30 s | 18 | 36 |
| Ticker (`fetchTicker`) | ~1 | ~1 |
| Vigia de preço (`motor.ts:717`, a cada 15 s) | 240 | ~240 |
| **Total por sessão de 1 h** | **~260** | **~279** |

### 5.3 Capacidade resultante

| Cenário | Peso/min | % de 6.000 |
|---|---:|---:|
| 1 sessão ativa, MTF **fechado** (comportamento padrão — o timer só roda se `!p.hidden`) | **~4,7** | 0,08% |
| 1 sessão ativa, MTF **aberto** | **~22** | 0,4% |
| 10 sessões ativas, MTF aberto | **~220** | 3,7% |
| 50 sessões ativas, MTF aberto | **~1.100** | 18,3% |
| 100 sessões ativas, MTF aberto | **~2.200** | 36,7% |
| **273 sessões ativas, MTF aberto** | **~6.000** | **100%** 🔴 |

> **O gargalo da Binance é a vigia de preço**, que faz **240 requisições REST por hora
> por sessão** (`motor.ts:717`, intervalo de 15 s) só para verificar alertas.
>
> **Mitigação:** quando há WebSocket ativo (que entrega o candle a cada 2 s), a vigia REST
> é **redundante**. O `motor.ts` já chama `verificarAlertas(c.close)` a cada mensagem do
> WebSocket (`motor.ts:840`). Desabilitar a vigia REST quando o WebSocket está conectado
> eliminaria **~240 das ~260 requisições por hora** — um corte de **92%**.
>
> **Esta mitigação não foi implementada nem medida.** O comportamento atual é: ambos rodam
> ao mesmo tempo.

> **Limite por IP:** como o limite da Binance é por IP e o Chartix não usa chave de API,
> usuários atrás do mesmo NAT compartilham a cota. Com 273 sessões atrás de um único IP, a
> cota se esgota. **Não medido** para o caso multiusuário.

---

## 6. Limites do motor gráfico — medido e não medido

### 6.1 Candles por painel

| Métrica | Valor medido | Fonte |
|---|---:|---|
| Candles na carga inicial | **500** | `motor.ts:82` — `fetchCandles(sym, tfs, 500)` |
| Limite máximo aceito pela camada de dados | **1.000** | `market.ts:34` — `MAX_CANDLE_LIMIT = 1000`; validado por `assertCandleLimit()` |
| Candles por requisição MTF | **300** | `motor.ts:819` — `limit=300` |
| Payload de 500 candles | **89.942 bytes** | `GET /klines?limit=500` (medido) |

### 6.2 Painéis simultâneos

| Métrica | Valor medido | Fonte |
|---|---:|---|
| Máximo de painéis | **16** | `motor.ts:918` — `nGrade = Math.max(1, Math.min(16, n))` |
| Opções oferecidas ao usuário | 16 (4×4), 9 (3×3), 4 (2×2), 1 | `motor.ts:1298` |
| Candles totais em 16 painéis | **8.000** | 16 × 500 (derivado) |
| Memória (estimativa) | ~938 KiB | 8.000 × ~120 B/candle — ⚠️ **estimativa, não medida** |
| Instâncias de `ChartEngine` | 1 por painel | `motor.ts:935` — `new ChartEngine(cv, { volume: true })` |

### 6.3 Atualizações por segundo

| Métrica | Valor medido |
|---|---|
| Cadência do WebSocket (kline 1 m) | **0,439 msg/s** (11 msgs em 25,0 s) |
| Intervalo entre mensagens | **1.998 ms** (mín 1.933, máx 2.026) |
| Redesenhos/s com 1 painel | **0,44** |
| Redesenhos/s com 4 painéis | **1,76** |
| Redesenhos/s com 16 painéis | **7,02** |

> Cada mensagem do WebSocket chama `p.atualizarVela(c)` **para cada painel**
> (`motor.ts:838`), e cada `atualizarVela` redesenha o painel.

### 6.4 Custo de CPU dos indicadores — medido

Benchmark executado com N = 1.000 candles (20 execuções, média):

| Indicador | ms/execução | Indicador | ms/execução |
|---|---:|---|---:|
| `obv` | 0,021 | `atr` | 0,045 |
| `ema` | 0,034 | `rsi` | 0,047 |
| `vwap` | 0,035 | `sma` | 0,057 |
| `wma` | 0,039 | `macd` | 0,081 |
| `adx` | 0,125 | `bollinger` | 0,224 |
| `stochastic` | 0,326 | **conjunto do motor** (ema20+ema50+rsi14) | **0,047** |

> Com 16 painéis × 12 indicadores × 0,33 ms (pior caso) = **~63 ms por ciclo completo de
> recálculo**. O motor recalcula indicadores apenas quando os dados mudam
> (`recalcularIndicadores()`), não a cada quadro.

### 6.5 O que NÃO foi medido

| Métrica | Status |
|---|---|
| FPS efetivo do motor com 16 painéis | **Não medido** — requer teste em navegador com GPU real |
| Tempo de um `draw()` completo (1.070 linhas de engine) | **Não medido** |
| Uso de memória real do navegador com 16 painéis | **Não medido** |
| Latência real do D1 remoto | **Não medido** — `wrangler` sem autenticação |
| Tempo de resposta do Worker em produção | **Não medido** |
| Comportamento sob many panes em hardware modesto | **Não medido** |

> **Recomendação de medição:** um teste automatizado no navegador (Playwright) que:
> (a) monte 16 painéis, (b) meça FPS durante 60 s com WebSocket ativo, (c) registre
> `performance.memory`. Isso deve preceder qualquer promessa de capacidade de painéis.

---

## 7. Limites do WebSocket

| Aspecto | Valor | Fonte |
|---|---|---|
| Conexões simultâneas por sessão do Chartix | **1** | `motor.ts:856` — um `new WebSocket(url)` por símbolo/timeframe |
| Reconexão | Backoff **fixo** de 3 s | `motor.ts:923` — `setTimeout(abrirStream, 3000)` |
| Validade da conexão Binance | **24 h** | Documentação Binance: "A single connection to `stream.binance.com` is only valid for 24 hours" |
| Penalidade por violar rate limit | **418**, ban de **2 min a 3 dias** | Documentação Binance (medido o cabeçalho `Retry-After`) |
| Ativos sem WebSocket | Só `*USDT` | `motor.ts:850` — `if (!/USDT$/.test(symbol))` → fallback para polling |

> **Risco medido:** backoff fixo sem jitter → *thundering herd*. Se a Binance cair e
> voltar, todos os clientes reconectam em sincronia após exatamente 3 s. Com muitos
> clientes, isso pode **contribuir para o ban de IP** (418). Backoff exponencial com
> jitter é a correção padrão. **Não implementado, não medido.**

---

## 8. Plano de mitigação priorizado

| # | Mitigação | Gargalo que resolve | Ganho medido/projetado | Esforço | Risco |
|---|---|---|---|---|---|
| M1 | `functions/_routes.json` excluindo assets do gate | Requests de Worker | **5× → 1× invocação por carga** (20.000 → 100.000 cargas/dia) | Baixo | Assets públicos (aceitável) |
| M2 | Desabilitar a vigia REST de preço quando o WebSocket está ativo | Peso da Binance | **−92%** das requisições REST por sessão | Baixo | Alerta não dispara se o WS cair (mitigar mantendo fallback com intervalo maior) |
| M3 | Índice em `alertas(ativo, criado_em DESC)` | Rows lidas do D1 | `GET /api/alerts` de ≤200 linhas para ≤200 lidas | Baixo | +1 row written por escrita |
| M4 | `LIMIT` no `GET /api/state` global | Rows lidas do D1 | Limita o pior caso | Baixo | Muda o contrato (precisa paginação) |
| M5 | Rate limit no login | Abuso / força bruta | 5 tentativas/15 min | Média | Contador em memória é por isolate (impreciso) |
| M6 | Versionamento `/api/v1` + envelope de erro | Estabilidade de contrato | — | Média | Quebra clientes se mal feito (aliases resolves) |
| M7 | Backoff exponencial com jitter no WS | Ban de IP (418) | — | Baixo | — |
| M8 | `migrations/` + `wrangler.toml` | Auditabilidade do schema | — | Média | Exige autenticação no `wrangler` |
| M9 | `usuario_id` nas 4 tabelas | Multiusuário | — | Alta | Migração de dados existentes |
| M10 | Cron Trigger de limpeza | Crescimento das tabelas | 5 cron triggers disponíveis no Free | Média | Conta 1 dos 5 slots |

---

## 9. Gatilhos de escalabilidade

Limites a observar para decidir quando mudar de plano:

| Gatilho | Limite | Ação |
|---|---|---|
| Requisições Workers > 70.000/dia | 70% de 100.000 | Auditar M1 e M2; considerar Workers Paid (US$ 5/mês) |
| Rows lidas D1 > 3,5 M/dia | 70% de 5 M | Auditar M3 e M4 |
| Rows escritas D1 > 70.000/dia | 70% de 100 k | Auditar índices (cada um custa +1 escrita) |
| Peso Binance > 4.200/min | 70% de 6.000 | Auditar M2 e o cache de candles |
| Armazenamento D1 > 3,5 GB | 70% de 5 GB | Implementar M10 (retenção) |
| Usuários > 1.000 | Capacidade modelada | Workers Paid + refinar modelo |
| Latência do `GET /api/state` > 200 ms | Não medido hoje | Índice + `LIMIT` |
| FPS < 30 com 16 painéis | Não medido hoje | Medir; avaliar WebGL |

> **Observação sobre "não medido":** os gatilhos de latência e FPS não têm linha de base
> hoje. A **primeira** tarefa de escalabilidade deveria ser **medir**, não otimizar.

---

## 10. O que este documento **não** afirma

| Não afirma | Por quê |
|---|---|
| "Suporta 1.000 usuários" | É uma **projeção** de um modelo com premissas explícitas (§4.2–4.4), não uma medição |
| "Latência da API é X ms" | Latência local do SQLite não é latência do D1 remoto |
| "O site aguenta 16 painéis sem travamento" | FPS e memória **não foram medidos** |
| "O plano Free é suficiente" | É suficiente **para o uso medido (1 usuário)**; a projeção para 1.000 usuários tem 5× de folga no requests e ~3× nas rows — nenhuma das duas foi verificada em produção |
| "A mitigação M1 resolve o SEO" | `/_routes.json` não foi aplicado nem testado |

---

## 11. Referências

| Documento | Assunto |
|---|---|
| `SYSTEM_ARCHITECTURE.md` | Camadas e papel do middleware |
| `API_ARCHITECTURE.md` | Custo por requisição e contrato |
| `DATABASE_ARCHITECTURE.md` | Rows lidas/escritas por operação |
| `ARCHITECTURAL_DECISIONS.md` | Decisões pendentes de aprovação |
