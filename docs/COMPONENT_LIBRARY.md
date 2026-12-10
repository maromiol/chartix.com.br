# COMPONENT_LIBRARY — Chartix

> Especificação por componente: estrutura, variantes, estados e comportamento.
> Tokens vêm de `DESIGN_SYSTEM.md`. Estrutura de tela vem de `UI_UX_SPECIFICATION.md`.

---

## Índice

| # | Componente | Classe base | Estado atual |
|---|---|---|---|
| 1 | Botão | `.btn` | existe na home |
| 2 | Botão de ícone | `.m-btn--icon` / `.rail-btn` | existe, com emoji |
| 3 | Campo de entrada | `.m-input` | existe |
| 4 | Select | `.m-select` | existe |
| 5 | Checkbox / Radio | nativo estilizado | existe |
| 6 | Chip de timeframe | `.m-btn[data-tf]` | existe |
| 7 | Badge de estado | `.badge` | existe (home) |
| 8 | Barra superior | `.motor-top` | existe, sem agrupamento |
| 9 | Trilho de ferramentas | `.m-side` | **no lugar errado** (direita) |
| 10 | Barra de ativos / busca | `.m-input` + `#m-tfs` | existe |
| 11 | Barra de timeframes | `#m-tfs` | existe |
| 12 | Área de gráfico | `.motor-canvas` / `.pane` | existe |
| 13 | Cabeçalho OHLC | `.motor-ohlc` | existe, rótulos ambíguos |
| 14 | Painéis inferiores | `.motor-bt`, `.motor-replay`, `.motor-mtf` | existem, sem unificação |
| 15 | Painel de indicadores | `.motor-mtf` / `#t-osc` | existe |
| 16 | Painel de propriedades | `.m-sidepanel` | existe como popover |
| 17 | Watchlist | `.motor-watch` / `.w-lista` | existe |
| 18 | Painel de alertas | `.motor-alertas` | existe |
| 19 | Gerenciador de layouts | `.m-layouts-grid` | existe |
| 20 | Menu contextual | — | **não existe** |
| 21 | Modal | — | **não existe** |
| 22 | Tooltip | — | **não existe** |
| 23 | Tabela | `.mtf-tabela`, `table` | existe |
| 24 | Toast | — | **não existe** (previsto em `terminal.css`) |
| 25 | Carregamento / erro / vazio | `.skeleton`, `.empty` | **não existe** |
| 26 | Divisor redimensionável | `.resize-handle` | **não existe** |

---

## 1. Botão

### Estrutura

```html
<button class="btn btn-primary">Abrir o terminal</button>
```

### Variantes

| Variante | Classe | Fundo | Texto | Borda | Uso |
|---|---|---|---|---|---|
| Primário | `.btn-primary` | `--accent` | `--text-inverse` | nenhuma | Uma ação por tela |
| Secundário | `.btn-ghost` | `--bg-hover` | `--text` | `--border-strong` | Ação alternativa |
| Fantasma | `.btn-ghost--bare` | transparente | `--text-secondary` | nenhuma | Ação terciária, dentro de painel |
| Perigo | `.btn-danger` | `--down` | `--text-inverse` | nenhuma | Excluir, apagar layout |
| Ícone | `.btn-icon` | `--bg-input` | `--text-dim` | `--border` | Controle sem texto |

### Estados

| Estado | Especificação |
|---|---|
| Default | Conforme variante |
| Hover | Fundo 8 % mais claro (`--accent-hover` na primária); sem deslocamento no terminal |
| Focus-visible | Anel `--focus-ring` 2 px, offset 2 px |
| Pressed | `--accent-press` + `transform: translateY(0)` — **sem** `translateY(-1px)` no terminal |
| Disabled | `opacity: 0.45`, `cursor: not-allowed`, `aria-disabled="true"` |
| Loading | Spinner 14 px à esquerda + rótulo mantido |

### Comportamento
- Altura mínima **46 px** na home, **32 px** no terminal, **44 px** no mobile.
- Padding horizontal 20 px (home) / 10 px (terminal).
- Raio `--radius-sm`.
- `transition: background-color 140ms, border-color 140ms, color 140ms` — sem `transform`
  (movimento em botão é ruído no terminal).

