# DESIGN_SYSTEM — Chartix

> Sistema visual próprio do Chartix. Tokens prontos para CSS, medidos e verificados por
> contraste em 09/12/2026. Este documento **não altera código**: ele define o contrato.
> O bloco **PATCH CSS PRONTO** está na seção 13 e é o que o orquestrador aplica.

---

## 1. Identidade

Chartix é um **terminal de análise gráfica**, não um dashboard de business intelligence.
A identidade precisa refletir isso: a tela pertence ao gráfico, o resto é moldura.

| Princípio | Regra prática |
|---|---|
| **Gráfico primeiro** | ≥ 70 % da área útil é canvas de gráfico. Painéis existem para servir o gráfico, nunca o contrário. |
| **Sem identidade emprestada** | Nenhuma cor, forma, logotipo ou métrica de layout é copiada de TradingView, Vela, LuxAlgo, ProRealTime ou OpenMarket. As referências foram usadas **apenas** para ergonomicidade (ordem de grupos, densidade, comportamento de painel). |
| **Instrumento, não dashboard** | Sem cards de métrica sem ação, sem gradiente decorativo atrás de texto, sem emoji como ícone, sem "chart junk". |
| **Dense sem caótico** | O terminal é denso por definição (trading é leitura contínua de números). O que separa profissional de amador é **hierarquia**, não espaço em branco. |
| **Cor com significado** | Verde = alta, vermelho = baixa, âmbar = atenção, violeta = ação/seleção. Cor decorativa é proibida. |
| **Número é o conteúdo** | Todo número é monoespaçado e tabular. Locale único `pt-BR` em toda a aplicação. |

### 1.1 Linguagem visual própria

A assinatura do Chartix é o **contraste grafite-neutro + violeta**: fundo sem viés azul
(o `rgb(9,11,17)` atual puxa para o azul-marinho genérico) e um violeta de interface que
não pertence a nenhuma das referências. O violeta é **exclusivo de ação do usuário** —
seleção, foco, ativo. Nunca aparece como cor de série de dados nem dentro do canvas.

| Papel | Token | Valor |
|---|---|---|
| Fundo do workspace | `--bg` | `#0E0F12` |
| Painéis e barras | `--bg-panel` | `#16181D` |
| Superfície elevada (popover, modal) | `--bg-elevated` | `#1E2128` |
| Área do gráfico (canvas) | `--bg-chart` | `#0A0B0D` |
| Campo de entrada / trilho | `--bg-input` | `#121317` |
| Ação do usuário | `--accent` | `#8B7CF6` |

### 1.2 O que foi deliberadamente descartado

| Descartado | Motivo |
|---|---|
| `body::before` com dois gradientes radiais fixos | Atmosfera genérica de template; compete com a leitura do gráfico e cria banding em telas grandes. |
| Gradiente azul→verde no H1 da home | Mesma receita de landing SaaS; a home precisa parecer um terminal, não um template. |
| Azul `#2962ff` como acento | É a cor mais associada a TradingView. Trocar por violeta é a decisão de identidade mais importante do sistema. |
| Emoji como ícone (`🔔 ⚙ 🗂 ▤ ⧉ 🗑`) | Renderização inconsistente entre plataformas, ilegível a 20 px e lida por leitor de tela como texto decorativo. |
| Números em fonte proporcional sem `tabular-nums` | Dígitos mudam de largura a cada tick; a coluna de preço "cisma" na vertical. |

---

## 2. Tokens de cor — Tema escuro (padrão)

Valores em hex. Verificados por WCAG 2.1 com script próprio (`sRGB`, luminância relativa).

### 2.1 Superfícies

| Token | Hex | Uso |
|---|---|---|
| `--bg` | `#0E0F12` | Fundo do workspace do terminal e da home |
| `--bg-panel` | `#16181D` | Barras, painéis laterais, tabelas, cabeçalhos |
| `--bg-elevated` | `#1E2128` | Popover, modal, menu contextual, barra de objeto |
| `--bg-chart` | `#0A0B0D` | Área do canvas do gráfico |
| `--bg-input` | `#121317` | Campo de entrada, trilho de ferramentas, linha alternada de tabela |
| `--bg-hover` | `rgba(255, 255, 255, 0.055)` | Sobreposição de hover |
| `--bg-active` | `rgba(139, 124, 246, 0.18)` | Sobreposição de estado ativo |
| `--bg-selected` | `rgba(139, 124, 246, 0.12)` | Item selecionado em lista |
| `--bg-scrim` | `rgba(8, 9, 11, 0.72)` | Fundo de modal |

### 2.2 Bordas

| Token | Hex | Uso |
|---|---|---|
| `--border` | `rgba(255, 255, 255, 0.09)` | Divisória padrão, borda de painel |
| `--border-strong` | `rgba(255, 255, 255, 0.16)` | Borda de campo de entrada, borda de estado ativo |
| `--border-subtle` | `rgba(255, 255, 255, 0.05)` | Grade do gráfico, linha de tabela |
| `--border-accent` | `rgba(139, 124, 246, 0.55)` | Borda de foco/seleção |

### 2.3 Texto

| Token | Hex | Contraste em `--bg` | Uso |
|---|---|---|---|
| `--text` | `#E9EAEC` | 15,92:1 | Texto principal, valor de preço em destaque |
| `--text-secondary` | `#B4B7BD` | 9,54:1 | Texto de apoio, descrição de item |
| `--text-dim` | `#8A8E96` | 5,83:1 | Rótulo, legenda, eixo do gráfico, metadado |
| `--text-faint` | `#6B7078` | 3,85:1 | **Decorativo apenas** — moldura de eixo, placeholder, divisor. Nunca carrega texto informativo. |
| `--text-inverse` | `#0E0F12` | — | Texto sobre acento ou sobre superfície clara |

