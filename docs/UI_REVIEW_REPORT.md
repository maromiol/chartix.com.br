# UI_REVIEW_REPORT — Chartix

> Revisão visual do estado atual, sobre as capturas reais:
> `docs/capturas/home-atual.png` (1440×900) e `docs/capturas/chart-atual.png` (1440×900).
> Medições complementares feitas em Chrome real (CDP 9222) sobre `127.0.0.1:4322` em
> 09/12/2026.
>
> Este documento **não altera código**. Cada item traz a correção concreta e a captura
> nova recomendada para comprovar.

---

## 1. Veredito

**A interface não está "feia" por falta de elementos — está sem hierarquia.** O motor de
gráfico funciona e o canvas é legível; o que falha é a camada de controle ao redor dele.

Três problemas estruturais explicam quase tudo:

1. **Nenhuma separação semântica entre grupos de controle.** Na barra superior do
   terminal, "Replay" (modo), "EMA 20/50" (indicador), "Ajustar" (ação) e "Lista" (painel)
   são botões com o mesmo peso visual, sem divisória, na mesma faixa.
2. **Locale numérico quebrado.** A mesma tela mostra `49.729,14` (OHLC), `62740.03`
   (eixo Y), `50323.99` (tag de preço) e `767.6` (volume) — quatro formatos numéricos
   diferentes na mesma leitura.
3. **Dois estados de "ativo" competindo** — azul preenchido, azul contornado e azul em
   fundo claro — e um quarto azul, o CTA "Abrir terminal", que domina a página.

| Métrica | Valor medido |
|---|---|
| Controles na barra superior do terminal | 31 botões `.m-btn`, **todos** com 32 px de altura |
| Abaixo do alvo mínimo de 44 px | 31 de 31 (100 %) |
| Formatos numéricos distintos na mesma tela | 4 |
| Cores de acento diferentes em uso | 4 (`#2962ff`, `#7aa2ff`, `#cdd8f2`, `#6f9bff`) |
| Cores hardcoded fora dos tokens no `Motor.astro` | 27 hex distintos + 9 `rgba(41,98,255,…)` |
| Overflow horizontal do terminal a 390 px | 351 px |
| Altura da barra superior do terminal a 768 px | 155 px (quebra em 3 linhas) |
| Chaves CSS em `global.css` | fecha = abre + 1 — **chave sobrando** (balanço de profundidade final = −1) |

---

## 2. Bugs de implementação encontrados durante a revisão

Estes não são questões de gosto. Foram reproduzidos.

### BUG-01 — Chave `}` sobrando descarta a regra `.sec` inteira

**Evidência.** `src/styles/global.css` linha 356 contém uma chave de fechamento avulsa
logo após o comentário "Seções mantêm altura natural…". O balanço de profundidade do arquivo (chaves de abertura − chaves de fechamento, linha a linha) chega a **−1** a partir dessa linha e termina em −1: há exatamente uma chave de fechamento a mais do que de abertura.

O CSS servido ao navegador contém literalmente:

```
section{position:relative;z-index:1}} .sec{padding:clamp(56px,7vw,92px) 0}.sec-head{…}
```

**Reprodução controlada** (estilo injetado no navegador, elemento de teste):

| Caso | CSS | Padding computado | Fundo |
|---|---|---|---|
| A | `section{…}} .probe{padding:clamp(56px,7vw,92px) 0;background:#f00}` | `0px` | `rgba(0,0,0,0)` |
| B | `section{…} .probe{padding:clamp(56px,7vw,92px) 0;background:#f00}` | `92px 0px` | `rgb(255,0,0)` |
| C | `section{…}} .probe{padding:11px 0;background:#0f0}` | `0px` | `rgba(0,0,0,0)` |

**Verificado na CSSOM** (Chrome, `document.styleSheets`): a folha tem 120 seletores;
`.sec` **não está entre eles** — a lista ao redor de `section` é
`['section', '.sec-head', '.sec-head h2', '.sec-head p', '.cards']`. A regra existe no
arquivo e **não chega ao parser**.

**Consequência medida.** Padding computado de `.sec` em produção:
- Home: as seções `section sec` reportam `padding-top: 0px` e `padding-bottom: 0px`
  (só `.hero` tem padding, de outra regra).
- Roadmap: a única seção `.sec` reporta `0px` e mede 2 975 px de altura.

Ou seja: **todas as seções de conteúdo do site estão sem respiro vertical.** O espaçamento
apesar de bonito na captura vem do padding de `.hero`, do `margin-top` dos cards e das
bordas — não do padding de seção.

**Correção.** Remover a linha 356 de `src/styles/global.css`.

**Captura nova recomendada.** `docs/capturas/home-v3-sec-padding.png` — 1440×900, página
inteira, com um medidor visual de 92 px entre o fim da faixa de números e o início do
título "O que o motor já entrega". Critério de aceite: o respiro vertical existe e é
igual ao do hero.

---

### BUG-02 — Overflow horizontal de 351 px no terminal a 390 px

**Evidência.** Em Chrome real com `devicePixelRatio` 1 e viewport de 390 px:

```
scrollWidth = 727 | clientWidth = 376 | overflow = 351
```

