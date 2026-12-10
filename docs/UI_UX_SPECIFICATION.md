# UI_UX_SPECIFICATION — Chartix

> Estrutura de telas: **home**, **terminal**, **roadmap** e **login**.
> Tokens vêm de `DESIGN_SYSTEM.md`. Componentes vêm de `COMPONENT_LIBRARY.md`.
> Esta é a especificação de **estrutura e hierarquia**, não de pixel.

---

## 1. Mapa do produto

```
chartix.com.br/
├── /              Home — proposta, prova técnica, conversão para o terminal
├── /chart/        Terminal — o produto (Workspace do gráfico)
├── /roadmap       Roadmap — estado medido do motor
└── /login         Login — autenticação (a implementar)
```

| Rota | Tipo | Autenticação | Propósito único |
|---|---|---|---|
| `/` | Marketing | Não | Explicar o produto e levar ao terminal |
| `/chart/` | Aplicação | Não (hoje) | Analisar mercado |
| `/roadmap` | Documento | Não | Declarar o que existe e o que não existe |
| `/login` | Formulário | **Sim** | Autenticar; loja de sessão |

### 1.1 Regra de navegação transversal

O header do site (`Base.astro`) **não aparece dentro do terminal**. O terminal é uma
aplicação, não uma página de site — herda apenas a fonte e o tema, nunca o chrome de
marketing. Isso elimina o conflito atual em que "Abrir terminal" é o botão mais
prominente de uma tela que **já é** o terminal (ver `UI_REVIEW_REPORT.md`, R-05).

---

## 2. Home (`/`)

### 2.1 Objetivo e métrica

**Objetivo:** converter visitante em uso do terminal em uma visita.
**Métrica primária:** clique em "Abrir o terminal".
**Métrica secundária:** tempo até o primeiro gráfico renderizado.

### 2.2 Estrutura de seções (de cima para baixo)

| # | Seção | Altura mínima | Conteúdo | Objetivo da seção |
|---|---|---|---|---|
| 0 | Header | 62 px | Logo + CTA "Abrir o terminal" | Orientação + saída a 1 clique |
| 1 | Hero | 560 px | Coluna de copy + cartão de gráfico real | Prometer e provar em 5 segundos |
| 2 | Faixa de números | 140 px | 4 métricas medidas | Credibilidade por dado, não por adjetivo |
| 3 | Motor entregue | Auto (≈ 520 px) | 6 cards de capacidade | Responder "o que já funciona" |
| 4 | Como é publicado | Auto (≈ 320 px) | 3 passos + callout de custo | Explicar o diferencial técnico |
| 5 | CTA final | Auto (≈ 180 px) | Bloco de conversão | Fechar a decisão |
| 6 | Footer | Auto | Links + disclaimer | Limite de responsabilidade |

### 2.3 Seção 1 — Hero

```
┌──────────────────────────────────────────────────────────────────────┐
│  ┌─────────────────────────┐   ┌──────────────────────────────────┐ │
│  │ eyebrow                 │   │  BTCUSDT · 1h      ● ao vivo     │ │
│  │ H1 (display, 3 linhas)  │   │  US$ 48.994,22     +4,04 %       │ │
│  │ lede (54ch máx.)        │   │  ┌────────────────────────────┐  │ │
│  │ [primário] [secundário] │   │  │   mini-gráfico do motor    │  │ │
│  │ nota técnica            │   │  │   (canvas próprio)         │  │ │
│  └─────────────────────────┘   │  └────────────────────────────┘  │ │
│                                 │  BTCUSDT · 1h · Binance    vol   │ │
│                                 └──────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
  coluna 1: 1,05fr          coluna 2: 1fr          gap: clamp(28px,5vw,56px)
```

**Coluna de copy — regras:**
1. **Eyebrow** (12 px, caixa alta, tracking 0.12em, `--text-dim`): **descreve a
   infraestrutura, não a empresa**. Texto recomendado: `CANVAS PRÓPRIO · WEBSOCKET
   BINANCE · D1`. Não é badge de status de marketing.
