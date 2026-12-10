# Chartix — Seleção de Tecnologias

> **Método:** cada escolha é justificada pelo código e pelos requisitos do produto, não por popularidade. Base: HEAD `ffa4693`, medido em 10/12/2026. Restrições: **sem servidor dedicado**, **sem mensalidade** e processamento gráfico local. Onde não há medição do candidato, a célula diz **“não medido”**.

## 1. Resumo das escolhas

| Domínio | Escolha | Evidência/estado |
|---|---|---|
| Site | Astro 5, `output: "static"` | `astro.config.mjs`; build exit 0, 5 rotas |
| Linguagem | TypeScript | `package.json`, `tsconfig.json`, `src/`, `functions/` |
| Gráfico | Canvas 2D próprio | `engine.ts` (1.070 linhas); `getContext("2d")` |
| Charts de terceiros | Nenhum no bundle de produção | `lightweight-charts` só em legado órfão |
| Indicadores | Funções puras em TS | `indicadores.ts` (252 linhas) |
| Backend | Cloudflare Pages Functions | `functions/` |
| Banco | Cloudflare D1 | 4 tabelas em `functions/api/*.ts` |
| Tempo real | WebSocket direto Binance→navegador | `motor.ts:893-924` |
| Backend/API | HTTP/JSON | `functions/api/*.ts` |
| Auth | Cookie HMAC-SHA256 | `_middleware.ts:24-58,119-127` |
| Publicação | GitHub → Cloudflare Pages | `README.md` |

## 2. Framework e linguagem do frontend

| Opção | Adequação ao requisito | Evidência comparativa | Veredicto |
|---|---|---|---|
| **Astro 5 estático + TS** | Gera rotas/sitemap sem runtime; hospeda TS imperativo | Projeto já publica 5 rotas; `Motor.astro` importa `motor.ts`; build 15 arquivos/163.622 B | ✅ Escolhida |
| **React (SPA)** | Exige reimplementar a view do canvas; adiciona reconciliador | `motor.ts` (1.644 linhas no snapshot final) gerencia estado imperativo e instâncias de `ChartEngine`; bundle React: **não medido** | ❌ Ganho não demonstrado |
| **Next.js** | Traz runtime/SSR ou `output: export`; não resolve canvas imperativo | `astro.config.mjs` usa `output: "static"`; ganho do SSR: **não medido** | ❌ Runtime desnecessário |
| **Vite puro** | É builder, não substitui rotas/sitemap | Astro já resolve isso com `@astrojs/sitemap`; bundle Vite puro: **não medido** | ⚠️ parcial |

**Conclusão por evidência:** Astro satisfaz o requisito sem exigir reescrever o motor. React/Next/Vite só seriam justificáveis por requisitos novos (SSR autenticado, telas reativas, etc.), que hoje não existem.

### 2.1 Estado do typecheck

No HEAD `ffa4693`, a verificação TypeScript registrada é exit 0. Na árvore de trabalho em 10/12/2026 existem arquivos backend não versionados (`functions/_shared/`, `functions/_tests/`, `functions/migrations/`); com eles, `npx tsc -p tsconfig.json --noEmit` falha. Portanto: **typecheck do HEAD publicado: medido OK; typecheck do working tree completo: medido FAIL**. Detalhes em `BLOCKERS.md`/demais documentos existentes.

## 3. Biblioteca de gráficos

| Opção | Licença | Bundle | Capacidade específica relevante | Veredicto |
|---|---|---:|---|---|
| **Canvas 2D próprio** | Própria | Código já existente; 37.295 B fonte | 19 ferramentas, âncoras preço/tempo, replay, escalas linear/log/percentual, 16 painéis | ✅ Escolhida |
| **lightweight-charts** | Apache-2.0 | Não entra no bundle atual; custo com library ativa: **não medido** | Candles/zoom/crosshair; ferramentas ancoradas exigiriam camada própria | ⚠️ Legado órfão |
| **Apache ECharts** | Apache-2.0 | **não medido** | Muito configurável, mas orientado a opções/canvas próprio | ⚠️ Não medido contra os requisitos; sem ganho demonstrado |
| **Highcharts Stock** | Comercial para uso comercial | **não medido** | Muito completo | ❌ Custo/licença viola “sem mensalidade” |
| **D3** | ISC | **não medido** | Manipulação SVG/DOM; não é biblioteca de candles | ❌ Exigiria reconstruir o motor |

