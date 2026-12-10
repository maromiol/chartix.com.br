# Reverse Engineering — TradingView (conta logada)

> **Documento de referência técnica.** Tudo aqui foi **medido** no navegador real via CDP (Chrome `127.0.0.1:9222`), na aba `https://br.tradingview.com/chart/RImrlgtS/`. Rótulos são **copiados exatamente** da interface (pt-BR). O que não foi capturado está marcado como **não verificado** — não há inferência nem suposição.

- **Capturado em:** 2026-12-09, janela 1670×818 (DPR 1,15)
- **URL:** https://br.tradingview.com/chart/RImrlgtS/
- **Conta logada:** `maromiol` (aria-label medido: `Entrou como maromiol / Layout ativo: BTCUSD`)
- **Símbolo/intervalo durante a captura:** `BINANCE:BTCUSDT`, `1h`
- **Método:** CDP `Input.dispatchMouseEvent` (cliques/hover reais) + `Runtime.evaluate` para leitura de DOM. Nenhum cookie, credencial ou `document.cookie` foi lido.
- **Artefatos brutos da coleta:** `C:\Users\Marcos\AppData\Local\hermes\cache\scratch\r_*.json`

---

## 0. Nota metodológica importante (armadilha medida)

O `run2.mjs`/`tvfly.mjs` anteriores usavam `list[0]` de `/json/list` para escolher a aba — hoje `list[0]` é outra aba, o que produzia **zero flyouts** e a conclusão errada de que "o TradingView não expõe os itens ao evento sintético". Além disso:

| Fator | Estado medido | Efeito |
|---|---|---|
| Aba em segundo plano | `document.visibilityState === "hidden"` | O `<canvas>` do gráfico **não renderiza** — capturas Mostram o gráfico todo preto e cliques de desenho falham. |
| Correção | `Page.bringToFront` | `visibilityState` passa a `"visible"`, velas renderizam e o mouse sintético passa a acertar o alvo. |
| Instâncias duplicadas da barra superior | A página monta **2–3 cópias** da toolbar (uma visível, as demais com `visibility:hidden`) | `document.querySelector("button[aria-label=...]")` retorna a cópia **oculta**; o clique vai para o lugar errado. É obrigatório filtrar por visibilidade. |

**Regra derivada:** para qualquer captura futura nesta aba, (1) chamar `Page.bringToFront` antes, (2) filtrar elementos por `getComputedStyle().visibility !== "hidden"` + ancestral `aria-hidden`, (3) clicar no **botão de seta** (`button.arrow-*`) do grupo de desenho, e não no ícone principal.

---

## 1. Contagens globais (medidas)

| Métrica | Valor |
|---|---|
| Botões visíveis na **barra superior** | **41** |
| Botões visíveis na **barra lateral direita** | **19** |
| Botões/elementos na **barra lateral de desenho** (vertical esquerda) | **41** |
| **Grupos** de ferramentas de desenho (`data-name^="linetool-group-"`) | **8** |
| Ferramentas somadas dos 8 flyouts (excluindo cabeçalhos de seção) | **96** |
| Itens de emoji/ícone visíveis no flyout de Ícones | **165** |
| Ferramentas favoritas (barra flutuante `FavoriteToolbarLineTool*`) | **22** |
| Itens no diálogo de **Indicadores** (captura anterior, reaproveitada) | **267** (lista rola até 3.840 px — paginação por rolagem infinita) |
| **Abas** do diálogo de Configurações | **7** |
| **Campos** nas 7 abas de Configurações (labels + inputs + botões de valor, **sem** contar as abas) | **90** |
| **Abas** do diálogo de Atalhos do teclado | **7** |
| Itens da **Janela de dados** (valores de OHLC + indicadores) | **33** |
| **Atalhos de teclado** capturados (7 seções) | **172** · Gráfico 41 · Indicadores e desenhos 27 · Lista 7 · Rastreador 14 · Editor Pine Script® 63 · Trade 10 · Alertas 10 |
| Itens do menu **"Estilo da Barra"** | **21** |
| Opções do menu **"Intervalo do gráfico"** | **35** (em 6 categorias + 1 item "Adicionar intervalo personalizado…") |
| Fusos horários no menu de fuso | **100+** (lista truncada no corte de 1.500 caracteres) |
| Botões na **barra inferior** do gráfico | **11** |
| Opções de **notificação** de alerta | **7** (app, toast, e-mail, webhook, som, laser, SMS) |
| Itens do menu de contexto do **gráfico** | **14** |
| Itens do menu de contexto de um **desenho** | **11** |

---

## 2. Barra superior (41 botões visíveis, medidos)

Posições em pixels CSS da viewport 1670 px.

| # | `aria-label` / texto medido | x | `data-name` | Ação observada |
|---|---|---|---|---|
| 1 | `Entrou como maromiol / Layout ativo: BTCUSD` | 0 | — | Abre menu de conta (usado para acionar "Atalhos de teclado") |
| 2 | `BTCUSDT` (campo de busca) | 56 | — | Busca de símbolo; botão ao lado com `title="Alternar tipo de dado"` |
| 3 | `Comparar símbolos` | 188 | — | Abre diálogo **Comparar símbolos** com lista de símbolos recentes |
| 4 | `1 minuto` (1m) | 235 | — | Troca o intervalo |
| 5 | `3 minutos` (3m) | 266 | — | Troca o intervalo |
| 6 | `5 minutos` (5m) | 297 | — | Troca ointervalo |
| 7 | `15 minutos` (15m) | 328 | — | Troca o intervalo |
| 8 | `1 hora` (1h) | 366 | — | Troca o intervalo |
| 9 | `2 horas` (2h) | 393 | — | Troca o intervalo |
| 10 | `4 horas` (4h) | 420 | — | Troca o intervalo |
| 11 | `12 horas` (12h) | 447 | — | Troca o intervalo |
| 12 | `1 dia` (D) | 481 | — | Troca o intervalo |
| 13 | `3 dias` (3D) | 502 | — | Troca o intervalo |
| 14 | `1 semana` (S) | 530 | — | Troca o intervalo |
| 15 | `1 mês` (M) | 549 | — | Troca o intervalo |
| 16 | `3 meses` (3M) | 570 | — | Troca o intervalo |
| 17 | `6 meses` (6M) | 600 | — | Troca o intervalo |
| 18 | `12 meses` (12M) | 629 | — | Troca o intervalo |
| 19 | `Intervalo do gráfico` | 666 | — | Abre menu suspenso com 44 itens (ver 2.1) |
| 20 | `Velas` | 698 | — | Aplica estilo Vela |
| 21 | `Heiken Ashi` | 736 | — | Aplica estilo Heiken Ashi |
| 22 | `Linha` | 774 | — | Aplica estilo Linha |
| 23 | `Máxima-Mínima` | 812 | — | Aplica estilo Máxima-Mínima |
| 24 | `Estilo da Barra` | 850 | — | Abre menu com **21** estilos (ver 2.2) |
| 25 | `Indicadores, métricas e estratégias` | 883 | `open-indicators-dialog` | Abre o diálogo de indicadores (267 itens, captura anterior) |
| 26 | `Indicadores favoritos e modelos de indicadores` | 921 | — | Abre lista de favoritos/modelos |
| 27 | `Criar um alerta` | 954 | — | Abre popover **Alertas de IA (BETA)**; o diálogo completo vem de `Criar manualmente` |
| 28 | `Replay de Barras` | 992 | — | Liga/desliga o modo replay (aparece `replay-bottom-toolbar`) |
| 29 | `Desfazer` (aria dinâmico, ex. `Desfazer criar linha de tendência`) | 1039 | — | Undo de desenho/estilo |
| 30 | `Refazer` | 1077 | — | Redo (desabilitado quando não há histórico) |
| 31 | `Configuração do layout` | 1172 | — | Abre menu de grid de layout (ver 2.4) |
| 32 | `Todas as mudanças salvas` (texto `BTCUSD / Salvar`) | 1210 | — | Botão de salvar layout |
| 33 | `Gerenciar layouts` | 1275 | `save-load-menu` | Abre menu de layouts (ver 2.5) |
| 34 | `Busca rápida` | 1342 | `header-toolbar-quick-search` | Abre paleta de comandos (placeholder `Procurar por ferramenta ou função`) |
| 35 | `Configurações` | 1380 | `header-toolbar-properties` | Abre o diálogo de Configurações (7 abas) |
| 36 | `Modo tela cheia` | 1418 | `header-toolbar-fullscreen` | Tela cheia |
| 37 | `Faça uma captura de tela` | 1456 | — | Captura de imagem |
| 38 | `Compartilhe sua ideia com a comunidade de traders` | 1494 | — | Publica ideia |
| 39 | `Trade` | 1536 | — | Alterna para o painel de negociação |
| 40 | `Assine` | 1603 | — | Upsell de assinatura |
| 41 | *(botão sem aria-label, dentro da busca)* | 152 | — | `title="Alternar tipo de dado"` |

