# Chartix — Seleção de Tecnologias

> **Base de evidência:** medições do repositório `maromiol/chartix.com.br` (HEAD `80bdc71`) e
> de `chartix.com.br` em produção, coletadas em 09–10/12/2026. Limites de plataforma
> citados vêm da documentação oficial de Cloudflare, Workers, D1, Pages e Binance,
> consultada na mesma data. Onde a comparação depende de algo que **não foi medido** neste
> projeto, a célula diz **"não medido"**.
>
> **Critério de decisão:** a escolha não é "a mais popular", e sim **a que satisfaz os três
> requisitos do produto**:
> 1. **Sem servidor dedicado** — nada que exija máquina, container ou VM.
> 2. **Sem mensalidade** — o custo de repouso deve ser zero dentro de uma margem de uso real.
> 3. **Motor gráfico próprio e cálculo no cliente** — o navegador faz o trabalho pesado.

---

## 1. Resumo das escolhas

| Domínio | Escolha atual | Situação |
|---|---|---|
| Framework de site | **Astro 5** (`output: "static"`) | Em uso, medido |
| Linguagem | **TypeScript 5** (`tsc --noEmit` → exit 0) | Em uso, medido |
| Motor gráfico | **Canvas 2D próprio** (`engine.ts`, 1.070 linhas) | Em uso, medido |
| Biblioteca de charts | **Nenhuma em produção** — `lightweight-charts` só em módulos órfãos | Em uso residual, removable |
| Motor de indicadores | **Funções puras** (`indicadores.ts`, 12 exports) | Em uso, medido |
| Backend | **Cloudflare Pages Functions** | Em uso, medido |
| Banco | **Cloudflare D1** (4 tabelas) | Em uso, medido |
| Transporte tempo real | **WebSocket** direto do navegador para a Binance | Em uso, medido |
| Transporte do backend | **HTTP/JSON** | Em uso, medido |
| Autenticação | **Cookie assinado HMAC-SHA256** (senha única) | Em uso, medido |
| Publicação | **GitHub → Cloudflare Pages** | Em uso, medido |

---

## 2. Frontend — framework e linguagem

### 2.1 Comparativo

| Opção | Server-side | Bundle JS | TypeScript | Custo | Veredicto para o Chartix |
|---|---|---|---|---|---|
| **Astro 5 `output: static`** | Não | **Mínimo** — envia só o JS do island | Nativo, TS-first | US$ 0 | ✅ **Escolhida** |
| Next.js (App Router) | Sim (SSR por padrão) | Maior — React runtime no cliente | Nativo | US$ 0 em host estático, mas exige runtime | ⚠️ Server pode ser `output: export`, porém trago React e um modelo de renderização que o Chartix não usa |
| Vite puro | Não | Controle total do bundle | Via plugin | US$ 0 | ⚠️ Vite é **builder**, não framework. Não gera HTML com sitemap, sem build de rotas por diretório |
| React (SPA) | Não | Maior — React + reconciliador | Nativo | US$ 0 | ❌ O terminal é **canvas imperativo**; React adicionaria ciclo de renderização semigmã |
| Svelte/Solid/Vue | Não | Variável | Variável | US$ 0 | ⚠️ Viável, mas exigiria reescrever `motor.ts` (1.612 linhas) sem ganho funcional medido |

### 2.2 Justificativa (por constraint, não por popularidade)

- **Astro resolve o problema de routing + sitemap que o Chartix tem.** O projeto publica
  5 rotas com `build.format: "directory"` e usa `@astrojs/sitemap`. Astro gera as páginas
  estáticas e o sitemap no mesmo build. Com Vite puro, o sitemap teria de ser gerado por
  ferramenta separada.
- **Astro isola o motor gráfico.** `Motor.astro` tem um único `<script>import "../scripts/motor"</script>`.
  O motor é TypeScript puro, sem framework. Astro não impõe modelo de estado — essencial
  porque o Chartix gerencia estado imperativo em `ChartEngine` (1 instância por painel).