2. **H1** (`--font-display`, 800, `--text`): no máximo **9 palavras**, 3 linhas em 1440 px.
   Deve conter o diferencial, não o nome do produto. Recomendado:
   *"Gráfico de verdade, rodando no seu navegador."*
3. **Destaque no H1**: **sem gradiente**. Uma única palavra em `--accent-text`. O gradiente
   azul→verde atual é o marcador mais forte de "template" na página (R-02).
4. **Lede** (`--font-body`, `--text-secondary`, `max-width: 54ch`): 2 frases. A primeira
   diz o que é; a segunda diz por que é diferente. Sem adjetivo de superlativo.
5. **Ações**: primário "Abrir o terminal" (`--accent`, 46 px) + secundário "Ver o que
   existe" (fantasma, borda `--border-strong`). Rótulo do primário **sempre igual** ao do
   header — hoje são "Abrir terminal" e "Abrir o gráfico" (R-06).
6. **Nota técnica** (`--font-body-sm`, `--text-dim`): fonte do dado e o que **não** está
   implementado. É conteúdo, não rodapé.

**Coluna do gráfico — regras:**
1. É o **produto real**, renderizado pelo motor próprio (`heroChart.ts` / `hero.ts`), não
   uma imagem mockup.
2. **Borda** `--border` + `--radius-lg` + `--shadow-lg` — o cartão precisa estar
   **ancorado** ao grid, não flutuando (R-08).
3. Cabeçalho do cartão: símbolo + timeframe + preço **tabular** + variação com cor
   `--up`/`--down`.
4. Rodapé do cartão: fonte e volume, em `--font-mono-data`, `--text-dim`.
5. Estado de carregamento: esqueleto pulsante (ver `COMPONENT_LIBRARY.md`, `skeleton`).
   Estado de erro: mensagem explícita + botão "Tentar de novo" (ver R-11).

### 2.4 Seção 2 — Faixa de números

Quatro colunas, divisória vertical `--border`, fundo `--bg-panel` a 40 %.

| Coluna | Número | Rótulo | Formato |
|---|---|---|---|
| 1 | 20 | ferramentas de desenho | número + unidade em `--font-micro` |
| 2 | 11 | indicadores com fórmula e teste | idem |
| 3 | 16 | gráficos simultâneos | idem |
| 4 | 0 | servidores necessários | idem |

Regras:
- Número em `--mono`, `--font-h1`, `--text`, `tabular-nums`.
- Rótulo em `--font-body-sm`, `--text-dim`, **no máximo 2 linhas** — a quebra atual
  ("mercados com sessão de negociação própria") é defeito (R-12).
- **Toda métrica é medida no código** e datada. Se a métrica não é verificável, sai da
  faixa.

### 2.5 Seção 3 — Motor entregue

Grid de 3 colunas (2 em 1024, 1 em 700). Card: ícone SVG 20 px em `--accent-text` sobre
`--accent-soft`, título `--font-h3`, corpo `--font-body-sm` `--text-secondary`, tag mono
`--font-micro` com caminho do arquivo.

Regras:
- Máximo **6 cards**. Mais que isso vira lista de recursos, não narrativa.
- Cada card responde "o que eu consigo fazer", não "que tecnologia existe por trás".
- A tag de arquivo (`/api/indicadores`) prova auditabilidade — manter, mas em
  `--text-faint`, nunca em destaque.
- **Nada de card com botão que não abre nada.**

### 2.6 Seção 4 — Como é publicado

3 passos numerados (`01`, `02`, `03` em `--mono`, `--accent-text`), cada um com título e
2 linhas. Callout final com o custo real de infraestrutura.

### 2.7 Seção 5 — CTA final

Bloco `--bg-elevated` + `--radius-xl` + borda `--border`. Título `--font-h1`, texto
`--font-body-sm`, botão primário à direita. Em mobile, botão em largura total embaixo.

### 2.8 Seção 6 — Footer