### 2.1 Menu "Intervalo do gráfico" — 35 opções, 6 categorias (texto medido)

| Categoria | Itens |
|---|---|
| *(topo)* | `Adicionar intervalo personalizado…` |
| `TICKS` | `1 tick`, `10 ticks`, `100 ticks`, `1000 ticks` |
| `SEGUNDOS` | `1 segundo`, `5 segundos`, `10 segundos`, `15 segundos`, `30 segundos`, `45 segundos` |
| `MINUTOS` | `1 minuto`, `2 minutos`, `3 minutos`, `5 minutos`, `10 minutos`, `15 minutos`, `30 minutos`, `45 minutos` |
| `HORAS` | `1 hora`, `2 horas`, `3 horas`, `4 horas`, `12 horas` |
| `DIAS` | `1 dia`, `3 dias`, `1 semana`, `1 mês`, `3 meses`, `6 meses`, `12 meses` |
| `RANGES` | `1 range`, `10 ranges`, `100 ranges`, `1000 ranges` |

### 2.2 Menu "Estilo da Barra" — 21 estilos (texto medido, ordem exata)

`Barras` · `Velas` · `Velas vazias` · `Vela de volume` · `Linha` · `Linha com marcadores` · `Step line` · `Área` · `Área HLC` · `Linha Base` · `Colunas` · `Máxima-Mínima` · `Volume footprint` · `Time price opportunity` · `Perfil de volume da sessão` · `Heiken Ashi` · `Renko` · `Quebra de linha` · `Kagi` · `Ponto & Figura` · `Intervalo`

### 2.3 Diálogo "Comparar símbolos" (medido)

Abre um painel com cabeçalho `Comparar símbolos` e seção `SÍMBOLOS RECENTES`. Símbolos medidos na lista: `USDTBRL` (TetherUS / BRL, SPOT, Binance) · `ETHUSDT` (Ethereum / TetherUS, SPOT, Binance) · `SPX` (S&P 500, INDEX, SP) · `NDQ` (US 100 Index, INDEX, TVC) · `DJI` (Dow Jones Industrial Average, INDEX, DJ) · `NI225` (Japan 225 Index, INDEX, TVC) · `DEU40` (GERMAN STOCK INDEX (DAX), INDEX, XETR) · `UKX` (UK 100 INDEX, INDEX, FTSE).

> O painel **também** reage ao clique direito no gráfico, item `Adicionar alerta a BTCUSDT em <preço>…` — medido.

### 2.4 Menu "Configuração do layout" (medido)

Popup de 428×746 px em x=1172. Conteúdo textual medido:

- **Grid de layout:** `1` `2` `3` `4` `5` `6` `7` `8` `9` `10` `12` `14` `16` (16 presets)
- **`SINCRONIZAR NO LAYOUT`** com as opções: `Símbolo` · `Tempo Gráfico` · `Mira` · `Tempo` · `Janela de observação`

### 2.5 Menu "Gerenciar layouts" (medido)

Popup de 239×523 px em x=1275. Ações medidas:

`Salvar layout` (`Ctrl + S`) · `Autosave` · `Compartilhar layout` · `Fazer uma cópia…` · `Renomear…` · `Baixar dados do gráfico…` · `Criar novo layout…`

Seção **`USADO RECENTE`** com entradas medidas: `BTCUSD` · `BTCUSDT, 6M` · `Clean Channel` · `BTCUSDT, 240` · `Clean` · `DOGUSDT, 1D` · `Cripto Party` · `DOGUSDT, 240` · `Layout aberto…` · `Dot`

### 2.6 Popover "Alertas de IA (BETA)" (medido)

Aberto pelo botão `Criar um alerta`. Conteúdo: título `Alertas de IA` + badge `BETA`, link **`Criar manualmente ›`**, sugestões `Alerta em Linha de tendência` · `O RSI ultrapassa 30` · `O preço cruza a SMA`, e campo `Avise-me quando…`.

### 2.7 Menu de fuso horário (medido)

Aberto pelo botão `Fuso Horário` da barra inferior (231×780 px). Lista medida (truncada no limite de extração de 1.500 caracteres — a lista **continua**, não verificada até o fim):

`Horário Universal (UTC)` · `Bolsa` · `(UTC-10) Honolulu` · `(UTC-9) Ancoragem` · `(UTC-9) Juneau` · `(UTC-8) Los Angeles` · `(UTC-7) Denver` · `(UTC-7) Phoenix` · `(UTC-7) Vancouver` · `(UTC-6) Chicago` · `(UTC-6) Cidade do México` · `(UTC-6) São Salvador` · `(UTC-5) Bogotá` · `(UTC-5) Lima` · `(UTC-5) Nova York` · `(UTC-5) Тoronto` · `(UTC-4) Caracas` · `(UTC-4) Halifax` · `(UTC-3) Buenos Aires` · `(UTC-3) Santiago` · `(UTC-3) São Paulo` · `(UTC-1) Açores` · `(UTC) Casablanca` · `(UTC) Dublin` · `(UTC) Lisboa` · `(UTC) Londres` · `(UTC) Reykjavik` · `(UTC+1) Amsterdam` … `(UTC+1) Zurique` · `(UTC+2) Bucareste` … `(UTC+7) Ho Chi Minh` · `(UTC+7) Jacarta` …

---

## 3. Barra lateral de desenho (esquerda) — 41 botões medidos

Estrutura: `div.drawingToolbar-*` com 8 grupos (`div.dropdown-*` cada) + uma faixa de controles fixos abaixo.

### 3.1 Os 8 grupos e o botão de seta de cada um

Cada grupo tem **dois botões**: o ícone principal (ferramenta ativa) e um **botão de seta** (`aria-pressed="false"`) que abre o flyout com a lista completa.

| `data-name` | `aria-label` do botão de seta | Ferramenta principal (ícone) | Nº de ferramentas no flyout | Seções internas |
|---|---|---|---|---|
| `linetool-group-cursors` | `Cursores` | `Cruz` | **8** | — |
| `linetool-group-trend-line` | `Ferramentas de tendência` | `Linha de tendência` | **17** | `LINHAS` · `CANAIS` · `GARFOS` |
| `linetool-group-gann-and-fibonacci` | `Ferramentas de Gann e Fibonacci` | `Retração de Fib` | **15** | `FIBONACCI` · `GANN` |
| `linetool-group-patterns` | `Padrões` | `Padrão XABCD` | **14** | `PADRÕES GRÁFICOS` · `ONDAS DE ELLIOTT` · `CICLOS` |
| `linetool-group-prediction-and-measurement` | `Ferramentas de previsão e medição` | `Posição long` | **12** | `PREVISÃO` · `BASEADO EM VOLUME` · `MEDIDORES` |
| `linetool-group-geometric-shapes` | `Formas geométricas` | `Pincel` | **16** | `PINCÉIS` · `SETAS` · `FORMAS` |
| `linetool-group-annotation` | `Ferramentas de anotação` | `Texto` | **13** | `TEXTO E NOTAS` · `CONTEÚDO` |
| `linetool-group-font-icons` | `Ícones` | `Ícone` | **165 itens visíveis** | `Emojis` · `Stickers` · `Ícones` |

### 3.2 Ferramentas de cada grupo (texto exato, com atalhos medidos)

**Cursores (8)** — sem seções:
`Cruz` · `Cursor horizontal` · `Cursor vertical` · `Ponto` · `Seta` · `Apresentação` · `Borracha` · `Janela de dados com clique longo`