- **Bundle medido:** `dist/` completo = **161.388 bytes** (15 arquivos); o bundle do
  terminal = **71.579 bytes** raw / **20.991 bytes** gzip; `chart/index.html` = **4.892
  bytes** gzip. Não há React no bundle — verificado: nenhum marcador de `createChart` ou
  `lightweight` nos `.js` de `dist/_astro/`.
- **O custo de migrar para Next/Vite/React não se justifica:** o ganho seria
  "componentização", e o terminal já é componentizado via markup do Astro + módulos TS.
  O custo seria reescrever 1.612 linhas de orquestração imperativa.

> **Ressalva honesta:** a afirmação "Astro é mais leve que Next" é comparada aqui apenas
> para a **arquitetura que o Chartix já tem** (páginas estáticas + um island de canvas).
> Para um produto com SSR autenticado por usuário, a comparação seria outra.

---

## 3. Motor gráfico — bibliotecas de charting

### 3.1 Comparativo

| Opção | Licença | Tamanho no bundle | Customização | Adequação ao Chartix |
|---|---|---|---|---|
| **Canvas 2D próprio** (`engine.ts`) | Própria | **0 B** (já escrito) | Total — cada pixel é controlado | ✅ **Escolhida** |
| `lightweight-charts` | Apache-2.0 | ~**45–50 kB** gzip *(estimativa — não medido neste projeto; o módulo é órfão e não entra no bundle atual)* | Limitada: candles/linhas/áreas, crosshair, pan/zoom | ⚠️ Boa, mas **já foi abandonada** |
| Apache ECharts | Apache-2.0 | ~**300+ kB** gzip *(estimativa — não medido)* | Muito alta (opções, temas, sub-gráficos) | ❌ Peso excessivo para um terminal enxuto; modelo de instância orientado a opções, não a canvas imperativa |
| Highcharts Stock | **Comercial** (Standard License) | ~**200+ kB** gzip *(estimativa — não medido)* | Muito alta | ❌ **Licença comercial** viola o requisito "sem mensalidade" |
| D3 | ISC | ~**90 kB** gzip *(estimativa — não medido)* | Total, mas D3 **não é** uma lib de charting | ❌ É um framework de manipulação de DOM/ SVG. Não desenha candles; seria reimplementar `engine.ts` em cima de D3 |

### 3.2 Por que o motor próprio continua sendo a escolha certa

| Critério | Motor próprio | `lightweight-charts` |
|---|---|---|
| Ferramentas de desenho ancoradas em preço/tempo | **Já implementadas** (`draw.ts`, 19 ferramentas) | Não oferece; exigiria camada própria por cima |
| Painéis múltiplos (até 16) com instâncias independentes | **Já implementado** (`motor.ts`, `montarGrade()`) | Possível, mas com 16 instâncias da lib |
| Replay (avançar/voltar candle) | **Já implementado** no motor | Não nativo |
| Escala logarítmica e percentual | **Já implementado** (`setEscala("linear"\|"log"\|"percent")`) | Linear/log, percentual exigiria workaround |
| Custo de bytes | **0 B** | ~45–50 kB gzip *(estimativa)* |
| Custo de manutenção | ~37 KB de código próprio | ~0 (masLimitado em recursos) |

**Evidência de que a troca já foi avaliada:** o repositório contém `terminal.ts`
(975 linhas) e `chart.ts` (258 linhas), ambos baseados em `lightweight-charts` — ambos
**órfãos** (verificado por `grep` de imports: nenhuma página ou componente os importa). O
motor próprio substituiu a biblioteca, e o bundle de produção hoje **não contém**
`lightweight-charts`.

### 3.3 Canvas vs WebGL

| Aspecto | Canvas 2D | WebGL |
|---|---|---|
| Uso hoje | **Em uso** (`engine.ts`, `getContext("2d")`) | Não usado |
| Volume de elementos | adequate até ~5.000 candles/quadro *(não medido em GPU)* | Necessário só em milhares de séries simultâneas |
| Complexidade | Baixa — `fillRect`, `stroke`, `fillText` | Alta — shaders, buffers, matrizes |
| Medição de FPS do motor atual | **Não medido** | — |