Hierarquia: quatro níveis, sem intermediário. `--text-faint` é o piso e não passa de 3:1
de propósito: existe para desenhar, não para ler.

### 2.4 Acento e ação

| Token | Hex | Contraste em `--bg` | Uso |
|---|---|---|---|
| `--accent` | `#8B7CF6` | 5,76:1 | Preenchimento de ação primária, estado ativo, foco |
| `--accent-hover` | `#9E90F8` | 7,12:1 | Hover da ação primária |
| `--accent-press` | `#7566E8` | 4,40:1 | Estado pressionado |
| `--accent-text` | `#AFA4F9` | 8,67:1 | **Texto** de link, rótulo ativo e seleção (o violeta puro não é AA para texto pequeno) |
| `--accent-soft` | `rgba(139, 124, 246, 0.16)` | — | Fundo de item ativo |
| `--accent-soft-strong` | `rgba(139, 124, 246, 0.28)` | — | Fundo de item ativo com foco |
| `--accent-glow` | `rgba(139, 124, 246, 0.40)` | — | Halo de sombra da ação primária |
| `--focus-ring` | `#AFA4F9` | 8,67:1 | Anel de foco visível |

### 2.5 Semântica de mercado

| Token | Hex | Contraste em `--bg` | Uso |
|---|---|---|---|
| `--up` | `#2FBF71` | 8,04:1 | Alta: vela, variação positiva, texto "subiu" |
| `--up-fill` | `#22C55E` | 8,64:1 | Corpo preenchido da vela de alta |
| `--down` | `#F0525F` | 5,55:1 | Baixa: vela, variação negativa |
| `--down-fill` | `#EF4444` | 5,23:1 | Corpo preenchido da vela de baixa |
| `--flat` | `#8A8E96` | 5,83:1 | Sem variação (vira 0,00 %) |
| `--warn` | `#E9A23B` | 8,85:1 | Atenção: alerta disparado, chave de API vencendo, estado degradado |
| `--warn-soft` | `rgba(233, 162, 59, 0.16)` | — | Fundo de badge de aviso |
| `--info` | `#4C9AFF` | 6,73:1 | Informação do sistema (fonte de dado, sessão) |
| `--info-soft` | `rgba(76, 154, 255, 0.16)` | — | Fundo de badge informativo |

### 2.6 Séries de dados (indicadores no canvas)

Nunca reutilizam o acento. Nunca reutilizam verde/vermelho de mercado — assim uma linha de
indicador nunca é confundida com direção de preço.

| Token | Hex | Contraste em `--bg-chart` | Atribuição fixo |
|---|---|---|---|
| `--series-1` | `#4C9AFF` | 6,91:1 | EMA / SMA rápida, primeira série |
| `--series-2` | `#F0B357` | 10,59:1 | EMA / SMA lenta, segunda série |
| `--series-3` | `#00C7D4` | 9,49:1 | RSI, MACD, terceira série |
| `--series-4` | `#FF7A93` | 7,93:1 | VWAP, quarta série |

Regra: o usuário pode recolorir séries pela interface, mas **o primeiro valor de cada slot
é o padrão do sistema** e nunca muda de matiz, só de tom.

### 2.7 Grid e grade do gráfico

| Token | Hex | Uso |
|---|---|---|
| `--grid-line` | `rgba(255, 255, 255, 0.055)` | Grade horizontal/vertical no canvas |
| `--grid-axis` | `rgba(255, 255, 255, 0.16)` | Eixo zero, linha de preço atual |

---

## 3. Tokens de cor — Tema claro

Requisito do prompt. O tema claro **não é a inversão automática do escuro**: o canvas do
gráfico fica levemente cinza (`#EAECF0`) para separar a área de dados das painéis brancos,
e as séries de dados escurecem porque cor saturada clara sobre fundo branco não tem
contraste suficiente.

### 3.1 Superfícies

| Token | Hex | Uso |
|---|---|---|
| `--bg` | `#F4F5F7` | Fundo do workspace |
| `--bg-panel` | `#FFFFFF` | Barras, painéis, tabelas |
| `--bg-elevated` | `#FFFFFF` | Popover e modal (separados por sombra, não por cor) |
| `--bg-chart` | `#EAECF0` | Área do canvas |
| `--bg-input` | `#F7F8FA` | Campo de entrada, trilho, linha alternada |
| `--bg-hover` | `rgba(14, 15, 18, 0.045)` | Hover |
| `--bg-active` | `rgba(91, 63, 217, 0.10)` | Estado ativo |
| `--bg-selected` | `rgba(91, 63, 217, 0.08)` | Item selecionado |
| `--bg-scrim` | `rgba(20, 22, 28, 0.44)` | Fundo de modal |

### 3.2 Bordas

| Token | Valor |
|---|---|
| `--border` | `rgba(14, 15, 18, 0.12)` |
| `--border-strong` | `rgba(14, 15, 18, 0.22)` |
| `--border-subtle` | `rgba(14, 15, 18, 0.07)` |
| `--border-accent` | `rgba(91, 63, 217, 0.45)` |

### 3.3 Texto

| Token | Hex | Contraste em `--bg` | Uso |
|---|---|---|---|
| `--text` | `#121317` | 17,02:1 | Texto principal |
| `--text-secondary` | `#3E434B` | 9,13:1 | Texto de apoio |
| `--text-dim` | `#5E646E` | 5,46:1 | Rótulo, legenda, eixo |
| `--text-faint` | `#868C96` | 3,10:1 | Decorativo apenas |
| `--text-inverse` | `#FFFFFF` | — | Texto sobre acento |

