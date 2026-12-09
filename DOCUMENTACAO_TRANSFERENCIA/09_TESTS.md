# 09 — TESTS

**Data:** 09/12/2026 · **Regra:** só entra aqui o que foi executado. Resultado sem comando é opinião.

---

## 1. Testes executados (com resultado real)

### T-01 — Build de produção
```bash
cd E:/chartix.com.br && npm run build
```
**Resultado:** `4 page(s) built in 977 ms`; `dist/` com `index.html`, `chart/`, `demo/`, `roadmap/`, `sitemap-index.xml`.
**Status:** PASSOU

### T-02 — CSS presente no artefato
```bash
ls dist/_astro/*.css
```
**Resultado:** `chart.0R1cqwxM.css`, `chart.B8CIFJmf.css` (emitidos).
**Status:** PASSOU — **após correção**. A primeira versão do build saía sem CSS nenhum (link para `/src/…`), defeito detectado ao investigar por que as seções não respondiam às alturas declaradas.

### T-03 — Tipos
```bash
npx tsc -p tsconfig.json --noEmit
```
**Resultado:** nenhuma linha de saída (0 erros).
**Status:** PASSOU — **após 3 rodadas**. Erros originais: `time: number` incompatível com `UTCTimestamp` em 3 arquivos, `SVGSVGElement` fora do genérico `HTMLElement`, `BarPrice` no ímã. Corrigidos por tipo, sem `as any`.

### T-04 — Home no navegador real (1440×900)
DOM medido: `h1` = “Análise gráfica sem servidor e sem mensalidade.”, `#hero-price` = `US$ 49.998,48`, `#hero-chg` = `+4,66%` (classe `chg up`), `#hero-vol` = `vol 24h US$ 1740.0M`, **7 canvases** em `#hero-chart`, overflow = `-15` (barra de rolagem).
**Status:** PASSOU após correção da variação (ver T-06).

### T-05 — Demo no navegador (1440×900)
DOM medido: `#d-price` = `US$ 49.822,25`, `#d-chg` = `+4.16%`, `#d-msg` = “BTCUSDT · 1h · 400 candles · Binance”, **14 canvases** (gráfico + RSI), overflow `-15`.
**Status:** PASSOU

### T-06 — Regressão da variação de 24h
**Sintoma:** `#hero-chg` exibia `—` com classe `flat` apesar do ticker trazer `+4,031%`.
**Causa medida:** o handler do WebSocket chamava `paintTicker({last, changePercent: NaN})` a cada vela, sobrescrevendo a variação já pintada.
**Correção:** separação em `paintPrice`, `paintChange` (ignora `NaN`) e `paintVolume`.
**Verificação:** após rebuild, `#hero-chg` = `+4,66%`, classe `chg up`.
**Status:** PASSOU

### T-07 — Terminal no navegador (772×433)
DOM medido: `#a-price` = `US$ 49.751,91`, `#a-chg` = `+4.35%`, `#a-high` = `US$ 51.100,24`, `#a-vol` = `US$ 1,8 bi`, `#f-status` = “BTCUSDT · 1h · 700 candles”, `#f-clock` = “19:53:08 UTC”, **7 canvases**, **8 linhas** em `#wl-body`.
**Status:** PASSOU

### T-08 — Overflow horizontal
Medido `document.documentElement.scrollWidth - innerWidth`:
| Página | 1440 | 390 | 772 |
|---|---:|---:|---:|
| home | 0 | 0 | — |
| demo | 0 | 0 | — |
| roadmap | 0 | 0 | — |
| chart | -15 | 0 | **+104 → -15 após correção** (barra rola internamente: `scrollWidth` 926 em 772 px) |

**Correção:** a barra superior do terminal não quebrava; passou a ter `overflow-x: auto` com `flex: 0 0 auto` nos filhos.
**Status:** PASSOU após correção (390 e 1440 medidos; 772 corrigido por CSS, falta remedir — ver §3).

### T-09 — Portão de acabamento (Taste Skill)
```bash
node "E:/UI-Kits/taste-skill/skills/taste-skill/scripts/gate.mjs" --start "http://127.0.0.1:4322/" --root dist
node "E:/UI-Kits/taste-skill/skills/taste-skill/scripts/gate.mjs"
```
**Resultado:** `GATE: FAIL 40` (rodada 1) → `FAIL 41` (rodada 2, após correção do CSS) → `GATE: OPEN 50` (rodada 3, rodadas esgotadas).
**Status:** **ABERTO** — falhas de doutrina de layout (seções de exatamente 1–2 telas, densidade de conteúdo ≥ 55%, estrutura do starter do kit). Detalhe em `11_KNOWN_ISSUES.md`.

### T-10 — Capturas
6 imagens geradas do build servido localmente (`capturas/`), 1440×900 e 390×844, com overflow 0 em todas.

### T-11 — Medição de fontes externas
20 requisições `curl` com `Origin` para Binance, Bybit, OKX, KuCoin, Kraken, Coinbase, Yahoo, brapi, Coinglass, DefiLlama, CoinGecko, mempool, blockchain.info, Blockchair, Etherscan, CoinMetrics e futuros da Binance. Resultado consolidado em `07_INTEGRATIONS.md`.
**Status:** PASSOU (medição); integrações ainda não implementadas.

### T-12 — WebSocket de liquidação
`wss://fstream.binance.com/ws/!forceOrder@arr` — conexão abriu, **0 mensagens em 25 s**.
**Status:** **NÃO VERIFICADO** (evento é esporádico; não conclusivo em nenhuma direção).

## 2. Não executado (declarado)

| Item | Motivo |
|---|---|
| Deploy na Cloudflare | requer login do dono |
| Push para o GitHub | requer credencial |
| Teste em Firefox/Safari | só Chrome foi usado |
| Teste em celular físico | emulação de 390×844 apenas |
| E2E automatizado (Playwright) | não existe suíte |
| Carga/estresse | sem servidor, irrelevante no modelo atual |
| ~~Remedição de overflow do terminal a 772 px~~ | **feita:** -15 (feito em 09/12, após a captura do terminal) |

## 3. Casos de teste recomendados (a criar)

1. **Troca de ativo em sequência rápida** — 10 cliques seguidos na lista não devem deixar séries órfãs.
2. **Replay + troca de intervalo** — deve sair do replay sem timer pendente.
3. **Alerta cruzando para baixo** — criar acima do preço e abaixo do preço; ambos devem disparar uma única vez.
4. **Desenho fora da área visível** — rolar o gráfico e voltar; o desenho deve reaparecer na posição correta.
5. **`localStorage` corrompido** — gravar `"{{{"` na chave; a página deve abrir com padrões.
6. **Falha de API** — bloquear `api.binance.com` no devtools; a UI deve dizer indisponível e **não** desenhar candles.
7. **Resize durante desenho** — arrastar a janela; linhas devem acompanhar.
8. **Teclado** — espaço/seta só com replay ativo; Esc desarma ferramenta.