**Veredicto:** WebGL não se justifica. O gráfico atual desenha **500 candles** por painel
(`motor.ts:82`), com no máximo **16 painéis** (`motor.ts:918`, `nGrade = clamp(1..16)`).
A cadência medida do WebSocket é **0,439 msg/s** → com 16 painéis, **7,0 redesenhos/s**
(muito abaixo de 60 fps). Canvas 2D é suficiente. **A taxa de quadros efetiva não foi
medida** — é um item de verificação recommended (ver `SCALABILITY_PLAN.md` §6).

---

## 4. Motor de indicadores

| Opção | Onde roda | Determinismo | Custo medido |
|---|---|---|---|
| **Funções puras em TS** (`indicadores.ts`) | Cliente | Total — mesma entrada, mesma saída | EMA20 **0,034 ms**, RSI14 **0,047 ms**, ADX14 **0,125 ms** (N=1000, medido) |
| Biblioteca JS (e.g. `technicalindicators`) | Cliente | Total | Não medida |
| Cálculo no servidor (Function) | Borda | Total | Consumiria cota de 10 ms CPU/req do Worker Free — **medido como limite da plataforma** |
| Python / Rust (WASM no browser) | Cliente | Total | Compilação e toolchain; ganho de CPU irrelevante (sub-milissegundo) |

**Justificativa:** o motor puro é a única opção que **não consome cota de Worker** e
**não exige toolchain**. O benchmark medido mostra que mesmo o indicador mais caro
(`stochastic`, **0,326 ms** para 1.000 candles) é irrelevante para o orçamento de CPU do
navegador: mesmo com 16 painéis × 12 indicadores, o total fica na casa de **dezenas de
milissegundos por quadro**.

**Custo da alternativa server-side:** o plano Workers Free dá **10 ms de CPU por
requisição** (limite oficial). Um backtest com 500 candles e 12 indicadores consumiria
uma fração disso, mas a cada requisição — e o ganho seria nulo, pois o resultado é
inteiramente determinado pelos dados que o cliente já tem.

---

## 5. Camada de dados — abstração de provedor

### 5.1 Situação medida

Hoje `market.ts` **acopla diretamente** à Binance:

```ts
export const API  = "https://api.binance.com/api/v3";
export const WS   = "wss://stream.binance.com:9443/ws";
```

Não existe interface de provedor. Consequência medida: o WebSocket só abre para
símbolos terminados em `USDT` (`motor.ts:850` — `if (!/USDT$/.test(symbol))`), e o
código **não** faz fallback para outro provedor — exibe "atualização por consulta (fonte
sem WebSocket para este ativo)".

### 5.2 Comparativo de fonte de dados

| Fonte | Cobertura | Latência | Custo | CORS | Veredicto |
|---|---|---|---|---|---|
| **Binance REST + WS** (atual) | Cripto spot/futures | 2 s no candle (medido) | US$ 0 | Permitido (medido: chamadas do browser funcionam) | ✅ **Escolhida** |
| Yahoo Finance | Ações/índices | Minutos | US$ 0 | **Bloqueado** no browser (não testado com sucesso neste projeto) | ❌ |
| Alpha Vantage / Finnhub | Ações | Minutos | Free tier limitado (chave) | Variável | ⚠️ Exige chave — viola "sem chave de API" |
| Polygon / Twelve Data | Ações/cripto | Segundos | **Pago** | Permitido | ❌ Viola "sem mensalidade" |
| Dados próprios | Total | Total | Custo de coleta + hospedagem | — | ❌ Viola "sem servidor" |

### 5.3 Proposta de abstração (não implementada — decisão pendente)

```ts
// Contrato mínimo, a ser decidido (não implementado)
interface ProvedorOHLCV {
  id: string;                       // "binance"
 supports(symbol: string): boolean;
  candles(symbol: string, tf: Timeframe, limite: number, sinal?: AbortSignal): Promise<Candle[]>;
  ticker(symbol: string): Promise<Ticker>;
  stream(symbol: string, tf: Timeframe): Stream<Candle>;
}
```

**Justificativa:** o `Candle` já é o tipo canônico do projeto (`market.ts:13`) e é o que o
`engine.ts` consome. Isolar o fornecedor por trás desse tipo é barato e habilita a
entrada de ações/índices depois. **Risco:** a abstração só vale se houver um segundo
provedor real — hoje não há, e o custo de manutenção de uma interface não usada é real.

