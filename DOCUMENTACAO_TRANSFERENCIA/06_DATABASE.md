# 06 — DATABASE

**Data:** 09/12/2026

---

## 1. Declaração principal

**O Chartix não tem banco de dados.** Não existe PostgreSQL, SQLite, Redis, IndexedDB nem qualquer armazenamento de servidor. Não há tabela, migração, ORM ou credencial de banco.

Isso é consequência direta da ADR-1 (site estático): sem backend, não há onde persistir dado de forma central. O que existe é:

1. **Estado de preferência no navegador** (`localStorage`), não compartilhado entre dispositivos.
2. **Dados em memória** durante a sessão (candles, desenhos, séries).
3. **Catálogo do motor Merkado**, um arquivo JSON comprimido que pertence a outro projeto.

## 2. `localStorage` — única persistência

| Item | Valor |
|---|---|
| Chave | `chartix.terminal.v1` |
| Tamanho típico | < 1 KB |
| Escrita | a cada mudança de símbolo, intervalo, estilo, indicador, alerta ou lista |
| Leitura | no carregamento, com merge sobre os padrões |
| Falha | modo privado/`localStorage` bloqueado → `try/catch`, sessão segue sem persistir |
| Dado pessoal | nenhum (apenas preferências de visualização) |

Estrutura: ver `05_CONFIGURATION.md` §5. Campos e tipos:

| Campo | Tipo | Padrão | Regra |
|---|---|---|---|
| `symbol` | string | `BTCUSDT` | par da Binance |
| `tf` | `1m\|5m\|15m\|1h\|4h\|1d` | `1h` | — |
| `type` | `candles\|line\|area` | `candles` | ciclo na barra |
| `osc` | `none\|rsi\|macd` | `none` | — |
| `ind.ema/bb/vwap` | boolean | `false` | — |
| `watch` | string[] | 8 pares | símbolos válidos |
| `alerts` | `{id, symbol, price}[]` | `[]` | `id` = timestamp |

## 3. Estado em memória (não persistido)

| Estrutura | Onde | Conteúdo | Perda |
|---|---|---|---|
| `candles: Candle[]` | `terminal.ts` / `chart.ts` / `hero.ts` | até 700 velas | recarregar a página |
| `shapes: Shape[]` | `terminal.ts` | desenhos `{tool, a:{time,price}, b?}` | recarregar a página (decisão consciente: desenho não salvo ainda) |
| `replay` | `terminal.ts` | `{on, index, timer, speed}` | sair do replay |
| séries do gráfico | lightweight-charts | candles, volume, EMAs, BB, VWAP, oscilador | troca de estilo/ativo |
| `sortKey` | `terminal.ts` | ordenação da lista | recarregar |

**Lacuna declarada:** desenhos não são persistidos. Quem desenha e recarrega perde o traçado. Evolução natural: `shapes` dentro da chave versionada, com limite de itens.

## 4. Dados de terceiros que o projeto lê

| Fonte | Formato | Volume | Onde |
|---|---|---|---|
| Binance `/klines` | JSON (array de arrays) | 700 velas por carga | navegador |
| Binance `/ticker/24hr` | JSON | 1 objeto (ativo) ou 8 (lista) | navegador |
| Catálogo do motor | `catalog.json.gz` (3,0 MB) | 287.115 símbolos | `E:\Merkado\backend\app\data\` |

O catálogo **não é copiado** para este projeto. Ele pertence ao motor e é citado como origem do número de 287.115 símbolos publicados na home e no roadmap.

## 6. GitHub não é banco de dados

Pergunta recorrente: “o banco será do GitHub?”. **Não.** O GitHub guarda **código-fonte e histórico de versões** (o `.git`); não é armazenamento de registros consultáveis pelo site.

| Camada | O que é | Quem lê | Consulta em tempo real |
|---|---|---|---|
| GitHub (`chartix.com.br`) | repositório do código, com histórico | Cloudflare Pages (build) e o mantenedor | não |
| Cloudflare Pages | hospedagem do `dist/` gerado | navegador do visitante | não |
| `localStorage` | preferências no navegador | o próprio navegador | sim, local |
| Binance API | dado de mercado | navegador | sim, ao vivo |

Consequências práticas:

1. **Um “dado” colocado no repositório** (ex.: um JSON de lista de ativos) exige **novo commit + novo build** para aparecer no site. Serve para conteúdo que muda pouco, não para registro que muda a cada minuto.
2. **Não há escrita a partir do site.** O visitante não grava nada no GitHub; não existe token no cliente, e não deve existir — token no navegador é credencial exposta.
3. **Se um dia for necessário banco de verdade**, as opções compatíveis com “sem hospedagem” são Cloudflare D1 (SQL na borda) ou KV, o que muda o modelo de publicação e precisa de decisão explícita do dono (ver §5).

## 7. Cloudflare não é banco (e não está servindo de banco)

A Cloudflare entra em **duas** funções, nenhuma delas de banco:

| Produto Cloudflare | Papel neste projeto | Guarda registro? |
|---|---|---|
| **Pages** | build do repositório + entrega dos arquivos estáticos pela borda | **não** — é CDN e pipeline de build |
| **DNS** | aponta `chartix.com.br` para o Pages | não |
| D1 (SQL na borda) | **não usado** | seria banco, se adotado |
| KV (chave-valor) | **não usado** | seria armazenamento, se adotado |
| R2 (objetos) | **não usado** | seria storage, se adotado |

Ou seja: hoje o projeto **não tem banco em lugar nenhum**. A Cloudflare apenas publica arquivo; não recebe escrita, não guarda sessão, não registra visita em banco do projeto (analytics de borda, se ligado no painel, é dado da Cloudflare, não do Chartix).

### Quando faria sentido adotar D1 ou KV

| Necessidade | Solução mínima | Custo de arquitetura |
|---|---|---|
| salvar desenhos/alertas entre dispositivos | KV ou D1 + identificação do visitante | exige decidir identidade (link mágico? código?) |
| histórico próprio de preços | D1 + job de coleta | deixa de ser “site estático”; precisa de cron |
| contas e carteira | D1 + autenticação | muda o modelo inteiro (ADR-1) |

Nenhuma dessas necessidades foi pedida. Enquanto não forem, **banco é complexidade sem uso** — e o projeto se compromete a não inventar camada que não tem pergunta para responder.

## 8. Se um dia houver persistência

Condições mínimas antes de introduzir banco ou conta:
1. Necessidade real declarada pelo dono (ex.: salvar desenhos entre dispositivos).
2. Decisão explícita entre (a) `localStorage` ampliado, (b) Cloudflare KV/D1 na borda, (c) backend próprio.
3. Política de dado pessoal escrita antes do primeiro campo de usuário — hoje o projeto não coleta nada.