### 3.4 Acento

| Token | Hex | Contraste em `--bg` | Uso |
|---|---|---|---|
| `--accent` | `#5B3FD9` | 6,10:1 | Preenchimento de ação primária, ativo, foco |
| `--accent-hover` | `#4A31BD` | 7,81:1 | Hover |
| `--accent-press` | `#3E2A9E` | 9,48:1 | Pressionado |
| `--accent-text` | `#5B3FD9` | 6,10:1 | Texto de link e rótulo ativo |
| `--accent-soft` | `rgba(91, 63, 217, 0.10)` | — | Fundo de item ativo |
| `--accent-soft-strong` | `rgba(91, 63, 217, 0.18)` | — | Ativo com foco |
| `--accent-glow` | `rgba(91, 63, 217, 0.30)` | — | Halo da ação primária |
| `--focus-ring` | `#5B3FD9` | 6,10:1 | Anel de foco |

### 3.5 Semântica de mercado

| Token | Hex | Contraste em `--bg` | Uso |
|---|---|---|---|
| `--up` | `#0E7048` | 5,61:1 | Alta |
| `--up-fill` | `#0E7048` | 5,18:1 (sobre `--bg-chart`) | Corpo da vela de alta |
| `--down` | `#C62B3C` | 5,05:1 | Baixa |
| `--down-fill` | `#DC2626` | 4,08:1 (sobre `--bg-chart`) | Corpo da vela de baixa |
| `--flat` | `#5E646E` | 5,46:1 | Sem variação |
| `--warn` | `#8A5A06` | 5,43:1 | Atenção |
| `--warn-soft` | `rgba(138, 90, 6, 0.12)` | — | Badge de aviso |
| `--info` | `#1F5CBA` | 5,84:1 | Informação do sistema |
| `--info-soft` | `rgba(31, 92, 186, 0.12)` | — | Badge informativo |

### 3.6 Séries de dados (canvas claro)

| Token | Hex | Contraste em `--bg-chart` | Atribuição |
|---|---|---|---|
| `--series-1` | `#1F5CBA` | 5,38:1 | Série 1 (rápida) |
| `--series-2` | `#8A5A06` | 5,01:1 | Série 2 (lenta) |
| `--series-3` | `#0B6B77` | 5,25:1 | Série 3 (RSI/MACD) |
| `--series-4` | `#AD2F56` | 5,35:1 | Série 4 |

### 3.7 Grid (canvas claro)

| Token | Valor |
|---|---|
| `--grid-line` | `rgba(14, 15, 18, 0.09)` |
| `--grid-axis` | `rgba(14, 15, 18, 0.22)` |

---

## 4. Tipografia

### 4.1 Famílias

| Papel | Família | Origem |
|---|---|---|
| Texto e interface | `Plus Jakarta Sans` | Google Fonts (já carregada em `Base.astro`) |
| Todo número | `JetBrains Mono` | Google Fonts (já carregada em `Base.astro`) |

Nenhuma fonte nova é adicionada — o sistema não aumenta requisição de rede.

### 4.2 Escala

| Token | Tamanho | Peso | Line-height | Tracking | Uso |
|---|---|---|---|---|---|
| `--font-display` | `clamp(2.05rem, 5.2vw, 3.25rem)` | 800 | 1.08 | `-0.03em` | H1 da home |
| `--font-h1` | `1.75rem` | 800 | 1.15 | `-0.02em` | Título de seção de marketing |
| `--font-h2` | `1.3125rem` | 700 | 1.25 | `-0.015em` | Título de bloco |
| `--font-h3` | `1.0625rem` | 700 | 1.3 | `-0.01em` | Título de card |
| `--font-body` | `1rem` | 400 | 1.6 | `0` | Corpo |
| `--font-body-sm` | `0.875rem` | 400 | 1.55 | `0` | Corpo secundário, descrição de card |
| `--font-label` | `0.75rem` | 600 | 1.2 | `0.02em` | Rótulo de controle, cabeçalho de coluna |
| `--font-micro` | `0.6875rem` | 500 | 1.2 | `0.04em` | Microcopy, badge, unidade |
| `--font-mono-data` | `0.75rem` | 500 | 1.25 | `0` | Dado em tabela e painel (mono) |
| `--font-mono-value` | `0.8125rem` | 600 | 1.25 | `0` | Valor de preço em linha (mono) |
| `--font-mono-head` | `1.125rem` | 700 | 1.2 | `-0.01em` | Preço em destaque (mono) |
| `--font-mono-axis` | `0.6875rem` | 500 | 1 | `0` | Tick de eixo do gráfico (mono) |

### 4.3 Regras

1. **Todo número usa `--mono`**, do preço ao tick de eixo. Sem exceção.
2. **Números tabulares são obrigatórios** em qualquer elemento que atualize ao vivo:
   ```css
   .mono-tabular { font-family: var(--mono); font-variant-numeric: tabular-nums; font-feature-settings: "tnum" 1; }
   ```
   Sem `tabular-nums`, a coluna de OHLC e a watchlist "respiram" a cada tick.
3. **Locale único `pt-BR`** em toda a aplicação. Separador de milhar `.`, decimal `,`.
   Isso exige corrigir o eixo do gráfico e o tooltip do canvas, que hoje usam `toFixed(2)`
   puro (ver `UI_REVIEW_REPORT.md`, item R-04).