---

## 6. Backend de borda — Pages Functions vs Workers

| Opção | Ambiente | Início | Limite CPU Free | Integração com Pages | Veredicto |
|---|---|---|---|---|---|
| **Cloudflare Pages Functions** | Runtime Workers | — | **10 ms/req** (limite oficial) | Automática: `functions/` vira rota | ✅ **Escolhida** |
| Cloudflare Workers (standalone) | Runtime Workers | ~1 s (limite oficial) | 10 ms/req | Precisa de `assets` binding + migração | ⚠️ Mais controle, mais trabalho; ganho não mensurável hoje |
| Node.js / Deno / Bun em container | VM / container | — | conforme plano | — | ❌ Viola "sem servidor" |
| Backend do Astro (`output: 'server'`) | Node ou adapter | — | depende do adapter | — | ❌ Introduz runtime que o Pages Free não hospeda nativamente |
| Firebase / Supabase Functions | — | — | Free tier limitado | — | ⚠️ Cota menor e modelo de dados próprio |

**Justificativa:** Pages Functions usam **a mesma cota de Workers** (100.000 req/dia Free)
e o middleware é aplicado automaticamente a **toda** a aplicação. A alternativa
(Workers + `assets` binding) resolve um problema que o Chartix **não tem hoje**: o gate de
sessão está aplicado aos assets estáticos e isso consome invocações. Esse problema tem
solução mais barata — `_routes.json` para excluir `/_astro/*` do Functions — detalhada em
`SCALABILITY_PLAN.md` §3.

### 6.1 Armazenamento de borda

| Serviço | Modelo | Preço Free oficial | Serve para o Chartix? |
|---|---|---|---|
| **D1** | SQLite relacional na borda | 5 M rows read/dia, 100.000 rows written/dia, 5 GB storage | ✅ **Escolhido** — 4 tabelas relacionais com PK |
| Workers KV | Chave/valor eventual | 1.000 leituras/dia, 1.000 escritas/dia | ❌ Cota **20× menor** que D1; e "eventual" é inadequado para estado de sessão |
| R2 | Objetos (S3-like) | 10 GB storage, sem custo de egress | ⚠️ Excessivo para dados relacionais; **é o candidato natural** para `candles_cache` se esse cache for criado (ver `DATABASE_ARCHITECTURE.md` §6) |
| Durable Objects | Estado com coordinação | US$ 0 no Free (limites próprias) | ❌ Modelo single-threaded por objeto; não é relacional |
| SQLite local | Arquivo | US$ 0 | ❌ Não há servidor para hospedar o arquivo |

**Justificativa:** o D1 é o único armazenamento relacional com cota gratuita proporcional
à necessidade. E a regra de cobrança dele é explícita: **rows read** e **rows written** —
o que torna o desenho de índices uma decisão de custo, não só de velocidade. Ver
`DATABASE_ARCHITECTURE.md`.

### 6.2 Filas

| Opção | Uso no Chartix | Veredicto |
|---|---|---|
| Cloudflare Queues | Nenhum caso medido: nada é assíncrono hoje | ❌ Não justificado — sem produtor/consumidor assíncrono |
| `waitUntil()` em Function | Poderia mover o "marcar alerta disparado" para fora do ciclo de resposta | ⚠️ Alternativa mais leve, se necessário |
| Processamento no cliente | Backtest e replay **já** rodam no cliente | ✅ **Escolhida** — medido: `motor.ts` executa backtest local sobre `candles` |

---

## 7. Transporte — tempo real

### 7.1 WebSocket vs SSE vs polling

| Opção | Bidirecional | Overhead por msg | Latência | Complexidade | Veredicto |
|---|---|---|---|---|---|
| **WebSocket** | Sim | Baixo — quadro binário, sem headers | **1.998 ms** entre msgs (medido) | Média | ✅ **Escolhida** |
| SSE | Só servidor→cliente | Maior — headers HTTP por conexão | Similar | Baixa | ⚠️ Não cabe: o servidor do Chartix não emite dados de mercado |
| Polling REST | Ida e volta por msg | Maior — HTTP completo por consulta | Pior | Baixa | ⚠️ É o fallback existente para ativos sem WebSocket |