Infrator: `.motor-group` com `right = 727 px` e `width = 715 px` — o grupo que contém
Ferramentas, Replay, Backtest, EMA 20/50, RSI 14, Ajustar, Config, RSI MTF, Lista,
Layout, Alertas e Layouts. Os botões são `white-space: nowrap` por conteúdo e o grupo não
tem ponto de quebra.

**Correção.** `flex-wrap: nowrap` na barra superior + encolhimento progressivo dos
grupos (busca → ícone, timeframes → "⋯", ferramentas/estudos/painéis → menu), conforme
`RESPONSIVE_DESIGN.md` §3.3.

**Captura nova recomendada.** `docs/capturas/chart-mobile-390.png` — 390×844, terminal
com `BTCUSDT` aberto. Critério de aceite: `scrollWidth === clientWidth`; a barra superior
tem 1 linha; nenhum controle aparece cortado.

---

### BUG-03 — Barra superior do terminal quebra em 3 linhas a 768 px

**Evidência.** Altura de `.motor-top`: 89 px em 1440/1280/1024 px (2 linhas) e
**155 px a 768 px** (3 linhas). O `flex-wrap: wrap` do CSS atual faz a barra crescer
conforme a largura, empurrando o gráfico para baixo.

**Correção.** `flex-wrap: nowrap` + encolhimento de grupos.

**Captura nova recomendada.** `docs/capturas/chart-tablet-768.png` — 768×1024, terminal
com o dock fechado. Critério de aceite: barra superior com **1 linha** (≤ 44 px) e o
gráfico ocupando ≥ 55 % da altura.

---

### BUG-04 — Locale numérico quebrado em 4 formatos

**Evidência (captura `chart-atual.png`).** Na mesma tela:
- OHLC: `A 49.729,14` — separador de milhar ponto, decimal vírgula (`toLocaleString("pt-BR")`).
- Eixo Y: `62740.03`, `56953.23`, `51166.43` — **sem** separador de milhar, decimal ponto.
- Tag de preço: `50323.99` — decimal ponto.
- Volume: `767.6` — decimal ponto.

**Causa no código.**
- `src/scripts/engine.ts:527` — eixo de preço: `preco.toFixed(this.opt.precision)`.
- `src/scripts/engine.ts:809` — tag de preço: `last.close.toFixed(...)`.
- `src/scripts/engine.ts:1035` — `fmt()` **usa** `toLocaleString("pt-BR")` corretamente.
- `src/scripts/market.ts:391` — `fmtPrice()` **usa** `toLocaleString("pt-BR")` corretamente.

Ou seja: a função de formatação certa já existe e é usada em parte do código; o eixo e a
tag do canvas usam caminho próprio. O eixo também não aplica separador de milhar porque
`toFixed` não tem essa opção.

**Correção.** Usar `fmt()` no eixo e na tag; para o eixo, aplicar também
`minimumFractionDigits`/`maximumFractionDigits` iguais à precisão configurada.
`toLocaleString("pt-BR", { minimumFractionDigits: p, maximumFractionDigits: p })`
devolve `62.740,03`.

**Captura nova recomendada.** `docs/capturas/chart-numerico-1440.png` — recorte de
1440×900 da região do eixo Y + tag de preço + faixa OHLC, lado a lado. Critério de
aceite: todos os números com vírgula decimal e ponto de milhar.

---

### BUG-05 — Contraste insuficiente em rótulos do terminal

**Evidência (medido).**

| Elemento | Cor | Fundo | Razão | Mínimo |
|---|---|---|---|---|
| `.sp-sec` (rótulo de seção do painel) | `#64748b` | `#0f1420` | 3,87:1 | 4,5:1 |
| `.motor-ohlc i` (rótulos A/M/m/F) | `#64748b` | `#0d111a` | 3,97:1 | 4,5:1 |
| `.ob-arrastar` (handle de arraste) | `#64748b` | `#0f1420` | 3,87:1 | 3:1 (gráfico) |
| `--accent` | `#2962ff` | `#090b11` | 4,01:1 | 4,5:1 (texto) |
| `.disclaimer` (home) | `#6b7a96` | `#090b11` | 4,54:1 | 4,5:1 (marginal) |

O acento atual `#2962ff` **não atinge 4,5:1** como texto — e é a cor do estado ativo de
doze botões.

**Correção.** `--accent` novo `#8B7CF6` (5,76:1) e `--accent-text` `#AFA4F9` (8,67:1);
rótulos com `--text-dim` `#8A8E96` (5,83:1). Ver `DESIGN_SYSTEM.md` §2.

**Captura nova recomendada.** `docs/capturas/chart-contraste-1440.png` — recorte do painel
lateral e da faixa OHLC ampliado 2×. Critério de aceite: nenhum rótulo informativo
abaixo de 4,5:1.

---

### BUG-06 — `terminal.css` não é importado por ninguém

**Evidência.** `grep -rn "terminal.css" src/ public/ astro.config.mjs` → **vazio**. O
arquivo tem 436 linhas com as classes `.tapp`, `.term`, `.term-top`, `.term-rail`,
`.term-dock`, `.term-foot` — e `grep` por essas classes no markup Astro também retorna
**vazio**.

O `Motor.astro` usa o conjunto `.motor-*`. O `terminal.css` é herança do template
transferido e está morto: 436 linhas que sugerem uma arquitetura de terminal que não
existe no código atual.