---

## 2. Botão de ícone

### Estrutura

```html
<button class="icon-btn" aria-label="Desfazer" title="Desfazer">
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><!-- traço 1.5 --></svg>
</button>
```

### Variantes
| Variante | Tamanho | Uso |
|---|---|---|
| `.icon-btn--sm` | 24×24 px | Barra de objeto flutuante |
| `.icon-btn--md` | 28×28 px | Trilho lateral |
| `.icon-btn--lg` | 32×32 px | Barra superior do terminal |

### Estados
Default (ícone `--text-dim`) · hover (`--text` + `--bg-hover`) · pressed/ativo
(`--accent-soft` + `--accent-text`) · focus-visible (anel) · disabled (`opacity: 0.35`).

### Comportamento
- **Ícone SVG obrigatório.** Emoji é proibido (R-07).
- Ícone sem texto exige `aria-label` **e** `title`.
- Estado de toggle usa `aria-pressed="true|false"`.
- Alvo de toque real ≥ 44 px no mobile via `::after` expandido.

---

## 3. Campo de entrada

### Estrutura

```html
<label class="field">
  <span class="field__label">E-mail</span>
  <input class="field__input" type="email" autocomplete="email" aria-describedby="erro-email">
  <span class="field__error" id="erro-email">Informe um e-mail válido</span>
</label>
```

### Variantes
| Variante | Uso |
|---|---|
| `.field__input` | Texto, senha, e-mail |
| `.field__input--mono` | Campo que aceita número (preço de alerta) |
| `.field__input--search` | Busca de ativo, com ícone e botão "Abrir" |
| `.field__input--color` | Seletor de cor (`input[type=color]`) |

### Estados
Default (`--bg-input`, borda `--border-strong`) · focus (borda `--accent`, anel
`--focus-ring`) · erro (borda `--down` + mensagem) · desabilitado (`opacity: 0.5`) ·
com ajuda (`.field__hint` em `--text-dim`).

### Comportamento
- Altura 32 px no terminal, 44 px na home/login.
- Raio `--radius-sm`.
- **Rótulo sempre visível** (nunca placeholder-only).
- Erro **abaixo** do campo, `--down`, com `aria-describedby` ligando campo e mensagem.
- Busca: `Enter` abre, `Esc` fecha resultados, `↑`/`↓` navegam, `aria-activedescendant`
  aponta para o item em foco.

---

## 4. Select

Estratégia nativa (`<select>`), estilizada. Vantagens: suporte a teclado, leitor de
tela e mobile sem trabalho extra.

| Estado | Especificação |
|---|---|
| Default | `--bg-input`, borda `--border-strong`, seta SVG à direita |
| Focus | Borda `--accent` |
| Disabled | `opacity: 0.5` |

**Requisito:** rótulo explícito ou `aria-label`. `<select>` sem rótulo é inacessível.

---

## 5. Checkbox / Radio

Nativo, estilizado com `accent-color: var(--accent)`. Estado de foco herdado do
navegador é mantido. Rótulo sempre visível e clicável (o `<label>` envolve o controle).

---

## 6. Chip de timeframe

### Estrutura

```html
<div class="tf-group" role="group" aria-label="Intervalo do candle">
  <button class="tf-chip" data-tf="5m" aria-pressed="false">5m</button>
  <button class="tf-chip" data-tf="1h" aria-pressed="true">1h</button>
</div>
```

### Estados
Default (`--text-dim`, fundo transparente) · hover (`--bg-hover`) · **ativo**
(fundo `--accent-soft`, borda `--border-accent`, texto `--accent-text`) · focus-visible.

### Comportamento
- **Um único padrão de ativo em toda a interface.** O estado ativo atual usa três
  estilos diferentes em três lugares (R-01).
- Altura 24 px, `--font-mono-data`, `--radius-sm`.
- Rótulos: `1m 3m 5m 15m 30m 1h 2h 4h 6h 8h 12h 1d 3d 1w 1M`. **Sem abreviação ambígua**:
  `1S` (semana) e `1D` (dia) precisam ser distinguíveis de `1s`/`1d` (segundo/minuto).