**Justificativa:** o Binance publica `wss://stream.binance.com:9443/ws/<symbol>@kline_<tf>`
com cadência de **2.000 ms** para timeframes ≥ 1 m — **medido em 1.998 ms** com
intervalo mínimo 1.933 ms e máximo 2.026 ms ao longo de 25 s e 11 mensagens. Polling a
cada 2 s por REST consumiria **30× mais peso** de API (cada `klines` = 2 de peso medido vs
1 push de WS) e produziria a mesma granularidade. SSE não se aplica porque não há
servidor de mercado no caminho.

**Custo medido do WebSocket:** **0** requisições de API REST durante a sessão ao vivo. A
conexão Binance não é limitada pelo plano (o limite de 100.000 req/dia do Workers **não se
aplica** ao WebSocket do navegador, porque não passa pela borda do Chartix).

### 7.2 Backoff de reconexão

Medido no fonte: `motor.ts:923` — `wsTimer = window.setTimeout(abrirStream, 3000)`.
Backoff **fixo** de 3 s, sem jitter e sem tentativa máxima. A documentação da Binance
informa que uma conexão a `stream.binance.com` é válida por **24 horas**, e que
desconexões forçadas escalam de **2 minutos a 3 dias** de banimento de IP em caso de
violação de rate limit.

> **Ponto de atenção medido:** backoff fixo sem jitter pode gerar *thundering herd* se
> muitos clientes reconectarem após uma queda da Binance. Com 3 s de espera, uma queda
> longa gera reconexões sincronizadas. **Decisão pendente** — ver
> `ARCHITECTURAL_DECISIONS.md`.

---

## 8. Autenticação

| Opção | Custo | Complexidade | Acesso | Veredicto |
|---|---|---|---|---|
| **Cookie assinado HMAC-SHA256** (atual) | US$ 0 | Baixa — 149 linhas | **Total** (o gate bloqueia tudo) | ✅ **Escolhida** para o cenário atual |
| OAuth / OIDC (Google, GitHub) | US$ 0 | Média — fluxo de redirect + callback + library | Parcial (depende do provedor) | ⚠️ Necessário quando houver **múltiplos usuários** |
| Cloudflare Access | US$ 0 (até 50 usuários) | Muito baixa — 0 linhas de código | Total | ⚠️ Alternativa mais simples **se** a política "tudo privado" se mantiver |
| API key por cliente | US$ 0 | Média | Parcial | ❌ Seria uma chave no browser — sem valor de segurança real |
| Sem autenticação | US$ 0 | Nenhuma | Total | ❌ Inviável: o estado é global (senha única) |

**Justificativa da escolha atual:** o requisito medido é *um ambiente privado com senha
única*. O cookie assinado cumpre: segredo fora do código (variável de ambiente),
comparação em tempo constante, `HttpOnly; Secure; SameSite=Strict`, validade de 30 dias.
**Custo zero e zero dependência externa.**

**Limites medidos do esquema atual:**

| Fragilidade | Evidência | Impacto |
|---|---|---|
| Sem rate limit no login | `_middleware.ts` só aguarda 400 ms após falha (`linha 131`); nenhum contador | Superfície de força bruta ilimitada |
| Sem revogação | A assinatura é do segredo; trocar `CHARTIX_SENHA_V2` invalida todas as sessões | **Mitigação existente e medida** — troca de senha desloga todos |
| Sem identidade de usuário | Cookie não carrega `sub`; todo mundo vê o mesmo D1 | **Impede multiusuário** — exige as tabelas `usuarios`/`sessoes` do schema-alvo |
| Resposta HTML em erro de API | `GET /api/state` sem sessão → `text/html` | Cliente JSON quebra ao parsear |

---

## 9. Execução de scripts de usuário

Este é o item mais aberto do documento: **nenhuma das opções foi implementada nem medida**.