**Correção.** Decidir explicitamente: **apagar** `src/styles/terminal.css` e
`src/scripts/terminal.ts` (975 linhas, igualmente sem call site), **ou** portar a
arquitetura `.term-*` para o markup atual. A segunda opção é a que o
`UI_UX_SPECIFICATION.md` §3.8 descreve (dock real em vez de popover flutuante).

**Captura nova recomendada.** Nenhuma — é decisão de arquitetura, não de visual.

---

## 3. Correções priorizadas sobre as capturas

Severidade: **P0** = corrigir antes de qualquer outra coisa · **P1** = quebra a percepção
de produto profissional · **P2** = polimento.

---

### R-01 · P0 · Terminal — Sem separação semântica na barra superior

**Observado na captura.** `chart-atual.png`, faixas de 0 a 130 px. Na primeira faixa de
controles, "Replay" e "Backtest" (modos de execução) aparecem **no mesmo peso** que
"EMA 20/50" (indicador), "Ajustar" (ação) e "Lista"/"Alertas"/"Layouts" (painéis). Não há
divisória, não há outra cor, não há outra forma. O olho não sabe o que é o quê.

**Por que é P0.** A barra é a superfície mais usada do produto. Sem hierarquia, ela é
ruído, e o usuário aprende a ler por posição em vez de por semântica.

**Correção.**
1. Dividir em 6 grupos com divisória vertical de 1 px `--border` e 12 px de margem:
   Marca · Ativo · Tempo · Ferramenta · Estudo · Painel · Status.
2. **Um único padrão de estado ativo** em toda a interface: fundo `--accent-soft`, borda
   `--border-accent`, texto `--accent-text`. Hoje são três padrões diferentes
   (preenchido, contornado, fundo claro) — ver R-02.
3. Grupo "Ferramentas" (mais de 6 itens) vira menu com ícones, não fila de texto.
4. Replay e Backtest ganham **badge de modo** quando ativos (`--warn`), porque alteram o
   comportamento do gráfico — não são um toggle qualquer.

**Captura nova recomendada.** `docs/capturas/chart-barra-agrupada-1440.png` — recorte
1440×900 de 0 a 120 px da largura total. Critério de aceite: divisórias visíveis entre
os 6 grupos; Replay, Backtest, EMA e RSI visualmente distinguíveis; um único estilo de ativo.

---

### R-02 · P0 · Home e terminal — Identidade visual genérica e acento emprestado

**Observado na captura.** `home-atual.png`: fundo quase preto com **dois gradientes
radiais fixos** (azul no topo direito, verde no canto esquerdo), H1 com **gradiente
azul→verde** (`linear-gradient(92deg, #6f9bff, #2962ff 55%, #10b981)`), CTA azul
elétrico, e a mesma família azul em toda a página.

O acento `#2962ff` é **a cor de assinatura do TradingView**. Uma plataforma que quer
identidade própria não pode usar a cor de assinatura de outra, ainda que a referência
tenha sido usada só para ergonomia.

**Correção.**
1. **Acento novo: violeta `#8B7CF6`** (5,76:1 sobre o novo `--bg`), com `--accent-text`
   `#AFA4F9` para texto ativo. Distante da família azul das referências e da família
   verde/vermelha de mercado.
2. **Remover** `body::before` com os dois gradientes radiais. Eles criam atmosfera de
   template e competem com o gráfico.
3. **Remover** o gradiente do H1. Uma palavra em `--accent-text`; o resto em `--text`.
4. Fundo neutro `#0E0F12` (sem viés azul-marinho).

**Captura nova recomendada.** `docs/capturas/home-identidade-1440.png` — 1440×900, topo
da home. Critério de aceite: nenhum gradiente atrás de texto; acento violeta em pelo
menos 3 elementos (logo, CTA, destaque do H1); contraste do CTA ≥ 4,5:1.

---

### R-03 · P0 · Terminal — Trilho de ferramentas no lugar errado, cobrindo o gráfico

**Observado na captura.** `chart-atual.png`, recorte x = 1360–1440, y = 0–500: uma
coluna vertical de botões de ícone **na borda direita**, flutuando sobre a área do preço.
Em 1440 px, ela ocupa a faixa de ticks do eixo Y.

**Por que é P0.** O eixo de preço é a coluna mais lida do gráfico. Um trilho flutuando
sobre ela rouba pixels do dado e confunde a leitura.

**Correção.** Mover o trilho para a **esquerda** do stage, com 44 px de largura, `position:
relative` (empurra o gráfico) em vez de `absolute` (flutua sobre). Ícone SVG de 18 px,
separadores por categoria.

**Captura nova recomendada.** `docs/capturas/chart-trilho-esquerda-1440.png` — 1440×900.
Critério de aceite: trilho à esquerda, eixo Y direito **sem sobreposição**, nenhuma
coluna de ícone sobre a área do gráfico.

---

### R-04 · P0 · Terminal — Quatro formatos numéricos na mesma tela

Ver **BUG-04** acima. Achado na captura `chart-atual.png`: `49.729,14` (OHLC),
`62740.03` (eixo), `50323.99` (tag), `767.6` (volume).

**Correção.** `toLocaleString("pt-BR")` no eixo e na tag do canvas; `fmt()` já existe e
já está correta.

**Captura nova recomendada.** `docs/capturas/chart-numerico-1440.png`.

---

