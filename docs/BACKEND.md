# Chartix — Backend D1

> Implementação em `functions/`. O acesso continua protegido pelo cookie de sessão
> assinado criado em `functions/_middleware.ts`.

## Rotas

| Rota | Métodos | Tabelas D1 |
|---|---|---|
| `/api/state` | `GET`, `POST`, `DELETE` | `estado` |
| `/api/alerts` | `GET`, `POST`, `PUT`, `DELETE` | `alertas`, `alertas_chaves`, `alertas_disparos` |
| `/api/alerts/history` | `GET` | `alertas_disparos` |
| `/api/layouts` | `GET`, `POST`, `DELETE` | `layouts` |
| `/api/watchlist` | `GET`, `POST`, `PUT`, `DELETE` | `watchlist` |

Todas as respostas usam JSON e `cache-control: no-store`. Respostas de API sem
sessão válida também são JSON (`401`, código `SESSAO_INVALIDA`); páginas HTML
continuam recebendo o formulário de login.

## Migrações versionadas

O esquema é aplicado pelo executor em `functions/_shared/migrations.ts`. Cada
endpoint chama `aplicarMigracoes(env.DB)` antes de tocar o banco.

| Versão | Arquivo | Conteúdo |
|---:|---|---|
| 1 | `functions/migrations/0001_schema_base.ts` | tabelas existentes: `estado`, `alertas`, `layouts`, `watchlist` |
| 2 | `functions/migrations/0002_indices.ts` | índices das consultas já existentes |
| 3 | `functions/migrations/0003_integridade.ts` | `alertas_chaves`, para idempotência de criação |
| 4 | `functions/migrations/0004_historico_alertas.ts` | `alertas_disparos`, com `CHECK` de condição e preço |

As versões aplicadas são registradas em `_migracoes`. O executor ignora versões já
registradas; cada comando DDL é executado em uma única linha, como exige o D1.

### Regras de concorrência

O executor mantém a promessa de aplicação por instância do binding `DB`. Se uma
migração falhar, a promessa é descartada para permitir nova tentativa. As migrações
usam `CREATE TABLE/INDEX IF NOT EXISTS` e `INSERT OR IGNORE`, tornando a reaplicação
segura.

## Novas tabelas

### `alertas_chaves`

Guarda a relação entre uma chave `Idempotency-Key` enviada em
`POST /api/alerts` e o alerta criado. Repetir a mesma chave retorna o mesmo `id`,
sem criar outro alerta.

### `alertas_disparos`

Histórico append-only dos disparos. `PUT /api/alerts` marca o alerta como
disparado e grava uma linha com símbolo, condição, preço e instante do disparo.
`GET /api/alerts/history` lista até 200 eventos, com filtro opcional por
`alerta_id`.

## Validação de entrada

A validação comum está em `functions/_shared/validation.ts` e a leitura de JSON em
`functions/_shared/http.ts`.

- JSON inválido, ausente ou não-objeto retorna `400`, nunca `500`.
- `content-type` de escrita deve conter `application/json`.
- Símbolos são normalizados para maiúsculas e aceitam de 1 a 20 caracteres
  alfanuméricos; hífen é removido e barra é rejeitada.
- Preços de alerta devem ser números finitos e maiores que zero.
- Chaves têm no máximo 120 caracteres; nomes de layout, 60.
- Valores de estado e dados de layout têm no máximo 200.000 caracteres.
- IDs aceitam apenas letras, números, hífen e sublinhado, até 100 caracteres.
- Métodos não suportados retornam `405` com header `Allow`.
- Falhas internas não expõem a mensagem do D1 ao cliente; o erro é registrado no
  log da Pages Function.

## Idempotência de alertas

Envie `Idempotency-Key` no `POST /api/alerts`:

```http
POST /api/alerts
Content-Type: application/json
Idempotency-Key: alerta-criacao-2026-12-10-001

{"simbolo":"BTCUSDT","condicao":"acima","preco":100}
```

A primeira chamada cria o alerta. Repetir a mesma requisição com a mesma chave
retorna o mesmo `id` e `repetido: true`.

## Verificação

O projeto não possui Vitest/Jest. Os testes usam o runner nativo do Node:

```bash
cd E:/chartix.com.br
E:/Tools/node/node.exe --experimental-strip-types --test functions/_tests/*.test.ts
```

A checagem de tipos do projeto fica a cargo do orquestrador, conforme o contrato
de integração desta tarefa.