Duas colunas: identidade + uma linha de contexto técnico; links à direita. Disclaimer
em `--font-micro`, `--text-dim` — hoje está em `#6b7a96` hardcoded, contraste 4,54:1,
marginal demais para texto legal (R-13).

### 2.9 Estados da home

| Estado | Quando | Tratamento |
|---|---|---|
| Gráfico carregando | First paint antes do fetch | Esqueleto de 240 px na área do gráfico, texto "Conectando à Binance…" em `--text-dim` |
| Gráfico com erro | API indisponível | Mensagem explícita ("Fonte de dados indisponível") + botão "Tentar de novo". **Nunca** preço `0` |
| Gráfico vazio | Sem dados para o par | "Este par não tem candles nesse intervalo" + link para o roadmap |
| JS desabilitado | — | O conteúdo textual (título, lede, métricas, cards) **precisa** estar no HTML. O gráfico é enfeite, não conteúdo |

---

## 3. Terminal (`/chart/`)

### 3.1 Objetivo

**Objetivo:** leitura contínua de mercado com interrupção mínima.
**Regra de ouro:** o usuário **nunca** precisa rolar a página para ver o gráfico.

### 3.2 Layout

```
┌──────────────────────────────────────────────────────────────────────────┐
│ BARRA SUPERIOR (48px)                                                     │
│ [logo] │ [busca ativo] │ [timeframes] │ [ferramentas] │ [estudos] │ [ações]│
│                                                   [status ao vivo] [◧][⚙] │
├──────────────────────────────────────────────────────────────────────────┤
│ TRILHO ESQ. (44px)  │ BARRA OHLC (26px)                                 │
│  ✏ cursor           │ A 49.729,14  M 49.860,80  m 49.281,01  F 49.323,99 │
│  ╱ tendência         │ -0,81 %   Vol 767,6 mil                           │
│  ─ horizontal        ├────────────────────────────────────────────────────┤
│  ⊞ formas            │                                                    │
│  ƒ Fibonacci         │            ÁREA DO GRÁFICO (canvas)                │
│  ↕ réguas             │                                                    │
│  ⊕ zoom/mira         │                                                    │
│                       ├────────────────────────────────────────────────────┤
│                       │ PAINEL INFERIOR — RSI (150px, redimensionável)     │
│                       │  70 ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄  │
│                       │  50 ┄┄┄┄┄╱╲___╱╲_┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄  │
│                       │  30 ┄┄┄┄┄┄┄┄┄┄┄┄┄┄╲__╱┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄  │
├───────────────────────┴────────────────────────────────────────────────────┤
│ BARRA INFERIOR (28px)                                                     │
│ ● ao vivo · 22:06   │ 1D 5D 1M 3M 1A Tudo │ escala: A L │ 49.323,99       │
└──────────────────────────────────────────────────────────────────────────┘
```

### 3.3 Grade do terminal

| Região | Largura/altura | Colapso |
|---|---|---|
| Barra superior | 48 px de altura, largura total | Nunca some |
| Trilho de ferramentas (esquerda) | 44 px | Recolhível a 0, ícone flutuante permanece |
| Barra OHLC | 26 px | some ao recolher o painel inferior? **Não** — some com o gráfico |
| Área do gráfico | `flex: 1`, mínimo 320 px | Nunca some |
| Painel de indicador (inferior) | 150 px, redimensionável 60–400 px | Recolhível a 0 |
| Painel de propriedades (direita) | 300 px | Recolhível |
| Barra inferior | 28 px | Nunca some |

### 3.4 Barra superior — agrupamento semântico

O problema central do terminal atual é que **modo, indicador, ação e painel dividem a
mesma faixa sem distinção** (R-01). A barra é dividida em **grupos separados por
divisória vertical** (`--border`), na ordem:

| Ordem | Grupo | Controles | Separator |
|---|---|---|---|
| 1 | **Marca** | Logo (link para `/`) | — |
| 2 | **Ativo** | Busca com autocompletar + par atual | `│` |
| 3 | **Tempo** | Timeframes (1m…1M, favoritos) | `│` |
| 4 | **Ferramenta** | Cursor, cruz, tendência, formas, Fib, texto, medir | `│` |
| 5 | **Estudo** | EMA, RSI, MACD, VWAP (toggle) | `│` |
| 6 | **Painel** | Replay, Backtest, RSI MTF, Watchlist, Alertas, Layouts | `│` |
| 7 | **Status** | Conexão, relógio UTC, tema | — |