### R-05 · P1 · Terminal — "Abrir terminal" é o botão mais prominente de uma tela que já é o terminal

**Observado na captura.** `chart-atual.png`, primeira faixa: o CTA azul "Abrir terminal"
no canto superior direito, com o mesmo peso do cabeçalho global do site. Quem está
dentro do terminal vê uma chamada para sair dele.

**Correção.** O terminal **não herda o header de marketing**. `Base.astro` recebe uma
variante `bodyClass="app"` (ou prop `chrome="none"`) que remove `.site-head` e
`.site-foot`; o terminal passa a ocupar 100 % da altura da viewport. A marca do Chartix
sobra como link para a home dentro da barra de workspace.

**Captura nova recomendada.** `docs/capturas/chart-sem-header-1440.png` — 1440×900.
Critério de aceite: sem CTA "Abrir terminal"; o gráfico começa no topo da janela; a
barra de workspace ocupa 48 px.

---

### R-06 · P1 · Home — Microcopy inconsistente: "Abrir terminal" vs "Abrir o gráfico"

**Observado na captura.** `home-atual.png`: o header diz **"Abrir terminal"**; o CTA do
hero diz **"Abrir o gráfico"**; o CTA final diz **"Abrir o gráfico ao vivo"**. Três
rótulos para a mesma ação em três lugares da mesma tela.

**Correção.** Um rótulo único em toda a página: **"Abrir o terminal"**. A ação é abrir o
terminal; o gráfico é o que está dentro dele.

**Captura nova recomendada.** `docs/capturas/home-microcopy-1440.png` — recorte do header
e do hero. Critério de aceite: os dois CTAs com o mesmo texto exato.

---

### R-07 · P1 · Terminal — Emoji como ícone, sem rótulo nem tooltip

**Observado na captura.** `chart-atual.png`, recorte x = 1360–1440: três botões com
glifos de **maleta, documento e engrenagem**, sem rótulo e sem tooltip. No código:
`☰ 🔔 🗂 ▤ ⚙` no trilho lateral, `🔔 Alertas` e `⚙ Config` na barra superior, `🔒 👁 ⧉ 🗑 ↶ ↷` na
barra de objeto, `⠿` como handle de arraste, `▶` no replay, `✕` para fechar.

**Por que importa.** Emoji renderiza diferente em cada plataforma, não escala bem, é
lido por leitor de tela como texto decorativo e não é herdável por `currentColor`.

**Correção.** SVG inline, grade 24×24, traço 1.5 px, `currentColor`. Cada ícone sem
texto ganha `aria-label` **e** `title`. Inventário completo em
`DESIGN_SYSTEM.md` §8.2.

**Captura nova recomendada.** `docs/capturas/chart-icones-svg-1440.png` — recorte do
trilho lateral e da barra de objeto, ampliado 3×. Critério de aceite: nenhum glifo de
emoji; todos os ícones monocromáticos herdando a cor do estado.

---

### R-08 · P1 · Home — Cartão do gráfico flutua, sem ancoragem visual

**Observado na captura.** `home-atual.png`, coluna direita: o cartão do gráfico BTC/USDT
tem sombra forte e borda fina, mas **não tem a mesma moldura** dos outros cards da
página. Ele lê como uma imagem colada, não como parte da interface.

**Correção.** Dar ao cartão a mesma moldura dos cards da seção 3: borda `--border`,
fundo `--bg-panel`, raio `--radius-lg`, sombra `--shadow-md` (não `--shadow-lg`).
Acrescentar uma **barra de cabeçalho** com a fonte do dado, para o cartão ter a mesma
gramática dos demais.

**Captura nova recomendada.** `docs/capturas/home-card-ancorado-1440.png` — recorte da
coluna direita do hero, ampliado 2×, junto com um card da seção de recursos. Critério de
aceite: mesma borda, mesmo raio e mesma sombra nos dois.

---

### R-09 · P1 · Terminal — Três raios diferentes para a mesma família de controle

**Observado.** No `Motor.astro`: `.m-btn` usa `border-radius: 7px`, `.m-toolbar` e
`.m-objbar` usam `8px`, `.motor-ranges button` usa `5px`, `.cfg-tab` usa `6px`,
`.lg-grade button` usa `5px`, `.w-lista li` e `.al-lista li` usam `5px`.

**Correção.** Um raio por nível de componente, conforme `DESIGN_SYSTEM.md` §6:
`--radius-sm` (6 px) para botão de ícone e input; `--radius-md` (8 px) para botão de
texto e linha de tabela; `--radius-lg` (12 px) para painel.

**Captura nova recomendada.** `docs/capturas/chart-raios-1440.png` — recorte ampliado da
barra superior e da barra de períodos. Critério de aceite: controles visualmente
parentes com o mesmo raio.

---

### R-10 · P1 · Terminal — Cabeçalho OHLC ambíguo e instável

**Observado na captura.** `chart-atual.png`: os rótulos são `A`, `M`, `m`, `F`.
**M** (máxima) e **m** (mínima) diferem apenas em caixa — ilegível para quem lê por
leitor de tela, em contexto ou em movimento. Além disso os valores **não são tabulares**:
a linha muda de largura a cada tick.

**Correção.** Rótulos por extenso (`Abertura`, `Máxima`, `Mínima`, `Fechamento`) em
`--font-micro`/`--text-dim`, com o valor em `--font-mono-value`/`--text` e
`tabular-nums`. Se o espaço for crítico, `Máx`/`Mín` — nunca `M` vs `m`.