### 3.1 Por que o motor próprio permanece adequado

| Critério | Evidência no código |
|---|---|
| Ferramentas ancoradas | `draw.ts`, 19 tipos de ferramenta além de `none` |
| Replay e backtest | `motor.ts:188-345` (faixa do HEAD; Functions deslocam linhas no working tree) |
| Escala linear/log/percentual | `engine.ts:26,224`; aplicado no orquestrador |
| Até 16 painéis | `motor.ts:968-991` no snapshot final, clamp 1..16 |
| Biblioteca não entra no bundle | build medido: 0 marcadores `lightweight/createChart` em `dist/_astro/` |

`lightweight-charts` **está no `package.json`**, mas o motor próprio é o usado em produção. A dependência pode ser removida quando o legado for eliminado.

### 3.2 Canvas 2D vs WebGL

| Critério | Canvas 2D | WebGL |
|---|---|---|
| Estado atual | Em uso (`engine.ts:75`) | Não usado |
| Dados por painel | 500 na carga; máximo aceito 1.000 | WebGL só seria avaliado se o benchmark justificasse |
| FPS com 16 painéis | **não medido** | **não medido** |
| Complexidade | Baixa para engine existente | shaders/buffers/matrizes |
| Veredicto | ✅ Mantido enquanto FPS não justificar troca | ❌ Não demonstrado |

Não se deve concluir “Canvas aguenta 16 painéis” sem benchmark: FPS e memória continuam **não medidos**.

## 4. Motor de indicadores

| Opção | Onde roda | Efeito arquitetural | Custo medido no candidato atual |
|---|---|---|---|
| **TS puro no cliente** | Navegador | Sem cota de Worker; determinístico | EMA20 0,034 ms; RSI14 0,047 ms; ADX14 0,125 ms (N=1.000) |
| Biblioteca JS | Navegador | Menos código próprio, bundle extra | **não medido** |
| Função/Worker | Borda | Consome CPU/cota por requisição | Limite oficial Free: 10 ms CPU/req |
| Python/Rust→WASM | Navegador | Toolchain/compilação | **não medido** |

**Escolha:** `indicadores.ts` é simples, testável e já atende aos cálculos. Não migrar sem uma funcionalidade ou meta de performance não medida.

## 5. Linguagem e runtime de backend

| Opção |compatibilidade/custo | Veredicto |
|---|---|---|
| **TypeScript/Web APIs** | Já implementado; `crypto.subtle`, `Request`, `Response`; Workers Free 10 ms CPU/req | ✅ Escolhida |
| **Node.js** | `node:` disponível parcialmente no Workers; ganho: **não medido** | ⚠️ superfície extra |
| **Python** | Não roda nativamente no Pages Function; exigiria Pyodide ou Worker separado | ❌ |
| **Rust** | Requer compilação/WASM; ganho: **não medido** | ❌ sem evidência |

## 6. Persistência

| Opção | Modelo/custo | Necessidade atual | Veredicto |
|---|---|---|---|
| **Cloudflare D1** | SQLite; Free oficial: 5 M rows read/dia, 100 k rows written/dia, 5 GB conta | 4 tabelas com PK e queries | ✅ Escolhida |
| PostgreSQL | Servidor gerenciado | Relação/SQL avançado | ❌ exige mensalidade/servidor |
| Redis | Servidor; cache volatile | Não é fonte de verdade relacional | ❌ |
| ClickHouse | Servidor; analytics distribuído | Volume atual incomensurável | ❌ |
| SQLite em arquivo | Disco local | Não há host persistente no modelo Pages | ❌ |
| Workers KV | KV eventualmente consistente; 100 k reads/dia, 1 k writes/dia (Free oficial) | Estado/consultas relacionais | ❌ cota/consistência inadequadas |
| R2 | Objetos; 10 GB-mês storage grátis, 1 M Class A e 10 M Class B/mês | Não substitui relational DB; útil para arquivos/cache futuro | ⚠️ não usada hoje |