Regras:
- **Divisória vertical** entre grupos: 1 px `--border`, 12 px de margem de cada lado.
- Estado ativo usa **um único padrão**: fundo `--accent-soft` + borda `--border-accent` +
  texto `--accent-text`. Nenhum grupo usa azul preenchido, outro usa contorno, outro usa
  fundo claro (R-01).
- Grupo com mais de 6 itens (Ferramentas) vira **menu com ícones**, não fila de texto.
- O relógio mostra **UTC** com rótulo explícito ("22:06 UTC") e a hora local em tooltip.
- Status de conexão: ponto `--up` pulsante + "ao vivo"; ponto `--warn` + "reconectando";
  ponto `--down` + "offline". Nunca só cor.

### 3.5 Barra OHLC

Linha única, `--font-mono-data`, alinhada à **direita** do eixo de preço do gráfico
(mesma coluna, mesma fonte).

| Campo | Rótulo | Formato |
|---|---|---|
| Abertura | `A` | `49.729,14` |
| Máxima | `M` | `49.860,80` |
| Mínima | `m` | `49.281,01` |
| Fechamento | `F` | `49.323,99` |
| Variação | — | `-0,81 %` em `--down` / `--up` |
| Volume | `Vol` | `767,6 mil` |

**Problema atual:** `M` (máxima) e `m` (mínima) diferem só em caixa e são ambíguos quando
lidos em voz alta ou por leitor de tela (R-10). Solução: rótulos por extenso
(`Abertura`, `Máxima`, `Mínima`, `Fechamento`) com `--font-micro` em `--text-dim` e valor
em `--font-mono-value`, ou abreviação `Máx`/`Mín`. **Nunca `M` vs `m`.**

Todos os valores com `tabular-nums` — sem isso a linha "dança" a cada tick (R-10).

### 3.6 Área do gráfico

**É o produto.** Regras:

1. **O gráfico ocupa ≥ 70 %** da área útil.
2. **Legenda de séries inline** no canto superior esquerdo do canvas: nome + valor
   numérico de cada série, com amostra de cor de 10×3 px. Hoje a EMA 20 e a EMA 50 são
   desenhadas sem legenda — o usuário não sabe qual linha é qual (R-14).
3. **Grade**: `--grid-line`, 1 px, sem bordas do canvas.
4. **Eixo de preço**: à direita, `--font-mono-axis`, `--text-dim`, **locale pt-BR com
   separador de milhar** (`62.740,03`). Hoje usa `toFixed()` puro → `62740.03` (R-04).
5. **Tag de preço atual**: fundo `--up`/`--down` com texto `--text-inverse`. Hoje usa
   `#06101f` hardcoded e o texto `#e2e8f0` — não acompanha o tema (R-15).
6. **Eixo de tempo**: rótulos consistentes — **sempre `dd/mm`**, nunca dia puro "11" ao
   lado de "30/11" (R-16).
7. **Crosshair**: rótulo flutuante com OHLC do ponto sob o cursor, `--bg-elevated`,
   `--border`, `--shadow-md`.
8. **Painel de volume**: integrado ao gráfico, com rótulo "Vol" no canto — hoje é uma
   faixa sem identificação (R-14).
9. **Nenhum texto sobreposto** ao gráfico sem fundo opaco.

### 3.7 Painel inferior (indicador)

- Altura padrão 150 px, redimensionável por divisor arrastável no topo (6 px de alvo).
- **Cabeçalho do painel**: nome do indicador + período + valor atual, à esquerda;
  botão de fechar, à direita.
- **Escala Y visível** com os níveis de referência (RSI: 70 e 30) rotulados. Hoje o RSI
  desenha as linhas pontilhadas **sem rótulo** (R-14).
