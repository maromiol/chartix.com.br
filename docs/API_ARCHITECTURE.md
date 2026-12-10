# Chartix — Arquitetura de API

> **Base de evidência:** leitura integral de `functions/_middleware.ts` e `functions/api/*.ts`
> (commit `80bdc71`) e sondas HTTP reais contra `https://chartix.com.br` em 09–10/12/2026.
> Limites de plataforma: documentação oficial do Cloudflare Workers e D1, mesma data.
>
> **Regra desta política:** o contrato **existente** é descrito como está (medido no
> código); o contrato **proposto** é claramente marcado como proposta e traz **decisões
> pendentes de aprovação**.

---

## 1. Panorama da superfície de API

| Rota | Método | Implementação | Tabela D1 | Estado |
|---|---|---|---|---|
| `/api/login` | `POST` | `_middleware.ts:116` | — | ✅ Existente |
| `/api/logout` | `GET` | `_middleware.ts:135` | — | ✅ Existente |
| `/api/state` | `GET`, `POST`, `DELETE` | `api/state.ts` | `estado` | ✅ Existente |
| `/api/alerts` | `GET`, `POST`, `PUT`, `DELETE` | `api/alerts.ts` | `alertas` | ✅ Existente |
| `/api/layouts` | `GET`, `POST`, `DELETE` | `api/layouts.ts` | `layouts` | ✅ Existente |
| `/api/watchlist` | `GET`, `POST`, `PUT`, `DELETE` | `api/watchlist.ts` | `watchlist` | ✅ Existente |

**Total: 6 rotas, 14 combinações de método+ruta.** Todas as rotas de API são servidas
pelo middleware de sessão — o portão é **global**, e não por rota.

> **Ponto de medição importante:** `/api/login` e `/api/logout` **não são arquivos
> separados**. Ambos são tratados dentro de `functions/_middleware.ts`, antes de qualquer
> `next()`. Isso significa que o middleware é o **roteador de autenticação**, e não
> apenas um guarda.

---

## 2. Contrato existente — medido

### 2.1 Formato de resposta

Todas as 4 funções de API usam o mesmo helper:

```ts
const json = (dados: unknown, status = 200) =>
  new Response(JSON.stringify(dados), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
```

| Aspecto | Valor medido |
|---|---|
| `content-type` | `application/json; charset=utf-8` |
| `cache-control` | `no-store` (correto: resposta autenticada não deve ser cacheada) |
| Formato de sucesso | Variável por endpoint: `{ ok: true, ... }`, `{ itens: [...] }`, `{ chave, valor }` |
| Formato de erro | **Uniforme**: `{ "erro": "<mensagem em português>" }` |
| Sem header de request-id | ❌ Ausente |
| Sem header de versionamento | ❌ Ausente |

### 2.2 `POST /api/login`

| Aspecto | Comportamento medido |
|---|---|
| Entrada | `application/x-www-form-urlencoded`, campo `senha` (`_middleware.ts:118`) |
| Sucesso | **303 See Other** + `Location: /` + `Set-Cookie: chartix_sessao=<exp>.<sig>; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict` |
| Falha | **401** + página HTML de login (não JSON) + atraso de **400 ms** (`_middleware.ts:131`) |
| Formato do cookie | `<exp>.<sig>` — `exp` = epoch ms, `sig` = HMAC-SHA256 base64url |
| Validade | **30 dias** (`DIAS = 30`) |
| Segredo | `env.CHARTIX_SENHA_V2 \|\| env.CHARTIX_SENHA` |

**Medição em produção:** `GET /api/login` (sem sessão) → **401** com HTML. O login só
responde a `POST`; um `GET` cai no portão genérico.

### 2.3 `GET /api/logout`

| Aspecto | Comportamento medido |
|---|---|
| Método | Qualquer (tratado antes de `next()`, `_middleware.ts:135`) |
| Resposta | **303** + `Location: /login` + `Set-Cookie: chartix_sessao=; Max-Age=0; ...` |
| Efeito | Limpa o cookie |