- `aria-pressed` reflete o estado real.

---

## 7. Badge de estado

| Variante | Fundo | Texto | Uso |
|---|---|---|---|
| `.badge--ok` | `--up-soft` | `--up` | Implementado, conectado, ativo |
| `.badge--warn` | `--warn-soft` | `--warn` | Parcial, degradado, atenção |
| `.badge--info` | `--info-soft` | `--info` | Informativo |
| `.badge--muted` | `--bg-input` | `--text-dim` | Planejado, inativo |

Formato: `--font-micro`, `--radius-xs`, padding 2 px 8 px, `text-transform: uppercase`,
`letter-spacing: 0.04em`.

**Regra:** badge nunca é o único portador do significado — sempre há texto.

---

## 8. Barra superior

### Estrutura

```html
<header class="ws-bar">
  <div class="ws-bar__group ws-bar__group--brand"><a class="ws-logo">…</a></div>
  <div class="ws-bar__group" role="group" aria-label="Ativo">…</div>
  <div class="ws-bar__group" role="group" aria-label="Intervalo">…</div>
  <div class="ws-bar__group" role="group" aria-label="Ferramentas">…</div>
  <div class="ws-bar__group" role="group" aria-label="Estudos">…</div>
  <div class="ws-bar__group" role="group" aria-label="Painéis">…</div>
  <div class="ws-bar__status">…</div>
</header>
```

### Variantes
`.ws-bar--dense` (48 px, terminal) · `.ws-bar--site` (62 px, home).

### Estados
- Grupo ativo: fundo `--accent-soft`, borda `--border-accent`, texto `--accent-text`.
- Divisória entre grupos: `border-left: 1px solid var(--border)` com 12 px de margem.
- Status: ponto de 7 px + texto. `.is-live` (pulso `--up`), `.is-reconnecting`
  (`--warn`), `.is-offline` (`--down`).

### Comportamento
- Altura fixa; nunca quebra linha. Grupos com excesso de itens viram menu.
- Rolagem horizontal **não** é aceitável — encolhe grupos primeiro, colapsa depois.
- Em < 900 px: apenas marca, ativo, tempo e status visíveis; o resto em menu "⋯".

---

## 9. Trilho de ferramentas

### Estrutura

```html
<nav class="tool-rail" aria-label="Ferramentas de desenho">
  <button class="rail-btn" aria-pressed="false" aria-label="Cursor" title="Cursor"><svg…></button>
  <span class="rail-sep" role="separator"></span>
  <button class="rail-btn" aria-pressed="true" aria-label="Linha de tendência" title="Linha de tendência"><svg…></button>
  <!-- … -->
</nav>
```

### Estados
Default · hover · **ativo** (`--accent-soft` + `--accent-text`) · focus-visible.

### Comportamento
- Fica na **esquerda** do gráfico, largura 44 px, `position: relative` ao stage.
- Ícone 18 px.
- Agrupado por categoria com separador de 1 px.
- Tooltip obrigatório (aparece em 400 ms de hover).
- Recolhível: vira um único botão flutuante de 32 px no canto inferior esquerdo.

**Estado atual:** o trilho está como coluna flutuante à **direita** (`right: 6px;
top: 8px`) com emoji — cobre o gráfico e não segue o padrão das referências de
ergonomia (R-03, R-07).

---

## 10. Barra de ativos / busca

### Estrutura

```html
<div class="asset-bar">
  <div class="asset-search">
    <svg class="asset-search__icon" aria-hidden="true">…</svg>
    <input id="m-busca" type="text" placeholder="Buscar ativo" aria-label="Buscar ativo"
           role="combobox" aria-expanded="false" aria-controls="asset-results" aria-autocomplete="list">
    <button class="asset-search__go">Abrir</button>
    <ul id="asset-results" role="listbox" class="asset-results" hidden>…</ul>
  </div>
  <div class="asset-favs">
    <button class="chip" aria-pressed="true">BTC</button>
    <button class="chip" aria-pressed="false">ETH</button>
  </div>
</div>
```

### Estados
Default · focus (borda `--accent`) · com resultados (dropdown aberto) · sem resultado
("Nenhum par encontrado") · erro de fonte.