4. **Rótulo em maiúsculas** só em `--font-label` com `letter-spacing: 0.02em` e
   `text-transform: uppercase`. Máximo de 3 níveis de caixa alta por tela.
5. **Peso é hierarquia**: 800 só no display da home e no preço em destaque. No terminal,
   o máximo é 700.

### 4.4 Locale numérico — referência única

| Contexto | Formato | Exemplo |
|---|---|---|
| Preço de ativo | `pt-BR`, 2 decimais | `49.323,99` |
| Valor grande (≥ 1.000.000) | `pt-BR`, notação compacta | `1,2 mi` |
| Percentual | `pt-BR`, 2 decimais, `+` explícito | `+3,98 %` |
| Volume | `pt-BR`, compacto | `767,6 mil` |
| RSI / MACD | `pt-BR`, 2 decimais | `63,45` |
| Tick de eixo do gráfico | `pt-BR`, precisão da config | `62.740,03` |

---

## 5. Espaçamento

Escala base 4 px, com passo 2 px para microajustes dentro de componente.

| Token | Valor | Uso típico |
|---|---|---|
| `--space-0` | `0` | — |
| `--space-1` | `2px` | Ajuste interno de 1 px (gap de ícone + borda) |
| `--space-2` | `4px` | Gap entre ícone e rótulo no mesmo botão |
| `--space-3` | `6px` | Padding vertical de chip/badge |
| `--space-4` | `8px` | Gap padrão entre controles irmãos |
| `--space-5` | `12px` | Padding de bloco compacto |
| `--space-6` | `16px` | Padding de painel, gap entre colunas |
| `--space-7` | `20px` | Padding de card |
| `--space-8` | `24px` | Gap entre blocos, padding de seção |
| `--space-9` | `32px` | Padding de seção do site |
| `--space-10` | `40px` | Separação de grupo na barra superior |
| `--space-11` | `48px` | Padding de seção ampliada |
| `--space-12` | `64px` | Ritmo vertical grande |
| `--space-13` | `80px` | Separação de capítulo |
| `--space-14` | `96px` | Padding de hero |

Regras:
- Padding de painel: `--space-5` (12 px) no terminal, `--space-7` (20 px) na home.
- Gap padrão entre botões irmãos na barra do terminal: `--space-2` (4 px) — o terminal é
  apertado por definição.
- Padding de seção da home: `clamp(56px, 7vw, 92px)` vertical (mantém o ritmo atual).
- **Nenhum espaçamento "mágico"**: se um valor não está na escala, ele não entra.

---

## 6. Raios

| Token | Valor | Uso |
|---|---|---|
| `--radius-xs` | `3px` | Tag, badge pequeno, tick |
| `--radius-sm` | `6px` | Botão de ícone, input, select |
| `--radius-md` | `8px` | Botão de texto, painel interno, linha de tabela |
| `--radius-lg` | `12px` | Painel, card, popover |
| `--radius-xl` | `16px` | Modal, card de destaque da home |
| `--radius-pill` | `999px` | Badge, chave de timeframe selecionada |

Regra de consistência: **um componente tem um raio só**. O `motor-ranges` atual usa 5 px
enquanto `m-btn` usa 7 px e `m-toolbar` usa 8 px — três raios para a mesma família de
controle. Isso é corrigido em `UI_REVIEW_REPORT.md` (item R-09).

---

## 7. Sombras e elevação

O terminal escuro quase não usa sombra — a hierarquia vem de **borda + tonalidade**.
Sombras são reservadas ao que flutua sobre o gráfico.

### 7.1 Tema escuro

| Token | Valor | Uso |
|---|---|---|
| `--shadow-sm` | `0 1px 2px rgba(0, 0, 0, 0.40)` | Item de lista em hover |
| `--shadow-md` | `0 4px 12px rgba(0, 0, 0, 0.45)` | Popover, menu contextual |
| `--shadow-lg` | `0 12px 32px rgba(0, 0, 0, 0.55)` | Modal, barra de objeto flutuante |
| `--shadow-accent` | `0 10px 30px -12px var(--accent-glow)` | Ação primária da home |

### 7.2 Tema claro

| Token | Valor | Uso |
|---|---|---|
| `--shadow-sm` | `0 1px 2px rgba(14, 15, 18, 0.06)` | Hover |
| `--shadow-md` | `0 6px 18px rgba(14, 15, 18, 0.09)` | Popover |
| `--shadow-lg` | `0 18px 44px rgba(14, 15, 18, 0.14)` | Modal |
| `--shadow-accent` | `0 10px 28px -12px var(--accent-glow)` | Ação primária |

Regra: **no tema escuro, a sombra não substitui a borda.** Painel tem sempre borda.

---

## 8. Ícones

### 8.1 Regras

1. **SVG inline, traço 1.5 px, `currentColor`.** Nenhum emoji, nenhum caractere Unicode
   como ícone. O código atual usa `🔔 ⚙ 🗂 ▤ ☰ 🔒 👁 ⧉ 🗑 ↶ ↷ ⠿` — todos precisam sair
   (`UI_REVIEW_REPORT.md`, item R-07).
2. **Grade de 24×24**, com o glifo desenhado em `20×20` e margem de 2 px.
3. **Tamanhos:** 14 px (dentro de botão de 28 px), 16 px (botão de 32 px), 18 px
   (trilho lateral), 20 px (botão de destaque).
4. **Trilho de 1.5 px**, cantos arredondados (`stroke-linecap: round`,
   `stroke-linejoin: round`).