- Zero à direita do nome; valores à direita do eixo.

### 3.8 Painel de propriedades (direita)

Três modos, mutually exclusive, mesma posição:

| Modo | Conteúdo |
|---|---|
| **Dados** | Símbolo, preço, variação 24 h, volume, máx/mín 24 h, funding, long/short, fonte |
| **Watchlist** | Lista de observação com preço e variação ao vivo |
| **Alertas** | Formulário + lista de alertas |
| **Objetos** | Árvore de objetos desenhados, com visibility/lock |
| **Configuração** | Abas: Gráfico, Indicadores, Backtest, Tempos, Desenho |

Estado atual: os cinco botões vivem num **trilho flutuante de 28 px** sobre o gráfico
com emoji, e cada painel abre como **popover absolutely-positionado** que cobre o
gráfico (R-03, R-07). A especificação alvo é um **dock lateral real de 300 px**, com abas
no topo e o conteúdo rolando por dentro.

### 3.9 Barra inferior

| Grupo | Conteúdo | Formato |
|---|---|---|
| Esquerdo | Estado de conexão, relógio UTC | `--font-micro`, `--text-dim` |
| Centro | Período: 1D 5D 1M 3M 1A Tudo | `--font-mono-data` |
| Direito | Escala: A (auto) / L (log) + preço corrente | `--font-mono-value` |

A nota atual *"Motor próprio · canvas puro · roda 100% no navegador"* é **informação de
desenvolvedor** dentro da ferramenta do usuário (R-18). Sai da barra; vai para a home.

Os botões `A` e `L` sem rótulo são inacessíveis (R-17): viram "Auto" e "Log" em texto, ou
recebem tooltip e `aria-label` com o mesmo rótulo.

### 3.10 Modos de estudo

**Replay** e **Backtest** não são "abas" no mesmo sentido que "Lista" ou "Layouts". São
**modos de execução** que alteram o comportamento do gráfico. Especificação:

- Replay substitui a barra inferior por uma **barra de replay** com: data inicial,
  ▶/⏸, Passo, velocidade (1×/2×/4×), contador "vela 412 de 800", botão "Sair".
- Backtest abre um **painel de resultados** com: operações, acerto, capital final,
  retorno, drawdown máximo, profit factor — todos em `--mono` tabular.
- Ambos com **estado visual próprio**: quando ativos, o trilho de ferramentas fica
  inativo e um badge `--warn` aparece na barra superior ("REPLAY", "BACKTEST").

### 3.11 Inventário de componentes do terminal

Cada componente do terminal tem especificação completa em `COMPONENT_LIBRARY.md`
(structura, variantes, estados e comportamento). Este é o índice de uso na tela:

| Componente | Onde vive na tela | Spec |
|---|---|---|
| **Barra superior** (workspace) | Topo, 48 px, largura total | `COMPONENT_LIBRARY.md` §8 |
| **Trilho de ferramentas** | Lateral **esquerda**, 44 px | §9 |
| **Barra de ativos** (busca + favoritos) | Grupo "Ativo" da barra superior | §10 |
| **Barra de timeframes** | Grupo "Tempo" da barra superior | §11 |
| **Área de gráficos** | Centro, `flex: 1`, canvas por painel | §12 |
| **Cabeçalho OHLC** | Faixa de 26 px acima do gráfico | §13 |
| **Painéis inferiores** (Replay / Backtest / RSI MTF) | Faixa abaixo do gráfico | §14 |
| **Painel de indicadores** | Canvas do oscilador, abaixo do gráfico | §15 |
| **Painel de propriedades** (dock direito, 5 abas) | Lateral **direita**, 300 px | §16 |
| **Watchlist** | Aba "Lista" do painel de propriedades | §17 |
| **Painel de alertas** | Aba "Alertas" do painel de propriedades | §18 |
| **Gerenciador de layouts** | Menu "Layouts" da barra superior + grade 1–16 | §19 |
| **Menus contextuais** | Clique direito no canvas ou em um objeto | §20 |
| **Modais** (confirmar salvar/excluir layout) | Sobreposição central | §21 |
| **Tooltips** | Hover de 400 ms em todo controle de ícone | §22 |
| **Tabelas** (RSI MTF, roadmap) | Painel inferior e página de roadmap | §23 |
| **Toast** | Canto inferior direito, acima da barra inferior | §24 |
| **Estados de carregamento / erro / vazio** | Todo painel com conteúdo | §25 |
| **Divisor redimensionável** | Topo do painel inferior, borda do dock | §26 |