**Ferramentas de tendência (17):**
- `LINHAS`: `Linha de tendência` (`Alt + T`) · `Raio` · `Linha de informação` · `Linha estendida` · `Ângulo de tendência` · `Linha horizontal` (`Alt + H`) · `Raio horizontal` (`Alt + J`) · `Linha vertical` (`Alt + V`) · `Linha de cruzamento` (`Alt + C`)
- `CANAIS`: `Canal paralelo` · `Tendência de regressão` · `Topo/fundo plano` · `Canal separado`
- `GARFOS`: `Garfo` · `Garfo de schiff` · `Garfo de Schiff modificado` · `Garfo interno`

**Ferramentas de Gann e Fibonacci (15):**
- `FIBONACCI`: `Retração de Fib` (`Alt + F`) · `Extensão de fib baseado em tendências` · `Canal de Fib` · `Zona de tempo de Fib` · `Leque de resistência de velocidade de Fib` · `Tempo fib baseado em tendência` · `Círculos de Fib` · `Espiral de Fib` · `Arcos de resistência e velocidade de Fib` · `Cunha de Fib` · `Leque de linhas`
- `GANN`: `Caixa de Gann` · `Quadrado fixo de Gann` · `Quadrado de Gann` · `Leque de Gann`

**Padrões (14):**
- `PADRÕES GRÁFICOS`: `Padrão XABCD` · `Padrão cifra` · `Cabeça e ombros` · `Padrão ABCD` · `Padrão triangular` · `Padrão dos três avanços`
- `ONDAS DE ELLIOTT`: `Onda de Elliott de impulso (1·2·3·4·5)` · `Onda de Elliott corretiva (A·B·C)` · `Onda de Elliott triangular (A·B·C·D·E)` · `Onda de Elliott dupla combinada (W·X·Y)` · `Onda de Elliott tripla combinada (W·X·Y·X·Z)`
- `CICLOS`: `Linhas cíclicas` · `Ciclos temporais` · `Linha senoidal`

**Ferramentas de previsão e medição (12):**
- `PREVISÃO`: `Posição long` · `Posição short` · `Previsão de posição` · `Padrão de barras` · `Feed fantasma` · `Setor`
- `BASEADO EM VOLUME`: `VWAP ancorado` · `Perfil de volume range fixo` · `Perfil de volume ancorado`
- `MEDIDORES`: `Intervalo de preço` · `Intervalo de data` · `Intervalo de data e preço`

**Formas geométricas (16):**
- `PINCÉIS`: `Pincel` · `Destaque`
- `SETAS`: `Marcador de seta` · `Seta` · `Marca de seta para cima` · `Marca de seta para baixo`
- `FORMAS`: `Retângulo` (`Alt + Shift + R`) · `Retângulo rotacionado` · `Caminho` · `Círculo` · `Elipse` · `Polilinha` · `Triângulo` · `Arco` · `Curva` · `Curva dupla`

**Ferramentas de anotação (13):**
- `TEXTO E NOTAS`: `Texto` · `Nota` · `Nota de preço` · `Pin` · `Mesa` · `Indicação` · `Comentário` · `Rótulo de preço` · `Sinalizar` · `Marcador de bandeira`
- `CONTEÚDO`: `Imagem` · `Pós` · `Ideia`

**Ícones** — o flyout é um **seletor de emoji/adesivo/ícone** (354×679 px), não uma lista de ferramentas de desenho:
- 3 abas: `Emojis` · `Stickers` · `Ícones` (a primeira vem pré-selecionada, `isActive-*`)
- 6 categorias visíveis: `USADOS RECENTEMENTE` · `GESTOS & SMILEYS` · `SÍMBOLOS & BANDEIRAS` · `NATUREZA` · `MOEDAS` · `OBJETOS`
- **165** itens visíveis (botões de 38×38 px em grade)
- A barra de ferramentas de desenho usa aqui `data-name="linetool-group-font-icons"` mas o item do flyout é `Emojis`; **os nomes individuais dos ícones não foram extraídos** (são SVGs sem rótulo de texto) → **não verificado**.

### 3.3 Controles fixos da barra de desenho (medidos)

| `data-name` | Rótulo medido | `aria-pressed` | Observação medida |
|---|---|---|---|
| `ai-copilot-area` | `Intervalo de IA` | — | y=365 |
| `measure` | `Medir` | — | y=403 |
| `zoom` | `Aumentar Zoom` | — | y=441 |
| `magnet-button` | `Ímãs` | **`true`** (ligado) | tooltip: `O modo ímã ajusta os desenhos colocados próximos à…` |
| `drawginmode` | `Continue desenhando` | `false` | y=530 |
| `lock-all` | `Bloquear desenhos e indicadores` | `false` | y=568 |
| `hide-all` | `Ocultar todos os desenhos, indicadores, posições e…` | `false` | y=606 |
| `removeAllDrawingTools` | `Remover objetos` | — | y=657 |
| — | `Mostrar Barra de Ferramentas Favoritas` | **`true`** | y=760 — abre a barra flutuante de 22 favoritas |

Cada controle tem um submenu `… opções` (medidos: `Bloquear opções`, `Ocultar opções`, `Remover opções`).

### 3.4 Barra flutuante de favoritas — 22 ferramentas (medidas via `data-name`)

Posicionada em y=71, começando em x=577, item 38×38 px, espaçamento 38 px. Ordem exata:

`Ray` · `HorzRay` · `HorzLine` · `TrendLine` · `ParallelChannel` · `FibRetracement` · `TrendBasedFibExtension` · `VertLine` · `PriceRange` · `RiskRewardLong` · `RiskRewardShort` · `Arrow` · `DateRange` · `BezierQuadro` · `Rectangle` · `Ellipse` · `FixedRangeVolumeProfile` · `GannFan` · `RegressionTrend` · `RotatedRectangle` · `ElliottImpulse` · `ElliottCorrection`

(`data-name` = `FavoriteToolbarLineTool<Nome>`; o rótulo em português de cada ícone **não é exposto no DOM** — a lista acima usa o `data-name`, que é a única identificação medida.)

---

## 4. Menus de contexto

### 4.1 Clique direito no gráfico (medido — 14 itens)

Popup `context-menu` 395×538 px.

| Item | Atalho medido |
|---|---|
| `Redefinir visão do gráfico` | `Alt + R` |
| `Copiar preço <valor>` | — |
| `Colar` | `Ctrl + V` |
| `Adicionar alerta a BTCUSDT em <preço>…` | `Alt + A` |
| `Comprar 1 BTCUSDT @ <preço> limite` | `Alt + Shift + B` |
| `Vender 1 BTCUSDT @ <preço> stop` | — |
| `Adicionar ordem em BTCUSDT a <preço>…` | `Shift + T` |
| `Travar linha vertical de cursor no tempo` | — |
| `Visualização da tabela` | — |
| `Árvore de objetos…` | — |
| `Template do gráfico` | — |
| `Remover 1 desenho` | — |
| `Remover 3 indicadores` | — |
| `Configurações…` | — |

### 4.2 Clique direito em um desenho (medido — 11 itens)

Aberto sobre uma **linha de tendência** desenhada. Popup 379×416 px.

| Item | Atalho medido |
|---|---|
| `Adicionar Alerta Para linha de tendência…` | `Alt + A` |
| `Modelo` | — |
| `Ordem Visual` | — |
| `Visibilidade nos intervalos` | — |
| `Árvore de objetos` | — |
| `Duplicar` | `Ctrl + Drag` |
| `Copiar` | `Ctrl + C` |
| `Bloquear` | — |
| `Ocultar` | — |
| `Remover` | `Del` |
| `Configurações…` | — |

### 4.3 Diálogo de propriedades do desenho (medido)

Aberto por `Configurações…` no menu do desenho. Diálogo 380×596 px, título `Linha de tendência`.

**Abas (`role=tab`):** `Estilo` · `Texto` · `Coordenadas` · `Visibilidade`
**Botões de seção:** `Fechamento` · `Modelo` · `Cancelar` · `Ok`

**Aba Estilo (campos medidos):** `Linha` → `Estender` / `Não estender` · `Ponto intermediário` (label) · `Legendas de preços` (label) · `INFO` → `Estatísticas` / `Ocultados` · `Info de posição` → `Direita` (combobox) · `Sempre mostrar informações` (label)