5. Ícone **sem texto** exige `aria-label` **e** `title` (o `title` dá o tooltip nativo
   como fallback enquanto o tooltip próprio é implementado).
6. Ícone **com texto** não recebe `aria-label` redundante; o texto é o nome acessível.

### 8.2 Inventário mínimo do terminal

| Nome | Uso |
|---|---|
| `search` | Busca de ativo |
| `chevron-down` / `chevron-right` | Desdobrar menu, indicador de submenu |
| `crosshair` | Cursor de cruz no gráfico |
| `cursor-arrow` | Cursor padrão |
| `trend-line` | Linha de tendência |
| `ray` | Raio |
| `hline` | Linha horizontal |
| `vline` | Linha vertical |
| `channel` | Canal paralelo |
| `fib` | Retração de Fibonacci |
| `triangle` | Triângulo |
| `rect` | Retângulo |
| `ellipse` | Elipse |
| `pitchfork` | Pitchfork |
| `text` | Texto |
| `ruler` | Ferramenta de medição |
| `lock` / `unlock` | Bloquear objeto |
| `eye` / `eye-off` | Mostrar/ocultar objeto |
| `copy` | Duplicar |
| `trash` | Excluir |
| `undo` / `redo` | Desfazer/refazer |
| `bring-front` / `send-back` | Ordem deempilhamento |
| `bell` | Alertas |
| `folder-tree` | Árvore de objetos |
| `table` | Janela de dados |
| `settings` | Configurações |
| `list` | Watchlist |
| `layout-grid` | Gerenciador de layouts |
| `layers` | Camadas de gráfico |
| `play` / `pause` / `step-forward` | Replay |
| `flask` | Backtest |
| `plus` / `trash` | Criar / remover alerta |

---

## 9. Movimento

| Token | Valor | Uso |
|---|---|---|
| `--duration-instant` | `80ms` | Feedback de pressionado, mudança de estado de toggle |
| `--duration-fast` | `140ms` | Hover, foco, abertura de tooltip |
| `--duration-base` | `200ms` | Entrada de menu, popover, recolher de painel |
| `--duration-slow` | `320ms` | Entrada de modal, rearranjo de layout |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Padrão |
| `--ease-out` | `cubic-bezier(0, 0, 0.2, 1)` | Saída de elemento |
| `--ease-spring` | `cubic-bezier(0.16, 1, 0.3, 1)` | Painel que recolhe, toast |

Regras:
- **Nada anima em loop** exceto o gráfico ao vivo e o pulso do ponto "ao vivo".
- **`prefers-reduced-motion: reduce`** zera toda transição e animação (já implementado em
  `global.css`; manter).
- Nunca animar `width`/`height` de painel — animar `transform`/`opacity`, ou usar `grid-template-rows`.
- Entrada do herói da home: `rise` de 620 ms com cascata de 60 ms por elemento (mantém).

---

## 10. Foco e acessibilidade

```css
:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
  border-radius: inherit;
}
```

- Foco **sempre visível**, nunca removido. Hoje o `:focus-visible` usa `#6f9bff` hardcoded —
  migra para `--focus-ring`.
- Alvos de toque: **44×44 px** no mobile. No terminal denso (desktop), o alvo é **28×28 px**
  mínimo, mas todo controle abaixo de 32 px recebe `padding` extra via pseudo-elemento
  para ampliar a área clicável.
- Link "Ir para o conteúdo" já existe no header — manter.
- `aria-pressed` para toggle, `aria-expanded` para menu, `aria-selected` para aba.

---

## 11. Densidade por contexto

| Contexto | Altura de controle | Fonte de rótulo | Gap |
|---|---|---|---|
| Terminal — barra superior | 32 px | `--font-label` (12 px) | 4 px |
| Terminal — painel lateral | 30 px | `--font-label` | 4 px |
| Terminal — barra de objeto flutuante | 28 px | `--font-micro` | 2 px |
| Terminal — rodapé | 24 px | `--font-micro` | 8 px |
| Home — botão primário | 46 px | `--font-body` | 12 px |
| Home — chip / badge | 24 px | `--font-micro` | 8 px |
| Home — card | — | `--font-h3` | 16 px |

---

## 12. Tabela de tokens — referência rápida

Copiar para `src/styles/global.css`. Este é o mesmo conteúdo do bloco PATCH da seção 13.