### Comportamento
- `Enter` abre o par; `↑`/`↓` navegam os resultados; `Esc` fecha.
- Resultado selecionado: `--bg-selected` + borda esquerda `--accent`.
- Cada resultado mostra **símbolo + nome + mercado** — não só o ticker.
- Favoritos persistem em `localStorage`.

---

## 11. Barra de timeframes

Gruppo de chips (componente 6), com menu "⋯" para os não-favoritos.

| Requisito | Especificação |
|---|---|
| Favoritos | Persistidos em `localStorage["config:grafico"]` (`tfs`) |
| Ordem | Persistida; campo `cfg-tforder` já existe na config |
| Personalizado | Entrada livre (`45m`, `10m`, `2d`) agregada pelo motor de dados |
| Estado | O timeframe atual fora dos favoritos aparece **acrescentado**, nunca oculta |

---

## 12. Área de gráfico

### Estrutura

```html
<div class="chart-stage" id="m-grade" data-n="1">
  <div class="pane"><canvas id="canvas"></canvas></div>
</div>
```

### Variantes
`.chart-stage[data-n="1|2|3|4|6|8|16"]` — grade de painéis (o CSS já define as 7 grades).

### Estados
Loading (esqueleto sobre o canvas) · erro (sobreposição com causa + "Tentar de novo") ·
vazio (mensagem) · normal.

### Comportamento
- Canvas único por painel, `width`/`height` em `devicePixelRatio`.
- Divisor de 1 px entre painéis: `--border-subtle`.
- Legenda de séries posicionada em `top: 8px; left: 12px`, `pointer-events: none`.
- Redimensionamento por `ResizeObserver`, com debounce de 100 ms.

**Requisito de conteúdo:** legenda com **nome + valor** de cada série, e rótulo do
volume. Hoje as EMAs são desenhadas sem legenda e o volume não é identificado (R-14).

---

## 13. Cabeçalho OHLC

### Estrutura

```html
<div class="ohlc-bar">
  <span class="ohlc-item"><i class="ohlc-key">Abertura</i><b class="mono-tabular">49.729,14</b></span>
  <span class="ohlc-item"><i class="ohlc-key">Máxima</i><b class="mono-tabular">49.860,80</b></span>
  <span class="ohlc-item"><i class="ohlc-key">Mínima</i><b class="mono-tabular">49.281,01</b></span>
  <span class="ohlc-item"><i class="ohlc-key">Fechamento</i><b class="mono-tabular">49.323,99</b></span>
  <span class="ohlc-item ohlc-item--var is-down mono-tabular">-0,81 %</span>
  <span class="ohlc-item"><i class="ohlc-key">Vol</i><b class="mono-tabular">767,6 mil</b></span>
</div>
```

### Estados
Default · variação positiva (`--up`) · negativa (`--down`) · sem variação (`--flat`).

### Comportamento
- Altura 26 px, `--font-mono-data`.
- Rótulo em `--font-micro`, `--text-dim`; valor em `--font-mono-value`, `--text`.
- `tabular-nums` obrigatório — sem isso a linha oscila a cada tick.
- **Rótulos sem ambiguidade**: `M` (máxima) vs `m` (mínima) é ilegível (R-10).

---

## 14. Painéis inferiores

Painel inferior do gráfico, com três conteúdos possíveis — **um por vez**.

```html
<section class="bottom-panel" id="m-replay-bar" hidden aria-label="Replay de mercado">
  <div class="bottom-panel__head">
    <span class="bottom-panel__title">Replay</span>
    <span class="bottom-panel__meta mono-tabular">vela 412 de 800</span>
    <button class="icon-btn icon-btn--sm" aria-label="Fechar replay">…</button>
  </div>
  <div class="bottom-panel__body">…</div>
</section>
```

### Variantes
| Variante | Conteúdo |
|---|---|
| `.bottom-panel--replay` | Data inicial, ▶/⏸, Passo, velocidade 1×/2×/4×, contador, "Sair" |
| `.bottom-panel--backtest` | Grade de 6 métricas: operações, acerto, capital final, retorno, drawdown máx., profit factor |
| `.bottom-panel--mtf` | Tabela RSI multi-timeframe |

