# RESPONSIVE_DESIGN — Chartix

> Breakpoints, comportamento por largura e regras de adaptação.
> Medido em Chrome real sobre o servidor de desenvolvimento em 09/12/2026.
> Tokens em `DESIGN_SYSTEM.md`; componentes em `COMPONENT_LIBRARY.md`.

---

## 1. Breakpoints

| Nome | Largura | Contexto | Regras |
|---|---|---|---|
| `xs` | ≤ 480 px | Mobile pequeno | Terminal em modo **leitura**; home em coluna única |
| `sm` | 481 – 767 px | Mobile / tablet retrato | idem `xs` |
| `md` | 768 – 1023 px | Tablet | Dock vira gaveta; trilho vira botão flutuante |
| `lg` | 1024 – 1439 px | Laptop | Layout completo, dock estreito |
| `xl` | ≥ 1440 px | Desktop | Layout completo, dock padrão |

Pontos de corte CSS (substituem os `max-width` atuais de 980 px e 700 px):

```css
@media (max-width: 767px)  { /* xs + sm */ }
@media (max-width: 1023px) { /* md */ }
@media (min-width: 1024px) { /* lg */ }
@media (min-width: 1440px) { /* xl */ }
```

**Motivo:** 1024 px é o ponto em que a área útil do gráfico deixa de ser confortável com o dock
de 316 px aberto; 768 px é o ponto em que a barra superior do terminal não comporta
todos os grupos.

---

## 2. Estado atual — medido

Medição real em Chrome (CDP 9222), servidor de desenvolvimento em `127.0.0.1:4322`,
09/12/2026.

### 2.1 Home (`/`)

| Largura | Overflow horizontal | Altura do corpo | Hero grid | Colunas dos cards | Altura dos cards |
|---|---|---|---|---|---|
| 1440 | 0 px | 2 520 px | 2 colunas (1 180 px) | 3 | 526 px |
| 1280 | 0 px | 2 518 px | 2 colunas (1 180 px) | 3 | 526 px |
| 1024 | 0 px | 2 516 px | 1 coluna | 2 | 549 px |
| 768 | 0 px | 3 063 px | 1 coluna | 1 | 796 px |
| 390 | 0 px | 4 923 px | 1 coluna | 1 | 1 584 px |

Leitura: a home **não tem overflow horizontal** em nenhuma largura. O problema é outro:
a 390 px a página tem 4 923 px de altura e os cards somam 1 584 px — a rolagem é longa e
sem recompensa visual.

### 2.2 Terminal (`/chart`)

| Largura | Overflow horizontal | Altura da barra superior | Área do gráfico | Barra OHLC | Barra de períodos | Rodapé |
|---|---|---|---|---|---|---|
| 1440 | 0 px | 89 px | 1 425 × 500 px | 27 px | 35 px | 31 px |
| 1280 | 0 px | 89 px | 1 265 × 500 px | 27 px | 35 px | 31 px |
| 1024 | 0 px | 89 px | 1 010 × 477 px | 27 px | 35 px | 31 px |
| 768 | 0 px | **155 px** | 754 × 353 px | 27 px | 35 px | 31 px |
| 390 | **351 px** | **195 px** | 376 × 225 px | **46 px** | 35 px | **49 px** |

### 2.3 Achados críticos