**Regra de composição.** O painel de propriedades é **um** componente com 5 abas
(Dados, Lista, Alertas, Objetos, Configuração), não 5 popoveres independentes. O gerenciador
de layouts é um **menu** da barra superior, não um painel do dock.

**Sobreposições temporárias.** Um **menu contextual** (clique direito no canvas, em um
objeto ou em uma série) e um **modal** (confirmar salvar ou excluir layout) são
sobreposições que existem **enquanto a ação dura**: fecham ao concluir, ao cancelar ou ao
clicar fora. Nenhum dos dois substitui um painel do dock, e nenhum dos dois pode cobrir a
barra OHLC.

| Sobreposição | Quando aparece | Fecha com | Nunca |
|---|---|---|---|
| **Menu contextual** | Clique direito no canvas, em objeto ou em série | `Esc`, clique fora, escolha de um item | Fica aberto sobre o eixo de preço |
| **Modal** | Ação irreversível (excluir layout, restaurar padrões) | Botão, `Esc`, concluir | Fica aberto sem caminho de saída |

Cada **tooltip** é a terceira camada de sobreposição: entra após 400 ms de hover, some em
80 ms ao sair e **nunca** é o único portador da informação — o `aria-label` e o `title`
do controle carregam o mesmo texto.

---

---

## 4. Roadmap (`/roadmap`)

### 4.1 Objetivo

Declarar honestamente **o que existe, o que é parcial e o que é plano**, com o arquivo
responsável de cada item. É uma página de confiança, não de marketing.

### 4.2 Estrutura

```
Header
└── Eyebrow: "ESTADO MEDIDO NO CÓDIGO · 09/12/2026"
    H1: "O que existe, o que é parcial, o que é plano"
    Lede: "Cada linha foi conferida no arquivo indicado. Item com tela e botão não
           sobe de nível: só entra como implementado quando o caminho de execução
           existe no código."
├── TABELA 1 — Estado do motor (Área | Estado | O que existe hoje | Referência)
├── H2 "Cobertura de mercados — o que é possível sem servidor"
├── TABELA 2 — Mercado | Fonte | No navegador | Lacuna real
├── H2 "Cobertura on-chain — o que é gratuito de verdade"
├── TABELA 3 — Métrica | Fonte | No navegador | Limite
└── 3 callouts (metade pública / metade licenciada / escopo negativo)
Footer
```

### 4.3 Especificação da tabela

| Elemento | Especificação |
|---|---|
| Container | `--bg-panel`, `--radius-lg`, borda `--border`, `overflow-x: auto` |
| Largura mín. da tabela | `min-width: 720px` (o valor atual de 520 px deixa as colunas espremidas) |
| Cabeçalho | `--font-label`, caixa alta, `--text-dim`, `--bg-input`, `position: sticky; top: 0` |
| Célula | `--font-body-sm`; coluna "Referência" em `--font-mono-data` |
| Alinhamento | Texto à esquerda; coluna numérica à direita |
| Zebra | Linhas alternadas em `--bg-input` a 50 % |
| Badge de estado | `implementado` = `--up` sobre `--up-soft`; `parcial` = `--warn` sobre `--warn-soft`; `plano` = `--text-dim` sobre `--bg-input` |
| Caption | `--font-micro`, `--text-dim`, alinhado à esquerda |

**Regra de conteúdo:** cada linha declara **lacuna real**, não só o que funciona. Uma
tabela de roadmap sem "o que falta" é propaganda.

### 4.4 Responsivo da tabela

