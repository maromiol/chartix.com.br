# HANDOFF — Chartix (retomada de sessão)

> Escrito em 10/12/2026 a partir do estado real do repo. Curto de propósito: a verdade detalhada
> está em `docs/` — este arquivo só diz onde olhar e o que já está medido.

## Como retomar

1. Ler, nesta ordem: `docs/STATUS_GERAL.md` → `docs/BUGS_E_PENDENCIAS.md` (seção 2, bugs abertos) →
   `docs/BLOCKERS.md`.
2. `git status` antes de qualquer coisa: pode haver trabalho não commitado do dono.
3. Trabalhar por medição: nada entra como "deve funcionar" — o padrão do repo é
   sintoma → causa → solução → comando de verificação.

## Estado do código (medido)

- Branch `main`, último commit **`68f8874`** — "terminal: botoes de Arvore e Janela de dados; status
  geral da onda 3".
- **2 arquivos com alteração não commitada**: `src/components/Motor.astro` e `src/scripts/motor.ts`
  (**+200 linhas**) — é a **paleta de comandos** (`Ctrl+K`): markup `.m-paleta` no `Motor.astro` +
  a lógica em `motor.ts`. Estava em implementação quando a sessão parou.
- O projeto é grande: 176 MB no diretório, `functions/` (Pages Functions), `src/scripts/` com o motor
  do gráfico (`engine.ts`, `draw.ts`, `indicadores*.ts`, `backtest.ts`).

## Restrições que já custaram depuração (não redescobrir)

- **Plano free do Cloudflare Pages**: limite de CPU e de *wall time* nas Functions. Os commits sobre
  `calendario` existem por isso — proxy sem `JSON.parse`, janela de busca curta, timeout de 5 s por
  chamada, cache de reserva de 6 h no **D1**.
- **Deploy do Pages leva ~10 minutos**. Já foi lido como falha antes: não concluir "quebrou" antes de
  ~10 min.
- Endpoint responde com `x-versao` e `x-cache` no header — usar isso para diagnosticar em vez de supor.

## Bloqueios conhecidos (detalhe em `docs/BLOCKERS.md`)

- Ordem flow / footprint / CVD / SOPR: **sem fonte com CORS** — a Binance REST não entrega.
- Sem suíte automatizada de testes (risco de regressão); a decisão de stack (Vitest + Playwright) está
  registrada e não implementada.
- Trading real fora de escopo: paper trading primeiro.

## Sobre o modelo da sessão

Use **Gemini Flash (free)** para este trabalho: foi medido aceitando prompt grande (~72 mil tokens)
sem estourar. A sessão anterior tinha **2.938 mensagens e ~417 mil tokens de contexto** — começar
sessão nova e ler `docs/` custa uma fração disso e responde melhor.
