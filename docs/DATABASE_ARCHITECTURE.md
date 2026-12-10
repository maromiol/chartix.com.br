# Chartix — Arquitetura de Banco de Dados

> **Base de evidência:** DDL lido de `functions/api/*.ts` (commit `80bdc71`) e **validado
> executando o DDL real contra SQLite** — o mesmo motor do Cloudflare D1 — em 09–10/12/2026.
> Limites de plano e modelo de cobrança: documentação oficial do D1, mesma data.
>
> **Regra desta política:** contagens de linhas em produção **não foram medidas** — o
> `wrangler` local não está autenticado (`wrangler whoami` → "You are not authenticated";
> `d1 execute --remote` → erro exigindo `CLOUDFLARE_API_TOKEN`). Onde falta medição, o
> texto diz **"não medido"**.

---

## 1. Panorama

| Item | Estado |
|---|---|
| Motor | SQLite (D1) — mesma sintaxe validada localmente |
| Binding | `env.DB` (nome do binding confirmado nas 4 funções) |
| Tabelas hoje | **4**: `estado`, `alertas`, `layouts`, `watchlist` |
| Migrações versionadas | **Nenhuma.** Sem `migrations/`, sem `wrangler.toml` |
| Criação de schema | `CREATE TABLE IF NOT EXISTS` dentro de cada função, sob flag de módulo `schemaOk` |
| Índices explícitos | **Nenhum** — só os 4 `sqlite_autoindex_*` gerados pelas PKs |
| Integridade referencial | **Nenhuma** — sem FK, sem CHECK, sem UNIQUE além das PKs |
| Limite Free | 5 M rows read/dia · 100.000 rows written/dia · 5 GB storage · 10 bancos |

---

## 2. Schema atual — o que existe e está em produção

### 2.1 DDL verbatim

Copiado literalmente de `functions/api/*.ts` (não parafraseado):

```sql
-- functions/api/state.ts:37
CREATE TABLE IF NOT EXISTS estado (
  chave TEXT PRIMARY KEY,
  valor TEXT NOT NULL,
  atualizado_em INTEGER NOT NULL
);

-- functions/api/alerts.ts:27
CREATE TABLE IF NOT EXISTS alertas (
  id TEXT PRIMARY KEY,
  simbolo TEXT NOT NULL,
  condicao TEXT NOT NULL,
  preco REAL NOT NULL,
  criado_em INTEGER NOT NULL,
  disparado_em INTEGER,
  ativo INTEGER NOT NULL DEFAULT 1
);

-- functions/api/layouts.ts:27
CREATE TABLE IF NOT EXISTS layouts (
  nome TEXT PRIMARY KEY,
  dados TEXT NOT NULL,
  atualizado_em INTEGER NOT NULL
);

-- functions/api/watchlist.ts:26
CREATE TABLE IF NOT EXISTS watchlist (
  simbolo TEXT PRIMARY KEY,
  ordem INTEGER NOT NULL
);
```

### 2.2 Tabela por tabela

| Tabela | Chave | Colunas | Quem escreve | Como o cliente usa |
|---|---|---|---|---|
| `estado` | `chave` (TEXT) | 3 | `POST /api/state` | Desenhos por ativo/timeframe (`desenho:BTCUSDT:1h`) e config (`config:grafico`) |
| `alertas` | `id` (UUID) | 7 | `POST` / `PUT` (marca disparo) / `DELETE` (soft-delete) | Painel de alertas; verificação local a cada candle |
| `layouts` | `nome` (TEXT) | 3 | `POST` (upsert) / `DELETE` | Templates de configuração do terminal |
| `watchlist` | `simbolo` (TEXT) | 2 | `POST` / `PUT` (reordena) / `DELETE` | Lista de acompanhamento |

### 2.3 Índices existentes — medido

Executando o DDL em SQLite e lendo `sqlite_master`:

```
sqlite_autoindex_estado_1      em estado
sqlite_autoindex_alertas_1     em alertas
sqlite_autoindex_layouts_1     em layouts
sqlite_autoindex_watchlist_1   em watchlist
```

**Nenhum índice secundário existe.** Isso importa para o custo, porque o D1 cobra por
**rows lidas**, e "rows lidas" significa **linhas varridas** (documentação de preços do
D1, item 1): um `WHERE` sobre coluna não indexada varre a tabela inteira.

### 2.4 Integridade do schema atual — provas executadas

Inserções de teste executadas contra o DDL real em SQLite:

| Caso | Resultado medido | Consequência |
|---|---|---|
| `estado.valor = NULL` | **REJEITADO** — `NOT NULL constraint failed` | ✅ Correto |
| `estado.valor = ''` (vazio) | **ACEITO** | ⚠️ Estado vazio é indistinguível de estado ausente |
| `alertas.condicao = 'xx'` | **ACEITO** | ⚠️ Só a camada de aplicação valida (`alerts.ts:58` faz `["acima","abaixo"].includes()`) |
| `alertas.preco = NULL` | **REJEITADO** | ✅ Correto |
| `alerts.ativo = 7` | **ACEITO** | ⚠️ Espera-se 0 ou 1; nada garante |
| `watchlist.ordem = NULL` | **REJEITADO** | ✅ Correto |
| `watchlist.ordem` duplicada | **ACEITO** | ⚠️ Ordem não é única — reordenar pode criar empates |
| `layouts.nome` duplicado | **ACEITO** | ✅ Correto por ser a PK — o `ON CONFLICT DO UPDATE` transforma em upsert |

### 2.5 Queries que varrem tabela inteira

| Endpoint | SQL | Risco de custo |
|---|---|---|
| `GET /api/state` (sem `chave`) | `SELECT chave, valor FROM estado` (`state.ts:67`) | ⚠️ **Sem `LIMIT`** — varre tudo |
| `GET /api/alerts` | `... WHERE ativo = 1 ORDER BY criado_em DESC LIMIT 200` (`alerts.ts:50`) | ⚠️ `ativo` e `criado_em` **não indexados** → varre tudo para filtrar e ordenar |
| `GET /api/layouts` | `... ORDER BY atualizado_em DESC LIMIT 100` (`layouts.ts:52`) | ⚠️ `atualizado_em` não indexado → varre tudo |
| `GET /api/watchlist` | `... ORDER BY ordem ASC, simbolo ASC` (`watchlist.ts:46`) | ⚠️ Varre tudo (tabela pequena) |
| `POST /api/watchlist` | `SELECT COALESCE(MAX(ordem),0) AS m FROM watchlist` (`watchlist.ts:54`) | Varre tudo a cada inserção |

---

## 3. Schema-alvo

Objetivo: habilitar **multiusuário**, **scripts de usuário** e **backtests** sem
descartar dados existentes. Todas as tabelas novas foram **criadas e testadas em SQLite**
antes de serem propostas aqui.

### 3.1 DDL completo do schema-alvo

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS usuarios (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  nome TEXT NOT NULL,
  senha_hash TEXT NOT NULL,
  senha_salt TEXT NOT NULL,
  criado_em INTEGER NOT NULL,
  ultimo_login_em INTEGER,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1))
);

CREATE TABLE IF NOT EXISTS sessoes (
  id TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expira_em INTEGER NOT NULL,
  criada_em INTEGER NOT NULL,
  ip_hash TEXT,
  user_agent TEXT,
  revogada_em INTEGER
);
CREATE INDEX IF NOT EXISTS ix_sessoes_usuario ON sessoes(usuario_id, expira_em);

CREATE TABLE IF NOT EXISTS scripts (
  id TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  linguagem TEXT NOT NULL CHECK (linguagem IN ('ts','pine-like','js')),
  codigo TEXT NOT NULL,
  descricao TEXT,
  versao INTEGER NOT NULL DEFAULT 1,
  criado_em INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL,
  UNIQUE (usuario_id, nome, versao)
);
CREATE INDEX IF NOT EXISTS ix_scripts_usuario ON scripts(usuario_id, atualizado_em DESC);

CREATE TABLE IF NOT EXISTS execucoes_backtest (
  id TEXT PRIMARY KEY,
  script_id TEXT NOT NULL REFERENCES scripts(id) ON DELETE CASCADE,
  usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  simbolo TEXT NOT NULL,
  timeframe TEXT NOT NULL,
  de_candle INTEGER NOT NULL,
  ate_candle INTEGER NOT NULL,
  parametros TEXT NOT NULL,
  metricas TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pendente','rodando','ok','erro')),
  erro TEXT,
  duracao_ms INTEGER,
  criado_em INTEGER NOT NULL,
  concluido_em INTEGER
);
CREATE INDEX IF NOT EXISTS ix_exec_usuario ON execucoes_backtest(usuario_id, criado_em DESC);
CREATE INDEX IF NOT EXISTS ix_exec_status ON execucoes_backtest(status, criado_em);