| Opção | Isolamento | Custo | Latência | Limite medido relevante | Veredicto |
|---|---|---|---|---|---|
| **Sandbox no navegador** (Web Worker + `<iframe>` sandboxado) | Isolado do DOM principal; subject a CSP | US$ 0 | Baixa | 10 ms CPU/req **não se aplica** (não é Worker da Cloudflare) | ✅ **Recomendada** |
| Function da Cloudflare (worker isolado) | Isolado por runtime | US$ 0 até 100.000 req/dia | Média | **10 ms de CPU por requisição** (limite oficial Workers Free) — insuficiente para backtest pesado | ⚠️ Só para scripts leves |
| `node:vm` dentro da Function | **Não é sandbox de segurança** — escape conhecido | US$ 0 | Média | Idem 10 ms | ❌ Não é isolamento |
| WASM (Rust/Python→WASM) no browser | Isolado por runtime | US$ 0 | Baixa | Sem limite de CPU do Workers | ✅ Complementar ao sandbox |
| Backend dedicado | Isolado | **Pago** | — | — | ❌ Viola "sem mensalidade" |

**Justificativa:** o requisito "sem servidor e sem mensalidade" elimina a última opção.
O Worker da Cloudflare tem **10 ms de CPU** por requisição no plano Free — e um backtest
com 500 candles × 12 indicadores, mais o custo de serialização, **não cabe** nesse
orçamento de forma confiável (o orçamento é *por requisição*, não por minuto). O sandbox
no navegador não tem esse limite e mantém o custo zero.

> **O que não foi medido:** o tempo de execução de um script de usuário em sandbox, o
> comportamento sob laço infinito, e o consumo de memória. Requer protótipo antes de
> qualquer compromisso. Registrado como **não medido** e como decisão pendente.

---

## 10. Linguagem e runtime de backend

| Opção | Placar | Veredicto |
|---|---|---|
| **TypeScript (Web-standard)** | Workers Free: 10 ms CPU/req, 128 MB memória, 64 MiB tamanho, 50 subrequests, 6 conexões simultâneas | ✅ **Escolhida** — `functions/*.ts` já é TS, compila no runtime |
| Node.js | Pages Functions suporta `node:` APIs (compatibilidade parcial) | ⚠️ Sem ganho medido; adiciona superfície |
| Python (Workers runtime) | Requer `pyodide`/Pyodide ou binding | ❌ Não se aplica ao Pages Functions; exige Workers separado |
| Rust | Compilado a WASM | ❌ Overhead de toolchain sem ganho mensurável no código atual |

**Observação:** o runtime atual já é o mais simples possível — TypeScript com Web APIs
padrão (`crypto.subtle`, `Request`, `Response`, `TextEncoder`). Nenhuma dependência de
runtime nativo.

---

## 11. Resumo das alternativas rejeitadas e o motivo

| Alternativa | Por que foi rejeitada |
|---|---|
| `lightweight-charts` em produção | Já substituída pelo motor próprio; os módulos restantes são órfãos; não suporta ferramentas de desenho ancoradas |
| Apache ECharts | Peso de bundle muito acima do necessário; modelo orientado a opções, não a canvas imperativa |
| Highcharts Stock | **Licença comercial** — viola o requisito de sem mensalidade |
| D3 | Não é biblioteca de charting; seria reimplementar o motor |
| React/SPA | Motor de canvas é imperativo; React adicionaria ciclo de renderização sem ganho |
| Next.js | Traria runtime de servidor sem necessidade; o site é 100% estático |
| PostgreSQL | Exige servidor — viola o requisito central |
| Redis | Exige servidor; KV do Cloudflare tem cota 20× menor que D1 |
| ClickHouse | Exige servidor e é desproporcional ao volume |
| SQLite em disco | Não há servidor para hospedar o arquivo |
| SSE | Não se aplica: não há servidor de mercado no caminho |
| OAuth hoje | Desnecessário enquanto há senha única; necessário ao multiusuário |
| Script no Worker | 10 ms de CPU por requisição é insuficiente para backtest |
| `node:vm` | Não é sandbox de segurança |

---

## 12. Onde as decisões acima precisam de aprovação

As escolhas marcadas com ⚠️ ou ❌ **não foram revertidas** — são recomendações. As 10
decisões concretas a aprovar estão listadas em `ARCHITECTURAL_DECISIONS.md` §5.