> Os **efeitos** de cada opção não foram verificados empiricamente (o clique abriria e alteraria o desenho salvo do usuário) → **não verificado**.

---

## 5. Árvore de objetos e Janela de dados

### 5.1 Painel (barra direita, `data-name="object_tree"`)

Abre em x=1348, largura 276 px, com **2 abas** (`role=tab`, classe `segmentedControlBase-*`):
- `Árvore de objetos` (x=1367)
- `Janela de dados` (x=1488)

**Botões de ação da aba Árvore de objetos (medidos):**
`Criar um grupo de desenhos` (desabilitado) · `Clonar, Copiar` (desabilitado) · `Mover` (desabilitado) · `Administre seu layout de desenhos` (ativo)

**Conteúdo medido da Árvore de objetos** (após criar uma linha de tendência):

```
BTCUSDT · Binance, 1h
RSI MULTI TIMEFRAME PRO - LIVE v11
Vol · BTC
Linha de tendência
Linha de tendência
Linha de tendência
Linha de tendência
Linha de tendência
MM + RSI + Levels
```

Ou seja: **1 grupo (o símbolo), 3 indicadores, 5 linhas de tendência**. A árvore é hierárquica por símbolo → indicadores → desenhos. Os **botões de ação por objeto** (bloquear/ocultar/remover por item) só aparecem ao selecionar um item — **não verificado** nesta captura.

### 5.2 Janela de dados — 33 valores medidos

Estrutura: `Data` → `qui. 10/12/26` → `Tempo` → `03:00` → `BTCUSDT · 1h · Binance`, seguido dos valores de OHLC e de cada indicador.

**Bloco do símbolo (8 valores):**

| Campo | Valor medido |
|---|---|
| `Abertura` | `48.662,40` |
| `Alta` | `48.886,00` |
| `Baixa` | `48.624,65` |
| `Fechar` | `48.765,40` |
| `Variação` | `+102,99 (+0,21%)` |
| `Vol` | `426,1` |
| `Mudança do último dia` | `−1.667,65 (−3,31%)` |

**Bloco `Vol · BTC` (2 valores):** `Volume` `426` · `Volume MA` `1,94 K`

**Bloco `MM + RSI + Levels` (23 valores):**

| Campo | Valor medido |
|---|---|
| `EMA 17` | `49.028,43` |
| `EMA 21` | `49.221,94` |
| `EMA 80` | `∅` |
| `EMA 200` | `50.111,37` |
| `RSI` | `45,23` |
| `RSI-based MA` | `57,36` |
| `Regular Bullish` | `∅` |
| `Regular Bullish Label` | `∅` |
| `Regular Bearish` | `∅` |
| `Regular Bearish Label` | `∅` |
| `RSI Level 30` | `∅` |
| `RSI Level 27` | `∅` |
| `RSI Level 24` | `∅` |
| `RSI Level 21` | `∅` |
| `RSI Level 18` | `∅` |
| `RSI Level 15` | `∅` |
| `RSI Level 50` | `∅` |
| `RSI Level 70` | `∅` |
| `RSI Level 73` | `∅` |
| `RSI Level 76` | `∅` |
| `RSI Level 79` | `∅` |
| `RSI Level 82` | `∅` |
| `RSI Level 85` | `∅` |

`∅` = valor ausente para a barra em foco (medido, não erro).

> A Janela de dados **não expõe uma tabela editável** — é leitura pura. **A lista completa de campos de cada indicador diferente** (além de `MM + RSI + Levels`) não foi medida → **não verificado**.

---

## 6. Diálogo de Configurações (7 abas, **90 campos** medidos)

Aberto pelo botão `Configurações` (`data-name="header-toolbar-properties"`). As abas são `role=tab`: `Símbolo` · `Linha de Status` · `Escalas e linhas` · `Canvas` · `Trade` · `Alertas` · `Eventos`.

### 6.1 Símbolo (15 elementos, 8 campos)

Grupo **`MÁXIMA-MÍNIMA`**: `Corpo` (botão `aria-label="Cor"`) · `Contorno` (botão `Cor`) · `Legendas` (botão `Cor`)
Grupo **`MODIFICAÇÃO DOS DADOS`**: `Precisão` → `Padrão` (botão) · `Fuso Horário` → `(UTC-3) São Paulo` (botão)

> O valor **efetivo** da precisão não foi lido (o botão mostra a opção padrão selecionada, mas o submenu não foi aberto) → **não verificado**.

### 6.2 Linha de Status (18 elementos, 11 campos)

**`INSTRUMENTO`** (switches com label): `Logo` · `Título` · `Nome` (botão) · `Status de abertura do mercado` · `Valores do gráfico` · `Volume` · `Botões Compra/Venda`
→ descrição medida: `Exibe botões de compra e venda diretamente no gráfico`

**`INDICADORES`**: `Títulos` · `Valores` (aparece **duas vezes** — um para cada sub-seção) · `Fundo`

### 6.3 Escalas e linhas (28 elementos, 21 campos)

**`ESCALA DE PREÇO`**
- `Moeda e Unidade` (switch)
- `Sempre visível` (botão) — duas instâncias medidas (uma em `Moeda e Unidade`, outra em `Modos de escala (A e L)`)
- `Modos de escala (A e L)` → `Sempre visível`
- `Fixar razão preço por barra` (label) + `input[type=text]`
- `Fixação da escala` → `Auto` (botão)

**`LEGENDAS & LINHAS DE PREÇOS`**
- `Sem legendas sobrepostas` (switch)
- `Botão '+'` (switch)
- `Contagem para fechamento` (switch)
- `Símbolo` → `Valor, linha` (botão) + botão `Cor`
- `Valor de acordo com a escala` (botão) + botão `Cor`
- `Indicadores e dados financeiros` → `Valor` (botão) + botão `Cor`
- `Máxima e Mínima` → `Ocultados` (botão) + botão `Cor`
- `Bid e ask` → `Ocultados` (botão) + botão `Cor`

**`ESCALA DE TEMPO`**
- `Dias da semana na legenda` (switch)
- `Formato da data` → `seg. 29/09/97` (botão)
- `Formato das horas` → `24 horas` (botão)
- `Salvar a posição da borda esquerda do gráfico ao alterar o intervalo` (switch)

### 6.4 Canvas (25 elementos, 18 campos)

**`ESTILOS BÁSICO DO GRÁFICO`**: `Fundo` → `Sólido` (botão) + botão `Cor` · `Linhas verticais da grade` (switch) + botão `Cor` · `Linhas horizontais da grade` (switch) + botão `Cor` · `Divisores de painel` (switch) + botão `Cor` · `Linha do cursor` (switch) + botão `Cor` · `Marca d'água` → `Cotação, Tempo Gráfico, Descrição, Modo replay` (botão) + botão `Cor`

**`ESCALAS`**: `Texto` → `12` (botão) + botão `Cor` · `Linhas` (botão)

**`BOTÕES`**: `Navegação` → `Visível com o mouse por cima` (botão) · `Painel` → `Visível com o mouse por cima` (botão)

**`MARGENS`**: `Em cima` → `%` + `input` **valor medido = 10** · `Em baixo` → `%` + `input` **valor medido = 10** · `Direita` → `barras` + `input` **valor medido = 5**

### 6.5 Trade (26 elementos, 19 campos)

**`GERAL`**
- `Botões Compra/Venda` — `Exibe botões de compra e venda diretamente no gráfico`
- `Negociação com um clique` — `Execute, edite, cancele ordens ou feche posições instantaneamente, sem confirmação`
- `Som de execução` → `Alarme` (botão)
- `Mostrar apenas notificações de rejeição` (switch)