A tabela é o elemento mais largo da página. Em < 1024 px:

- `overflow-x: auto` no wrapper, com **scrollbar estilizada** (hoje a scrollbar nativa
  clara destrói o tema escuro — R-19).
- Alternativa em < 700 px: cada linha vira um **bloco empilhado** com o estado como chip
  no topo. A tabela horizontal de 720 px em viewport de 390 px é ilegível.

---

## 5. Login (`/login`)

**Status: não existe.** Especificação para implementação.

### 5.1 Objetivo

Autenticar e criar sessão. Deve ser a **única tela** do produto comheader de site — o
terminal autenticado não usa header de marketing.

### 5.2 Layout

```
┌──────────────────────────────────────────────┐
│                [logo Chartix]                │
│                                              │
│         Entrar no terminal                    │
│   Use sua conta para salvar layouts,          │
│   watchlist e alertas.                        │
│                                              │
│   E-mail                                      │
│   [___________________________]               │
│                                              │
│   Senha                                       │
│   [___________________________] [ver]         │
│                                              │
│   [ Entrar ]                                  │
│                                              │
│   Esqueceu a senha?                           │
└──────────────────────────────────────────────┘
```

Largura máxima do formulário: **400 px**. Centralizado. Sem card com sombra no tema
escuro — o formulário flutua no `--bg` com divisórias.

### 5.3 Requisitos

| Requisito | Especificação |
|---|---|
| Layout | `--wrap` com `--maxw: 400px` |
| Título | `--font-h1` |
| Subtítulo | `--font-body-sm`, `--text-secondary` |
| Campo | `--font-body`, altura 44 px, `--bg-input`, borda `--border-strong`, raio `--radius-sm` |
| Rótulo | **Visível acima** do campo, `--font-label`, `--text-secondary` — nunca placeholder-only |
| Erro | **Abaixo** do campo, `--font-body-sm`, `--down`, com `aria-describedby` |
| Erro de formulário | Resumo no topo, `role="alert"`, com links para os campos inválidos |
| Botão primário | 46 px, `--accent`, `--text-inverse`, largura total |
| Mostrar/ocultar senha | Botão de ícone à direita, `aria-label` alternando, `aria-pressed` |
| Link de recuperação | `--font-body-sm`, `--accent-text` |
| Alvo de toque | 44×44 px mínimo |

### 5.4 Estados

| Estado | Tratamento |
|---|---|
| Inicial | Foco no campo de e-mail |
| Enviando | Botão em `--duration-instant` com spinner; campos **desabilitados**, não sumindo |
| Erro de credencial | Mensagem "E-mail ou senha incorretos" no resumo + foco movido para ele |
| Erro de rede | "Não foi possível falar com o servidor" + botão "Tentar de novo" |
| Campo inválido | Borda `--down`, mensagem específica ("Informe um e-mail válido") |

### 5.5 Segurança de interface

- Nunca revelar se o e-mail existe ("e-mail não encontrado" vs "senha incorreta").
- Mensagem de erro genérica no login; erro detalhado só após autenticação.
- Sem "lembre-se de mim" sem explicar o que é.

---

## 6. Padrões transversais

### 6.1 Estados de carregamento

| Tipo | Quando | Tratamento |
|---|---|---|
| **Esqueleto** | Primeiro paint com dado a caminho | Blocos `--bg-input` com shimmer; **reserva a altura final** (CLS < 0,1) |
| **Spinner inline** | Ação < 1 s (salvar layout) | Giro no próprio botão, texto mantido |
| **Barra de progresso** | Carga longa (sincronizar grade de 16) | Fina, 2 px, no topo da área afetada |
| **Otimista** | Toggle de indicador | O estado novo aparece **imediatamente**; se falhar, reverte com toast |

### 6.2 Estados de erro

| Tipo | Onde | Texto |
|---|---|---|
| **Inline** | Campo de formulário | Abaixo do campo, `--down` |
| **De painel** | Painel lateral / tabela | Dentro do painel, com ícone e ação "Tentar de novo" |
| **De área** | Gráfico inteiro | Sobreposição sobre o canvas com causa provável |
| **Toast** | Ação do usuário | Canto inferior direito, 4 s, `role="status"` |