```css
/* ===== Chartix — Design System v1 ===== */
:root {
  /* superfícies */
  --bg: #0E0F12;
  --bg-panel: #16181D;
  --bg-elevated: #1E2128;
  --bg-chart: #0A0B0D;
  --bg-input: #121317;
  --bg-hover: rgba(255, 255, 255, 0.055);
  --bg-active: rgba(139, 124, 246, 0.18);
  --bg-selected: rgba(139, 124, 246, 0.12);
  --bg-scrim: rgba(8, 9, 11, 0.72);

  /* bordas */
  --border: rgba(255, 255, 255, 0.09);
  --border-strong: rgba(255, 255, 255, 0.16);
  --border-subtle: rgba(255, 255, 255, 0.05);
  --border-accent: rgba(139, 124, 246, 0.55);

  /* texto */
  --text: #E9EAEC;
  --text-secondary: #B4B7BD;
  --text-dim: #8A8E96;
  --text-faint: #6B7078;
  --text-inverse: #0E0F12;

  /* acento */
  --accent: #8B7CF6;
  --accent-hover: #9E90F8;
  --accent-press: #7566E8;
  --accent-text: #AFA4F9;
  --accent-soft: rgba(139, 124, 246, 0.16);
  --accent-soft-strong: rgba(139, 124, 246, 0.28);
  --accent-glow: rgba(139, 124, 246, 0.40);
  --focus-ring: #AFA4F9;

  /* mercado */
  --up: #2FBF71;
  --up-fill: #22C55E;
  --down: #F0525F;
  --down-fill: #EF4444;
  --flat: #8A8E96;
  --warn: #E9A23B;
  --warn-soft: rgba(233, 162, 59, 0.16);
  --info: #4C9AFF;
  --info-soft: rgba(76, 154, 255, 0.16);

  /* séries de dados */
  --series-1: #4C9AFF;
  --series-2: #F0B357;
  --series-3: #00C7D4;
  --series-4: #FF7A93;

  /* grade do gráfico */
  --grid-line: rgba(255, 255, 255, 0.055);
  --grid-axis: rgba(255, 255, 255, 0.16);

  /* tipografia */
  --font-display: clamp(2.05rem, 5.2vw, 3.25rem);
  --font-h1: 1.75rem;
  --font-h2: 1.3125rem;
  --font-h3: 1.0625rem;
  --font-body: 1rem;
  --font-body-sm: 0.875rem;
  --font-label: 0.75rem;
  --font-micro: 0.6875rem;
  --font-mono-data: 0.75rem;
  --font-mono-value: 0.8125rem;
  --font-mono-head: 1.125rem;
  --font-mono-axis: 0.6875rem;

  /* espaçamento */
  --space-1: 2px;   --space-2: 4px;   --space-3: 6px;
  --space-4: 8px;   --space-5: 12px;  --space-6: 16px;
  --space-7: 20px;  --space-8: 24px;  --space-9: 32px;
  --space-10: 40px; --space-11: 48px; --space-12: 64px;
  --space-13: 80px; --space-14: 96px;

  /* raios */
  --radius-xs: 3px;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-xl: 16px;
  --radius-pill: 999px;

  /* sombras */
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.40);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.45);
  --shadow-lg: 0 12px 32px rgba(0, 0, 0, 0.55);
  --shadow-accent: 0 10px 30px -12px var(--accent-glow);

  /* tipografia herdada (mantida por compatibilidade) */
  --maxw: 1180px;
  --font: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
}

:root[data-theme="light"] {
  --bg: #F4F5F7;
  --bg-panel: #FFFFFF;
  --bg-elevated: #FFFFFF;
  --bg-chart: #EAECF0;
  --bg-input: #F7F8FA;
  --bg-hover: rgba(14, 15, 18, 0.045);
  --bg-active: rgba(91, 63, 217, 0.10);
  --bg-selected: rgba(91, 63, 217, 0.08);
  --bg-scrim: rgba(20, 22, 28, 0.44);

  --border: rgba(14, 15, 18, 0.12);
  --border-strong: rgba(14, 15, 18, 0.22);
  --border-subtle: rgba(14, 15, 18, 0.07);
  --border-accent: rgba(91, 63, 217, 0.45);

  --text: #121317;
  --text-secondary: #3E434B;
  --text-dim: #5E646E;
  --text-faint: #868C96;
  --text-inverse: #FFFFFF;

  --accent: #5B3FD9;
  --accent-hover: #4A31BD;
  --accent-press: #3E2A9E;
  --accent-text: #5B3FD9;
  --accent-soft: rgba(91, 63, 217, 0.10);
  --accent-soft-strong: rgba(91, 63, 217, 0.18);
  --accent-glow: rgba(91, 63, 217, 0.30);
  --focus-ring: #5B3FD9;

  --up: #0E7048;
  --up-fill: #0E7048;
  --down: #C62B3C;
  --down-fill: #DC2626;
  --flat: #5E646E;
  --warn: #8A5A06;
  --warn-soft: rgba(138, 90, 6, 0.12);
  --info: #1F5CBA;
  --info-soft: rgba(31, 92, 186, 0.12);

  --series-1: #1F5CBA;
  --series-2: #8A5A06;
  --series-3: #0B6B77;
  --series-4: #AD2F56;

  --grid-line: rgba(14, 15, 18, 0.09);
  --grid-axis: rgba(14, 15, 18, 0.22);

  --shadow-sm: 0 1px 2px rgba(14, 15, 18, 0.06);
  --shadow-md: 0 6px 18px rgba(14, 15, 18, 0.09);
  --shadow-lg: 0 18px 44px rgba(14, 15, 18, 0.14);
}
```

---

## 13. PATCH CSS PRONTO

Substituições de tokens para as variáveis atuais do projeto.
Alvo: `:root` em `src/styles/global.css` (linhas 4–23) e o bloco `<style>` de
`src/components/Motor.astro`.

### 13.1 Substituições linha a linha (`:root` atual → novo)