### Estados
Fechado (`hidden`) · aberto · ativo (badge `--warn` "REPLAY"/"BACKTEST" na barra superior).

### Comportamento
- Só **um** painel inferior aberto por vez — abrir outro fecha o anterior.
- Enquanto Replay ou Backtest está ativo, o trilho de ferramentas fica inativo.
- Altura redimensionável por divisor no topo.

---

## 15. Painel de indicadores

O oscilador (RSI/MACD/etc.) desenhado no canvas, abaixo do gráfico.

| Elemento | Especificação |
|---|---|
| Título | "RSI 14" no canto superior esquerdo do painel, `--font-mono-data`, `--text-secondary` |
| Valor atual | Alinhado à direita, `--font-mono-value`, `--accent-text` |
| Escala Y | À **direita**, com os níveis de referência **rotulados** (RSI: 70 e 30) |
| Níveis | Linhas `--grid-axis` tracejadas, com o valor numérico à direita |
| Cor da série | `--series-3` para RSI, `--series-1`/`--series-2` para MACD |
| Altura | 150 px padrão, redimensionável |

**Estado atual:** o RSI desenha as linhas 30/70 sem rótulo e sem escala Y visível
(R-14).

---

## 16. Painel de propriedades (dock direito)

### Estrutura

```html
<aside class="dock" aria-label="Painel lateral">
  <div class="dock__tabs" role="tablist">
    <button role="tab" aria-selected="true"  id="tab-dados"   aria-controls="pane-dados">Dados</button>
    <button role="tab" aria-selected="false" id="tab-lista"   aria-controls="pane-lista">Lista</button>
    <button role="tab" aria-selected="false" id="tab-alertas" aria-controls="pane-alertas">Alertas</button>
    <button role="tab" aria-selected="false" id="tab-objetos" aria-controls="pane-objetos">Objetos</button>
    <button role="tab" aria-selected="false" id="tab-config"  aria-controls="pane-config">Config</button>
  </div>
  <div class="dock__body">
    <div role="tabpanel" id="pane-dados" aria-labelledby="tab-dados">…</div>
    …
  </div>
</aside>
```

### Estados
Painel fechado (dock recolhido a 0) · aberto · aba selecionada.

### Comportamento
- **Dock real de 300 px**, não popover flutuante. O conteúdo rola por dentro; a barra de
  ferramentas do gráfico nunca é coberta.
- Abas com `role="tablist"` e navegação por setas.
- Estado da aba persiste em `localStorage`.
- Recolher o dock é um botão na borda esquerda do próprio dock.

**Estado atual:** os cinco painéis são popovers `position: absolute` de 250 px que
flutuam sobre o gráfico, abertos por um trilho de emoji (R-03, R-07).

---

## 17. Watchlist

### Estrutura

```html
<ul class="watch-list">
  <li class="watch-row">
    <button class="watch-row__main">
      <span class="watch-row__sym mono-tabular">BTCUSDT</span>
      <span class="watch-row__px mono-tabular">49.323,99</span>
    </button>
    <span class="watch-row__chg is-up mono-tabular">+3,98 %</span>
  </li>
</ul>
```

### Estados
Default · hover (`--bg-hover`) · selecionado (`--bg-selected`) · ao vivo (ponto pulsante
`--up`) · offline (ponto `--down`) · vazio (estado com ação).

### Comportamento
- Linha inteira clicável abre o ativo.
- Preço e variação **sempre** em `--mono` tabular.
- Variação com sinal explícito (`+`/`−`) e cor `--up`/`--down`.
- Linhas ordenáveis por coluna (símbolo, preço, variação).
- Fonte: D1 (`/api/watchlist`) com fallback local.

---

## 18. Painel de alertas

### Estrutura

```html
<form class="alert-form">
  <label class="field">
    <span class="field__label">Preço</span>
    <input class="field__input field__input--mono" type="number" step="any" inputmode="decimal">
  </label>
  <label class="field">
    <span class="field__label">Condição</span>
    <select class="field__input"><option value="acima">acima de</option><option value="abaixo">abaixo de</option></select>
  </label>
  <button class="btn btn-primary" type="submit">Criar alerta</button>
</form>
<ul class="alert-list">…</ul>
```