**Captura nova recomendada.** `docs/capturas/chart-ohlc-1440.png` — recorte de 1440×900 da
faixa OHLC, ampliado 3×. Critério de aceite: rótulos inequívocos; largura da linha
constante entre dois ticks.

---

### R-11 · P1 · Terminal e home — Estados de erro e de vazio inexistentes

**Observado.** Em `Motor.astro`, o estado de erro do backtest é a string literal
*"Execute o backtest para ver os números."* hardcoded no HTML; a tabela MTF tem
`"calculando…"` como conteúdo inicial; a watchlist vazia escreve
`"lista vazia — use 'Adicionar ativo atual'"` por `innerHTML`. Não há esqueleto, não há
retry, não há tratamento visual de falha.

**Correção.** Três estados padronizados, conforme `COMPONENT_LIBRARY.md` §25:
`skeleton` (reserva a altura final), `state-panel--error` (causa + "Tentar de novo") e
`state-panel--empty` (texto + ação). Erro de rede no gráfico **não** pode virar preço
`0` nem tela em branco.

**Captura nova recomendada.** `docs/capturas/chart-estados-1440.png` — composição com os
três estados lado a lado no dock. Critério de aceite: cada estado com texto específico e
ação.

---

### R-12 · P2 · Home — Faixa de números com rótulos quebrando em 3 linhas

**Observado na captura.** `home-atual.png`, faixa de métricas: a 4ª coluna tem o rótulo
"mercados com sessão de negociação própria" quebrando em 3 linhas, o que desalinha a
linha de base dos 4 números. A seção "stats" mede 148 px de altura com conteúdo que
caberia em 100.

**Correção.** Rótulo de no máximo 2 linhas, com `min-height` fixo para manter a
alinhagem dos números entre as 4 colunas. Texto curto: "mercados com sessão própria".

**Captura nova recomendada.** `docs/capturas/home-stats-1440.png` — recorte da faixa de
métricas, ampliado 2×. Critério de aceite: 4 números na mesma linha de base; rótulos com
no máximo 2 linhas.

---

### R-13 · P2 · Home — Disclaimer com contraste marginal e texto pequeno

**Observado.** `.disclaimer` usa `#6b7a96` sobre `#090b11` — 4,54:1, pouco acima do
mínimo, em 11,84 px. É texto legal.

**Correção.** `--text-dim` `#8A8E96` (5,83:1) em 12 px. Nunca `#6b7a96`.

**Captura nova recomendada.** Incluir no recorte do rodapé de
`docs/capturas/home-identidade-1440.png` (ou captura própria em 1440×900, rodapé).

---

### R-14 · P2 · Terminal — Gráfico sem legenda de séries, RSI sem escala, volume sem rótulo

**Observado na captura.** `chart-atual.png`: duas linhas de média móvel no gráfico (uma
azul, uma amarela) **sem legenda** — não há como saber qual é a EMA 20 e qual é a EMA 50.
O painel RSI traz o rótulo "RSI 14" no canto, mas **nenhum valor de escala** e as linhas
de 30 e 70 são pontilhadas **sem rótulo**. O volume aparece como uma faixa sem
identificação.

**Correção.**
1. Legenda inline no canto superior esquerdo do canvas: nome + valor de cada série, com
   amostra de cor de 10×3 px. Cores: `--series-1` (rápida) e `--series-2` (lenta).
2. RSI: eixo Y à **direita** com 70 e 30 **rotulados**; valor atual no cabeçalho do painel.
3. Volume: rótulo "Vol" no canto da faixa.

**Captura nova recomendada.** `docs/capturas/chart-legenda-1440.png` — recorte de
1440×900 do canto superior esquerdo do gráfico e do painel RSI. Critério de aceite: as
duas séries nomeadas e valoradas; 70 e 30 visíveis.

---

### R-15 · P2 · Terminal — Tag de preço com cores fixas que não acompanham o tema

**Observado no código.** `src/scripts/engine.ts:812` preenche a tag com `#06101f` e
escreve `#e2e8f0`; a linha tracejada e a tag usam `this.opt.up` / `this.opt.down`. No
tema claro, o texto `#e2e8f0` sobre `#06101f` continua funcionando (é o par inverso),
mas o **resto** do gráfico fica claro — a tag vira um retângulo escuro solto no canvas
claro.

**Correção.** Tag com fundo `--up`/`--down` e texto `--text-inverse`, derivada do tema
ativo.

**Captura nova recomendada.** `docs/capturas/chart-tema-claro-1440.png` — 1440×900 do
terminal em tema claro. Critério de aceite: nenhum elemento do canvas com cor fixa do
tema escuro.

---

### R-16 · P2 · Terminal — Eixo de tempo com formatação inconsistente

**Observado na captura.** `chart-atual.png`, eixo X: os rótulos alternam entre dia puro
(`11`) e data completa (`30/11`, `02/12`, `04/12`, `06/12`, `07/12`, `09/12`).

**Correção.** Escolher **um** formato por granularidade de tempo: `dd/mm` no intradiário,
`mm/aa` no diário ou superior. O código em `engine.ts:822` já produz `dd/mm` de forma
consistente — o que aparece na captura é a **mistura com o label herdado do crosshair**,
que precisa ser alinhada ao mesmo padrão.