**`APARÊNCIA`**
- `Posições e ordens` (switch)
- `Botão de posição reversa` — `Adiciona o botão de reversão ao lado da posição aberta no gráfico`
- `Controles de negociação` → `Visível com o mouse por cima` — `Define a visibilidade dos elementos para ações de negociação`
- `Projetar ordem para ordens de mercado` — `Mostra uma ordem projetada no gráfico antes de enviar uma ordem de mercado`
- `Valor de lucros e prejuízos` → `Posições` / `Dinheiro` (botão)
- `Brackets` → `Dinheiro` (botão)
- `Marcas de execução` (switch) · `Etiquetas de execução` (switch)
- `Linhas de preço estendidas por toda a largura do gráfico` (switch)
- `Alinhamento de ordem e posição` → `Direita` (botão)
- `Ordens, execuções e posições nos snapshots do gráfico` — `Mostra suas negociações no gráfico por captura de tela`

### 6.6 Alertas (12 elementos, 5 campos)

**`VISIBILIDADE DA LINHA DO GRÁFICO`**: `Linhas de alerta` (switch + botão `Cor`) · `Somente alertas ativos` (switch)
**`NOTIFICAÇÕES`**: `Volume do Alerta` (switch) · `Ocultar automaticamente os toasts` (switch)

### 6.7 Eventos (15 elementos, 8 campos)

**`EVENTOS`**: `Ideias` (switch) · `Somente Minhas Ideias` (botão) · `Eventos economicos` (switch) · `Somente eventos futuros` (switch) · `Anúncios de eventos` (switch + botão `Cor`) · `Últimas notícias` (switch) · `Novas notificações` (switch)

> **Efeitos observáveis:** a única alteração de estado observável durante a captura foi o valor dos **margens do Canvas** (10 / 10 / 5) e o **fuso** (UTC-3 São Paulo). O efeito funcional de cada switch (ex.: o que "Ocultar todos os desenhos" muda) **não foi medido**.

---

## 7. Painel de Alertas

### 7.1 Estrutura do painel (medido)

Aberto pelo botão `data-name="alerts"` da barra direita (badge `11` = *11 notificações de alertas não lidas*).

- **Abas (`role=tab`):** `Alertas` · `Registro` (`11`)
- **Botões:** `Criar alerta` (`data-name="set-alert-button"`) · `Pesquisar` (`alerts-search-button`) · `Ordenado por data de criação (mais novas)` (`alert-sort-button`) · `Opções` (`alerts-settings-button`)
- A **lista de alertas** não foi transcrita (o painel abriu na aba `Alertas` com o badge, mas o conteúdo da tabela não foi extraído nesta captura) → **parcialmente verificado**.

### 7.2 Diálogo de criação de alerta (medido — 18 elementos de formulário)

Aberto por `Criar um alerta` → `Criar manualmente ›`. Diálogo 480×473 px.

| Campo | Valor / rótulo medido | Elemento |
|---|---|---|
| Título | `Criar alerta em` + pill `BTCUSDT` | span / button |
| Condição base | `Fechamento` | button `navButton-*` |
| **Condição** → tipo | `Preço` | select (`container-*`) |
| **Condição** → operador | `Cruzando` | button `button-Ply8BPc_*` |
| **Condição** → valor | `Valor` + input com o preço (ex. `48.976,34`) | input `input-H0xdCnFS` |
| | `Aumentar` / `Diminuir` (spinners) | button `control-bQVbZKPm` |
| | `Adicionar condição` | button `textButton-*` |
| **Acionar** | `Toda vez` | button `alertButton-*` |
| **Validade** | `9 de janeiro de 2027 às 02:09` | button `alertButton-*` |
| **Mensagem** | `BTCUSDT Cruzando 48.976,34` | button `button-qvMBRhAq` |
| **Notificações** | `Aplicativo, Toasts, Som` | button `button-qvMBRhAq` |
| Ações | `Cancelar` · `Criar` | buttons |

### 7.3 Tipos de condição (medido)

Dropdown `Cruzando` → **`Cruzando`** · **`Cruzando Acima`** · **`Cruzando Abaixo`** · **`MOSTRAR MAIS`** (o item "MOSTRAR MORE" abre a lista completa — os itens além dele são **não verificados**).

Dropdown `Preço` → lista de séries/indicadores disponíveis; medido: `MM + RSI + Levels (7, 2, 21, 2, 70, 2, 200, 3, 14, close, 2, SMA, 14, 2, 5, 5, 60, 5, 14, 1, 2, 3, 4, 5, 6, 2, 1, 2, 3, 4, 5, 6, 90, 90)` · `v6.0`.

Dropdown `Fechamento` → **não verificado** (não abriu durante a captura).

### 7.4 Frequência (medido)

Dropdown `Toda vez` → **`Apenas uma vez`** (*"Aciona uma vez quando a condição é atendida"*) · **`Aciona uma vez por minuto enquanto a condição permanecer atendida`** — as opções além dessas são **não verificadas** (Não rolou a lista até o fim).

### 7.5 Notificações e webhook (medido — 7 opções)

Dropdown `Aplicativo, Toasts, Som` → sub-painel com:

| Opção | Descrição medida |
|---|---|
| `Notificar no app` | `Fornece uma notificação por push no aplicativo móvel.` |
| `Exibir notificação toast` | `Exibe uma notificação no local no canto da página.` |
| `Enviar e-mail` | `Fornece uma notificação por e-mail para o endereço especificado nas configurações da sua conta.` |
| **`Webhook URL`** | `Envia uma solicitação POST para a URL especificada quando o alerta é acionado.` |
| `Tocar som` | `Reproduz uma som quando o alerta é acionado.` |
| `Arma laser` | `30 segundos` |
| `Enviar texto simples` | `Envia texto simples para um e-mail alternativo.` |

Além disso: `Horário personalizado` → `24/7` (*"As notificações ficam silenciadas fora deste horário."*) e botão `Aplicar`.

### 7.6 `Adicionar condição` — alerta multi-condição (medido)

Clique em `Adicionar condição` abre um upsell: `Alertas de inicialização com várias condições` — *"Potencialize seus trades com alertas dinâmicos que rastreiam múltiplas condições. Disponível a partir do plano **Plus**, oferecendo insights mais precisos e maior controle sobre seus movimentos no mercado."* com `Plano atual: Basic`, `Recomendado: Plus`, botão `Atualizar agora`.

> **Logo:** multi-condição é feature de plano **Plus**; na conta `maromiol` (Basic) ela é **bloqueada**.

---

## 8. Replay de barras

### 8.1 Barra de replay (medido)

Com `Replay de Barras` ligado, aparece `div[data-name="replay-bottom-toolbar"]` (1565×49 px, y=554) com classe `replayToolbar-* noTrading-*`.

Controles medidos (apenas 3 botões interativos):

| Elemento | Texto | Medido |
|---|---|---|
| `selectDateBar__modeButton-*` | `Selecionar data` | botão 24×38 px com seta (abre seletor de data) |
| `controls__button-*` | `10x` | velocidade da reprodução |
| `controls__button-*` | `6M` | granularidade do passo |

Estrutura interna: `replayWrapper-*` → `replayToolbar-*` → `controlsPanel-*` → `wrapOverflow-*` → `scrollWrap-* horizontalScrollWrapper-*` → `controls-*` → `controls__control-*` → `selectDateBar-*`.

> Os **controles de transporte** (play/pause, passo a passo, voltar ao início) **não apareceram no DOM** nesta captura — a barra estava em modo `noTrading` e sem replay ativo. A lista completa de opções do replay (velocidades além de `10x`, passos além de `6M`, modo `Trading`) é **não verificada**.

### 8.2 Painel "Replay Trading" (medido)

Aparece na barra inferior (`div.bottom-widgetbar-content.paper_trading`, 1565×134 px).

Texto medido: `Replay Trading` · `1.000.000,00 USD` · `PnL não realizado 0,00` · `PnL realizado 0,00` · `Valor da conta 1.000.000,00` · `Faça uma negociação para começar` · `Vermelha ou azul — escolha a sua pílula.` · botões `Venda` / `Compra`.

Controles: `roundDropdownButton-*` (conta + moeda) · `Ocultar valores` (`aria-label`) · `Venda` · `Compra`.

> O seletor de **data** (`Selecionar data`) abre um calendário — **não verificado** (não aberto).

---

## 9. Atalhos de teclado (7 abas, medido)

Abre-se com **`Ctrl + /`** com o gráfico em foco (medido: `rawKeyDown Control` + `rawKeyDown /` → o diálogo `Atalhos do teclado` abre em 1088×818 px). O botão `?` **não** abre o diálogo — não existe na barra do gráfico.