| # | Achado | Medida | Consequência |
|---|---|---|---|
| A-1 | **Overflow horizontal no terminal a 390 px** | `scrollWidth - clientWidth = 351 px` | Rolagem horizontal da página inteira. O culpado é o `.motor-group` que contém os botões de modo/estudo/painel: ele tem 715 px de largura e não quebra |
| A-2 | **Barra superior do terminal quebra em 3 linhas a 768 px** | 155 px de altura | A 89 px em 1440 px, a barra já quebra em 2 linhas (flex-wrap). O eixo do gráfico sobe 155 px no mobile |
| A-3 | **Barra OHLC quebra em 2 linhas a 390 px** | 46 px | Consome altura do gráfico |
| A-4 | **Rodapé quebra em 2 linhas a 390 px** | 49 px | idem |
| A-5 | **Trilho lateral continua visível a 390 px** | presente | O `.m-side` é `position: absolute` com `right: 6px` — flutua sobre o gráfico |
| A-6 | **Todos os 31 botões `.m-btn` têm 32 px de altura** | 32 px em todas as larguras | Abaixo do alvo mínimo de 44 px em toque |
| A-7 | **Rolagem horizontal da tabela do roadmap a 390 px** | tabela 720 px dentro de wrapper de 336 px | Funcional (o wrapper tem `overflow-x: auto`), mas sem scrollbar estilizada e sem alternativa em bloco |

**Verificação do overflow a 390 px:** o infrator é `.motor-group` com `right = 727 px` e
`width = 715 px`, dentro de um documento com `clientWidth = 376 px`. Os botões filhos
(`Ferramentas`, `Replay`, `Backtest`, `EMA 20/50`, `RSI 14`, `Ajustar`, `Config`,
`RSI MTF`, `Lista`, `Layout`, `Alertas`, `Layouts`) são `white-space: nowrap` por
conteúdo e não têm ponto de quebra.

---

## 3. Regras responsivas do terminal

### 3.1 Princípio

**O gráfico nunca perde área para a interface.** Em qualquer largura, se o gráfico
diminuir, é porque outro elemento **cresceu** (barra quebrando em 3 linhas, painel
abrindo). Isso está errado.

### 3.2 Política por breakpoint

| Elemento | ≥ 1440 | 1280–1439 | 1024–1279 | 768–1023 | ≤ 767 |
|---|---|---|---|---|---|
| Marca | visível | visível | visível | visível | visível |
| Busca de ativo | campo completo | campo completo | campo completo | ícone que abre overlay | overlay |
| Timeframes | 6 chips | 6 chips | 6 chips | 5 chips + "⋯" | menu |
| Ferramentas | menu com ícones | menu | menu | botão + gaveta | botão + gaveta |
| Estudos (EMA/RSI) | inline | inline | inline | "⋯" | "⋯" |
| Painéis | inline | inline | inline | "⋯" | "⋯" |
| Status | inline | inline | inline | apenas ponto | apenas ponto |
| Trilho de ferramentas (esq.) | fixo 44 px | fixo 44 px | fixo 44 px | botão flutuante | botão flutuante |
| Dock direito | 300 px | 300 px | 260 px | gaveta (overlay) | gaveta (overlay) |
| Barra OHLC | 26 px, 1 linha | idem | idem | 26 px, 1 linha | 24 px, rolagem horizontal interna |
| Painel inferior | 150 px | 150 px | 150 px | 120 px | 100 px |
| Barra de períodos | inline no rodapé | idem | idem | idem | idem |
| Barra superior | 1 linha (48 px) | 1 linha | 1 linha | 1 linha (44 px) | 1 linha (44 px) |

### 3.3 Regras de não-quebra

**A barra superior do terminal nunca quebra linha.** Implementação:

```css
.motor-top {
  display: flex;
  flex-wrap: nowrap;          /* ← hoje é wrap */
  overflow: hidden;
  gap: var(--space-4);
}
.motor-group { flex: 0 0 auto; min-width: 0; }
```

E os grupos que não couberem **scolhem**:
1. Busca: campo → ícone.
2. Timeframes: remove chips da direita até o "⋯".
3. Ferramentas/Estudos/Painéis: vira "⋯" com menu.
4. Status: reduz ao ponto de status.

**A barra OHLC nunca quebra.** Em ≤ 767 px vira uma faixa com rolagem horizontal
**interna** (`overflow-x: auto`), com o gráfico mantido na mesma coluna:

```css
@media (max-width: 767px) {
  .motor-ohlc { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
  .motor-ohlc::-webkit-scrollbar { display: none; }
}
```