**Captura nova recomendada.** Incluir no recorte de `docs/capturas/chart-numerico-1440.png`.

---

### R-17 · P2 · Terminal — Botões "A" e "L" sem contexto

**Observado na captura.** `chart-atual.png`, canto inferior direito: dois botões de uma
letra, **A** e **L**, sem rótulo, sem tooltip visível. O usuário não sabe se são
"automático", "linear", "logarítmica" ou outra coisa.

**Correção.** Texto "Auto" e "Log" (com `aria-label` explícito), ou ícone + tooltip
obrigatório. A configuração já existe (`cfg-escala`, `cfg-autoescala`).

**Captura nova recomendada.** Incluir no recorte de `docs/capturas/chart-ohlc-1440.png`.

---

### R-18 · P2 · Terminal — Nota de desenvolvedor no rodapé da ferramenta

**Observado na captura.** `chart-atual.png`, rodapé: **"Motor próprio · canvas puro ·
roda 100% no navegador"**. É informação de engenharia, útil na home, improdutiva para
quem está usando a ferramenta.

**Correção.** Remover do terminal. A mesma frase, reescrita para o usuário, fica na
home: "Motor próprio · dados públicos da Binance direto no navegador".

**Captura nova recomendada.** Incluir no recorte de `docs/capturas/chart-sem-header-1440.png`.

---

### R-19 · P2 · Toda a aplicação — Scrollbar nativa clara no tema escuro

**Observado na captura.** `chart-atual.png`, borda direita: a barra de rolagem nativa
(branco/cinza claro) cortando o tema escuro. Medido: `scrollbar-width: auto`,
`scrollbar-color: auto`.

**Correção.** O snippet em `RESPONSIVE_DESIGN.md` §9. Um dos detalhes que mais denuncia
acabamento inacabado.

**Captura nova recomendada.** Incluir na borda direita de
`docs/capturas/chart-rolagem-1440.png` — recorte de 40 px da borda direita da janela.

---

### R-20 · P2 · Terminal — Alvos de toque de 32 px em 100 % dos controles

**Observado.** Medido em Chrome real: os **31 botões `.m-btn`** têm 32 px de altura em
**todas** as larguras (1440, 1280, 1024, 768, 390). O mínimo recomendado é 44 px em
toque.

**Correção.** Em ≤ 1023 px, ampliar o alvo via pseudo-elemento, sem aumentar a altura
visual:

```css
@media (max-width: 1023px) {
  .m-btn { position: relative; }
  .m-btn::after { content: ""; position: absolute; inset: -6px -4px; }
}
```

**Captura nova recomendada.** Incluir em `docs/capturas/chart-mobile-390.png` — com
alvo de toque anotado.

---

## 4. Tabela-resumo priorizada

| # | Sev. | Escopo | Achado | Correção | Captura nova |
|---|---|---|---|---|---|
| BUG-01 | P0 | Site | `}` sobrando descarta a regra `.sec` | Remover linha 356 de `global.css` | `home-v3-sec-padding.png` |
| R-01 | P0 | Terminal | Sem agrupamento semântico na barra | 6 grupos com divisória; 1 padrão de ativo | `chart-barra-agrupada-1440.png` |
| R-02 | P0 | Site | Identidade genérica; acento #2962ff | Acento violeta #8B7CF6; sem gradientes | `home-identidade-1440.png` |
| R-03 | P0 | Terminal | Trilho flutuando sobre o eixo Y | Trilho à esquerda, 44 px, relativo | `chart-trilho-esquerda-1440.png` |
| R-04 | P0 | Terminal | 4 formatos numéricos | `toLocaleString("pt-BR")` no eixo e na tag | `chart-numerico-1440.png` |
| R-05 | P1 | Terminal | CTA de marketing dentro do app | Terminal sem header de site | `chart-sem-header-1440.png` |
| R-06 | P1 | Home | 3 rótulos para 1 ação | "Abrir o terminal" em tudo | `home-microcopy-1440.png` |
| R-07 | P1 | Terminal | Emoji como ícone | SVG 24×24, traço 1,5 | `chart-icones-svg-1440.png` |
| R-08 | P1 | Home | Cartão do gráfico solto | Mesma moldura dos outros cards | `home-card-ancorado-1440.png` |
| R-09 | P1 | Terminal | 6 raios para 1 família | 3 raios por nível | `chart-raios-1440.png` |
| R-10 | P1 | Terminal | `M` vs `m`; sem tabular-nums | Rótulos por extenso + `tabular-nums` | `chart-ohlc-1440.png` |
| R-11 | P1 | Terminal/home | Sem estados de erro/vazio | 3 estados padronizados | `chart-estados-1440.png` |
| BUG-02 | P1 | Terminal | Overflow de 351 px a 390 px | `nowrap` + encolhimento de grupos | `chart-mobile-390.png` |
| BUG-03 | P1 | Terminal | Barra quebra em 3 linhas a 768 px | `nowrap` + encolhimento | `chart-tablet-768.png` |
| BUG-05 | P1 | Terminal | Contraste abaixo de 4,5:1 em rótulos | Tokens novos | `chart-contraste-1440.png` |
| R-12 | P2 | Home | Rótulos da faixa quebrando | Máx. 2 linhas + `min-height` | `home-stats-1440.png` |
| R-13 | P2 | Home | Disclaimer a 4,54:1 | `--text-dim` | no rodapé de `home-identidade` |
| R-14 | P2 | Terminal | Sem legenda; RSI sem escala; vol sem rótulo | Legenda + escala rotulada | `chart-legenda-1440.png` |
| R-15 | P2 | Terminal | Tag de preço com cor fixa | `--up`/`--down` do tema | `chart-tema-claro-1440.png` |
| R-16 | P2 | Terminal | Eixo de tempo inconsistente | Um formato por granularidade | em `chart-numerico` |
| R-17 | P2 | Terminal | "A" e "L" sem contexto | "Auto" e "Log" | em `chart-ohlc` |
| R-18 | P2 | Terminal | Nota de dev no rodapé | Remover do terminal | em `chart-sem-header` |
| R-19 | P2 | Site | Scrollbar nativa clara | Snippet de scrollbar | `chart-rolagem-1440.png` |
| R-20 | P2 | Terminal | 31 controles com 32 px | Alvo de 44 px via `::after` | em `chart-mobile-390` |
| BUG-06 | — | Repo | `terminal.css` e `terminal.ts` sem call site | Apagar ou portar | — |

