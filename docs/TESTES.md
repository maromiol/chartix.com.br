# Testes e verificação de qualidade — Chartix

Última execução: **10/12/2026**.

## Como executar

Use o Node instalado em `E:/Tools/node/node.exe` (v26.14.0 neste ambiente).

```bash
# Suíte unitária e de integração (não depende de framework externo)
"E:/Tools/node/node.exe" --experimental-strip-types --test tests/backend.test.ts tests/qualidade.test.mjs

# Tipos do projeto
"E:/Tools/node/node.exe" scripts/verificacao-tipos.mjs

# Build de produção isolado, sem tocar em dist/
"E:/Tools/node/node.exe" scripts/verificacao-build.mjs

# Qualidade do código-fonte e do bundle gerado
"E:/Tools/node/node.exe" scripts/verificacao-qualidade.mjs --bundle <diretorio-do-build>
```

O build usa `--outDir` em diretório temporário. Portanto, não disputa nem apaga `dist/`.

## Cobertura

### `tests/backend.test.ts`

- validação de chave, símbolo e preço;
- versionamento, unicidade e ordenação das migrações;
- criação das tabelas com `CREATE TABLE` em uma linha;
- ausência de `CREATE TABLE` multilinha nos endpoints D1;
- registro das migrações aplicadas pelo executor compartilhado.

### `tests/qualidade.test.mjs`

Testa o próprio verificador, incluindo casos que **devem acusar** e casos de controle que **não podem acusar**:

- `Math.random` e valor de mercado fixo;
- candle OHLCV inteiramente fixo;
- marcadores `TODO`/`FIXME`/etc.;
- atributo HTML `placeholder` não é confundido com código pendente;
- `CREATE TABLE` multilinha versus uma linha;
- botão sem handler versus handler por `id`, delegação e helper;
- `console.log` no bundle;
- leitura integrada de fonte e bundle temporários.

### `scripts/verificacao-qualidade.mjs`

Verifica o projeto real e detecta:

1. **Dados fictícios:** `Math.random`, preço/último preço fixo e candle OHLCV totalmente fixo;
2. **Botões inertes:** todo `<button>` de arquivos Astro precisa de handler por `id`, delegação por atributo/classe ou helper `acao(...)`;
3. **Pendências:** `TODO`, `FIXME`, `XXX`, `HACK` e placeholder de código;
4. **Ruído em produção:** `console.log` nos arquivos JavaScript do bundle;
5. **D1 incompatível:** `CREATE TABLE` cujo SQL contém quebra de linha.

O verificador exclui `tests/`, `functions/_tests/` e os próprios scripts para não se auto-acusar.

## Resultado real da última execução

| Verificação | Resultado | Evidência resumida |
|---|---|---|
| Testes `tests/backend.test.ts` + `tests/qualidade.test.mjs` | **APROVADO** | 14 testes, 14 aprovados, 0 falhas |
| Tipos (`tsc -p tsconfig.json --noEmit`) | **FALHOU** | Erros preexistentes em `functions/_tests/*`, `src/scripts/motor.ts` e `tests/backtest.test.ts`/`tests/replay.test.ts`; ver seção abaixo |
| Build isolado | **FALHOU** | `src/scripts/motor.ts:1420`: `Invalid assignment target`; erros de tipo `TS2779` nas linhas 1420–1436 |
| Qualidade: dados fictícios | **FALHOU** | `src/scripts/terminal.ts:117`: `let lastPrice = 0;` detectado como valor de mercado fixo |
| Qualidade: botões inertes | **APROVADO** | Nenhum botão Astro sem handler comprovável |
| Qualidade: marcadores | **APROVADO** | Nenhum marcador no código de produção analisado |
| Qualidade: `console.log` no bundle | **APROVADO** | Nenhum `console.log` no bundle gerado anteriormente |
| Qualidade: SQL multilinha | **APROVADO** | Nenhum `CREATE TABLE` multilinha detectado |

### Falhas de tipo registradas na execução

A execução de `tsc` retornou, entre outros:

- `functions/_tests/backend.test.ts`: parâmetros implícitos `any` e mock incompatível com `D1.batch`;
- `functions/_tests/endpoints.test.ts`: mocks sem `batch`;
- `src/scripts/motor.ts`: `TS2779` nas linhas 1420–1436;
- `tests/backtest.test.ts` e `tests/replay.test.ts`: módulos `src/scripts/backtest.ts` e `src/scripts/replay.ts` ausentes, além de parâmetros implícitos `any`.

Esses arquivos estão fora da.permission de edição desta tarefa (`src/**`, `functions/**`), por isso a falha não foi corrigida aqui. O resultado é registrado como **FALHOU**, sem omitir a causa.

## Limites

- A associação botão-handler é estática: comprova a existência do caminho de código, mas não substitui teste de navegador com clique real.
- A regra de dados fictícios é heurística para reduzir falsos positivos; valores técnicos (por exemplo, níveis RSI 30/70) não são tratados como candle fictício.
- O bundle deve ser gerado na mesma execução para que a checagem de `console.log` reflita o código atual.