### 3.4 Regra do overflow horizontal

**Nenhuma largura pode gerar overflow horizontal de documento.** Checklist de
implementação:

1. `html, body { overflow-x: hidden; }` — já existe no `global.css` atual. **Manter**,
   mas não como único recurso: ele mascara o problema em vez de resolvê-lo.
2. Nenhum container com `white-space: nowrap` pode ter mais de 100 % do pai. Ao
   detectá-lo, aplicar `min-width: 0` no pai e `overflow-x: auto` no filho.
3. Todo `input` tem `width: 100%; max-width: <tamanho do campo>` — nunca largura fixa
   maior que o pai.
4. Teste de regressão: em cada breakpoint, `document.documentElement.scrollWidth`
   deve ser ≤ `clientWidth`.

---

## 4. Comportamento por largura — Terminal

### 4.1 ≥ 1440 px (Desktop)

- Layout completo: trilho 44 px + gráfico + dock 300 px.
- Barra superior em 1 linha, 48 px, todos os grupos visíveis.
- Gráfico ocupa ≥ 70 % da área.
- Dock com as 5 abas em linha.
- Painel inferior 150 px, redimensionável até 400 px.
- Grade de layouts até 16 gráficos disponível.

### 4.2 1280–1439 px (Laptop)

Idêntico ao desktop. A única diferença é o dock: 300 px fixos, mas o usuário pode
recolher para ganhar 300 px. A área do gráfico passa de 1 100 px.

### 4.3 1024–1279 px (Laptop pequeno / tablet horizontal)

- Dock estreita para 260 px.
- Barra superior: busca completa, timeframes 6 chips, Ferramentas e Painéis em menu.
- Painel inferior 150 px.
- Grade de layouts até 8 gráficos; 12 e 16 indisponíveis (sem área útil).

### 4.4 768–1023 px (Tablet)

- **Dock vira gaveta**: botão fixo de 44 px na borda direita; ao abrir, desliza sobre o
  gráfico com scrim a 30 %.
- **Trilho de ferramentas vira botão flutuante** de 44 px no canto inferior esquerdo; ao
  abrir, vira menu vertical.
- Barra superior: 1 linha, 44 px. Tempoframes 5 chips + "⋯". Estudos e Painéis em "⋯".
- Barra OHLC em 1 linha, 26 px, com rolagem horizontal interna se necessário.
- Painel inferior 120 px.
- Alvos de toque ampliados para 44 px via `::after`.

### 4.5 ≤ 767 px (Mobile)

O terminal em mobile é um **modo de leitura**, não uma estação de trabalho:

| Capacidade | Comportamento |
|---|---|
| Ver gráfico | Sim, tela cheia |
| Trocar de ativo | Sim, via busca em overlay |
| Trocar de timeframe | Sim, via menu |
| Ver OHLC | Sim, faixa rolável |
| Ver indicador | Sim, painel inferior 100 px |
| Desenhar | **Não** — sem precisão de toque; o aviso aparece: "Desenho disponível no desktop" |
| Backtest | Sim, leitura do resultado; sem(parameterização no toque |
| Replay | Sim, play/pause/step |
| Alertas | Sim, criar e listar |
| Layouts | **Não** — sem área útil |

Regras:
- Gráfico ocupa **100 %** da altura útil abaixo da barra superior.
- Nenhum elemento flutuante sobre o canvas, exceto o aviso de modo leitura.
- Barra inferior com 3 zones: status (ponto), período (chips roláveis), preço.
- Alvos de toque ≥ 44 px, sem exceção.
- A HOME continua sendo a porta de entrada; o terminal mobile é secundário.

---

## 5. Comportamento por largura — Home

| Largura | Container | Hero | Cards | Passos | Faixa de números | Tabela do roadmap |
|---|---|---|---|---|---|---|
| ≥ 1440 | 1 180 px | 2 colunas (1,05fr / 1fr) | 3 colunas | 3 colunas | 4 colunas | 4 colunas, rolagem se preciso |
| 1280–1439 | 1 180 px | 2 colunas | 3 colunas | 3 colunas | 4 colunas | idem |
| 1024–1279 | 1 010 px | 2 colunas | 2 colunas | 3 colunas | 4 colunas | rolagem horizontal |
| 768–1023 | calc(100% − 40 px) | 1 coluna | 2 colunas | 1 coluna | 2 colunas | rolagem horizontal |
| ≤ 767 | calc(100% − 32 px) | 1 coluna | 1 coluna | 1 coluna | 2 colunas | **bloco empilhado** |

### 5.1 Hero responsivo

| Largura | Comportamento |
|---|---|
| ≥ 1024 | Duas colunas lado a lado |
| 768–1023 | Duas colunas com gap reduzido e texto menor |
| ≤ 767 | Uma coluna: copy → cartão do gráfico → ações → nota |

**Ordem no mobile:** badge → H1 → lede → **cartão do gráfico** → ações → nota técnica.
O cartão do gráfico vem antes das ações porque é a prova; o botão vem logo depois.

### 5.2 Faixa de números

- 4 colunas em ≥ 1024.
- 2×2 em 768–1023.
- 2 colunas (não 1) em ≤ 767 — 1 coluna hoje gera 414 px de altura para 4 números.
- Divisórias: sem a borda superior nas colunas de baixo.

### 5.3 Tabela do roadmap em mobile

Em ≤ 767 px, a tabela horizontal de 720 px em viewport de 390 px é ilegível. Alternativa
especificada: **cada linha vira um bloco empilhado**:

```
┌─────────────────────────────┐
│ Motor gráfico        [ok]    │
│ Candles, linha, área,        │
│ escala linear e logarítmica… │
│ frontend/src/components/…    │
└─────────────────────────────┘
```

Implementação: `display: block` em `tr/td` + `td::before` com o rótulo da coluna via
`data-label`.

### 5.4 Rodapé

- ≥ 768: 2 colunas (identidade | links).
- ≤ 767: 1 coluna, links acima do disclaimer.

---

## 6. Imagem e canvas

| Elemento | Regra |
|---|---|
| Canvas do gráfico | `devicePixelRatio` ≥ 1; recalcular em `resize` e `dprchange` |
| Mini-gráfico da home | Altura `clamp(160px, 28vw, 240px)` |
| Miniatura de layout | 96 × 64 px, `canvas` com `devicePixelRatio` |
| Ícones SVG | `width`/`height` em px, `preserveAspectRatio="xMidYMid meet"` |
| Favicon | SVG, 32 px |

**Nunca** usar `<img>` para o gráfico: o canvas é o produto e precisa ser nítido em
qualquer DPR.

---

## 7. Tipografia responsiva

| Token | ≥ 1440 | 1024–1439 | 768–1023 | ≤ 767 |
|---|---|---|---|---|
| `--font-display` (H1 home) | 3,25 rem | 3,25 rem | 2,6 rem | 2,05 rem |
| `--font-h1` | 1,75 rem | 1,75 rem | 1,5 rem | 1,375 rem |
| `--font-h2` | 1,3125 rem | 1,3125 rem | 1,25 rem | 1,125 rem |
| `--font-body` | 1 rem | 1 rem | 1 rem | 1 rem |
| `--font-body-sm` | 0,875 rem | 0,875 rem | 0,875 rem | 0,875 rem |
| `--font-mono-data` | 0,75 rem | 0,75 rem | 0,75 rem | 0,6875 rem |
| `--font-mono-axis` | 0,6875 rem | 0,6875 rem | 0,6875 rem | 0,625 rem |

**O corpo nunca fica abaixo de 16 px** (`--font-body`). Os intervalos com 14 px ou menos
são apenas rótulos e dados — nunca parágrafos.

No terminal, `--font-mono-data` pode cair para 11 px apenas em ≤ 767 px, onde o espaço é
escasso e o dado permanece legível.

---

## 8. Espaçamento responsivo

| Contexto | ≥ 1024 | 768–1023 | ≤ 767 |
|---|---|---|---|
| Padding lateral da home | 20 px | 20 px | 16 px |
| Padding vertical de seção | `clamp(56px, 7vw, 92px)` | 56 px | 40 px |
| Gap do hero | `clamp(28px, 5vw, 56px)` | 32 px | 24 px |
| Gap entre cards | 16 px | 16 px | 12 px |
| Padding de card | 22 px | 20 px | 18 px |
| Padding de painel (terminal) | 12 px | 12 px | 10 px |

---

## 9. Scrollbar

**Estado atual:** `scrollbar-width: auto` e `scrollbar-color: auto` — a scrollbar nativa
clara aparece no terminal escuro e é um dos sinais mais visíveis de acabamento amador
(R-19).

```css
* {
  scrollbar-width: thin;
  scrollbar-color: var(--border-strong) transparent;
}
*::-webkit-scrollbar { width: 10px; height: 10px; }
*::-webkit-scrollbar-track { background: transparent; }
*::-webkit-scrollbar-thumb {
  background: var(--border-strong);
  border-radius: var(--radius-pill);
  border: 2px solid transparent;
  background-clip: content-box;
}
*::-webkit-scrollbar-thumb:hover { background: var(--text-faint); background-clip: content-box; }
```

Aplica-se a toda a aplicação, incluindo as barras internas de painel.

---

## 10. Teste de regressão responsiva

Medir no Chrome real em cada breakpoint. Critérios:

| Critério | Regra |
|---|---|
| Overflow horizontal | `scrollWidth - clientWidth === 0` em **todas** as larguras |
| Altura da barra superior do terminal | ≤ 48 px (xl/lg/md) e ≤ 44 px (sm/xs) — **nunca quebra** |
| Barra OHLC | 1 linha até 1023 px; rolagem interna abaixo disso |
| Rodapé do terminal | 1 linha até 767 px |
| Área do gráfico | ≥ 55 % da altura útil em ≤ 1023 px |
| Alvos de toque | ≥ 44 × 44 px em ≤ 1023 px |
| Tabela do roadmap | Sem rolagem horizontal no documento em qualquer largura |
| Legibilidade | Corpo ≥ 16 px; nenhum texto abaixo de 11 px |
| Imagem | Canvas nítido (DPR ≥ 1) em todas as larguras |

Script de verificação (executar sobre o `dist/`, não sobre o dev server):

```js
const de = document.documentElement;
console.log('overflow:', de.scrollWidth - de.clientWidth);   // deve ser 0
console.log('barra sup:', document.querySelector('.motor-top').getBoundingClientRect().height);
```

---

## 11. Checklist responsiva

- [ ] Nenhuma largura gera overflow horizontal de documento
- [ ] Barra superior do terminal em 1 linha até 767 px
- [ ] Barra OHLC em 1 linha até 767 px (rolagem interna abaixo)
- [ ] Rodapé do terminal em 1 linha até 767 px
- [ ] Trilho de ferramentas vira botão flutuante abaixo de 1024 px
- [ ] Dock vira gaveta abaixo de 1024 px
- [ ] Alvos de toque ≥ 44 px em ≤ 1023 px
- [ ] Tabela do roadmap vira bloco empilhado em ≤ 767 px
- [ ] Faixa de números em 2×2 no mobile (não 1×4)
- [ ] Cartão do gráfico vem antes das ações no hero mobile
- [ ] Scrollbar estilizada em todo o app
- [ ] Gráfico ≥ 55 % da altura útil em ≤ 1023 px
- [ ] Corpo de texto ≥ 16 px em todas as larguras
- [ ] Canvas recalculado em `resize` e `dprchange`