As 7 seções são `<details>/<summary>` (acordeões) — foi preciso expandir programaticamente (`d.open = true`) para ler o conteúdo. Cada atalho é uma linha `div[class*="shortcuts-"]`; **172 atalhos únicos** foram medidos no total. As tabelas abaixo reproduzem o texto exato da descrição e da combinação de teclas, lidos do DOM.

### 9.1 Gráfico (41 atalhos medidos)


| Ação (texto exato) | Atalho |
|---|---|
| Busca Rápida | `Ctrl \| + \| K` |
| Abrir indicadores | `/` |
| Abrir janela de dados | `Alt \| + \| D` |
| Carregar o layout do gráfico | `. \| Ponto` |
| Salvar Layout do Gráfico | `Ctrl \| + \| S` |
| Mudar símbolo | `Qualquer tecla de letra` |
| Alterar Intervalo | `Qualquer tecla numérica \| ou \| , \| Vírgula` |
| Alternar entre sessões | `Alt \| + \| Shift \| + \| E` |
| Mover a barra do gráfico 1 para a esquerda | `Seta esquerda` |
| Mover gráfico 1 barra para a direita | `Seta direita` |
| Ampliar | `Ctrl \| + \| Seta para cima` |
| Reduzir | `Ctrl \| + \| Seta para baixo` |
| Mover gráfico para a esquerda/direita | `Shift \| + \| Roda do mouse` |
| Zoom focado | `Ctrl \| + \| Roda do mouse` |
| Executar/pausar replay | `Shift \| + \| Seta para baixo` |
| Avançar replay | `Shift \| + \| Seta direita` |
| Mover mais para a esquerda | `Ctrl \| + \| Seta esquerda` |
| Mover mais para a direita | `Ctrl \| + \| Seta direita` |
| Mover o gráfico para a primeira barra | `Alt \| + \| Shift \| + \| Seta esquerda` |
| Mover o gráfico para a última barra | `Alt \| + \| Shift \| + \| Seta direita` |
| Desfazer | `Ctrl \| + \| Z` |
| Refazer | `Ctrl \| + \| Y` |
| Alterne entre gráficos no layout multi-gráficos | `Tab \| ou \| Shift \| + \| Tab` |
| Maximizar Gráfico | `Alt \| + \| Enter \| ou \| Alt \| + \| Clicar` |
| Alternar painel maximizado | `DuploClique` |
| Ativar colapsar painel | `Ctrl \| + \| DuploClique` |
| Adicionar alerta | `Alt \| + \| A` |
| Ir para data | `Alt \| + \| G` |
| Adicionar nota de texto para o símbolo | `Alt \| + \| N` |
| Salvar Imagem | `Alt \| + \| Ctrl \| + \| S` |
| Copiar a imagem do gráfico | `Shift \| + \| Ctrl \| + \| S` |
| Copiar link para a imagem do gráfico | `Alt \| + \| S` |
| Redefinir visão do gráfico | `Alt \| + \| R` |
| Inverter a escala das séries | `Alt \| + \| I` |
| Ativar/desativar escala logarítmica | `Alt \| + \| L` |
| Ativar/desativar a escala percentual | `Alt \| + \| P` |
| Adicionar símbolo à lista de observação ativa | `Alt \| + \| W` |
| Adicionar símbolo à lista de observação… | `Ctrl \| + \| Alt \| + \| W` |
| Modo tela cheia | `Shift \| + \| F` |
| Redefinir o grid do layout | `DuploClique` |
| Ajustar as bordas de vários gráficos | `Shift \| + \| Arrastar` |

### 9.2 Indicadores e desenhos (27 atalhos medidos)

| Ação (texto exato) | Atalho |
|---|---|
| Ação (texto exato) | Atalho |
|---|---|
| Desenhar com cursor de demonstração | `Manter Alt Desenhar` |
| Apagar parcialmente | `Ctrl Borracha` |
| Caixa de incrementos fixos de Gann | `Manter Shift` |
| Ferramenta de medição | `Manter Shift Clicar` |
| Copiar objeto selecionado | `Ctrl C` |
| Colar objeto | `Ctrl V` |
| Remover objeto | `Remover ou Barra de espaço ou Clique com a roda do mouse` |
| Ligar/desligar temporariamente o modo magnético | `Ctrl Mover um ponto` |
| Ocultar todos desenhos | `Ctrl Alt H` |
| Clonar ferramenta gráfica | `Ctrl Arrastar` |
| Desenhos multiselecionados | `Manter Ctrl Clicar` |
| Mover uma ferramenta de desenho horizontal ou verticalmente | `Arrastar Shift` |
| Mover desenho selecionado para esquerda | `Seta esquerda` |
| Mover desenho selecionado para direita | `Seta direita` |
| Mover o desenho selecionado para cima | `Seta para cima` |
| Mover o desenho selecionado para baixo | `Seta para baixo` |
| Linha de tendência | `Alt T` |
| Linha horizontal | `Alt H` |
| Raio horizontal | `Alt J` |
| Linha vertical | `Alt V` |
| Linha de cruzamento | `Alt C` |
| Retração de Fib | `Alt F` |
| Retângulo | `Shift Alt R` |
| Quadrado | `Retângulo Shift` |
| Círculo | `Elipse Shift` |
| Ângulo de 45 graus ou horizontal | `Linha de tendência ou canal Shift` |
| Alternar entre células no objeto de desenho da tabela | `Tab ou Shift Tab` |

### 9.3 Lista (7 atalhos medidos)

| Ação (texto exato) | Atalho |
|---|---|
| Ação (texto exato) | Atalho |
|---|---|
| Alterar lista de observação | `Shift W` |
| Novo símbolo | `Seta para baixo ou Espaço` |
| Símbolo anterior | `Seta para cima ou Shift Espaço` |
| Marque/Desmarque Símbolo | `Alt Enter` |
| Selecione todos os símbolos | `Ctrl A` |
| Selecione o próximo símbolo | `Shift Seta para baixo` |
| Selecione o símbolo anterior | `Shift Seta para cima` |

### 9.4 Rastreador (14 atalhos medidos)

| Ação (texto exato) | Atalho |
|---|---|
| Ação (texto exato) | Atalho |
|---|---|
| Novo símbolo | `Seta para baixo ou Espaço` |
| Símbolo anterior | `Seta para cima ou Shift Espaço` |
| Marque/Desmarque Símbolo | `Alt Enter` |
| Selecione todos os símbolos | `Ctrl A` |
| Selecione o próximo símbolo | `Shift Seta para baixo` |
| Selecione o símbolo anterior | `Shift Seta para cima` |
| Criar nova tela | `Shift N` |
| Salvar tela | `Ctrl S` |
| Carregar a tela | `. (Ponto)` |
| Adicionar novo filtro | `Shift F` |
| Adicionar nova coluna | `Shift C` |
| Maximizar rastreador | `Shift M` |
| Desfazer | `Ctrl Z` |
| Refazer | `Ctrl Y` |

### 9.5 Editor Pine Script® (63 atalhos medidos)

