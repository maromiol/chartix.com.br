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

## 8. O modelo “site com banco” da Cloudflare (D1 + R2 + Functions)

Existe um caminho conhecido para ter banco num site “sem hospedagem” — é o que vídeos de 2026 mostram (ex.: método do Bruno Medeiros). Ele **não é site estático**: usa Cloudflare **Pages Functions** (código de servidor rodando na borda) para falar com **D1** e **R2**.

| Peça | O que é | Limite gratuito (documentação oficial, consultada em 09/12/2026) |
|---|---|---|
| **Pages** | entrega do site + execução das Functions | 500 builds/mês, 20.000 arquivos/site, 25 MiB por arquivo, 100 domínios |
| **D1** | banco SQL (SQLite) na borda | 10 bancos, 500 MB por banco, 5 GB por conta, 7 dias de Time Travel |
| **R2** | arquivos (imagens, vídeo, PDF) | 10 GB-mês, 1 milhão de escritas, 10 milhões de leituras, **egress grátis** |
| **Functions** | a “API” que lê/grava no banco | consome cota de Workers (100 mil requisições/dia no plano gratuito) |

### O que muda em relação ao Chartix atual

| Aspecto | Chartix hoje | Modelo D1 + R2 |
|---|---|---|
| Publicação | arquivo estático | página + função de borda |
| Escrita de dado | nenhuma | feita pela Function, com token/segredo |
| Login/administração | não existe | precisa de autenticação (senha, token ou link mágico) |
| Falha | página vazia | página pode depender do banco |
| Custo | R$ 0 | R$ 0 **dentro dos limites acima**; acima disso, cobra |

### Regra de segurança que não pode ser violada

O navegador **nunca** fala direto com o D1. Quem fala é a Function, que guarda a credencial no ambiente da Cloudflare. Token de banco no JavaScript do cliente é credencial pública — o mesmo erro de colocar `.env` em repositório aberto.

### Quando adotar

- **Painel administrativo** para editar conteúdo do site (textos, planos, avisos) → D1 é adequado.
- **Upload de imagens/vídeos** → R2.
- **Contas de usuário, carteira, histórico pessoal** → D1 + autenticação; aí o projeto deixa de ser “site de análise” e vira aplicação.

Nada disso é necessário para o Chartix como ele está: o dado que a página mostra vem da Binance em tempo real, não de um cadastro. Banco, aqui, só entra quando existir um **registro que o próprio site precise guardar** — e essa decisão é do dono.

## 9. Se um dia houver persistência

Condições mínimas antes de introduzir banco ou conta:
1. Necessidade real declarada pelo dono (ex.: salvar desenhos entre dispositivos).
2. Decisão explícita entre (a) `localStorage` ampliado, (b) Cloudflare KV/D1 na borda, (c) backend próprio.
3. Política de dado pessoal escrita antes do primeiro campo de usuário — hoje o projeto não coleta nada.
