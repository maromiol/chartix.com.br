# 04 — UI/UX SPEC

**Data:** 09/12/2026 · **Base:** `src/styles/global.css` (696 linhas), `src/styles/terminal.css` (436), capturas em `capturas/`

---

## 1. Princípio visual

Tema escuro de terminal financeiro: fundo quase preto, painéis translúcidos, acento azul, verde/vermelho **somente** para direção de preço. Tipografia em duas famílias — sans para texto, monoespaçada para todo número.

O tema não foi inventado: os tokens vêm do `:root` do motor Merkado (`frontend/src/styles.css`), o que mantém a ferramenta local e o site com a mesma identidade.

## 2. Tokens

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#090b11` | fundo |
| `--bg-panel` | `rgba(18,22,33,.75)` | cartões e painéis |
| `--bg-elevated` | `rgba(30,35,51,.85)` | CTA, blocos destacados |
| `--border` | `rgba(43,51,75,.5)` | divisórias |
| `--border-strong` | `rgba(72,84,120,.7)` | borda em hover |
| `--text` | `#e2e8f0` | texto |
| `--text-dim` | `#94a3b8` | texto secundário |
| `--accent` | `#2962ff` | ação e destaque |
| `--accent-soft` | `rgba(41,98,255,.16)` | fundo de botão ativo |
| `--green` / `--red` | `#10b981` / `#ef4444` | alta / baixa |
| `--gold` | `#f5b942` | aviso, EMA 50, nível 50% |
| `--radius` / `--radius-sm` | `14px` / `9px` | cantos |
| `--font` | Plus Jakarta Sans | texto |
| `--mono` | JetBrains Mono | números |

Fundo tem dois gradientes radiais fixos (azul no topo direito, verde no canto esquerdo) servindo de atmosfera; nunca interferem em contraste de texto.

## 3. Layout

### 3.1 Páginas de conteúdo
Container único `.wrap` com `max-width: 1180px` e padding de 20 px. Grids: herói 1,05/1, cartões 3 colunas, passos 3 colunas, faixa de números 4 colunas.

### 3.2 Terminal
```
┌──────────────────────── barra (52px) ────────────────────────┐
│ logo │ busca │ intervalos │ estilo │ indicadores │ replay │ ⛶ │
├──────┬──────────────────────────────────────┬────────────────┤
│ rail │  gráfico de preço + volume           │  dock (316px)  │
│ 54px │  ─────────────────────────────       │  Ativo/Lista/  │
│      │  painel do oscilador (150px)         │  Alertas       │
├──────┴──────────────────────────────────────┴────────────────┤
│ rodapé: conexão · status · relógio UTC · 1D 7D 1M 3M 1A Tudo  │
└──────────────────────────────────────────────────────────────┘
```
Abaixo de 1180 px o dock é ocultado; abaixo de 760 px a trilha também, e a barra superior ganha rolagem horizontal própria (correção aplicada após medir overflow de 104 px em 772 px).

## 4. Superfície de referência (engenharia reversa)

Medida em 09/12/2026 com navegador real.

| Referência | Como foi inspecionada | O que foi aproveitado |
|---|---|---|
| **TradingView** (`/chart/`) | Chrome real, `aria-label` da barra e do dock | ordem da barra: símbolo → intervalo → estilo → indicadores → alerta → replay → undo/redo → layout → tela cheia; dock direito único com abas Lista/Detalhes/Notícias, Alerta, Árvore de objetos, Pine |
| **Vela / LuxAlgo** (`vela.luxalgo.com/chart/…`) | Chrome real, `--dump-dom` (1,7 MB) e rótulos | busca de ativo, comparação, indicadores com biblioteca e modelos, desenhos, alertas, bar replay, **layouts 1×1 a 4×4** (aria-label medido), lista de observação com agrupar/ordenar/exibir, relógio UTC e faixas 1D…Tudo |
| **OpenMarket** (`openmarket.xyz/chart/…`) | tentativa de carga | **NÃO VERIFICADO** — página devolveu desafio anti-bot (“Um momento…”) |
| **ProRealTime Web** | carga da página pública | **NÃO VERIFICADO** — gráfico exige login; só a landing foi lida |

Consequência prática: o Chartix entrega a superfície comum às referências verificadas (busca, intervalos, estilo, indicadores, desenho, alerta, replay, lista, relógio, faixas) e **não** entrega o que exige conta ou dado pago (grades 4×4, comparar símbolos, Pine Editor, notícias, screener).

## 5. Componentes

| Componente | Onde | Regras |
|---|---|---|
| Botão primário | home, CTAs | 46 px de altura, sombra azul, sobe 1 px no hover |
| Botão fantasma | home | borda forte, fundo 4% |
| Botão de barra `.t-btn` | terminal | 32 px, mono 12 px, `aria-pressed` visível |
| Cartão | home | borda + hover de 2 px para cima |
| Passo numerado | home | contador `01..03` em mono azul |
| Linha de watchlist | dock | grid 2 colunas, 44 px de altura |
| Toast | terminal | fixo no canto inferior direito, 6 s |

## 6. Tipografia

- H1: `clamp(2.05rem, 5.2vw, 3.55rem)`, peso 800, `letter-spacing: -0.02em`.
- H2 de seção: `clamp(1.6rem, 3.4vw, 2.35rem)`.
- Corpo: 16 px, linha 1,6; secundário 0,84–0,9 rem em `--text-dim`.
- Números: sempre `--mono`, com `toLocaleString('pt-BR')`.

## 7. Responsividade verificada

| Largura | Overflow (`scrollWidth - innerWidth`) | Observação |
|---:|---:|---|
| 1440 | 0 | layout completo, dock visível |
| 390 | 0 | dock e trilha ocultos, barra com rolagem |

Medições feitas em navegador real sobre o `dist/` (não sobre o dev server).

## 8. Movimento

- Entrada do herói: `rise` de 0,62 s em cascata de 0,06 s por elemento; cartão do gráfico com atraso de 0,12 s.
- `prefers-reduced-motion: reduce` zera animações e transições.
- Nada anima em loop além do próprio gráfico; não há _scroll reveal_.

## 9. Acessibilidade

- Contraste: texto principal `#e2e8f0` sobre `#090b11` (≈ 15:1); secundário `#94a3b8` (≈ 7:1).
- Foco visível de 2 px em `:focus-visible`.
- Link “Ir para o conteúdo” dentro do cabeçalho.
- Rótulos `aria-label` em todos os controles sem texto.
- Lacuna registrada: botões de 32 px na barra do terminal ficam abaixo de 44 px (ver `11_KNOWN_ISSUES.md`).

## 10. Capturas incluídas

`capturas/desktop_home.png`, `desktop_demo.png`, `desktop_roadmap.png`, `desktop_chart.png`, `mobile_home.png`, `mobile_demo.png`, `mobile_roadmap.png`, `mobile_chart.png` — 1440×900 e 390×844, capturadas do build servido localmente (8 imagens).