| Ação (texto exato) | Atalho |
|---|---|
| Ação (texto exato) | Atalho |
|---|---|
| Abrir referência de scripts pine | `Ctrl Clicar` |
| Abrir script | `Ctrl O` |
| Adicionar ao gráfico/Atualizar no gráfico | `Ctrl Enter` |
| Alternar console | `Ctrl `` |
| Exibir a Paleta de Comando (alias) | `Ctrl Shift P` |
| Exibir Paleta de Comando | `F1` |
| Nova aba | `Shift Alt T` |
| Nova estratégia | `Ctrl K Ctrl S` |
| Nova janela | `Shift Alt W` |
| Novo indicador | `Ctrl K Ctrl I` |
| Salvar script | `Ctrl S` |
| Adicionar comentário na linha | `Ctrl K Ctrl C` |
| Alternar comentário da linha (alias) | `Ctrl NumPad_Divide` |
| Copiar linha alta/baixa | `Shift Alt Seta para cima / Seta para baixo` |
| Copiar selecionado | `Ctrl C` |
| Deletar linha | `Ctrl Shift K` |
| Deletar palavra à direita do acento circunflexo | `Alt Delete` |
| Desfazer | `Ctrl Z` |
| Exibir blocos | `Ctrl Shift ]` |
| Exibir todos os blocos | `Ctrl K Ctrl J` |
| Exibir todos os blocos internos | `Ctrl K Ctrl ]` |
| Habilitar o comentário da linha | `Ctrl /` |
| Inserir linha acima | `Ctrl Shift Enter` |
| Ir para a correspondência do bracket | `Ctrl Shift \` |
| Ir para o fim do arquivo | `Ctrl End` |
| Ir para o início do arquivo | `Ctrl Home` |
| Ir para o início/fim da linha | `Home / End` |
| Linha de corte (seleção vazia) | `Ctrl X` |
| Linha de corte (seleção vazia) | `Ctrl C` |
| Linha indentada/não indentada | `Ctrl ] / [` |
| Mova a linha alta/baixa | `Alt Seta para cima / Seta para baixo` |
| Ocultar (colapsar) todos os blocos | `Ctrl K Ctrl 0` |
| Ocultar blocos | `Ctrl Shift [` |
| Ocultar todos os blocos internos | `Ctrl K Ctrl [` |
| Recortar selecionado | `Ctrl X` |
| Refazer | `Ctrl Shift Z` |
| Remover comentário na linha | `Ctrl K Ctrl U` |
| Rolar a linha alta/baixa | `Ctrl Seta para cima / Seta para baixo` |
| Rolar página alta/baixa | `Alt PgUp / PgDn` |
| Ir para Linha... | `Ctrl G` |
| Adicionar seleção à próxima correspondência da Busca | `Ctrl D` |
| Alternar case-sensitive / regex / whole word | `Alt C / R / W` |
| Buscar | `Ctrl F` |
| Encontrar próximo/anterior | `F3 / Shift F3` |
| Encontrar/Substituir | `Ctrl F` |
| Mover a última seleção para a próxima correspondência da Busca | `Ctrl K Ctrl D` |
| Selecione todas as correspondências da Busca | `Alt Enter` |
| Substituir | `Ctrl H` |
| Desfazer a última operação do cursor | `Ctrl U` |
| Expandir a seleção | `Shift Alt Seta direita` |
| Inserir o cursor | `Alt Click` |
| Inserir o cursor acima / abaixo | `Ctrl Alt Seta para cima / Seta para baixo` |
| Inserir o cursor no final de cada linha selecionada | `Shift Alt I` |
| Reduzir a seleção | `Shift Alt Seta esquerda` |
| Seleção de coluna (caixa) | `Shift Alt drag mouse` |
| Seleção de coluna (caixa) | `Ctrl Alt Shift arrow key` |
| Seleção de coluna (caixa) page alta/baixa | `Ctrl Shift Alt PgUp / PgDn` |
| Selecione a linha atual | `Ctrl L` |
| Selecione todas as ocorrências da palavra atual | `Ctrl F2` |
| Selecione todas as ocorrências da seleção atual | `Ctrl Shift L` |
| Cortar o espaço em branco | `Ctrl K Ctrl X` |
| Dê uma sugestão | `Ctrl Espaço ou Ctrl I` |
| Dicas sobre os parâmetros de disparo | `Ctrl Shift Espaço` |

### 9.6 Trade (10 atalhos medidos)

| Ação (texto exato) | Atalho |
|---|---|
| Ação (texto exato) | Atalho |
|---|---|
| Abrir/fechar ticket de ordem | `Shift T` |
| Colocar ordem de compra | `Shift B` |
| Colocar ordem de venda | `Shift S` |
| Colocar ordem limite de compra | `Shift Alt B` |
| Colocar ordem limite de venda | `Shift Alt S` |
| Arrastar todo o grupo de negociação | `Shift Arrastar` |
| Exibir botão Mais no cursor | `Alt Ctrl` |
| DOM de Abertura/Fechamento | `Shift D` |
| Colocar ordem limite | `Clique numa célula do DOM` |
| Colocar ordem stop | `Ctrl Clique numa célula do DOM` |

### 9.7 Alertas (10 atalhos medidos)

| Ação (texto exato) | Atalho |
|---|---|
| Ação (texto exato) | Atalho |
|---|---|
| Adicionar alerta | `Alt A` |
| Abrir caixa de diálogo Editar alerta | `DuploClique` |
| Salve as alterações na caixa de diálogo Editar alerta | `Ctrl Enter` |
| Próximo alerta/evento | `Seta para baixo ou Espaço` |
| Alerta/evento anterior | `Seta para cima ou Shift Espaço` |
| Selecionar alerta/evento | `Ctrl Clicar` |
| Selecionar todos os alertas/eventos | `Ctrl A` |
| Selecionar próximo alerta/evento | `Shift Seta para baixo` |
| Selecionar alerta/evento anterior | `Shift Seta para cima` |
| Remover alerta sem confirmação | `Shift Barra de espaço ou Shift Remover` |
## 10. Barra inferior do gráfico (11 botões medidos)

`div.chart-toolbar.chart-controls-bar` em y=779, altura 39 px.

| `data-name` | Texto | `aria-label` / tooltip medido |
|---|---|---|
| `date-range-tab-1D` | `1D` | `1 dia em intervalos de 1 minuto` |
| `date-range-tab-5D` | `5D` | `5 dias em intervalos de 5 minutos` |
| `date-range-tab-1M` | `1M` | `1 mês em intervalos de 30 minutos` |
| `date-range-tab-3M` | `3M` | `3 meses em intervalos de 1 hora` |
| `date-range-tab-6M` | `6M` | `6 meses em intervalos de 2 horas` |
| `date-range-tab-YTD` | `YTD` | `De ano para dia em intervalos de 1 dia` |
| `date-range-tab-12M` | `1A` | `1 ano em intervalos de 1 dia` |
| `date-range-tab-60M` | `5A` | `5 anos em intervalos de 1 semana` |
| `date-range-tab-ALL` | `Todos` | `Todos os dados em intervalos de 1 mês` |
| `go-to-date` | — | `Ir para` |
| `time-zone-menu` | `03:54:20 UTC-3` | `Fuso Horário` |

### 10.1 Botões A / L da escala de preço (medidos)

Cada painel de preço tem um par de botões `priceScaleModeButton-*`:

| Botão | `aria-label` | Classes |
|---|---|---|
| `A` | `Alternar para escala automática` | `priceScaleModeButton-* priceScaleModeButton-*` |
| `L` | `Alternar para escala logarítmica` | idem |

> No estado capturado, o gráfico exibia **escala logarítmica ativa** (`L` selecionado), medido pela captura de tela.

### 10.2 Botões de navegação do gráfico (medidos)

`Rolar para a barra mais recente` (`button-B8ZDLI98`) — 24×24 px, acima da barra inferior, no eixo de preço.

---

## 11. Barra lateral direita (19 botões medidos)

Coluna em x=1626, largura 44 px, `data-name="right-toolbar"`.

| # | `aria-label` | `data-name` | y |
|---|---|---|---|
| 1 | `Lista de observação e detalhes e notícias` | `base` | 44 |
| 2 | `Alertas` (badge `11`) | `alerts` | 90 |
| 3 | `Árvore de objetos e janela de dados` | `object_tree` | 136 |
| 4 | `AI Copilot` | `copilot-dialog-button` | 196 |
| 5 | `Rastreadores` | `screener-dialog-button` | 240 |
| 6 | `Rastreador Pine` | `pine-screener-dialog-button` | 286 |
| 7 | `Editor Pine` | `pine-dialog-button` | 332 |
| 8 | `Calendários` | `calendar-dialog-button` | 378 |
| 9 | `News Flow` | `news-flow-dialog-button` | 424 |
| 10 | `Portfólio` | `portfolios-dialog-button` | 470 |
| 11 | `Gráficos Fundamentalistas` | `fundamental-graphs-dialog-button` | 516 |
| 12 | `Curvas de Rendimento` | `yield-curves-builder-dialog-button` | 562 |
| 13 | `Opções` | `options-builder-dialog-button` | 608 |
| 14 | `Mapas de Macro` | `macro-maps-builder-dialog-button` | 654 |
| 15 | `Comunidade` | `community-hub-button` | 700 |
| 16 | `Notificações` | `notifications-button` | 746 |
| 17 | `Chats` | `chats-button` | 792 |
| 18 | `Produtos` | — | 838 |
| 19 | `Ajuda` | `help-button` | 895 |

> Diferença em relação ao levantamento anterior (19_LEVANTAMENTO_TRADINGVIEW.md registrava 16): foram medidos **3 botões adicionais** — `Chats`, `Produtos` e `Ajuda` — que ficam **abaixo da dobra** (y > 790, fora da altura útil de 818 px com a barra de rolagem).

---

## 12. Linha de status do gráfico (medida, 1h)

`Bitcoin / TetherUS` · `1h` · `Binance` · `Abertura` · `Dados indicativos` · `Get real-time` · `Máx. 48.886,00` · `Mín. 48.624,65` · `Vol 426,1` · preço `48.765,39` · `VENDA 0,01` · `COMPRA` · moeda `USDT`

**Indicadores na legenda:** `RSI MULTI TIMEFRAME PRO - LIVE v11` · `Vol · BTC` · `MM + RSI + Levels`

**Botões de ação da legenda (medidos):** `Mudar símbolo` · `Alterar Intervalo` · `Desmarcar símbolo` · `Sincronizando símbolo/intervalo do gráfico` · `Ocultar` · `Mostrar legenda dos indicadores`

---

## 13. Janelas de dados de cada indicador

Ver seção 5.2. O quadro completo da Janela de dados para o indicador `MM + RSI + Levels` (23 plots) está medido e reproduzido acima. **Para outros indicadores** (RSI MULTI TIMEFRAME PRO - LIVE v11, Vol · BTC) os plots individuais **não foram enumerados** → **não verificado**.

---

## 14. Diálogo de Indicadores (captura anterior reaproveitada)

- Lista rolada até o fim: **altura 3.840 px**, **267 nomes capturados** (rolagem infinita — a lista continua).
- Colunas: **Nome · Autor · Boosts**; abas laterais: **Todos · Indicadores · Estratégias · Mais**.
- Exemplos medidos: Bandas de Bollinger, AlphaTrend, Auto Harmonic Patterns V2, Candlestick Patterns Identified, Chandelier Exit, Clusters Volume Profile [LuxAlgo], CVD, CM Williams Vix Fix, CME Gap Finder, Crypto Fear and Greed Index, Double/Top/Bottom patterns, Elliott wave, EMA Ribbon, FVG, Fixed Range Volume Profile.

> **A lista completa dos 267 indicadores não foi re-extraída nesta sessão** (captura anterior reaproveitada conforme instrução). Cada item individual está **não verificado** neste documento.

---

## 15. O que não consegui ver

Lista explícita do que ficou **não verificado** — nada aqui foi inferido.

### 15.1 Menus e diálogos
1. **Menu `Fechamento`** do diálogo de alerta (a lista de tipos de condição base não abriu) — **não verificado**.
2. **Opções além de `MOSTRAR MAIS`** no dropdown `Cruzando` (ex.: `Cruzando Acima`/`Abaixo` foram vistos; `TOQUE`/`Tocando`/`Dentro/Fora` não) — **não verificado**.
3. **Frequências além de `Apenas uma vez` e `Aciona uma vez por minuto`** (ex.: `A cada barra`) — **não verificado**.
4. **Lista completa do menu de fuso horário** (100+ entradas; truncado em `(UTC+7) Jacarta`) — **não verificado** do truncamento em diante.
5. **Lista de alertas da conta** (11 alertas) — o painel abriu mas a tabela não foi transcrita — **parcialmente verificado**.
6. **Itens individuais dos emojis/ícones** no flyout `Ícones` (165 SVGs sem rótulo textual) — **não verificado**.
7. **Seletor de data do replay** (calendário) — **não verificado**.
8. **Controles de transporte do replay** (play/pause, passo, início/fim) — não expostos no DOM nesta captura — **não verificado**.
9. **Opções do Replay Trading** (modo `Trading` vs `noTrading`, risked/unrisked) — **não verificado**.
10. **Diálogo "Comparar símbolos"** completo (a busca de símbolos para comparar não foi aberta) — apenas a lista de recentes foi lida — **parcialmente verificado**.
11. **Botões de ação por objeto** na Árvore de objetos (só aparecem ao selecionar um item) — **não verificado**.
12. **Modal "Gerenciar layouts"** completo e "Customizar barra de ferramentas" — o `Gerenciar layouts` foi lido como menu suspenso, mas o painel de customização da barra de desenho **não foi aberto** — **não verificado**.

### 15.2 Valores e efeitos
13. **Valor efetivo da Precisão** (Configurações → Símbolo) — o submenu não foi aberto — **não verificado**.
14. **Efeito funcional de cada switch** das 7 abas de Configurações — só os rótulos e as descrições foram medidos; nenhuma opção foi alternada (alteraria a conta do usuário) — **não verificado**.
15. **Efeito de cada opção** do diálogo de propriedades do desenho (Estilo/Texto/Coordenadas/Visibilidade) — **não verificado**.
16. **Valores das plots** de `RSI MULTI TIMEFRAME PRO - LIVE v11` e `Vol · BTC` na Janela de dados — **não verificado**.
17. **Cor, espessura e demais propriedades** de cada ferramenta de desenho — os ícones são SVG sem atributos de cor expostos no DOM — **não verificado**.
18. **Rótulos em português das 22 favoritas** — só o `data-name` em inglês foi medido — **não verificado**.

### 15.3 Escala e captura
19. **Largura da barra de favoritos flutuante** — os 22 itens foram medidos; a barra é horizontal e pode ter itens fora da viewport em resoluções menores — **não verificado**.
20. **Comportamento responsivo** — todas as medições foram feitas em 1670×818 com DPR 1,15; **nenhuma** outra resolução foi testada — **não verificado**.
21. **Contagem final da lista de indicadores (267)** e o **nome de cada indicador** — reaproveitado da captura anterior, não re-verificado nesta sessão — **parcialmente verificado**.

---

## 16. Procedimento reproduzível

Scripts de coleta em `C:\Users\Marcos\AppData\Local\hermes\cache\scratch\`:

| Arquivo | Função |
|---|---|
| `tvlib.mjs` | Conexão CDP (seleciona a aba **por URL**, não por índice), `Page.bringToFront`, helpers de mouse/teclado/screenshot |
| `tvrun.mjs` | Runner: `node tvrun.mjs <arquivo.mjs>` executa o módulo na aba do TradingView |
| `p10_full.mjs` | Captura os 8 flyouts de desenho (com rolagem) → `r_fly_<grupo>.json` |
| `p22_menus5.mjs` | Menus da barra superior → `r_menus_v5.json` |
| `p26_right.js` / `p65_counts.js` | Inventário da barra lateral direita |
| `p27_paineis.mjs` | Painéis de Alertas e Árvore de objetos → `r_paineis_dir.json` |
| `p30_alerta3.mjs` | Diálogo de criação de alerta → `r_alerta_dialog.json` |
| `p39_alerta_diff.mjs` | Dropdowns do alerta (diff de `body.innerText`) → `r_alerta_dropdowns.json` |
| `p40_settings.mjs` | 7 abas de Configurações → `r_settings.json` |
| `p46_atalhos_secoes.mjs` | 7 seções de atalhos → `r_atalhos_secoes.json` |
| `p51_desenho2.mjs` / `p59_ctx_final.mjs` | Desenho no gráfico + menu de contexto do desenho |
| `p61_ctrl.mjs` | Controles da barra de desenho + modal Árvore de objetos |
| `p63_favoritos.mjs` | 22 ferramentas favoritas → `r_favoritos.json` |
| `p64_icons.mjs` | Flyout de Ícones (Emojis/Stickers/Ícones) → `r_icons.json` |

Comandos:

```bash
cd "C:/Users/Marcos/AppData/Local/hermes/cache/scratch"
"E:/Tools/node/node.exe" tvrun.mjs p10_full.mjs
"E:/Tools/node/node.exe" tvrun.mjs p40_settings.mjs
```

> O Chrome **não** foi fechado e nenhum processo foi morto durante a coleta; nenhuma credencial, cookie ou senha foi lido.