**Regra:** toda mensagem de erro diz **o que aconteceu** e **o que fazer**. "Algo deu
errado" é proibido.

### 6.3 Estados vazios

Todo painel com lista tem estado vazio **com ação**:

| Painel | Texto | Ação |
|---|---|---|
| Watchlist | "Sua lista está vazia" | "Adicionar ativo atual" |
| Alertas | "Nenhum alerta definido" | "Criar o primeiro" |
| Objetos | "Nenhum desenho neste gráfico" | "Escolher uma ferramenta" |
| Resultados de backtest | "Execute o backtest para ver os números" | "Rodar backtest" |
| Tabela MTF | "Calculando…" → "Fonte indisponível para este ativo" | — |

### 6.4 Microcopy

- Botões: **verbo + objeto**. "Abrir o terminal", "Salvar layout", "Criar alerta".
- Estados: presente, não futuro. "Carregando" > "Será carregado".
- Erros: causa + remedy.
- Nada de exclamação. Nada de "Ops!".
- Todo texto em **português do Brasil**. Termos técnicos em inglês permanecem quando são
  nome de API ou de parâmetro (`EMA`, `RSI`, `MACD`, `VWAP`, `Backtest`, `Replay`).

### 6.5 Múltiplas janelas e atalhos de teclado

O terminal é uma aplicação de uso contínuo. Ver `INTERACTION_GUIDELINES.md` para o mapa
completo de atalhos.

---

## 7. Mapa de navegação

```
/                    [logo] ────────────── [Abrir o terminal]
                       │
                       ├─► /chart/  (terminal)
                       │     └─ menus contextuais e painéis internos (sem navegação)
                       │
                       ├─► /roadmap
                       │
                       └─► /login  (quando existir)
```

- O header da home tem **no máximo 3 destinos**: terminal, roadmap e login. Acima disso
  vira menu, e o menu de um site de uma página só é ruído.
- O terminal **não tem header de site**. Ele tem barra de workspace.
- O roadmap é alcançável por link no footer **e** por link no estado vazio da home.

---

## 8. Checklist por tela

### Home
- [ ] H1 sem gradiente, no máximo 9 palavras
- [ ] Gráfico do hero é o motor real, com esqueleto e estado de erro
- [ ] 4 métricas medidas, rótulo de no máximo 2 linhas
- [ ] Máximo 6 cards, cada um com capacidade verificável
- [ ] Nenhum card com botão inerte
- [ ] CTA primário com rótulo idêntico ao do header
- [ ] Disclaimer com contraste ≥ 4,5:1
- [ ] Conteúdo textual presente sem JavaScript

### Terminal
- [ ] Barra superior agrupada em 6 grupos com divisórias
- [ ] Um único padrão de estado ativo em toda a interface
- [ ] Gráfico ≥ 70 % da área útil
- [ ] Legenda de séries com nome e valor
- [ ] Níveis de referência do RSI rotulados
- [ ] Eixo de preço com separador de milhar pt-BR
- [ ] Rótulos OHLC sem ambiguidade (`M` vs `m` resolvido)
- [ ] Todos os números tabulares
- [ ] Tooltip e `aria-label` em todo controle de ícone
- [ ] Replay e Backtest com badge de modo ativo
- [ ] Foco visível em todos os controles

### Roadmap
- [ ] Badge de estado com 3 níveis semânticos distintos
- [ ] Coluna de lacuna real presente
- [ ] Tabela com `min-width: 720px` e scrollbar estilizada
- [ ] Cabeçalho de tabela fixo ao rolar
- [ ] Em < 700 px, linha vira bloco empilhado

### Login
- [ ] Rótulos visíveis, nunca placeholder-only
- [ ] Erro abaixo do campo + resumo no topo
- [ ] Botão em estado de envio sem sumir o rótulo
- [ ] Mensagem de erro genérica
- [ ] Alvos de toque ≥ 44 px