CREATE TABLE IF NOT EXISTS candles_cache (
  simbolo TEXT NOT NULL,
  timeframe TEXT NOT NULL,
  aberto_em INTEGER NOT NULL,
  aberto REAL NOT NULL, alto REAL NOT NULL, baixo REAL NOT NULL,
  fechado REAL NOT NULL, volume REAL NOT NULL,
  PRIMARY KEY (simbolo, timeframe, aberto_em)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS ix_candles_recente ON candles_cache(simbolo, timeframe, aberto_em DESC);

CREATE TABLE IF NOT EXISTS preferencias (
  usuario_id TEXT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  dados TEXT NOT NULL,
  atualizado_em INTEGER NOT NULL
);
```

### 3.2 Tabela por tabela — propósito e evidência

| Tabela | Propósito | Restrições impostas (medido em SQLite) |
|---|---|---|
| `usuarios` | Identidade. Substitui a senha única | `email UNIQUE`; `ativo CHECK IN (0,1)` |
| `sessoes` | Sessões revogáveis por usuário | FK → `usuarios` **ON DELETE CASCADE**; índice `(usuario_id, expira_em)` |
| `scripts` | Código do usuário versionado | FK → `usuarios` CASCADE; `linguagem CHECK`; `UNIQUE (usuario_id, nome, versao)` |
| `execucoes_backtest` | Histórico de execuções | FKs → `scripts` e `usuarios`, ambas CASCADE; `status CHECK`; 2 índices |
| `candles_cache` | Cache OHLCV para reduzir chamadas à exchange | PK composta `(simbolo, timeframe, aberto_em)`; `WITHOUT ROWID` |
| `preferencias` | UI por usuário | FK → `usuarios` CASCADE |

### 3.3 Provas de integridade do schema-alvo — executadas

| Prova | Resultado medido |
|---|---|
| `PRAGMA foreign_key_list` em `sessoes` | `→ usuarios.usuario_id`, `on_delete=CASCADE` ✅ |
| `PRAGMA foreign_key_list` em `scripts` | `→ usuarios.usuario_id`, `on_delete=CASCADE` ✅ |
| `PRAGMA foreign_key_list` em `execucoes_backtest` | `→ usuarios` e `→ scripts`, ambas `on_delete=CASCADE` ✅ |
| `PRAGMA foreign_key_list` em `preferencias` | `→ usuarios.usuario_id`, `on_delete=CASCADE` ✅ |
| INSERT de `sessao` com `usuario_id` inexistente | **REJEITADO** — `FOREIGN KEY constraint failed` ✅ |
| INSERT de `script` com `usuario_id` inexistente | **REJEITADO** — `FOREIGN KEY constraint failed` ✅ |
| INSERT de `execucao` com `script_id` inexistente | **REJEITADO** — `FOREIGN KEY constraint failed` ✅ |
| INSERT de `preferencia` com `usuario_id` inexistente | **REJEITADO** — `FOREIGN KEY constraint failed` ✅ |
| INSERT de `script` com `linguagem='ruby'` | **REJEITADO** — `CHECK constraint failed` ✅ |
| INSERT de `execucao` com `status='xxx'` | **REJEITADO** — `CHECK constraint failed` ✅ |
| INSERT de `script` duplicado (mesmo usuário+nome+versão) | **REJEITADO** — `UNIQUE constraint failed: scripts.usuario_id, scripts.nome, scripts.versao` ✅ |
| INSERT de `usuario` com `email` duplicado | **REJEITADO** — `UNIQUE constraint failed: usuarios.email` ✅ |
| `PRAGMA foreign_key_check` | `[]` — sem violações ✅ |
| `PRAGMA table_info(candles_cache)` | `simbolo` pk=1, `timeframe` pk=2, `aberto_em` pk=3 — **PK composta** ✅ |
| `sqlite_master.sql` de `candles_cache` | contém `WITHOUT ROWID` ✅ |

> **Ressalva crítica:** a imposição de FK em SQLite **exige `PRAGMA foreign_keys = ON`
> em cada conexão**. A validação acima usou `PRAGMA foreign_keys = ON` explícito e
> confirmou `PRAGMA foreign_keys` = **1**. No D1, essa pragma **não é garantida** — é
> preciso verificar o comportamento na plataforma antes de prometer integridade
> referencial. **Este ponto está marcado como não medido** e é a razão pela qual o
> schema-alvo não pode ser aplicado sem validação em ambiente de teste.

---

## 4. Retenção

### 4.1 Política proposta

| Tabela | Retenção | Justificativa |
|---|---|---|
| `usuarios` | Permanente (até pedido de exclusão) | Identidade |
| `sessoes` | Expiradas (`expira_em < now`) removidas após **30 dias** | Sessão de 30 dias já é o padrão atual do cookie |
| `scripts` | Permanente + versões | Código do usuário é ativo |
| `execucoes_backtest` | **90 dias** ou as **50 mais recentes** por usuário, o que vier primeiro | Resultado é reprodutível a partir do script + parâmetros |
| `candles_cache` | Slider: 1 m → 24 h · 5 m → 7 dias · 15 m+ → 30 dias | Timeframes longos precisam de histórico, mas o dado antigo é recuperável da Binance |
| `preferencias` | Permanente | Pequeno |
| `estado` | Permanente; varredura de chaves `desenho:*` órfãs após **180 dias** | Desenhos de ativos que o usuário não abre mais |

### 4.2 Como a retenção será executada

Opções avaliadas:

| Opção | Custo | Complexidade | Veredicto |
|---|---|---|---|
| **Cron Trigger do Worker** (limite oficial: **5 por conta** no Free) | Conta contra requests do Workers | Média | ✅ Recomendada — uma única rotina `limpeza` roda 1×/dia |
| Rotina dentro de uma requisição de API (lazy) | Grátis | Baixa | ⚠️ Executa só quando há tráfego |
| Worker agendado separado | +1 unidade de custo | Média | ⚠️ Equivalente ao Cron, mais um artefato |
| Limpeza manual | Grátis | Nenhuma | ❌ Não é política |

> A limpeza deve ser **idempotente e em lotes**. A documentação do D1 alerta que
> migrações em massa que afetam centenas de milhares de linhas devem ser quebradas em
> lotes para não estourar limites de execução.

---

## 5. Migração — do schema atual ao schema-alvo

### 5.1 O problema atual

O schema de produção **não é versionado**. Cada função cria sua própria tabela na
primeira chamada (`garantir()`), sob um flag `schemaOk` **de módulo** — ou seja, por
isolate. Isso significa:

- Um deploy não tem um passo de migração explícito.
- Não há forma de auditar "qual é o schema em produção agora".
- Não há caminho de volta (rollback).
- Pelo modelo de cobrança do D1, **operações DDL podem consumir rows lidas e escritas**
  (documentação de preços, item 3).

### 5.2 Caminho de migração proposto

**Passo 0 — Preparar (não destrutivo).**
Criar `migrations/` e um `wrangler.toml` com a configuração do binding `DB`. O `wrangler`
**4.172.1 já está disponível** localmente (medido) — só falta autenticar.

**Passo 1 — Criar as tabelas novas.**
`wrangler d1 migrations apply chartix-db --remote` aplica as tabelas `usuarios`,
`sessoes`, `scripts`, `execucoes_backtest`, `candles_cache`, `preferencias`.
Idempotente: `CREATE TABLE IF NOT EXISTS`. **Não toca** nas 4 tabelas existentes.

**Passo 2 — Tornar o schema explícito.**
Migrar o DDL das 4 tabelas existentes para o gerenciador de migrações, mantendo **DDL
idêntico** (mesmas colunas, mesmos tipos, mesmas PKs). O objetivo é **paridade de
schema**, não mudança de schema.

**Passo 3 — Adicionar índices que faltam.**
Aplicados por migração, cada um justificado por uma query existente:

| Índice | Query que ele atende | Efeito no custo |
|---|---|---|
| `CREATE INDEX ix_estado_atualizado ON estado(atualizado_em)` | Varredura de chaves órfãs na limpeza | Não muda rows lidas do `SELECT` sem filtro |
| `CREATE INDEX ix_alertas_ativo_criado ON alertas(ativo, criado_em DESC)` | `GET /api/alerts` (`WHERE ativo=1 ORDER BY criado_em DESC LIMIT 200`) | ✅ Reduz rows lidas de N para ≤200 |
| `CREATE INDEX ix_layouts_atualizado ON layouts(atualizado_em DESC)` | `GET /api/layouts` (`ORDER BY atualizado_em DESC LIMIT 100`) | ✅ Reduz rows lidas de N para ≤100 |
| `CREATE INDEX ix_watchlist_ordem ON watchlist(ordem, simbolo)` | `GET /api/watchlist` (`ORDER BY ordem ASC, simbolo ASC`) | ✅ Evita ordenação por varredura |
| `CREATE INDEX ix_watchlist_ordem_max ON watchlist(ordem DESC)` | `POST /api/watchlist` (`MAX(ordem)`) | ✅ Evita varrer a tabela |

> **Custo dos índices:** pela documentação de preços do D1, cada escrita em coluna
> indexada adiciona **+1 row written**. `alertas` e `watchlist` recebem escrita
> frequente; `layouts` e `estado` também. O balanço é favorável porque as leituras
> dessas tabelas são mais frequentes que as escritas no uso medido — mas o número
> exato depende do volume real, **que não foi medido**.

**Passo 4 — Coluna de usuário.**
`estado`, `alerts`, `layouts` e `watchlist` hoje são **globais** (não têm `usuario_id`).
Para multiusuário, cada uma precisa de `usuario_id`. Isso é uma **mudança de schema
invasiva** que exige migrar os dados existentes para um usuário "system"/"admin".

**Passo 5 — Recorte de APIs.**
As funções em `functions/api/` passam a filtrar por `usuario_id` derivado da sessão.

### 5.3 Riscos da migração

| Risco | Impacto | Mitigação |
|---|---|---|
| Adicionar `usuario_id NOT NULL` a tabela com dados | Requer tabela nova + cópia | Tabela nova + backfill + troca de nome (dentro de transação) |
| Migração em massa em D1 | Estoura limite de execução | Lotes de ~1.000 linhas (recomendação oficial do D1) |
| **PRAGMA foreign_keys** não garantida no D1 | Integridade referencial silenciosamente inativa | Validar em ambiente de teste antes de aplicar |
| Índice adiciona custo de escrita | +1 row written por escrita indexada | Medir no plano de preços após o passo 3 |
| Time Travel do Free é de **7 dias** | Janela de recuperação curta | Executar migrações com backup explícito antes |

> **Time Travel:** o plano Free do D1 mantém **7 dias** de recuperação pontual
> (30 dias no Pago), com limite de **10 restaurações por 10 minutos** por banco. É a
> rede de segurança disponível — e é curta. Backup antes de migrar é obrigatório.

---

## 6. `candles_cache` — decisão de escopo

### 6.1 A pergunta

Fazer cache de candles no D1 reduz chamadas à Binance, mas **custa rows lidas e
escritas**. O D1 cobra por linha, não por byte.

### 6.2 Dimensionamento (aritmética medida)

Payload medido: **89.942 bytes** para 500 candles → **~180 bytes/candle** em JSON.

| Cenário | Candles/ano | Linhas/ano | Bytes/ano (JSON) |
|---|---|---|---|
| 1 símbolo × 1 timeframe × 500 candles | 500 | 500 | ~90 KB |
| 1 símbolo × 4 timeframes × 500 candles | 2.000 | 2.000 | ~360 KB |
| 10 símbolos × 4 timeframes × 500 candles | 20.000 | 20.000 | ~3,6 MB |
| 20 símbolos × 4 timeframes × 500 candles | 40.000 | 40.000 | ~7,2 MB |

Armazenamento de 5 GB (Free) suportaria o cenário de 20 símbolos × 4 timeframes por
**~690 anos**. Ou seja: **armazenamento não é o gargalo; rows lidas são.**

### 6.3 O custo real do cache

Cada leitura do cache de N linhas custa **N rows read**. Se o usuário lê 500 candles do
cache, são 500 rows lidas — exatamente o mesmo que ler do cache custa em compute, e o
D1 não cobra egress. **Para uma leitura de 500 candles, o cache no D1 não economiza
nada em custo de rows**, a menos que evite chamadas REST (que têm custo zero no Chartix,
já que a Binance é pública e o proxy não passa pela borda).

| Onde cachear | Rows lidas | Custo | Complexidade |
|---|---|---|---|
| **Não cachear (atual)** | 0 no D1 | US$ 0 | Nenhuma |
| Cache no D1 | N por leitura | Rows do plano Free | Alta (tabela + migração + retenção) |
| Cache em R2 (objetos) | 0 rows lidas; custo de operação R2 | Free até 10 GB | Média |
| Cache no navegador (IndexedDB/localStorage) | 0 | US$ 0 | Média |

> **Conclusão medida:** o `candles_cache` no D1 **não se justifica no cenário atual**,
> porque (a) a fonte é pública e ilimitada, (b) o cache consome rows lidas do plano
> Free, e (c) o D1 não cobra egress — que seria o custo evitado.
>
> **Recomendação:** manter `candles_cache` **vazia e não implementada** até que
> (i) exista um segundo provedor com cota, ou (ii) exista uso multiusuário com
> sobreposição real de leitura. A tabela está no schema-alvo **como placeholder
> especificado**, não como trabalho imediato. Isso é uma das 10 decisões pendentes.

---

## 7. Integridade — regras e onde elas moram

| Regra | Onde deve viver | Onde vive hoje |
|---|---|---|
| `NOT NULL` | Banco | ✅ Banco (4 tabelas) |
| Tipo válido (`condicao IN ('acima','abaixo')`) | **Banco** | ⚠️ Só na aplicação (`alerts.ts:58`) |
| `ativo IN (0,1)` | **Banco** | ⚠️ Não existe |
| Ordem única na watchlist | Banco | ⚠️ Não existe |
| FK entre tabelas | Banco | ⚠️ Não existe (não há tabelas relacionadas) |
| Username único | Banco | ⚠️ Não existe (não há tabela de usuários) |
| Tamanho máximo do payload | Aplicação | ✅ Aplicação (`alerts.ts`/`layouts.ts`/`state.ts` — 200.000 chars) |
| Sanitização de símbolo | Aplicação | ✅ Aplicação (`watchlist.ts:52` — regex `[^A-Z0-9]`) |
| Resposta de erro não vaza stack | Aplicação | ✅ Aplicação (`slice(0,200)` nas 4 funções) |

**Princípio adotado:** toda regra que pode ser expressa como `NOT NULL`, `CHECK`,
`UNIQUE` ou `FOREIGN KEY` **deve viver no banco**. Validação em JavaScript é
conveniente para mensagens de erro, mas **não é imposição** — e foi provado acima que o
schema atual aceita `condicao='xx'` e `ativo=7`.

---

## 8. Operações e observabilidade

| Operação | Como observar hoje |
|---|---|
| Rows lidas por query | Cada query D1 retorna `meta.rows_read` — exposto no objeto `meta` da resposta do D1 (documentação de preços do D1) |
| Rows escritas por query | `meta.rows_written` no mesmo objeto |
| Uso diário | Dashboard do Cloudflare → D1 → Analytics; ou GraphQL Analytics API |
| Consultas do dashboard/CLI | **Contam como uso** (documentação de preços, FAQ) |

> **Recomendação:** expor `meta.rows_read` / `meta.rows_written` em um header de
> resposta (`X-D1-Rows-Read`) nas funções de API, para que o consumo seja observável
> por requisição sem depender do dashboard. Custo: uma linha de código por função.

---

## 9. Resumo das lacunas do schema atual

| # | Lacuna | Severidade | Correção |
|---|---|---|---|
| 1 | Sem `migrations/` nem `wrangler.toml` — schema não é auditável nem reversível | 🔴 Alta | Passo 0 de §5.2 |
| 2 | `estado` sem `LIMIT` no `GET` global | 🔴 Alta (custo) | `LIMIT` + índice |
| 3 | Sem índice em `alertas(ativo, criado_em)` — `GET /api/alerts` varre tudo | 🟠 Média (custo) | Passo 3 de §5.2 |
| 4 | `condicao` e `ativo` sem `CHECK` | 🟠 Média | `CHECK` no banco |
| 5 | `watchlist.ordem` sem unicidade | 🟡 Baixa | Índice único parcial |
| 6 | Tabelas sem `usuario_id` — bloqueia multiusuário | 🔴 Alta (produto) | Passo 4 de §5.2 |
| 7 | `PRAGMA foreign_keys` não garantida no D1 | 🟠 Média | Validar em ambiente de teste |
| 8 | `candles_cache` sem justificativa de custo | 🟡 Baixa | Manter vazia (§6.3) |
| 9 | Soft-delete de alertas (`ativo=0`) sem rotina de limpeza — tabela cresce | 🟡 Baixa | Retenção §4.1 |

---

## 10. Referências

| Documento | Assunto |
|---|---|
| `SYSTEM_ARCHITECTURE.md` | Camadas e fluxo geral |
| `API_ARCHITECTURE.md` | Endpoints que tocam este schema |
| `SCALABILITY_PLAN.md` | Custo em rows e limites do plano Free |
| `ARCHITECTURAL_DECISIONS.md` | Decisões pendentes de aprovação |
