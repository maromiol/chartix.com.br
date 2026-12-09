# 05 — CONFIGURATION

**Data:** 09/12/2026 · **Base:** `package.json`, `astro.config.mjs`, `tsconfig.json`

---

## 1. `package.json` (21 linhas)

```json
{
  "name": "chartix",
  "type": "module",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "astro dev --port 4321",
    "build": "astro build",
    "preview": "astro preview --port 4321",
    "check": "astro check"
  },
  "dependencies": {
    "astro": "^5.1.1",
    "@astrojs/sitemap": "^3.2.1",
    "lightweight-charts": "4.2.0"
  },
  "devDependencies": { "typescript": "^5.5.3" }
}
```

Notas:
- `lightweight-charts` está **fixo** em `4.2.0` (sem `^`): a versão 5 mudou a API de séries e a migração deve ser decidida, não sofrida num `npm install`.
- `@astrojs/sitemap` gera `sitemap-index.xml` no build.
- Não há dependência de framework de UI (React/Vue): as ilhas são scripts TypeScript puros.

## 2. `astro.config.mjs` (15 linhas)

```js
export default defineConfig({
  site: "https://chartix.com.br",
  output: "static",
  build: { format: "directory", inlineStylesheets: "auto" },
  compressHTML: true,
  integrations: [sitemap()],
});
```

- `output: "static"` é a decisão central: nada de SSR, nada de função de servidor.
- `format: "directory"` gera `/demo/index.html`, `/chart/index.html` — URLs limpas sem servidor de reescrita.
- `site` alimenta canonical, `og:url` e o sitemap; **deve** bater com o domínio real.

## 3. `tsconfig.json` (5 linhas)

Estende `astro/tsconfigs/strict`, inclui `.astro/types.d.ts` e todo o projeto, exclui `dist`. O modo estrito não é decorativo: foi ele que apontou os tipos de `time` (`number` vs `UTCTimestamp`) e o `BarPrice` do ímã.

## 4. Ambiente

| Item | Valor |
|---|---|
| Node | v26.14.0 portátil em `E:/Tools/node/node.exe` |
| Gerenciador | npm 11.21.3 |
| Variáveis de ambiente | **nenhuma** — o site não tem `.env` e não deve ter |
| Porta de desenvolvimento | 4321 (`astro dev`) |
| Porta usada na verificação | 4322 (servidor estático próprio sobre `dist/`) |

O PATH do Node é ativado por sessão (`export PATH="/e/Tools/node:$PATH"`). Em scripts nativos, o caminho é sempre `E:/...`, nunca `/e/...`.

## 5. Estado persistido no navegador

Chave única: **`chartix.terminal.v1`**.

```json
{
  "symbol": "BTCUSDT",
  "tf": "1h",
  "type": "candles",
  "osc": "none",
  "ind": { "ema": false, "bb": false, "vwap": false },
  "watch": ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT", "DOGEUSDT", "ADAUSDT", "LINKUSDT"],
  "alerts": [{ "id": 1765300000000, "symbol": "BTCUSDT", "price": 50000 }]
}
```

Regras:
- Leitura com `try/catch` e merge sobre os padrões — JSON corrompido não quebra a página.
- Versão na chave permite migração futura sem apagar dado do visitante.
- Nada de dado pessoal: só preferências de visualização.

## 6. Arquivos que **não** devem existir

| Arquivo | Motivo |
|---|---|
| `.env`, `.env.*` | não há segredo; qualquer chave aqui é erro de arquitetura |
| `wrangler.toml` com rotas/funções | o projeto é estático puro; função de borda só entra por decisão explícita |
| `node_modules` versionado | está no `.gitignore` |
| `dist` versionado | gerado no build da Cloudflare |

## 7. Ajustes que exigem mudança coordenada

| Mudança | Também atualizar |
|---|---|
| domínio | `site` no `astro.config.mjs`, `public/robots.txt` (sitemap), canonical nas páginas |
| versão do lightweight-charts | `market.ts` (`UTCTimestamp`), `terminal.ts` (API de séries), `chart.ts`, `hero.ts` |
| paleta | `:root` em `global.css` **e** cores passadas às séries em `terminal.ts`/`chart.ts`/`hero.ts` (canvas não lê CSS) |
| nova página | `src/pages/`, link no `Base.astro`, entrada em `12_FILE_MANIFEST.md` |