> **Defeito medido:** o logout redireciona para **`/login`**, mas **não existe rota
> `/login`** no projeto (as rotas são `/`, `/chart`, `/demo`, `/motor`, `/roadmap`).
> Verificado: `GET https://chartix.com.br/login` → **401** com o HTML de login. O
> resultado visível está correto (o usuário vê o formulário), mas por um caminho
> incidental: o portão devolve o HTML de login para qualquer rota sem sessão.

### 2.4 `/api/state`

| Método | Query / Body | Sucesso | Erros medidos |
|---|---|---|---|
| `GET` | `?chave=...` | `200 { chave, valor }` — ou `200 { chave, valor: null }` se não existir | — |
| `GET` | (sem query) | `200 { itens: { "<chave>": "<valor>", ... } }` | — |
| `POST` | `{ chave, valor }` | `200 { ok: true, chave, bytes }` — `bytes` = tamanho do valor serializado | `400 "chave obrigatória"` · `400 "chave longa demais"` (>120) · `413 "valor grande demais"` (>200.000) |
| `DELETE` | `?chave=...` | `200 { ok: true }` | `400 "chave obrigatória"` |
| outro | — | — | `405 "método não suportado"` |

**Comportamento notável:** `GET ?chave=x` de uma chave inexistente devolve **`200` com
`valor: null`**, não `404`. É uma escolha deliberada e útil (evita distinguir "não
existe" de "erro"), mas precisa estar documentada.

**Comportamento de escrita:** `POST` faz upsert —
`INSERT ... ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor, atualizado_em=excluded.atualizado_em`.
**Idempotente** para a mesma chave e mesmo valor.

### 2.5 `/api/alerts`

| Método | Query / Body | Sucesso | Erros medidos |
|---|---|---|---|
| `GET` | — | `200 { itens: [...] }` — `LIMIT 200`, `WHERE ativo = 1`, `ORDER BY criado_em DESC` | — |
| `POST` | `{ simbolo, condicao, preco }` | `200 { ok: true, id }` — `id` = `crypto.randomUUID()` | `400 "dados incompletos"` · `400 "condição inválida"` (fora de `acima`/`abaixo`) |
| `PUT` | `{ id }` | `200 { ok: true }` — grava `disparado_em = Date.now()` | `400 "id obrigatório"` |
| `DELETE` | `?id=...` | `200 { ok: true }` — **soft-delete**: `UPDATE ... SET ativo = 0` | `400 "id obrigatório"` |
| outro | — | — | `405 "método não suportado"` |

**Observações medidas:**
- `simbolo` é truncado em 40 chars (`alerts.ts:62`), mas **não é normalizado** — não há
  uppercase nem remoção de caracteres, ao contrário da watchlist.
- `DELETE` **não** remove a linha: marca `ativo = 0`. A tabela cresce sem limite (ver
  `DATABASE_ARCHITECTURE.md` §9, lacuna 9).
- `PUT` **não verifica** se o `id` existe — um `id` inexistente devolve `200 { ok: true }`.
- **Não há idempotência**: dois `POST` iguais criam dois alertas com UUIDs diferentes.

### 2.6 `/api/layouts`

| Método | Query / Body | Sucesso | Erros medidos |
|---|---|---|---|
| `GET` | `?nome=...` | `200 { nome, dados }` | `404 "layout não encontrado"` |
| `GET` | — | `200 { itens: [{ nome, atualizado_em }] }` — `LIMIT 100`, `ORDER BY atualizado_em DESC` | — |
| `POST` | `{ nome, dados }` | `200 { ok: true, nome }` — upsert | `400 "nome e dados obrigatórios"` · `400 "nome longo demais"` (>60) · `413 "layout grande demais"` (>200.000) |
| `DELETE` | `?nome=...` | `200 { ok: true }` | `400 "nome obrigatório"` |
| outro | — | — | `405 "método não suportado"` |

**Observações medidas:**
- `dados` é **string**, não objeto — o cliente serializa (`motor.ts:708`: `JSON.stringify(cfg)`)
  e a função faz `JSON.parse(dados)` ao ler. Ver `layouts.ts:71` no cliente.
- O `GET` por nome devolve `dados` como **string crua**, não como objeto parseado.
- `POST` é **idempotente** (upsert por `nome`).

### 2.7 `/api/watchlist`

| Método | Query / Body | Sucesso | Erros medidos |
|---|---|---|---|
| `GET` | — | `200 { itens: [{ simbolo, ordem }] }` — `ORDER BY ordem ASC, simbolo ASC` | — |
| `POST` | `{ simbolo }` | `200 { ok: true, simbolo }` | `400 "símbolo obrigatório"` |
| `PUT` | `{ simbolo, ordem }` | `200 { ok: true }` | `400 "dados incompletos"` |
| `DELETE` | `?simbolo=...` | `200 { ok: true }` | `400 "símbolo obrigatório"` |
| outro | — | — | `405 "método não suportado"` |

**Observações medidas:**
- `simbolo` é normalizado: `toUpperCase()` + remoção de tudo que não for `[A-Z0-9]`
  (`watchlist.ts:52`). **É a única normalização de símbolo em toda a API.**
- `POST` faz `ON CONFLICT(simbolo) DO NOTHING` — **idempotente**.
- `POST` calcula a ordem com `SELECT COALESCE(MAX(ordem),0)+1` — **não atômico**: duas
  inserções simultâneas podem receber a mesma ordem.
- `PUT` atualiza `ordem` sem verificar unicidade — duas linhas podem ficar com a mesma
  ordem.
- `DELETE` **não verifica** se o símbolo existe.

### 2.8 Erros comuns às 4 funções

| Situação | Resposta medida |
|---|---|
| Binding `DB` ausente | `503 { erro: "binding DB ausente" }` (varia o texto: `state.ts` diz "banco não vinculado (binding DB ausente)") |
| Exceção no D1 | `500 { erro: "<mensagem>.slice(0,200)" }` |
| `request.json()` com corpo inválido | Cai no `catch` → `500` (não `400`) ⚠️ |

---

## 3. Autenticação e autorização — estado atual

### 3.1 Modelo

**Senha única, sessão única, estado global.** Não existe identidade de usuário.

```
┌────────────┐   POST /api/login (senha)   ┌──────────────┐
│  Navegador│ ───────────────────────────► │  _middleware  │
│            │ ◄─── 303 + Set-Cookie ────── │              │
└────────────┘                              └──────┬───────┘
                                                   │ next()
                          ┌────────────────────────┼────────────────────────┐
                          ▼                        ▼                        ▼
                   /api/state               /api/alerts              /api/layouts
                          │                        │                        │
                          └──────────── D1 (binding DB) ───────────────────┘
                                    ▲
                          todos os usuários veem o MESMO estado
```

### 3.2 Tabela de autorização medida

| Recurso | Quem pode acessar hoje |
|---|---|
| `/api/state` | Qualquer pessoa com a senha |
| `/api/alerts` | Idem |
| `/api/layouts` | Idem |
| `/api/watchlist` | Idem |
| Desenhos de um usuário | **Qualquer usuário com a senha** — não há escopo por usuário |

### 3.3 Fragilidades medidas

| Fragilidade | Evidência | Impacto |
|---|---|---|
| Sem rate limit no login | Atraso de 400 ms, nenhum contador | Força bruta ilimitada |
| Sem escopo por usuário | Tabelas sem `usuario_id` | Qualquer usuário sobrescreve o estado do outro |
| Erro de API devolve HTML | `GET /api/state` sem sessão → `text/html` | Cliente JSON quebra ao parsear |
| Cookie não carrega identidade | Formato `<exp>.<sig>` | Não há `sub` para derivar `usuario_id` |
| `DELETE` sem verificação de existência | `alerts.ts:78`, `watchlist.ts:70`, `layouts.ts:74` | `200 { ok: true }` para recurso inexistente — idempotente, mas enganoso |
| Sem `credentials` explícito no cliente | `grep credentials` → 0 ocorrências em `motor.ts` | Funciona porque a origem é mesma-origem; frágil se a API mudar de host |

---

## 4. Contrato proposto

> **Status: PROPOSTA.** Nada desta seção está implementado. As decisões de versionamento,
> formato de erro e idempotência estão listadas em `ARCHITECTURAL_DECISIONS.md` §5.

### 4.1 Versionamento

| Opção | Formato | Compatibilidade | Custo |
|---|---|---|---|
| **Prefixo de path (recomendado)** | `/api/v1/state` |_CLIENT_ sabe qual versão espera | Nenhum |
| Header `Accept: application/vnd.chartix.v1+json` | Mesmo path, header diferente | Silencioso; cliente antigo continua funcionando | Nenhum |
| Sem versionamento (atual) | `/api/state` | **Quebra silenciosa** | Nenhum hoje |

**Recomendação:** prefixo de path `/api/v1/…`, mantendo `/api/state` etc. como
**aliases deprecated** durante uma transição. Motivo: o versionamento por path é
visível no log de acesso, no DevTools e no `Referer` — o versionamento por header
falha silenciosamente.

### 4.2 Formato de resposta

Envelope único, para successes e errors:

```jsonc
// sucesso
{
  "ok": true,
  "dados": { /* ... */ },
  "meta": { "request_id": "r_8f3a…", "versao": "v1" }
}

// erro
{
  "ok": false,
  "erro": {
    "codigo": "CHAVE_OBRIGATORIA",     // estável, para o cliente branchar
    "mensagem": "chave obrigatória",    // humano, em pt-BR
    "detalhes": { "campo": "chave" }   // opcional
  },
  "meta": { "request_id": "r_8f3a…", "versao": "v1" }
}
```

**Por que `codigo` estável:** hoje o cliente só pode comparar strings em português
(`d.erro || "falhou"` em `motor.ts:656`). Qualquer reword da mensagem quebra o
cliente. Um código estável permite i18n e branchamento.

### 4.3 Códigos de erro

| HTTP | Código | Quando |
|---|---|---|
| `400` | `REQUISICAO_INVALIDA` | Corpo/query malformado, campo ausente, tipo errado |
| `401` | `SESSAO_INVALIDA` | Sem sessão ou sessão expirada — **sempre JSON**, nunca HTML |
| `403` | `SEM_PERMISSAO` | Sessão válida, recurso de outro usuário |
| `404` | `NAO_ENCONTRADO` | Recurso inexistente |
| `405` | `METODO_NAO_SUPORTADO` | Método inválido — **deve incluir header `Allow`** |
| `409` | `CONFLITO` | Versão/Nome já existe com regras diferentes |
| `413` | `PAYLOAD_MUITO_GRANDE` | Acima do limite |
| `429` | `RATE_LIMIT_EXCEDIDO` | — deve incluir `Retry-After` |
| `500` | `ERRO_INTERNO` | Exceção — **mensagem interna nunca exposta** |
| `503` | `INDISPONIVEL` | Binding `DB` ausente ou banco sobrecarregado |

**Mudança de segurança a fazer:** hoje o `catch` devolve
`String(err.message).slice(0,200)` — **a mensagem de erro do D1 vaza para o cliente**.
A proposta é logar a exceção completa no servidor e devolver um código genérico.

### 4.4 Validação

Schema declarativo por endpoint, com um único ponto de validação:

```ts
// Contrato proposto (não implementado)
interface Validacao<T> {
  corpo?: (v: unknown) => T;   // valida e tipa o body
  query?: (v: unknown) => T;
}
```

Regras já implícitas no código atual que devem virar contrato:

| Regra | Origem (medido) | Endpoint |
|---|---|---|
| `chave` ≤ 120 chars | `state.ts:76` | `/api/state` |
| `valor` ≤ 200.000 chars | `state.ts:78` | `/api/state` |
| `nome` ≤ 60 chars | `layouts.ts:59` | `/api/layouts` |
| `dados` ≤ 200.000 chars | `layouts.ts:60` | `/api/layouts` |
| `condicao ∈ {acima, abaixo}` | `alerts.ts:58` | `/api/alerts` |
| `simbolo` normalizado `[A-Z0-9]` | `watchlist.ts:52` | `/api/watchlist` |
| `preco` numérico finito | `alerts.ts:57` (só `typeof number`) | `/api/alerts` ⚠️ aceita `NaN`/`Infinity` |

> **Lacuna medida:** `alerts.ts:57` valida `typeof b.preco !== "number"` — mas `NaN` e
> `Infinity` são `number` em JavaScript. `JSON.stringify({preco: NaN})` produz `null`, e
> o `typeof null` é `"object"`, então o caso real do cliente é coberto; mas uma chamada
> direta com corpo malformado precisa de `Number.isFinite()`.

### 4.5 Idempotência

| Endpoint | Idempotente hoje? | Mecanismo | Proposta |
|---|---|---|---|
| `POST /api/state` | ✅ Sim | Upsert por `chave` | Manter |
| `POST /api/layouts` | ✅ Sim | Upsert por `nome` | Manter |
| `POST /api/watchlist` | ✅ Sim | `ON CONFLICT DO NOTHING` | Manter |
| `DELETE /api/alerts` | ✅ Sim | Soft-delete (`ativo=0`) | Manter |
| `DELETE /api/layouts` | ✅ Sim | `DELETE` real | Manter |
| `DELETE /api/watchlist` | ✅ Sim | `DELETE` real | Manter |
| `PUT /api/alerts` | ⚠️ Não | Grava `disparado_em = now()` — **muda a cada chamada** | Aceitar: semanticamente é "marcar como disparido" |
| `PUT /api/watchlist` | ✅ Sim | `UPDATE` de `ordem` | Manter |
| **`POST /api/alerts`** | ❌ **Não** | `crypto.randomUUID()` a cada chamada | **Exigir `Idempotency-Key`** |

**Proposta para `POST /api/alerts`:** aceitar header `Idempotency-Key: <uuid>`. Se a
chave já foi vista, devolver a mesma resposta (mesmo `id`) sem criar novo alerta. Isso
evita alertas duplicados quando o cliente reenvia após timeout — cenário real, já que
várias chamadas do cliente são `void fetch(...).catch(() => {})`, ou seja, **sem
retry explícito mas sem confirmação de sucesso** (`motor.ts:641`, `motor.ts:679`).

### 4.6 Rate limit

**Não existe hoje.** Nenhuma das 6 rotas tem limitador (verificado por leitura).

Limites oficiais disponíveis (Workers Free):

| Recurso | Limite oficial |
|---|---|
| Requisições por dia | **100.000** |
| CPU por requisição | **10 ms** |
| Subrequests por requisição | 50 |
| Conexões simultâneas | 6 |

**Plano de rate limit proposto:**

| Rota | Limite | Janela | Resposta ao exceder |
|---|---|---|---|
| `POST /api/login` | **5 tentativas** | 15 min por IP | `429` + `Retry-After` |
| `POST /api/login` (sucesso) | 20 | 15 min por IP | `429` |
| `GET` de APIs | 120 | 1 min por sessão | `429` + `Retry-After` |
| `POST/PUT/DELETE` de APIs | 30 | 1 min por sessão | `429` + `Retry-After` |

**Onde implementar:** na borda, sem custo de D1, usando a **memória do isolate** para
contadores aproximados (janela deslizante) — é o padrão para rate limit distribuído
sem estado global. A alternativa exata seria D1, que consome rows lidas/escritas a
cada requisição — caro demais para o benefit.

> **Limitação honesta:** contadores em memória de isolate são **por isolate**, não
> globais. Com múltiplos isolates, o limite efetivo é multiplicado pelo número de
> isolates ativos. Isso é aceitável para login (defesa em profundidade), mas **não é
> um limite exato**. Para limite exato, seria necessário Cloudflare Rate Limiting Rules
> (recurso pago) ou Durable Objects (custo e complexidade). **Decisão pendente.**

### 4.7 Autenticação — contrato proposto

| Aspecto | Estado atual (medido) | Proposta |
|---|---|---|
| Credencial | Senha única em variável de ambiente | `email` + senha, hash com salt |
| Sessão | Cookie HMAC `chartix_sessao` | Cookie `chartix_sessao` **assinado**, com `usuario_id` embutido |
| Validade | 30 dias | 30 dias, com renovação deslizante |
| Revogação | Só trocando o segredo global | `sessoes.revogada_em` por sessão |
| Logout | Limpa o cookie | Limpa o cookie **e** grava `revogada_em` |
| Hash de senha | Não se aplica (senha em claro no ambiente) | PBKDF2 ou Argon2 — ⚠️ WebCrypto **não tem Argon2**; PBKDF2 via `crypto.subtle.deriveBits` ✅ |
| Rate limit no login | ❌ | 5/15 min |

> **Limitação medida:** a WebCrypto API do runtime (`crypto.subtle`) oferece PBKDF2 e
> SHA-256/384/512, mas **não Argon2**. Argon2 exigiria WASM — mais bytes no bundle e
> mais complexidade. PBKDF2 com iterações altas é a escolha compatível com o runtime
> atual. **Não medido:** o número de iterações adequate para o hardware-alvo.

### 4.8 Resposta 401 — correção obrigatória

Hoje: `GET /api/state` sem sessão → `401` com `content-type: text/html` e o **formulário
de login inteiro** (medido: ~3,2 KB de HTML).

**Proposta:** o middleware deve distinguir:

| Caminho | Resposta |
|---|---|
| Navegador pedindo uma **página** (`Accept: text/html`) | `401` + HTML do login (comportamento atual, preservado) |
| Cliente JSON pedindo **API** (`Accept: application/json` ou path `/api/*` salvo login/logout) | `401` + `application/json` + `{ ok: false, erro: { codigo: "SESSAO_INVALIDA", ... } }` |

Isso elimina a quebra de parse no cliente sem perder a tela de login.

### 4.9 Idempotência de deploy e headers de resposta

Headers a adicionar em todas as respostas de API:

| Header | Valor | Por quê |
|---|---|---|
| `x-request-id` | UUID por requisição | Correlacionar log do servidor com erro do cliente |
| `x-api-version` | `v1` | Cliente sabe qual contrato recebeu |
| `x-d1-rows-read` | `meta.rows_read` | Observabilidade de custo (§ `DATABASE_ARCHITECTURE.md` §8) |
| `x-d1-rows-written` | `meta.rows_written` | Idem |
| `allow` | Métodos aceitos | Em `405` e `OPTIONS` |

---

## 5. Endpoints propostos (não implementados)

Apenas se justificados por medição. **Nenhum destes foi implementado ou medido.**

| Endpoint | Propósito | Justificativa |
|---|---|---|
| `GET /api/v1/preferencias` | Preferências de UI por usuário | Necessário para multiusuário; substitui `localStorage` (que é por navegador, não por usuário) |
| `PUT /api/v1/preferencias` | Idem, escrita | Idem |
| `GET/POST /api/v1/scripts` | CRUD de scripts do usuário | Tabela `scripts` do schema-alvo |
| `GET /api/v1/execucoes` | Histórico de backtests | Tabela `execucoes_backtest` |
| `POST /api/v1/alertas/disparos` | Consulta de disparos | Hoje o cliente verifica alertas **localmente** (`motor.ts:672`), o que não funciona com a aba fechada |

> **Sobre `/api/v1/alertas/disparos`:** hoje a verificação de alerta roda no navegador
> (`verificarAlertas()` em `motor.ts:672`), acionada por cada mensagem do WebSocket e
> por um `setInterval` de 15 s (`motor.ts:717`). Isso significa que **alertas só disparam
> com a aba aberta**. Um alerta disparado com o browser fechado não é registrado — e o
> `disparado_em` permanece `NULL` no D1. **Este é um defeito funcional medido**, não uma
> melhoria hipotética.

---

## 6. Erros no cliente — medido

O cliente trata falha de API de forma desigual:

| Chamada | Tratamento de erro (medido no fonte) |
|---|---|
| `POST /api/state` (desenhos) | `.catch(() => {})` — silencioso; fallback é `localStorage` ✅ |
| `POST /api/state` (config) | `.catch(() => {})` — silencioso ✅ |
| `POST /api/alerts` | `try/catch` → mostra `"sem conexão"` no status ✅ |
| `DELETE /api/alerts` | `.catch(() => {})` — silencioso ⚠️ |
| `POST /api/layouts` | `try/catch` → `"sem conexão"` ✅ |
| `GET /api/layouts` | `try/catch` → `"sem conexão"` ✅ |
| `DELETE /api/layouts` | `.catch(() => {})` — silencioso ⚠️ |
| `GET /api/watchlist` | `try/catch` → `"sem conexão"` ✅ |
| `POST /api/watchlist` | `try/catch` → `"sem conexão"` ✅ |
| `DELETE /api/watchlist` | `.catch(() => {})` — silencioso ⚠️ |

**Observação:** `fetch` **não rejeita** em status HTTP 4xx/5xx — só em erro de rede.
Uma resposta `500 { erro: "..." }` **não** entra no `catch`; ela resolve normalmente, e o
código que faz `await r.json()` em `motor.ts:656` lê `{ ok: false, erro: "..." }` e
mostra a mensagem. Funciona por acidente do formato, não por tratamento explícito.

**Proposta:** helper único `api()` no cliente que checa `res.ok` e o envelope
`{ ok }`, padronizando o tratamento. Isso também resolve o caso do 401-HTML, que hoje
resulta em `r.json()` falhando com erro de parse.

---

## 7. Resumo das lacunas da API atual

| # | Lacuna | Severidade | Correção proposta |
|---|---|---|---|
| 1 | Sem rate limit em nenhuma rota, inclusive no login | 🔴 Alta | §4.6 |
| 2 | 401 de API devolve HTML | 🔴 Alta | §4.8 |
| 3 | Mensagem de erro do D1 vaza ao cliente (`slice(0,200)`) | 🟠 Média | §4.3 |
| 4 | `POST /api/alerts` não é idempotente | 🟠 Média | §4.5 |
| 5 | Sem versionamento de API | 🟠 Média | §4.1 |
| 6 | `PUT/DELETE` devolvem `200 ok` para recurso inexistente | 🟡 Baixa | `404` (ou manter idempotência e documentar) |
| 7 | `alerts.simbolo` não é normalizado (watchlist é) | 🟡 Baixa | Reutilizar a normalização da watchlist |
| 8 | `POST /api/watchlist` calcula `MAX(ordem)` não-atomically | 🟡 Baixa | Índice único + reordenação transacional |
| 9 | Sem `request-id` → erro do cliente não correlaciona com log | 🟡 Baixa | Header `x-request-id` |
| 10 | Alertas só disparam com a aba aberta | 🟠 Média (produto) | §5 |
| 11 | `json()` inválido no corpo → `500` em vez de `400` | 🟡 Baixa | Validar antes do parse |
| 12 | `/api/logout` redireciona para `/login`, rota inexistente | 🟡 Baixa | Criar `/login` ou redirecionar para `/` |

---

## 8. Referências

| Documento | Assunto |
|---|---|
| `SYSTEM_ARCHITECTURE.md` | Camadas e papel do middleware |
| `DATABASE_ARCHITECTURE.md` | Tabelas que estas APIs acessam |
| `SCALABILITY_PLAN.md` | Custo por requisição e limite de 100.000 req/dia |
| `ARCHITECTURAL_DECISIONS.md` | Decisões pendentes de aprovação |
