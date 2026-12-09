# 13 — RECONSTRUCTION GUIDE

**Objetivo:** reconstruir o Chartix do zero, do diretório vazio ao site publicado, com verificação em cada etapa.
**Tempo medido na construção original:** ~40 minutos de execução de ferramenta (16:20–17:00 de 09/12/2026), fora o tempo de decisão.

---

## Etapa 0 — Decidir o modelo

Confirme que o projeto é **estático**: sem login, sem segredo de servidor, sem escrita de dado pelo visitante. Se houver qualquer um desses, este guia não se aplica (ver `02_ARCHITECTURE.md`, ADR-1).

## Etapa 1 — Esqueleto

```bash
mkdir E:/chartix.com.br && cd E:/chartix.com.br
export PATH="/e/Tools/node:$PATH"
```

Criar `package.json` com `astro`, `@astrojs/sitemap` e `lightweight-charts@4.2.0` (fixo), e:

```js
// astro.config.mjs
export default defineConfig({
  site: "https://chartix.com.br",
  output: "static",
  build: { format: "directory", inlineStylesheets: "auto" },
  compressHTML: true,
  integrations: [sitemap()],
});
```

`tsconfig.json`: `extends: "astro/tsconfigs/strict"`.

**Verificação:** `npm install` termina sem erro.

## Etapa 2 — Design system

Portar os tokens do tema do motor (`#090b11` fundo, `#2962ff` acento, `#10b981`/`#ef4444` direção, `--font` Plus Jakarta Sans, `--mono` JetBrains Mono) para `src/styles/global.css`.

**Armadilha obrigatória:** no layout, `import "../styles/global.css"` no frontmatter.
`<link href="/src/styles/global.css">` funciona em dev e **o build sai sem CSS**.

## Etapa 3 — Layout

`src/layouts/Base.astro` com `<head>` completo (canonical, OG, favicon, fontes), `<header class="site-head nav">`, `<main id="conteudo"><slot/></main>` e `<footer class="site-foot closing">`.
Link “Ir para o conteúdo” como primeiro filho do header.

## Etapa 4 — Camada de dados

`src/scripts/market.ts` é a **única** porta de rede:

```ts
export const API = "https://api.binance.com/api/v3";
export const WS = "wss://stream.binance.com:9443/ws";
export interface Candle { time: UTCTimestamp; open; high; low; close; volume }
fetchCandles(symbol, interval, limit)   // /klines
fetchTicker(symbol)                     // /ticker/24hr
ema(values, period) / rsi(values, 14)   // mesmas fórmulas do motor
fmtPrice / fmtPct / fmtCompact          // pt-BR
```

Regra: nenhuma página monta URL de API. Falha propaga e vira texto de indisponibilidade.

## Etapa 5 — Páginas de conteúdo

1. `/` — herói com mini-gráfico ao vivo (`hero.ts`), faixa de números medidos, 6 recursos do motor, 3 passos de publicação sem hospedagem, CTA.
2. `/demo` — gráfico simples (`chart.ts`): candles + EMA 20/50 + RSI em painel.
3. `/roadmap` — tabelas de estado do motor e de cobertura (medida, com lacunas).

**Verificação por página:** preço preenchido no DOM, `canvas` presente, overflow 0 em 1440 e 390.

## Etapa 6 — Terminal (`/chart`)

Estrutura de três colunas + barra + rodapé (ver `04_UI_UX_SPEC.md` §3.2).
Ordem de implementação que evita retrabalho:

1. Abrir o gráfico e desenhar preço + volume (séries separadas, escala `vol`).
2. Intervalos e estilos (recriar séries ao trocar estilo).
3. Sobreposições (EMA/BB/VWAP) e oscilador em gráfico próprio com eixo sincronizado.
4. Desenho: overlay SVG, `coordinateToTime`/`coordinateToPrice`, ímã de 10 px, redesenho no evento de escala.
5. Alertas por cruzamento + toast.
6. Replay com índice e timer; ignorar WebSocket enquanto ativo.
7. Dock: resumo do ativo, lista ordenável, alertas.
8. Persistência versionada (`chartix.terminal.v1`).

**Armadilha:** separar `paintPrice` de `paintChange`. WebSocket de vela não traz variação de 24h; um `NaN` pintado apaga o valor correto a cada tick.

## Etapa 7 — Verificação de tipos e build

```bash
npx tsc -p tsconfig.json --noEmit
npm run build
ls dist/_astro/*.css
```

Sem `as any` para calar erro. Os erros esperados ao portar candle da Binance são `number` vs `UTCTimestamp` — corrija o tipo na origem (`market.ts`), não em cada chamada.

## Etapa 8 — Verificação em navegador real

```bash
(nohup node serve.mjs dist 4322 > serve.log 2>&1 &)
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:4322/   # 200
```

Checar DOM: preço, status, canvases, linhas da lista, relógio; overflow em 1440, 772 e 390.
Nunca validar no `astro dev` — ele esconde os erros de build.

## Etapa 9 — Portão de acabamento

```bash
python ui_gate.py --start "http://127.0.0.1:4322/" --root dist --projeto "E:/chartix.com.br"
```
Antes da primeira rodada, confirme que o CSS carregou — o portão mede o que o navegador vê.
Se as rodadas esgotarem, registre as falhas em `11_KNOWN_ISSUES.md` em vez de escondê-las com waiver.

## Etapa 10 — Publicação

1. `git init` **nesta pasta** (nunca na raiz do drive), `.gitignore` com `node_modules/`, `dist/`, `.astro/`.
2. Commit e push para o repositório `chartix.com.br`.
3. Cloudflare Pages: conectar o repo, framework **Astro**, build `npm run build`, saída `dist`, `NODE_VERSION=22`.
4. Domínio: `chartix.com.br` e `www`; SSL Full (strict).
5. Aceite: home e `/chart/` respondem 200 com dado preenchido; sitemap 200.

## Etapa 11 — Dossiê

Rodar o medidor (varredura de arquivos + `catalog.json.gz` + regex de rotas) e regravar `FATOS.json`; refletir qualquer número novo nos documentos e na página pública.

---

## Checklist final

- [ ] build com 4 páginas e CSS emitido
- [ ] `tsc --noEmit` limpo
- [ ] preço e canvases presentes em `/` e `/chart`
- [ ] overflow 0 em 1440, 772 e 390
- [ ] falha de fonte mostra indisponibilidade (testar bloqueando `api.binance.com`)
- [ ] `localStorage` corrompido não quebra a página
- [ ] nenhuma chave/segredo no repositório
- [ ] números da página conferem com `FATOS.json`
- [ ] pendências do portão registradas