### Estados
Sem alerta (estado vazio com ação) · com alertas · alerta disparado (borda `--warn`,
ícone, hora do disparo) · erro de criação.

### Comportamento
- Alerta disparado fica **visível** na lista, com estado `--warn`, até ser dispensado.
- Exclusão com confirmação (ação destrutiva).
- Fonte: D1 (`/api/alerts`).

---

## 19. Gerenciador de layouts

### Estrutura

```html
<div class="layout-manager">
  <div class="layout-manager__grid" role="radiogroup" aria-label="Grade de gráficos">
    <button role="radio" aria-checked="true" class="layout-cell layout-cell--active">
      <span class="layout-cell__thumb">…</span><span class="layout-cell__label">1 gráfico</span>
    </button>
    <!-- 2, 3, 4, 6, 8, 12, 16 -->
  </div>
  <div class="layout-manager__sync">
    <label><input type="checkbox" checked> Símbolo</label>
    <label><input type="checkbox" checked"> Tempo gráfico</label>
    <label><input type="checkbox"> Míra</label>
    <label><input type="checkbox"> Relógio</label>
    <label><input type="checkbox"> Lista de observação</label>
  </div>
</div>
```

### Estados
Grade fechada · aberta · célula selecionada (`--accent-soft` + borda `--accent`) ·
layout salvo (nome na lista) · layout carregado (flash de confirmação).

### Comportamento
- A grade mostra **miniatura real** de cada preset (mini-grafico), não só o número.
- Rótulo em português por extenso: "1 gráfico", "2 gráficos", "4 gráficos"…
- Sincronização: o que está marcado é aplicado a **todos** os painéis do layout.
- Persistência: D1 (`/api/layouts`) + `localStorage` para o estado local imediato.

---

## 20. Menu contextual

### Estrutura

```html
<div class="ctx-menu" role="menu" hidden>
  <button class="ctx-menu__item" role="menuitem">Adicionar alerta aqui</button>
  <button class="ctx-menu__item" role="menuitem">Marcar como preço-chave</button>
  <span class="ctx-menu__sep" role="separator"></span>
  <button class="ctx-menu__item ctx-menu__item--danger" role="menuitem">Excluir desenho</button>
</div>
```

### Estados
Fechado (`hidden`) · aberto · item com foco (foco automático no primeiro) · item
desabilitado.

### Comportamento
- Abre no clique direito sobre o canvas ou sobre um objeto.
- **Posicionado dentro da viewport** — se não couber à direita, abre à esquerda; se não
  couber embaixo, abre para cima.
- Navegação por `↑`/`↓`, `Enter`, `Esc`.
- Fecha ao clicar fora, ao rolar o gráfico ou ao pressionar `Esc`.
- `role="menu"` + `aria-label` descritivo ("Menu do objeto Linha de tendência").

---

## 21. Modal

### Estrutura

```html
<div class="modal-scrim" hidden>
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-titulo">
    <header class="modal__head">
      <h2 class="modal__title" id="modal-titulo">Salvar layout</h2>
      <button class="icon-btn" aria-label="Fechar">…</button>
    </header>
    <div class="modal__body">…</div>
    <footer class="modal__foot">
      <button class="btn btn-ghost">Cancelar</button>
      <button class="btn btn-primary">Salvar</button>
    </footer>
  </div>
</div>
```

### Estados
Fechado · aberto · submitting (botão primário em loading) · erro.

### Comportamento
- **Foco preso** dentro do modal enquanto aberto; foco devido ao elemento que o abriu.
- `Esc` fecha (exceto durante envio).
- Clique no scrim **não** fecha se houver dados não salvos.
- Fundo `--bg-scrim` + `backdrop-filter: blur(2px)`.

---

## 22. Tooltip

### Estrutura

```html
<div class="tooltip" role="tooltip" hidden>Desfazer</div>
```

### Estados
Fechado · aberto · com atalho (ex.: "Desfazer  ⌘Z").