| Variável atual | Valor atual | Valor novo | Nota |
|---|---|---|---|
| `--bg` | `#090b11` | `#0E0F12` | Neutro, sem viés azul |
| `--bg-panel` | `rgba(18, 22, 33, 0.75)` | `#16181D` | Opaco: painel precisa de cor sólida |
| `--bg-elevated` | `rgba(30, 35, 51, 0.85)` | `#1E2128` | Idem |
| `--border` | `rgba(43, 51, 75, 0.5)` | `rgba(255, 255, 255, 0.09)` | Borda neutra |
| `--border-strong` | `rgba(72, 84, 120, 0.7)` | `rgba(255, 255, 255, 0.16)` | Idem |
| `--text` | `#e2e8f0` | `#E9EAEC` | Branco levemente mais quente |
| `--text-dim` | `#94a3b8` | `#8A8E96` | Rótulo: mantém ≥ 4,5:1 |
| `--accent` | `#2962ff` | `#8B7CF6` | **Troca de identidade** (fora da família azul das referências) |
| `--accent-soft` | `rgba(41, 98, 255, 0.16)` | `rgba(139, 124, 246, 0.16)` | Acompanha o acento |
| `--accent-glow` | `rgba(41, 98, 255, 0.45)` | `rgba(139, 124, 246, 0.40)` | Acompanha o acento |
| `--green` | `#10b981` | `#2FBF71` | Alta (8,04:1) |
| `--red` | `#ef4444` | `#F0525F` | Baixa (5,55:1) |
| `--gold` | `#f5b942` | `#E9A23B` | Aviso (8,85:1) |
| `--radius` | `14px` | `12px` | Painel; hero usa `--radius-xl` |
| `--radius-sm` | `9px` | `6px` | Alinhado ao botão de ícone |
| `--maxw` | `1180px` | `1180px` | Mantido |
| `--font` | Plus Jakarta Sans | **inalterado** | — |
| `--mono` | JetBrains Mono | **inalterado** | — |

Variáveis **novas** a acrescentar ao `:root` (sem substituição):
`--bg-chart`, `--bg-input`, `--bg-hover`, `--bg-active`, `--bg-selected`, `--bg-scrim`,
`--border-subtle`, `--border-accent`, `--text-secondary`, `--text-faint`, `--text-inverse`,
`--accent-hover`, `--accent-press`, `--accent-text`, `--accent-soft-strong`, `--focus-ring`,
`--up`, `--up-fill`, `--down`, `--down-fill`, `--flat`, `--warn`, `--warn-soft`,
`--info`, `--info-soft`, `--series-1..4`, `--grid-line`, `--grid-axis`,
`--font-display`, `--font-h1..3`, `--font-body`, `--font-body-sm`, `--font-label`,
`--font-micro`, `--font-mono-data`, `--font-mono-value`, `--font-mono-head`, `--font-mono-axis`,
`--space-1..14`, `--radius-xs`, `--radius-lg`, `--radius-xl`, `--radius-pill`,
`--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-accent`.

### 13.2 Substituições no bloco `<style>` de `Motor.astro`

Cada hardcode abaixo vira token. Tabela por valor, com o token que substitui.

| Hardcode atual | Ocorrências | Token substituto |
|---|---|---|
| `#0d111a` | 8 | `var(--bg-input)` |
| `#0f1420` | 5 | `var(--bg-elevated)` |
| `#131a28` | 5 | `var(--bg-input)` |
| `#64748b` | 3 | `var(--text-dim)` |
| `#ef4444` | 3 | `var(--down)` |
| `#cdd8f2` | 5 | `var(--text)` |
| `#7aa2ff` | 2 | `var(--accent-text)` |
| `#10b981` | 2 | `var(--up)` |
| `#cbd5e1` | 1 | `var(--text-secondary)` |
| `#e2e8f0` | 1 | `var(--text)` |
| `#94a3b8` | 1 | `var(--text-dim)` |
| `#090b11` (`.pane`) | 1 | `var(--bg-chart)` |
| `rgba(13,17,26,.6)` (fundo de faixa) | 2 | `var(--bg-input)` |
| `rgba(18,22,33,.9)` / `rgba(18,22,33,.75)` (painel) | 3 | `var(--bg-panel)` |
| `rgba(41,98,255,0.45)` (borda de ativo) | 2 | `var(--border-accent)` |
| `rgba(41,98,255,.08)` / `.12` (hover) | 2 | `var(--bg-active)` |
| `rgba(41,98,255,.5)` / `.6` / `.65` (hover de borda) | 3 | `var(--border-accent)` |
| `rgba(255,255,255,0.06)` (hover) | 1 | `var(--bg-hover)` |
| `#10203a`, `#13305a`, `#1b3f74`, `#15355f`, `#0f2a4d`, `#0e2444` (tabela MTF) | 7 | `var(--bg-panel)` + `var(--bg-input)` + `var(--border-subtle)` |
| `#e8eefc`, `#eef3ff` (texto da tabela MTF) | 2 | `var(--text)` |
| `#9db4d8` (rodapé da tabela MTF) | 1 | `var(--text-dim)` |
| `#ff8080`, `#6ee7a8` (cor da tabela MTF) | 2 | `var(--down)` / `var(--up)` |
| `#16a34a`, `#dc2626`, `#3b5b86` (badge da tabela MTF) | 3 | `var(--up-fill)`, `var(--down-fill)`, `var(--flat)` |

### 13.3 Substituições no `global.css` (fora do `:root`)

| Hardcode atual | Token substituto |
|---|---|
| `#6f9bff` (`:focus-visible`, gradiente do H1) | `var(--focus-ring)` |
| `#cdd8f2` (texto de `.m-btn[aria-pressed]`, `.callout`) | `var(--text)` |
| `#7ea2ff` (ícone de card) | `var(--accent-text)` |
| `#9db4e8` (`.tag`) | `var(--accent-text)` |
| `#b9c6e6` (`.hero-note code`) | `var(--text-secondary)` |
| `#c3d0f0` (`.step code`, `.callout code`) | `var(--text-secondary)` |
| `#6b7a96` (`.disclaimer`) | `var(--text-dim)` |
| `linear-gradient(92deg, #6f9bff, #2962ff 55%, #10b981)` (H1) | **Remover** — ver `UI_REVIEW_REPORT.md` R-02 |
| `radial-gradient(...)` duplo de `body::before` | **Remover** — ver R-02 |