---

## 5. Ordem de aplicação sugerida

**Lote 1 — correções de 1 linha, efeito imediato**
BUG-01 (chave sobrando) · R-19 (scrollbar) · R-18 (nota do rodapé) · R-17 (A/L) ·
R-13 (disclaimer).

**Lote 2 — tokens**
Aplicar o `:root` novo de `DESIGN_SYSTEM.md` §13.4 + bloco de tema claro §13.5. Depois
substituir as 27 hardcodes do `Motor.astro` (§13.2) e as 9 `rgba(41,98,255,…)`.

**Lote 3 — locale e legibilidade do dado**
BUG-04 (formatação) · R-10 (rótulos OHLC) · R-14 (legenda e escala) · R-16 (eixo de
tempo).

**Lote 4 — reestruturação da barra**
R-01 (agrupamento) · R-03 (trilho à esquerda) · R-05 (terminal sem header) · R-07
(ícones SVG) · R-09 (raios).

**Lote 5 — responsividade**
BUG-02 (overflow a 390 px) · BUG-03 (barra a 768 px) · R-20 (alvos de toque).

**Lote 6 — conteúdo e estados**
R-02 (identidade) · R-06 (microcopy) · R-08 (cartão) · R-11 (estados) · R-12 (stats).

---

## 6. O que este relatório **não** mediu

Limites explícitos, para que ninguém os trate como verificados:

- **Não** medi contraste renderizado por pixel nas capturas — os ratios vêm do cálculo
  WCAG sobre os valores de token, não de amostragem da imagem.
- **Não** medi performance de renderização do canvas, tempo de paint nem taxa de quadros.
- **Não** auditei o backtest, os indicadores nem a matemática — é revisão visual.
- **Não** medi a ausência de layout quebrado em zoom do navegador, em fonte ampliada
  pelo usuário ou em modo de alto contraste do SO.
- **Não** avaliei a marca do Chartix (o logo atual é genérico, mas a identidade de marca é
  decisão do dono, não defeito de interface).
- **Não** testei teclado como usuário de leitor de tela — as recomendações de ARIA vêm de
  especificação, não de auditoria com NVDA/VoiceOver.
- As medidas de responsividade foram tomadas no **servidor de desenvolvimento**
  (`127.0.0.1:4322`). O `dist/` pode divergir se o build não for refeito após as
  alterações; a verificação final deve rodar sobre `dist/`.

---

## 7. Como comprovar cada correção

Para cada item, a captura nova é o **artefato de aceite**. Critérios:

| Captura | Resolução | Como verificar |
|---|---|---|
| `home-v3-sec-padding.png` | 1440×900 | Padding de `.sec` = `clamp(56px, 7vw, 92px)` (92 px a 1440) |
| `chart-barra-agrupada-1440.png` | 1440×900 | 6 divisórias; 1 estilo de ativo |
| `home-identidade-1440.png` | 1440×900 | Nenhum gradiente; acento `#8B7CF6` |
| `chart-trilho-esquerda-1440.png` | 1440×900 | Trilho a x < 60; eixo Y sem sobreposição |
| `chart-numerico-1440.png` | 1440×900 | Toda vírgula decimal; ponto de milhar no eixo |
| `chart-sem-header-1440.png` | 1440×900 | Sem CTA de marketing; gráfico no topo |
| `chart-mobile-390.png` | 390×844 | `scrollWidth === clientWidth`; barra em 1 linha |
| `chart-tablet-768.png` | 768×1024 | Barra em 1 linha (≤ 44 px) |
| `chart-contraste-1440.png` | 1440×900 | Todo rótulo informativo ≥ 4,5:1 |
| `chart-tema-claro-1440.png` | 1440×900 | Nenhum hex do tema escuro no canvas |

Verificação programática obrigatória depois do patch:

```js
// em cada largura: 1440, 1280, 1024, 768, 390
const de = document.documentElement;
console.log('overflow:', de.scrollWidth - de.clientWidth);            // 0
console.log('barra sup:', document.querySelector('.motor-top').getBoundingClientRect().height); // <= 48
```

