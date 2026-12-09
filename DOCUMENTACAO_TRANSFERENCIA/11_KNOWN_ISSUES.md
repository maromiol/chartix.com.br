# 11 — KNOWN ISSUES

**Data:** 09/12/2026 · Ordenado por impacto. Nada aqui está escondido atrás de eufemismo.

---

## Bloqueantes de “publicação pronta”

### KI-01 — Portão de acabamento aberto (`GATE: OPEN 50`)
**O que é:** o gate do Taste Skill (doutrina de layout) não fecha: `FAIL 40` → `41` → `OPEN 50`.
**Falhas remanescentes, por classe:**
- `screen-height` / `screen-short` — seções não têm exatamente 1 ou 2 telas de altura.
- `sparse` — densidade de conteúdo abaixo de 55% em algumas seções.
- `hero-fold` — herói termina além da dobra em 900 px.
- `container-edges` — margens de conteúdo divergentes do container do kit.
- `no-visual` — seção de herói considerada sem “visual” no critério do gate.
**Não corrigido porque:** exigiria reconstruir a página no starter do kit, com altura fixa por seção e composição de “momentos” — decisão de design, não defeito funcional.
**Risco:** a página está funcional e responsiva, mas não segue a doutrina do kit. Quem for publicar deve decidir: adaptar ao kit ou aceitar a divergência registrada.

### KI-02 — Deploy nunca executado
**Estado:** build local provado; GitHub e Cloudflare **não** foram acionados.
**Falta:** `git init`/commit/push, criação do projeto Pages, domínio e SSL. Procedimento completo em `08_BUILD_DEPLOY.md`.
**Risco:** o primeiro deploy pode revelar diferença de ambiente (versão de Node na Cloudflare). Mitigação: fixar `NODE_VERSION=22`.

## Funcionais

### KI-03 — Um gráfico por vez (sem grades 2×2 / 4×4)
Referência (Vela) tem layouts 1×1 a 4×4 medidos por `aria-label`. O Chartix tem um gráfico por aba.
**Impacto:** não dá para comparar dois ativos lado a lado.
**Evolução:** exigiria gerenciador de instâncias + sincronização de eixo + estado por célula.

### KI-04 — Desenhos não persistem
`shapes` vive só em memória; recarregar a página apaga o traçado.
**Correção sugerida:** incluir `shapes` (limitado a ~50 itens) na chave `chartix.terminal.v1`, com validação de schema.

### KI-05 — Cobertura de mercado limitada a cripto Binance no navegador
Bybit e OKX têm CORS liberado (medido) e não estão implementados. B3, EUA, índices, ETFs e câmbio só funcionam pelo motor local (Yahoo), não no site.
**Impacto:** a promessa pública é “análise gráfica”, não “todos os mercados”.

### KI-06 — Sem histórico de liquidações e sem on-chain proprietário
`/fapi/v1/allForceOrders` retorna 404 (removido). WebSocket de liquidação não emitiu evento em 25 s — **não verificado**. SOPR/MVRV/fluxo de exchange são pagos.

### KI-07 — Futuros da B3 sem fonte gratuita
Lacuna já declarada no motor: 404 nas fontes testadas. Não prometer.

## Qualidade e manutenção

### KI-08 — Duplicação entre `/demo` e `/chart`
`chart.ts` (255 linhas) repete lógica que `terminal.ts` já tem (fetch, RSI, EMA, série).
**Risco:** duas correções para o mesmo defeito.
**Correção sugerida:** extrair um `createChartCore()` e deixar o demo como configuração do terminal.

### KI-09 — Alvos de toque de 32 px na barra do terminal
Abaixo dos 44 px recomendados. Em telas pequenas a barra rola horizontalmente, o que agrava.
**Correção:** 40–44 px em telas ≤ 760 px, com agrupamento em menu.

### KI-10 — Fontes carregadas do Google Fonts
`fonts.googleapis.com` e `fonts.gstatic.com` são dependências externas: adicionam requisição, ponto de falha e transferência de IP do visitante a um terceiro.
**Correção:** auto-hospedar os `.woff2` em `public/fonts/` e usar `@font-face`.

### KI-11 — Sem suíte automatizada
Não há Playwright/Vitest. A verificação é manual e por DOM.
**Risco:** regressão silenciosa (o defeito do CSS e o da variação só apareceram porque foram procurados).
**Mínimo recomendado:** build + tsc + um teste de fumaça de navegador por página.

### KI-12 — Overflow a 772 px — **RESOLVIDO em 09/12**
**Medição após a correção:** `scrollWidth - innerWidth = -15` em 772×433 (a página cabe; a barra superior tem `scrollWidth` 926 e rola dentro do próprio container).
**Evidência:** `capturas/desktop_chart.png` e `mobile_chart.png`, mais a leitura de DOM registrada em `09_TESTS.md` (T-08).

### KI-13 — Fallback visual do replay
Ao pausar o replay com o WebSocket em aberto, mensagens recebidas são ignoradas (correto), mas ao sair do replay o gráfico só se atualiza pela próxima mensagem — se o mercado estiver parado, o preço pode ficar defasado alguns segundos.

### KI-14 — `demo.astro` usa `TIMEFRAMES` de 4 itens, terminal de 6
Listas de intervalos divergentes entre páginas. Não é bug, é inconsistência de produto.

## Riscos externos (não controláveis)

| Risco | Efeito | Mitigação |
|---|---|---|
| Binance bloquear CORS ou aplicar rate limit | gráficos vazios | mensagem de indisponibilidade; trocar fonte exige adaptador |
| Restrição regional à API da Binance | idem | idem |
| Mudança de API do lightweight-charts | build quebra | versão fixa em 4.2.0 |
| Cloudflare mudar limites do plano gratuito | publicação pode exigir plano | monitorar; o site é pequeno (82 KB gzip) |