### 13.4 Patch aplicado — `:root` completo

```css
:root {
  --bg: #0E0F12;
  --bg-panel: #16181D;
  --bg-elevated: #1E2128;
  --bg-chart: #0A0B0D;
  --bg-input: #121317;
  --bg-hover: rgba(255, 255, 255, 0.055);
  --bg-active: rgba(139, 124, 246, 0.18);
  --bg-selected: rgba(139, 124, 246, 0.12);
  --bg-scrim: rgba(8, 9, 11, 0.72);

  --border: rgba(255, 255, 255, 0.09);
  --border-strong: rgba(255, 255, 255, 0.16);
  --border-subtle: rgba(255, 255, 255, 0.05);
  --border-accent: rgba(139, 124, 246, 0.55);

  --text: #E9EAEC;
  --text-secondary: #B4B7BD;
  --text-dim: #8A8E96;
  --text-faint: #6B7078;
  --text-inverse: #0E0F12;

  --accent: #8B7CF6;
  --accent-hover: #9E90F8;
  --accent-press: #7566E8;
  --accent-text: #AFA4F9;
  --accent-soft: rgba(139, 124, 246, 0.16);
  --accent-soft-strong: rgba(139, 124, 246, 0.28);
  --accent-glow: rgba(139, 124, 246, 0.40);
  --focus-ring: #AFA4F9;

  --up: #2FBF71;
  --up-fill: #22C55E;
  --down: #F0525F;
  --down-fill: #EF4444;
  --flat: #8A8E96;
  --warn: #E9A23B;
  --warn-soft: rgba(233, 162, 59, 0.16);
  --info: #4C9AFF;
  --info-soft: rgba(76, 154, 255, 0.16);

  --series-1: #4C9AFF;
  --series-2: #F0B357;
  --series-3: #00C7D4;
  --series-4: #FF7A93;

  --grid-line: rgba(255, 255, 255, 0.055);
  --grid-axis: rgba(255, 255, 255, 0.16);

  --maxw: 1180px;
  --font: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
}
```

### 13.5 Patch aplicado — bloco de tema claro

```css
:root[data-theme="light"] {
  --bg: #F4F5F7;
  --bg-panel: #FFFFFF;
  --bg-elevated: #FFFFFF;
  --bg-chart: #EAECF0;
  --bg-input: #F7F8FA;
  --bg-hover: rgba(14, 15, 18, 0.045);
  --bg-active: rgba(91, 63, 217, 0.10);
  --bg-selected: rgba(91, 63, 217, 0.08);
  --bg-scrim: rgba(20, 22, 28, 0.44);

  --border: rgba(14, 15, 18, 0.12);
  --border-strong: rgba(14, 15, 18, 0.22);
  --border-subtle: rgba(14, 15, 18, 0.07);
  --border-accent: rgba(91, 63, 217, 0.45);

  --text: #121317;
  --text-secondary: #3E434B;
  --text-dim: #5E646E;
  --text-faint: #868C96;
  --text-inverse: #FFFFFF;

  --accent: #5B3FD9;
  --accent-hover: #4A31BD;
  --accent-press: #3E2A9E;
  --accent-text: #5B3FD9;
  --accent-soft: rgba(91, 63, 217, 0.10);
  --accent-soft-strong: rgba(91, 63, 217, 0.18);
  --accent-glow: rgba(91, 63, 217, 0.30);
  --focus-ring: #5B3FD9;

  --up: #0E7048;
  --up-fill: #0E7048;
  --down: #C62B3C;
  --down-fill: #DC2626;
  --flat: #5E646E;
  --warn: #8A5A06;
  --warn-soft: rgba(138, 90, 6, 0.12);
  --info: #1F5CBA;
  --info-soft: rgba(31, 92, 186, 0.12);

  --series-1: #1F5CBA;
  --series-2: #8A5A06;
  --series-3: #0B6B77;
  --series-4: #AD2F56;

  --grid-line: rgba(14, 15, 18, 0.09);
  --grid-axis: rgba(14, 15, 18, 0.22);
}
```

### 13.6 Regras de aplicação

1. O bloco de tema claro **precisa vir depois** do `:root` no arquivo.
2. Ativação do tema: `<html data-theme="light">`. A preferência persiste em
   `localStorage["chartix:tema"]` com valores `"dark"` | `"light"`. Sem
   `prefers-color-scheme` automático — o tema é escolha explícita do usuário, para não
   inverter o terminal de quem trabalha em ambiente escuro.
3. As hardcodes listadas em 13.2 e 13.3 **não precisam** ser trocadas no mesmo
   commit: o `:root` novo já remove o pior (fundo azul, acento genérico, contraste de
   borda). A troca das hardcodes é o passo 2, e cada uma é mecânica.
4. O `body::before` com gradientes **deve ser removido** ao aplicar o patch — ver
   `UI_REVIEW_REPORT.md` R-02.

---

## 14. Checklist de conformidade

- [ ] Nenhum `--accent` usado como cor de série no canvas
- [ ] Todo número em `--mono` com `tabular-nums`
- [ ] Todo locale `pt-BR`
- [ ] Nenhum emoji como ícone
- [ ] Nenhum hardcode de cor fora do `:root`
- [ ] Todo estado de foco visível com `--focus-ring`
- [ ] Nenhum `--text-faint` carregando texto informativo
- [ ] Tema claro com contraste ≥ 4,5:1 verificado por par
- [ ] `prefers-reduced-motion` respeitado
- [ ] Alvo de toque ≥ 44×44 px em mobile
- [ ] Nenhuma cor fora da tabela de séries para indicadores