D1 é preferível a KV porque o modelo de cobrança é por rows lidas/escritas e as quatro tabelas exigem PK/ordenação. R2 não substitui D1; seria complementar.

## 7. Pages Functions vs Workers

| Opção | Integração/custo | Veredicto |
|---|---|---|
| **Pages Functions** | `functions/` vira rotas; usa cota Workers | ✅ Escolhida |
| Workers standalone | Mais controle; exigiria mudar publicação/assets | ⚠️ ganho **não medido** |
| Astro server/Node | Introduz runtime que não é necessário | ❌ |
| Container/VM | Runtime contínuo/custo | ❌ viola “sem servidor” |

## 8. Transporte em tempo real

| Opção | Cadência/overhead | Veredicto |
|---|---|---|
| **WebSocket direto** | Medido: 12 mensagens/26,649 s = 0,4128 msg/s; média 1.999,6 ms; min 1.970; max 2.035 | ✅ Escolhida |
| **SSE** | Unidirecional; exigiria servidor de mercado no caminho | ❌ inadequado |
| **Polling REST** | HTTP por consulta; já existe para ticker/alertas | ⚠️ fallback, não canal principal |

SSE não cabe porque a fonte publica WebSocket e o backend Chartix não emite mercado. Polling a cada 2 s elevaria requisições e peso REST sem aumentar a granularidade do candle.

## 9. Filas e trabalho assíncrono

| Opção | Caso atual | Veredicto |
|---|---|---|
| **Processamento no cliente** | Backtest/replay rodam no navegador | ✅ Escolhida |
| Cloudflare Queues | Nenhum produtor/consumidor assíncrono | ❌ sem caso |
| `waitUntil()` | Pode adiar trabalho pós-resposta | ⚠️ Candidato para tarefas curtas futuras |

## 10. Autenticação

| Opção | Evidência | Veredicto |
|---|---|---|
| **Cookie assinado HMAC** | 149 linhas; zero dependência; segredo em env; comparação constante | ✅ Escolhida para ambiente privado com senha única |
| OAuth/OIDC | Identidade por usuário, redirect/callback | ⚠️ necessária ao migrar para multiusuário |
| Cloudflare Access | Gate gerenciado | ⚠️ alternativa, não avaliada contra política do domínio |
| API key no browser | Segredo exposto ao cliente | ❌ |
| Sem auth | Estado global exposto | ❌ |

Limites atuais: sem rate limit persistente e sem `sub`/identidade no cookie. Cookie único é adequado ao caso de ambiente privado, **não** a multiusuário real.

## 11. Sandbox de script de usuário

| Opção | Isolamento | Limite relevante | Veredicto |
|---|---|---|---|
| **Browser Web Worker + iframe sandbox** | Isolamento do DOM principal; CSP | CPU do Workers não se aplica | ⚠️ recomendado; tempo/memória **não medido** |
| Worker isolado | Runtime separado | 10 ms CPU/req no Free | ⚠️ só scripts leves |
| `node:vm` | Não é sandbox de segurança confiável | 10 ms | ❌ |
| WASM | Isolamento por runtime | Não medido | ⚠️ complementar |
| Backend dedicado | Isolado | Pago | ❌ |

Nenhuma alternativa foi implementada ou medida no Chartix.

## 12. Matriz de decisões

| Opção | Evidência a favor | Evidência contra | Decisão |
|---|---|---|---|
| Astro/TS | build e arquitetura existentes | typecheck do working tree falhando | manter; corrigir blocker separadamente |
| Canvas próprio | recursos já implementados; sem lib no bundle | FPS não medido | manter e medir |
| lightweight-charts | Apache-2.0; candles básicos | legado órfão; recursos faltantes | remover do manifesto após limpar legado |
| D1 | relacional + cota | sem identidade por usuário | manter; evoluir schema para multiusuário |
| WebSocket | cadência medida ~2 s | backoff fixo | manter; adicionar jitter |
| Cookie HMAC | simples e sem dependência | sem rate limit/usuário | manter até multiusuário; endurecer |