### Comportamento
- Aparece após **400 ms** de hover ou imediatamente no foco por teclado.
- some em 80 ms ao sair.
- Posicionado abaixo do elemento; vira acima se não couber.
- **Nunca contém informação exclusivamente** — a informação existe também em `title` ou
  `aria-label`.

---

## 23. Tabela

### Estrutura

```html
<table class="data-table">
  <caption class="data-table__caption">Estado do motor</caption>
  <thead><tr><th scope="col">Área</th><th scope="col">Estado</th>…</tr></thead>
  <tbody><tr><td>…</td></tr></tbody>
  <tfoot><tr><td>Atualizado —</td></tr></tfoot>
</table>
```

### Estados
Carregando (esqueleto nas linhas) · vazio (colspan com mensagem) · erro · normal ·
linha destacada (hover).

### Comportamento
- `th` com `scope="col"`.
- Cabeçalho `position: sticky; top: 0`.
- Coluna numérica alinhada à direita, com `tabular-nums`.
- Zebra em `--bg-input` a 50 %.
- Wrapper com `overflow-x: auto` e scrollbar estilizada.
- `min-width: 720px` para tabela de 4+ colunas.

---

## 24. Toast

### Estrutura

```html
<div class="toast" role="status" aria-live="polite">Layout salvo</div>
```

### Estados
Info (`--info`) · sucesso (`--up`) · aviso (`--warn`) · erro (`--down`).

### Comportamento
- Canto inferior direito, acima da barra inferior.
- Duração: 4 s (info/sucesso), 6 s (erro, com botão "Desfazer" quando aplicável).
- Empilhável, máximo 3 visíveis.
- `role="status"` para não interromper; `role="alert"` apenas em erro crítico.
- Nunca some antes de o usuário conseguir ler — pausa no hover.

---

## 25. Carregamento / erro / vazio

### Esqueleto

```html
<div class="skeleton" style="--w: 240px; --h: 14px"></div>
```

- Bloco `--bg-input` com shimmer de 1,2 s.
- **Reserva a altura final** (CLS < 0,1).
- Desaparece com `opacity` em 200 ms.

### Estado de erro de área

```html
<div class="state-panel">
  <svg class="state-panel__icon" aria-hidden="true">…</svg>
  <p class="state-panel__title">Fonte de dados indisponível</p>
  <p class="state-panel__desc">A Binance não respondeu. Os últimos valores carregados seguem em tela.</p>
  <button class="btn btn-ghost">Tentar de novo</button>
</div>
```

### Estado vazio

```html
<div class="state-panel state-panel--empty">
  <p class="state-panel__title">Sua lista está vazia</p>
  <p class="state-panel__desc">Adicione o ativo atual para acompanhar o preço ao vivo.</p>
  <button class="btn btn-ghost">Adicionar ativo atual</button>
</div>
```

**Regra:** estado vazio **sempre** tem ação. Estado de erro sempre tem causa e remedy.

---

## 26. Divisor redimensionável

### Estrutura

```html
<div class="resize-handle" role="separator" aria-orientation="horizontal"
     aria-label="Redimensionar painel inferior" tabindex="0"></div>
```

### Comportamento
- 6 px de alvo, `--bg-transparent`, ganha `--bg-active` no hover/drag.
- Arrastar altera a altura do painel inferior entre **60 px** e **400 px**.
- Teclado: `↑`/`↓` em passos de 10 px, `Home`/`End` para os limites.
- `aria-valuenow` dinâmico (opcional, se exposto como `role="separator"` com
  `aria-valuenow`).

---

## Checklist de conformidade dos componentes

- [ ] Nenhum emoji como ícone
- [ ] Todo estado de foco visível
- [ ] Todo componente com texto acessível (`aria-label` quando só ícone)
- [ ] Estados de loading, erro e vazio implementados em todo painel com conteúdo
- [ ] Números em `--mono` com `tabular-nums`
- [ ] Locale `pt-BR` em todo valor formatado
- [ ] Um único padrão de estado ativo em toda a interface
- [ ] Alvo de toque ≥ 44 px no mobile
- [ ] Tooltip nunca é o único portador de informação
- [ ] Foco preso em modal; foco devolvido ao fechar
