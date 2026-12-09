# 10 — CHANGELOG

**Projeto:** Chartix · **Data:** 09/12/2026 · Horários em America/Sao_Paulo.
Formato: o que mudou, por que, e como foi verificado.

---

## 0.1.0 — 09/12/2026 (construção inicial)

### 16:20–16:35 · Fundação
- Criado `E:\chartix.com.br` com Astro 5, `output: "static"`, sitemap e TypeScript estrito.
- Design system em `global.css` com os tokens do tema do motor Merkado (`#090b11`, `#2962ff`, `#10b981`, `#ef4444`).
- Páginas `/` e `/demo` com dados públicos da Binance (candles + ticker + WebSocket).
- **Medição:** 14 rotas, 57 indicadores, 287.115 símbolos e 9 mercados no motor — obtidos por regex e leitura do `catalog.json.gz`, não do `HANDOFF.md` (que dizia 51 indicadores e estava desatualizado).

### 16:36 · Home publicada em build
- `npm run build` → 3 páginas.

### 16:38 · Defeito: variação de 24h apagada pelo WebSocket
- **Sintoma:** `#hero-chg` ficava `—` mesmo com ticker positivo.
- **Causa:** o handler de vela chamava `paintTicker({ changePercent: NaN })` a cada mensagem.
- **Correção:** separação em `paintPrice` / `paintChange` / `paintVolume`, com `Number.isFinite` no caminho da variação.
- **Verificação:** `+4,66%`, classe `chg up`.

### 16:40 · Matriz de cobertura
- Teste de CORS em 16 fontes com `Origin: https://chartix.com.br`.
- Publicadas no `/roadmap` as tabelas de mercado e on-chain, com a lacuna de cada linha.

### 16:41 · Primeira rodada do portão de acabamento
- `GATE: FAIL 40`. Falhas dominantes: `container-edges`, `screen-height`, `hero-fold`, `no-visual`.
- Refatoração estrutural: `<header class="site-head nav">`, `<footer class="site-foot closing">`, link de pular dentro do cabeçalho, faixa de números promovida a `<section>`.

### 16:44 · Segunda rodada — 41 falhas
- Alturas de seção não reagiam. **Investigação:** o CSS não existia em `dist/`.
- **Causa raiz:** o layout usava `<link rel="stylesheet" href="/src/styles/global.css">`, caminho que só o dev server resolve. O build saía **sem estilo nenhum**.
- **Correção:** `import "../styles/global.css"` no frontmatter do `Base.astro` e remoção do `<link>`.
- **Verificação:** `dist/_astro/*.css` passou a existir; regras de layout ativas no navegador.

### 16:49 · Terceira rodada — `GATE: OPEN 50`
- Rodadas esgotadas. Revertida a altura forçada das seções (100 svh), que criava espaço morto e `1,08 telas` por seção.
- Decisão registrada: as falhas de doutrina ficam abertas e declaradas, sem waiver para esconder (ver `11_KNOWN_ISSUES.md`).

### 16:51 · Terminal `/chart`
- Criado workspace: barra superior (busca, 6 intervalos, estilo, 3 indicadores de sobreposição, oscilador, replay, tela cheia), trilha de desenho, palco, dock de 3 abas e rodapé com relógio e faixas.
- Lógica em `src/scripts/terminal.ts` (932 linhas): séries, EMA/BB/VWAP, RSI/MACD, desenhos com ímã, alertas por cruzamento, replay, lista de observação, persistência.
- **Referências:** TradingView e Vela inspecionados com Chrome real; OpenMarket e ProRealTime bloqueados (anti-bot e login) — declarados não verificados.

### 16:52 · Defeito: tipos
- `tsc --noEmit` acusou `time: number` incompatível com `UTCTimestamp` (3 arquivos), `SVGSVGElement` fora do genérico e `BarPrice` no ímã.
- **Correção:** tipo `Candle.time` passou a `UTCTimestamp`; helper `$` passou a `<T extends Element>`; preço convertido com `Number()`.
- **Verificação:** `tsc` sem saída; build com 4 páginas.

### 16:53 · Defeito: overflow no terminal
- Medido `scrollWidth - innerWidth = 104 px` em 772 px de largura (barra superior não quebrava).
- **Correção:** `overflow-x: auto` na barra e `flex: 0 0 auto` nos filhos.
- **Pendência:** remedição a 772 px não repetida após a correção.

### 16:58 · Medição final e capturas
- 17 arquivos-fonte, 9.077 linhas, 4 páginas, `dist` com 247.832 bytes (81.606 gzip). Depois entraram `README.md` e `.gitignore`: 19 arquivos, 9.134 linhas.
- 6 capturas geradas do build servido localmente, overflow 0 em 1440 e 390.

### 17:00 · Dossiê
- Gerado `FATOS.json` por script e escritos os 14 documentos desta pasta.

---


### 18:15 · Publicação e segurança
- Repositório `maromiol/chartix.com.br` recebeu o código (branch `main`); Cloudflare Pages criado a partir do Git.
- Site no ar em `chartix-com-br.pages.dev`; as quatro rotas respondem 200.
- Cabeçalhos de segurança (`public/_headers`): CSP restrita, HSTS, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `COOP` e cache imutável para `_astro`.
- **Deploy automático confirmado**: o commit `95cf361` disparou build e os cabeçalhos apareceram no domínio `pages.dev` (1 medida por `curl -I`).
- Domínio próprio pendente: a zona `chartix.com.br` está em `pending` porque o Registro.br ainda aponta para `a.auto.dns.br`/`b.auto.dns.br`; o Cloudflare atribuiu `n.ns.cloudflare.com` e `a.ns.cloudflare.com`.
- Painel **Derivados** adicionado ao terminal (funding, próximo funding, open interest, long/short por conta, razão taker) com dados públicos de `fapi.binance.com`, medidos em execução: funding 0,0028%, OI 110,7 mil BTC, long/short 59/41, taker 1,15.


### 19:02 · Motor próprio: camada de desenho
- `src/scripts/drawings.ts`: registro de ferramentas, estado, seleção, arrastar, desfazer (pilha de 40), serialização.
- Ferramentas entregues: tendência, raio, horizontal, vertical, retângulo, elipse, Fibonacci (7 níveis), extensão de Fibonacci (5 níveis), seta, texto, medição (Δ preço e %) e traço livre.
- Interação: clique-clique para 2 pontos; seleção por proximidade; arrastar move o desenho; `Delete` apaga; `Ctrl+Z` desfaz; `Esc` volta ao cursor.
- **Persistência por ativo e timeframe** em `localStorage` (`chartix.drawings.v1:<símbolo>:<tf>`), carregada ao trocar de gráfico.
- Botão **Limpar** apaga o conjunto do ativo e grava o estado vazio.
- Medido em execução: 1 desenho criado por dois cliques, mantido após recarregar, e 0 após limpar.

## Como registrar a próxima mudança

1. Alterar código e rodar o ciclo de verificação de `09_TESTS.md` (build → CSS → `tsc` → navegador → overflow).
2. Se a mudança for de capacidade (novo indicador, nova fonte, nova página), **atualizar `FATOS.json`** rodando o medidor e refletir o número nos documentos e na página pública.
3. Acrescentar entrada aqui com: o que mudou, por quê, e a verificação usada. Defeito corrigido entra com sintoma → causa → correção → prova.