E o build tem de passar:

```
npm run build
```
---

## 8. PATCH CSS PRONTO

Substituições de tokens para as variáveis atuais do projeto. **O bloco canônico e
completo está em `DESIGN_SYSTEM.md` §13** — com a linha a linha atual → nova, as
substituições das hardcodes do `Motor.astro` (§13.2) e do `global.css` (§13.3).
Aqui está o resumo executável, na ordem de aplicação.

### 8.1 Substituições no `:root` de `src/styles/global.css`

| Variável atual | Valor atual | Valor novo |
|---|---|---|
| `--bg` | `#090b11` | `#0E0F12` |
| `--bg-panel` | `rgba(18, 22, 33, 0.75)` | `#16181D` |
| `--bg-elevated` | `rgba(30, 35, 51, 0.85)` | `#1E2128` |
| `--border` | `rgba(43, 51, 75, 0.5)` | `rgba(255, 255, 255, 0.09)` |
| `--border-strong` | `rgba(72, 84, 120, 0.7)` | `rgba(255, 255, 255, 0.16)` |
| `--text` | `#e2e8f0` | `#E9EAEC` |
| `--text-dim` | `#94a3b8` | `#8A8E96` |
| `--accent` | `#2962ff` | `#8B7CF6` |
| `--accent-soft` | `rgba(41, 98, 255, 0.16)` | `rgba(139, 124, 246, 0.16)` |
| `--accent-glow` | `rgba(41, 98, 255, 0.45)` | `rgba(139, 124, 246, 0.40)` |
| `--green` | `#10b981` | `#2FBF71` |
| `--red` | `#ef4444` | `#F0525F` |
| `--gold` | `#f5b942` | `#E9A23B` |
| `--radius` | `14px` | `12px` |
| `--radius-sm` | `9px` | `6px` |
| `--maxw` | `1180px` | `1180px` (inalterado) |
| `--font` | Plus Jakarta Sans | inalterado |
| `--mono` | JetBrains Mono | inalterado |

### 8.2 Patch aplicado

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

### 8.3 Substituições mecânicas no `<style>` de `Motor.astro`

| Hardcode | Token |
|---|---|
| `#0d111a` (8×) | `var(--bg-input)` |
| `#0f1420` (5×) | `var(--bg-elevated)` |
| `#131a28` (5×) | `var(--bg-input)` |
| `#64748b` (3×) | `var(--text-dim)` |
| `#ef4444` (3×) | `var(--down)` |
| `#cdd8f2` (5×) | `var(--text)` |
| `#7aa2ff` (2×) | `var(--accent-text)` |
| `#10b981` (2×) | `var(--up)` |
| `#cbd5e1` / `#e2e8f0` / `#94a3b8` | `var(--text-secondary)` / `var(--text)` / `var(--text-dim)` |
| `#090b11` (`.pane`) | `var(--bg-chart)` |
| `rgba(13,17,26,.6)` (2×) | `var(--bg-input)` |
| `rgba(18,22,33,.9)` / `rgba(18,22,33,.75)` (3×) | `var(--bg-panel)` |
| `rgba(41,98,255,0.45)` (2×) | `var(--border-accent)` |
| `rgba(41,98,255,.08)` / `.12` | `var(--bg-active)` |
| `rgba(41,98,255,.5)` / `.6` / `.65` (3×) | `var(--border-accent)` |
| `rgba(255,255,255,0.06)` | `var(--bg-hover)` |
| `#10203a`, `#13305a`, `#1b3f74`, `#15355f`, `#0f2a4d`, `#0e2444` (7×) | `var(--bg-panel)` / `var(--bg-input)` / `var(--border-subtle)` |
| `#e8eefc`, `#eef3ff` | `var(--text)` |
| `#9db4d8` | `var(--text-dim)` |
| `#ff8080`, `#6ee7a8` | `var(--down)` / `var(--up)` |
| `#16a34a`, `#dc2626`, `#3b5b86` | `var(--up-fill)`, `var(--down-fill)`, `var(--flat)` |

### 8.4 Substituições no `global.css` fora do `:root`

| Hardcode | Token / ação |
|---|---|
| `#6f9bff` (`:focus-visible`) | `var(--focus-ring)` |
| `#cdd8f2` (`.callout`) | `var(--text)` |
| `#7ea2ff` (ícone de card) | `var(--accent-text)` |
| `#9db4e8` (`.tag`) | `var(--accent-text)` |
| `#b9c6e6`, `#c3d0f0` (código inline) | `var(--text-secondary)` |
| `#6b7a96` (`.disclaimer`) | `var(--text-dim)` |
| `linear-gradient(92deg, #6f9bff, #2962ff 55%, #10b981)` (H1) | **Remover** (R-02) |
| `body::before` com os 2 gradientes radiais | **Remover** (R-02) |
| `}` na linha 356 | **Remover** (BUG-01) |

### 8.5 Regras de aplicação

1. O bloco de tema claro vem **depois** do `:root`.
2. Ativação: `<html data-theme="light">`; preferência em
   `localStorage["chartix:tema"]` (`"dark"` | `"light"`). Sem `prefers-color-scheme`
   automático.
3. As hardcodes (§8.3, §8.4) são o passo 2 — mecânicas, uma por vez.
4. Depois de aplicar: `npm run build` e a verificação programática da §7.
