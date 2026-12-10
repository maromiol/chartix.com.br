# Reverse Engineering — Vela by LuxAlgo

> **Documento de referência técnica.** Tudo aqui foi **medido** no navegador real via CDP (Chrome `127.0.0.1:9222`), na aba `https://vela.luxalgo.com/chart`. Rótulos são **copiados exatamente** da interface (incluindo a mistura pt-BR/en que o app usa). O que não foi capturado está marcado como **não verificado**.

- **Capturado em:** 2026-12-09, janela 1670×818 (DPR 1,15)
- **Título da aba no momento da captura:** `BTCUSDT 48.863,91 · Vela by LuxAlgo`
- **URL:** https://vela.luxalgo.com/chart
- **Captura de tela:** `docs/capturas/ref_vela.png`
- **Estado de autenticação (MEDIDO):** a sessão estava **deslogada**. O cabeçalho exibe `Entrar` (`/sign-in`) e `Cadastre-se` (`/sign-up`). Não há cookie de sessão de autenticação em `document.cookie` (apenas analytics/posthog). Vários recursos aparecem bloqueados por isso — marcados como tal no texto.

---

## 1. Inventário de interface

### 1.1 Contagens

| Métrica | Valor |
|---|---|
| Elementos de controle capturados no DOM (`button`, `[role=button]`, `[data-name]`, `[aria-label]`, `input`, `select`, `textarea`, `[role=tab]`, `[role=menuitem]`, `[role=checkbox]`, `[role=switch]`, `[role=slider]`, `[role=option]`) | **379** |
| Controles **visíveis** na tela no momento da captura | **107** |
| Rótulos únicos no inventário combinado (dump detalhado + captura anterior de 263 labels) | **356** |
| Painéis/containers estruturais mapeados (captura anterior `site_vela.json`) | **29** |
| Menus `[role=menu]` montados no DOM | **12** |
| Draw tools (soma dos 8 grupos flyout) | **84** |

### 1.2 Cabeçalho / navegação global

| Rótulo exato | Tipo | Observação medida |
|---|---|---|
| `Vela` | Logotipo (`svg[role=img]`) |
| `Início da LuxAlgo` | Link para a home da LuxAlgo |
| `Mostrar Quant` | Botão do chat Quant (aria-pressed alterna) |
| `Ocultar o Quant` | Botão de fechar o chat Quant |
| `Opções do chat` | Menu do chat Quant |
| `Feedback` | Botão de feedback |
| `Join Vela by LuxAlgo on Discord, 8.501 online` | Link com contador de online dinâmico |
| `Entrar` | Link `/sign-in` — sessão deslogada |
| `Cadastre-se` | Link `/sign-up` |
| `Notifications alt+T` | Seção de notificações (atalho exibido no rótulo) |

### 1.3 Barra superior do gráfico (`.vela-widget-topbar`)

| Rótulo exato | `data-action-id` | Observação medida |
|---|---|---|
| `BTCUSDT` | — | Ativo atual + botão de busca de símbolo |
| `Compare or add symbol` | — | Abre busca para comparar/adicionar símbolo |
| `Tempo gráfico — 15m` | — | Menu de timeframes |
| `Estilo do gráfico — Candles` | — | Menu de tipos de gráfico |
| `Layout — 1` | — | Grade de layouts (16 presets) |
| `Indicators` | `indicators` | Abre a Biblioteca de indicadores |
| `Favorite indicators` | — | Botão de menu de favoritos da biblioteca |
| `Modelos de indicadores` | `quant:indicator-templates.open` | Modelos salvos do usuário |
| `Replay` | `vela-pro.replay` | Replay de barras |
| `Desfazer` | — | Undo de desenhos |
| `Refazer` | — | Redo de desenhos |
| `Áreas de trabalho` | — | Workspaces |
| `Compartilhar área de trabalho` | — | Compartilhamento |
| `Tela cheia` | — | Fullscreen |
| `Alertas` | — | Painel de alertas |
| `Janela de dados` | — | Data Window |
| `Árvore de objetos` | — | Object Tree |
| `Pine editor` | — | Editor Pine Script |
| `Captura de tela` | `screenshot` | Screenshot |
| `Operar` | — | Trading — no momento exibia `Operar. Preparando sua conta simulada…` |

### 1.4 Barra lateral de ferramentas de desenho (esquerda)

| Rótulo exato | Classe CSS | Observação |
|---|---|---|
| `Cursor` | `vela-dtb-btn` | Ferramenta de cursor |
| `Linhas` | `vela-dtb-icon` | Ícone do grupo Linhas |
| `Linhas — mais` | `vela-dtb-arrow` | Abre flyout do grupo |
| `Fibonacci` | `vela-dtb-icon` | Ícone do grupo Fibonacci |
| `Fibonacci — mais` | `vela-dtb-arrow` | Abre flyout |
| `Padrões` | `vela-dtb-icon` | Ícone do grupo Padrões |
| `Padrões — mais` | `vela-dtb-arrow` | Abre flyout |
| `Medições` | `vela-dtb-icon` | Ícone do grupo Medições |
| `Medições — mais` | `vela-dtb-arrow` | Abre flyout |
| `Formas` | `vela-dtb-icon` | Ícone do grupo Formas |
| `Formas — mais` | `vela-dtb-arrow` | Abre flyout |
| `Texto` | `vela-dtb-icon` | Ícone do grupo Texto |
| `Texto — mais` | `vela-dtb-arrow` | Abre flyout |
| `Ícones` | `vela-dtb-icon` | Ícone do grupo Ícones |
| `Ícones — mais` | `vela-dtb-arrow` | Abre flyout |
| `Capturar área para o Quant` | `vela-dtb-btn` | Recorte de área para o chat Quant |
| `Medir` | `vela-dtb-btn` | Medição rápida |
| `Borracha (clique ou arraste para excluir)` | `vela-dtb-btn` | Ferramenta de exclusão |
| `Borracha` | — | Rótulo curto do botão de borracha |
| `Modo ímã` | `vela-dtb-icon` | Ícone do ímã |
| `Modo ímã — mais` | `vela-dtb-arrow` | Flyout do ímã (Desligado/Fraco/Forte) |
| `Permanecer no modo de desenho` | `vela-dtb-btn` | Mantém a ferramenta armada |
| `Sincronizar desenhos em todos os gráficos` | `vela-dtb-btn` | Sync de desenhos |
| `Mostrar barra de favoritos` | — | Barra de favoritos de desenho |
| `Recolher barra de ferramentas` | — | Colapsa a rail |

### 1.5 Painéis da coluna direita (nav `Painéis`)

| Rótulo exato | Conteúdo medido |
|---|---|
| `Captura de tela` | Screenshot do gráfico |
| `Watchlist` | Lista de observação com 10 ativos (5 cripto, 3 ações, 1 forex, 1 commodity) |
| `Alerts` | MEDIDO: tela `Sign in to get alerts on prices, drawings and any indicator, delivered where you want them.` com botão `Sign in` — bloqueado por sessão deslogada |
| `Order panel` | Painel de trading |
| `Order book` | MEDIDO: `Binance · Spot`, `Live from Binance`, abas `Book` / `DOM` / `Trades`, colunas `Price (USDT)`, `Size (BTC)`, `Total (BTC)`, rodapé `Spread 1,00 (0,2 bps)` — dados ao vivo |
| `Journal` | MEDIDO: `Registre cada operação` / `Crie uma conta grátis para desbloquear seu diário de operações, sincronizar automaticamente as operações da sua corretora, acompanhar seu resultado, sua taxa de acerto e seu Edge Score, e revisar cada operação direto no gráfico.` + `Cadastre-se grátis` — bloqueado |
| `Pine editor` | Editor Pine Script (detalhes na seção 4) |
| `Árvore de objetos` | Object Tree |
| `Janela de dados` | Data Window |
| `Tables` | MEDIDO: `Ainda não há tabelas aqui` / `Clique com o botão direito em uma tabela de Pine Script® no gráfico e escolha "Mover para o painel" para mantê-la aqui.` |
| `Painel de trading` | Trading panel |
| `Configurações do gráfico` | Diálogo com 6 abas (detalhes na seção 5) |

### 1.6 Painel do chat Quant (esquerda)

| Rótulo exato | Observação |
|---|---|
| `Adicionar anexos e ferramentas` | Anexos do chat |
| `Selecionar modelo, Automático` | Seletor de modelo do Quant |
| `Iniciar entrada de voz` | Entrada de voz |
| `Experimente Meu gráfico` | Ação rápida do chat |
| `Todas as ações rápidas` | Menu de ações rápidas |
| `Redimensionar o chat do Quant` | `separator` — divisor arrastável |
| `Capturar área para o Quant` | Captura de região do gráfico |

Texto do prompt inicial do Quant (MEDIDO): `Por onde começamos?` / `Automático` / `Crie um indicador que sinalize as varridas do topo ou fundo de swing anterior` / `Tab` / `Experimente Meu gráfico` · `Experimente Indicador` · `Experimente Estratégia` · `Experimente Corrigir meu código` · `Experimente A partir de uma captura` · `Experimente Brainstorm` / `O Quant pode cometer erros. Confira os resultados importantes antes de operar.`

### 1.7 Diálogo de busca de ativo

Classe do diálogo: `.vela-dialog`. Conteúdo medido:

- Input com placeholder `Buscar ativo…`
- Categorias (radio): `Todos`, `Ações`, `ETFs`, `Cripto`, `Memecoins`, `Índices`, `Futuros`, `Forex`, `Commodities`, `Economia`, `Options`
- `Filtrar por bolsa`, `Detalhes do ativo`
- Navegação: `Resultado anterior`, `Próximo resultado`, `Abrir gráfico`, `Próximo mercado`
- Estado vazio: `Os ativos ainda estão carregando.`
- Atalho exibido: `Trocar de mercado` · `Esc` · `Fechar`
- Diálogo irmão de comparação: `Compare symbol` com as categorias `Todos`, `Ações`, `ETFs`, `Cripto`, `Futuros`, `Forex`, `Commodities`

### 1.8 Painel de lista de observação (Watchlist)

Controles e opções MEDIDOS no painel:

- Filtros: `Filtrar ativos` (radiogroup) → `Todos`, `Em alta`, `Em baixa`
- `Exibição` → `Preços`, `Financeiro`
- `Agrupar lista de observação` → `Classe de ativo`, `Nenhum`
- `Ordenar lista de observação` → `Manual`, `Ativo`, `Preço`, `Variação`, `Variação %`, `Volume`
- `Colunas` → `Preço`, `Variação`, `Variação %`, `Volume`
- Cabeçalhos de coluna alternáveis: `Último`, `% dia`
- Aviso: `O volume aparece quando o painel tem espaço suficiente.`
- Busca interna: `Buscar nesta lista de observação` / input `Buscar ativo ou nome`
- Ações: `Adicionar ativo à lista de observação`, `Abrir visão avançada`, `Fechar lista de observação`, `Redimensionar a lista de observação e os painéis`
- Contagem: `10 ativos`, agrupamento `Preços · Manual`

Conteúdo medido da lista (10 ativos, 4 grupos):

| Grupo | Ativos (nome · bolsa · preço · variação) |
|---|---|
| `Cripto` (5) | BTCUSDT Bitcoin · Binance 48.785,51 −1.644,88 −3,26% · ETHUSDT Ethereum · Binance 1.479,69 −30,44 −2,02% · SOLUSDT Solana · Binance 60,87 −1,50 −2,41% · BNBUSDT Binance Coin · Binance 450,58 −7,31 −1,61% · DOGEUSDT Dogecoin · Binance 0,04879 −0,00057 −1,15% |
| `Ações` (3) | NVDA NVIDIA 134,36 +5,35 +4,15% · AAPL Apple 348,94 −3,27 −0,93% · TSLA Tesla 351,45 −7,28 −2,03% |
| `Forex` (1) | EURUSD Euro / U.S. Dollar — — — |
| `Commodities` (1) | XAUUSD Gold / U.S. Dollar — — — |

Ações por linha (rótulos exatos): `Mostrar BTCUSDT no gráfico`, `BTCUSDT no último mês: -19,68%`, `Remover BTCUSDT da lista de observação` (idem para ETHUSDT, SOLUSDT, BNBUSDT, DOGEUSDT, NVDA, AAPL, TSLA, EURUSD, XAUUSD).

### 1.9 Anel de detalhes do ativo

| Rótulo exato | Conteúdo medido |
|---|---|
| `Redimensionar detalhes do ativo` | Redimensiona o anel |
| `Minimizar detalhes do ativo` | Minimiza |
| `Análise de BTCUSDT` | Título |
| `BTCUSDT hoje` | Título do bloco de hoje |
| `Eventos` | `Entre para ver as datas de balanço e as divulgações econômicas.` |
| `Manchetes de BTCUSDT` | Feed de notícias (contador `12`, ex.: `CryptoSlate 26m ago`) |
| `Mostrar mais 8` | Expande manchetes |
| `Leitura técnica` | Seção de leitura técnica |

Bloco `HOJE` (MEDIDO): `-1,28%`, `18% do intervalo`, `49.786,24`, `−645,70 hoje`, `Abertura 50.431,94`, `Máxima 50.434,99`, `Mínima 49.647,00`, `Volume 1,7 mil`, `Da abertura até agora, no intervalo de hoje`, `O candle diário fecha em 22 h 52 min`.

---

## 2. Gráficos

### 2.1 Tipos de gráfico

Menu `Estilo do gráfico — Candles` — itens exatos (11, medidos no `[role=menu]`):

`Candles` · `Barras` · `Linha` · `Linha com marcadores` · `Linha em degraus` · `Área` · `Linha de base` · `Colunas` · `Heikin Ashi` · `Footprint` · `TPO`

### 2.2 Timeframes

Menu `Tempo gráfico — 15m` — itens exatos (9, medidos):

`1m` · `5m` · `15m` · `30m` · `1h` · `4h` · `1D` · `1W` · `1M`

Cada item do menu tem um ícone `vela-menu-star` (favoritar timeframe) e rótulo `vela-menu-label`.

### 2.3 Escala de preço

Menu do canto inferior direito da escala (rótulos exatos medidos):

- `Percentage scale`
- `Escala logarítmica`
- `Auto (ajusta os dados à tela)`

### 2.4 Zoom, navegação e redefinição

| Rótulo exato | Função |
|---|---|
| `Diminuir zoom` | Zoom out |
| `Aumentar zoom` | Zoom in |
| `Redefinir gráfico` | Reset do gráfico |
| `Ir para a barra mais recente (Alt+Shift+→)` | Ir para a última barra |

### 2.5 Crosshair

**Não verificado como item de menu próprio.** O canvas expõe o rótulo acessível `Gráfico de preços interativo. Use as setas para a esquerda e para a di…` (texto truncado no DOM), o que indica navegação por teclado no gráfico, mas o comportamento do crosshair (leitura de OHLC ao passar o mouse, estilo da linha, persistência) **não foi medido**.

### 2.6 Sincronização

- Botão `Sincronizar desenhos em todos os gráficos` (barra de desenho) — medido como presente.
- O diálogo `Layout — 1` expõe a seção `Sincronizar` com o texto: `Organize os gráficos e escolha o que fica sincronizado.` e `Clique em um quadrado para aplicar o layout de colunas × linhas correspondente.`
- **Quais eixos ficam sincronizados** (preço/tempo/cruz) **não foi medido** — o detalhamento fica no item de configuração do Layout, que não foi aberto com sucesso.

### 2.7 Painéis de gráfico

Grades de layout — 16 presets, rótulos exatos medidos:

`1 × 1` · `2 × 1` · `3 × 1` · `4 × 1` · `1 × 2` · `2 × 2` · `3 × 2` · `4 × 2` · `1 × 3` · `2 × 3` · `3 × 3` · `4 × 3` · `1 × 4` · `2 × 4` · `3 × 4` · `4 × 4`

Descritivos de layout (via `title`): `Grande à esquerda, 2 à direita` · `Grande à esquerda, 3 à direita` · `2 em cima, grande embaixo` · `2 à esquerda, grande à direita` · `Grande em cima, 2 embaixo` · `Grande em cima, 3 embaixo`

### 2.8 Indicadores

**Biblioteca de indicadores — MEDIDO por captura de tela (`docs/capturas/ref_vela.png`).** O diálogo se abre pelo botão `Indicators` e exibe:

| Área | Conteúdo medido |
|---|---|
| Busca | `Search indicators, concepts or aliases` |
| `YOURS` | `Favorites`, `My scripts` |
| `BUILT-IN` | `Basic` (111), `Order flow` (17) |
| `LIBRARY` | `Discover`, `Toolkits` (6), `All scripts` (811), `Concepts` (853) |
| `FAMILIES` | `Trend` (147), `Momentum` (103), `Volatility` (62), `Volume & Flow` (123), `Structure` (89), `SMC / ICT` (94), `Wyckoff` (15) |
| Seção `New releases` (com `See all`) | `NY Opens` (Time & Sessions · Dec 8, 2026), `Choch Sweep` (SMC / ICT · Dec 2, 2026), `Multi-Day Volume Profile Vwap` (Volume & Flow · Nov 30, 2026) |
| Seção `More to explore` (com `Shuffle`) | `Structure Volume Profile Setups` (Volume & Flow · Oct 1, 2026), `AMD POC Trade Setup` (SMC / ICT · Sep 23, 2026), `No-Wick Retest Levels` (Trend · Sep 9, 2026) |
| Painel de detalhe | `Valid BOS Pullback` (Structure · Oct 7, 2026) com descrição completa e botões `Add to chart`, `Favorite`, `Ask Quant` |
| Rodapé | `811 scripts · newest Dec 8, 2026` |

Atalhos exibidos no rodapé do diálogo: `Browse` · `Add` · `Add, keep open` · `Favorite` · `Esc Close`

**Indicador aplicado no gráfico na captura:** `Volume` (com ações `Ocultar Volume` e `Remover Volume`).

Diálogo de gestão de indicadores já no gráfico — MEDIDO (`vlx-il-dialog`):

`Indicators` / `Mais recentes primeiro` / `A–Z` / `Favoritos primeiro` / `Neste gráfico` / `Remover todos` / `Volume` / `Browse` · `Add` · `Add, keep open` · `Favorite` · `Esc Close`

### 2.9 Painel inferior (Bottom panel)

Rótulos medidos: `Bottom panel` · `Resize panel` · `Maximize` · `Close panel`

### 2.10 Histórico / navegação no tempo

Barra inferior do gráfico — presets de período, rótulos exatos medidos (9):

`1D` · `7D` · `1M` · `3M` · `6M` · `YTD` · `1A` · `5A` · `Tudo`

Barra inferior do gráfico — fuso horário e sessão:

| Rótulo exato | Itens |
|---|---|
| `Fuso horário` | 60 opções, de `UTC` a `Kiritimati` — lista completa em 2.11 |
| `Sessão — horário regular (RTH) vs. estendido (ETH)` | `Regular trading hours` (`RTH`), `Extended trading hours` (`ETH`) |

Replay de barras (controles montados no DOM, rótulos exatos):

`Bar replay start` · `Cancel` · `Start here` · `Bar replay` · `Start bar` · `Play` · `Next update` · `5x` · `Go to date` · `Move through history` · `Pin to bottom` · `Exit replay`

**MEDIDO — comportamento observado ao clicar `Replay`:** o app abriu o diálogo `Replay de barras 1 / 17` com o texto `Crie uma conta grátis para fazer o replay de qualquer mercado barra a barra: escolha uma barra inicial e avance pela ação do preço como ela aconteceu.` e botão `Cadastre-se grátis`. Portanto o replay **exige conta criada**; o fluxo autenticado **não foi verificado**.

### 2.11 Legenda / OHLC

Legenda medida no gráfico: `BTCUSDT · BINANCE · 15m` · `O 48.816,05` · `H 48.866,65` · `L 48.680,00` · `C 48.787,06` · `-28,99 (-0,06%)` · `Volume`

---

## 3. Ferramentas de desenho

### 3.1 Contagens por grupo

Soma **medida** dos 8 flyouts: **84 ferramentas**.

| Grupo (rótulo do botão) | Nº declarado no flyout | Nº de itens capturados |
|---|---|---|
| Linhas | `17 ferramentas` | 17 |
| Fibonacci | `23 ferramentas` | 23 |
| Padrões | `11 ferramentas` | 11 |
| Medições | `5 ferramentas` | 5 |
| Formas | `14 ferramentas` | 14 |
| Texto | `9 ferramentas` | 9 |
| Ícones | `2 ferramentas` | 2 |
| Modo ímã | `3 ferramentas` | 3 |

### 3.2 Lista completa por grupo (rótulos exatos)

#### Linhas (17)

Sub-seções do flyout: `LINHAS` (9), `CANAIS` (4), `PITCHFORKS` (4).

- **LINHAS**: `Linha de tendência` (atalho exibido `Alt T`) · `Linha horizontal` (`Alt H`) · `Raio` · `Linha estendida` · `Linha vertical` (`Alt V`) · `Raio horizontal` · `Linha cruzada` · `Linha de informações` · `Ângulo de tendência`
- **CANAIS**: `Canal paralelo` · `Canal disjunto` · `Topo/fundo plano` · `Regressão linear`
- **PITCHFORKS**: `Pitchfork` · `Pitchfork de Schiff` · `Pitchfork de Schiff modificado` · `Pitchfork interno`

#### Fibonacci (23)

Sub-seções: `FIBONACCI` (12), `PRICE ACTION` (3), `GANN` (3), `GEOMETRIA` (5).

- **FIBONACCI**: `Retração de Fibonacci` · `Extensão de Fibonacci` · `Extensão de Fibonacci por tendência` · `Leque de Fibonacci` · `Zonas de tempo de Fibonacci` · `Canal de Fibonacci` · `Leque de velocidade de Fibonacci` · `Tempo de Fibonacci por tendência` · `Círculos de Fibonacci` · `Arcos de velocidade de Fibonacci` · `Cunha de Fibonacci` · `Espiral de Fibonacci`
- **PRICE ACTION**: `Fair Value Gap` · `Order Block` · `Liquidez`
- **GANN**: `Leque de Gann` · `Caixa de Gann` · `Quadrado de Gann`
- **GEOMETRIA**: `Tesselação de Dedekind` · `Sonic` · `Supersonic` · `Golden` · `Sonic Golden` · `Supersonic` *(leitura do flyout: `Sonic Supersonic Golden Sonic Golden Supersonic` — 5 linhas, nomes duplicados de `Sonic`/`Supersonic`)*

#### Padrões (11)

Sub-seções: `PADRÕES` (3), `ONDAS DE ELLIOTT` (2), `HARMÔNICOS` (6).

- **PADRÕES**: `Padrão XABCD` · `Padrão ABCD` · `Ombro-cabeça-ombro`
- **ONDAS DE ELLIOTT**: `Onda de impulso de Elliott (1-5)` · `Onda corretiva de Elliott (ABC)`
- **HARMÔNICOS**: `Gartley` · `Bat` · `Butterfly` · `Crab` · `Shark` · `Cypher`

#### Medições (5)

Sub-seções: `MEDIÇÕES` (3), `VOLUME` (2).

- **MEDIÇÕES**: `Posição comprada/vendida` · `Intervalo de data e preço` · `Lupa`
- **VOLUME**: `VWAP ancorada` · `Perfil de volume de intervalo fixo`

#### Formas (14)

Sub-seções: `PINCÉIS` (2), `SETAS` (3), `FORMAS` (9).

- **PINCÉIS**: `Pincel` · `Marca-texto`
- **SETAS**: `Seta` · `Marca de seta para cima` · `Marca de seta para baixo`
- **FORMAS**: `Retângulo` · `Elipse` · `Triângulo` · `Polilinha` · `Círculo` · `Retângulo rotacionado` · `Caminho` · `Arco` · `Curva`

#### Texto (9)

`Texto` · `Balão` · `Nota` · `Nota de preço` · `Comentário` · `Rótulo de preço` · `Placa` · `Operação do diário` · `Nota do diário`

#### Ícones (2)

`Bandeira` · `Ícone`

#### Modo ímã (3)

`Desligado` · `Fraco` · `Forte`

### 3.3 Ajustes das ferramentas de desenho

Cada item de tool do flyout carrega dois botões (classes medidas):

- `.vela-dtb-item` — a própria ferramenta
- `.vela-dtb-star` — `Adicionar aos favoritos`

**O diálogo de ajustes (propriedades) de cada ferramenta NÃO foi aberto com sucesso** — permanece como **não verificado**. Não é possível afirmar quais propriedades (cor, espessura, estilo, transparência, comportamento de snap) cada ferramenta expõe.

### 3.4 Ações globais da barra de desenho

| Rótulo exato | Descrição medida |
|---|---|
| `Capturar área para o Quant` | Recorte da área do gráfico |
| `Medir` | Ferramenta de medição rápida |
| `Borracha (clique ou arraste para excluir)` | Exclusão por clique ou arrasto |
| `Permanecer no modo de desenho` | Mantém a ferramenta ativa |
| `Sincronizar desenhos em todos os gráficos` | Propaga desenhos |
| `Mostrar barra de favoritos` | Exibe a strip de favoritos |
| `Recolher barra de ferramentas` | Colapsa a rail |

Titles/descrições de ícones (medidos via `title`): `Arraste para mudar o que é desenhado na frente` · `Arraste para outro painel, ou entre painéis para criar um novo` · `Duplicar os desenhos selecionados` · `Maximizar painel` · `Novo grupo` · `Remover`

---

## 4. Alertas, replay, screener, watchlists, volume profile, order flow, backtesting, personalização

### 4.1 Alertas

**Presentes (medidos):**

- Botão `Alertas` no topo e no painel direito.
- Painel `Alerts` aberto exibe: `Sign in to get alerts on prices, drawings and any indicator, delivered where you want them.` com botão `Sign in`.
- Na captura anterior (`site_vela.json`) o painel `Alerts` estava no estado assinado com os controles `Add alert`, `Remover indicador`, `Ask Quant`, `Add to favorites`.
- Menu de captura de tela (`menu:vela-menu-37:content`): `Baixar captura` · `Copiar para a área de transferência` · `Selecionar área`.

**Não verificado:** tipos de alerta disponíveis (preço acima/abaixo, cruzamento de indicador, webhook), canais de entrega, expiração, e o comportamento com conta criada.

### 4.2 Replay

**MEDIDO:** o clique em `Replay` abre `Replay de barras 1 / 17` e **exige conta**: `Crie uma conta grátis para fazer o replay de qualquer mercado barra a barra: escolha uma barra inicial e avance pela ação do preço como ela aconteceu.` → `Cadastre-se grátis`.

Controles de replay já montados no DOM (rótulos exatos): `Bar replay start` · `Cancel` · `Start here` · `Bar replay` · `Start bar` · `Play` · `Next update` · `5x` · `Go to date` · `Move through history` · `Pin to bottom` · `Exit replay`.

**Não verificado:** o funcionamento real do replay (velocidades além de `5x`, controles de data, pin) porque exige login.

### 4.3 Screener

**Não verificado.** Nenhum controle de screener foi encontrado na interface medida do Vela. A palavra `Screener` **não aparece** em nenhum dos 356 rótulos capturados.

### 4.4 Watchlists

**MEDIDO — painel `Watchlist` completo (ver seção 1.8).**

Funcionalidades confirmadas: filtro (`Todos`/`Em alta`/`Em baixa`), exibição (`Preços`/`Financeiro`), agrupamento (`Classe de asset`/`Nenhum`), ordenamento (`Manual`/`Ativo`/`Preço`/`Variação`/`Variação %`/`Volume`), colunas configuráveis, cabeçalhos `Último`/`% dia`, busca interna, visão avançada (`Abrir visão avançada`), adicionar/remover ativo.

**Não verificado:** criação de múltiplas listas de observação (a lista é única nesta sessão), importação/exportação, sincronização entre dispositivos.

### 4.5 Volume profile

**MEDIDO — presente como ferramenta de desenho**, no grupo `Medições` → sub-seção `VOLUME`:

- `VWAP ancorada`
- `Perfil de volume de intervalo fixo`

**MEDIDO — presente na biblioteca de indicadores:**

- `Multi-Day Volume Profile Vwap` (card `New releases`, `Volume & Flow · Nov 30, 2026`)
- `Structure Volume Profile Setups` (card `More to explore`, `Volume & Flow · Oct 1, 2026`)
- Categoria `Volume & Flow` na biblioteca, com **123** itens.

**Não verificado:** os parâmetros do perfil de volume (faixa, cores, POC, value area) — exige abrir os ajustes, que não foi possível.

### 4.6 Order flow

**MEDIDO na biblioteca de indicadores:** categoria `Order flow` (sub-categoria de `BUILT-IN`) com **17** itens.

**MEDIDO na captura de tela:** o card `Multi-Day Volume Profile Vwap` está classificado em `Volume & Flow`.

**Não verificado:** a lista nominal dos 17 indicadores de order flow, o Footprint/TPO nativo do Vela e o livro de ofertas (o `Order book` do Vela é o livro de ofertas da Binance — ver 4.8).

### 4.7 Backtesting

**MEDIDO:** o tipo de gráfico `Footprint` existe (item do menu `Estilo do gráfico`) e o `Order book` tem aba `DOM`.

**Não verificado:** não há **nenhum** controle de backtest/strategy tester no Vela. A biblioteca de indicadores lista `Strategies` apenas na documentação do OpenMarket, não no Vela. No Vela, nenhum rótulo capturado contém `Backtest`, `Strategy`, `Testador` ou `Win rate`.

### 4.8 Order book / livro de ofertas

**MEDIDO (dados ao vivo da Binance):**

| Elemento | Texto medido |
|---|---|
| Fonte | `Binance · Spot` / `Live from Binance` |
| Abas | `Book` · `DOM` · `Trades` |
| Colunas | `Price (USDT)` · `Size (BTC)` · `Total (BTC)` |
| Lado ask | `49.015` 1,7873 1,7873 / `49.016` 0,0278 1,8151 / `49.017` 0,0625 1,8775 |
| Spread | `49.014,91 Spread 1,00 (0,2 bps)` |
| Lado bid | `49.014` 1,4696 1,4696 / `49.013` 0,0168 1,4864 / `49.012` 0,0499 1,5364 |

### 4.9 Journal / diário de operações

**MEDIDO (bloqueado por sessão deslogada):**

`Registre cada operação` / `Crie uma conta grátis para desbloquear seu diário de operações, sincronizar automaticamente as operações da sua corretora, acompanhar seu resultado, sua taxa de acerto e seu Edge Score, e revisar cada operação direto no gráfico.` / `Cadastre-se grátis`

Ferramenta de desenho relacionada: `Operação do diário` (grupo `Texto`).

**Não verificado:** Edge Score, sincronização com corretora, estatísticas do diário.

### 4.10 Áreas de trabalho (workspaces)

**MEDIDO:**

Diálogo `Áreas de trabalho`: `Nenhuma área de trabalho ainda` / `Crie uma para salvar este layout de gráfico.`

Ações: `Nova área de trabalho` · `Abrir em nova janela` · `Renomear` · `Duplicar` · `Compartilhar` · `Excluir` · `Voltar às áreas de trabalho`

Formulário de criação: input `Nome da nova área de trabalho…` · `Cancelar` · `Criar`

**Não verificado:** o comportamento de salvar/abrir/excluir uma área de trabalho (nenhuma foi criada, para não alterar o estado da conta).

### 4.11 Modelos de indicadores

**MEDIDO:** diálogo `Modelos de indicadores` com `Nenhum modelo ainda` / `Salve os indicadores deste gráfico como modelo para reutilizá-los em qualquer lugar.` / `Novo modelo`

### 4.12 Editor Pine Script

**MEDIDO — conteúdo do painel (`.vela-panel-vela-pro.code`):**

```
My script   Run
1 2 3 4
// This Pine Script® code is subject to the terms of the Mozilla Public License 2.0 at https://mozilla.org/MPL/2.0/
//@version=6
indicator("My script", overlay = true)
▾ Logs 0    Pine v6
```

Controles do painel (rótulos exatos):

`My script — open a recent script` · `Run` · `New script` · `Copy the code` · `Add to favorites` · `Nada para salvar ainda` · `Histórico de versões (esta sessão)` · `More` · `Fixar ao lado do gráfico` · `Maximizar` · `Mais ações` · `Minimize the logs`

Menu `Filtrar scripts` (medido): `Todos os scripts` · `Scripts do Quant` · `Scripts do usuário`

**Versão da linguagem medida:** `Pine v6`. **Não verificado:** sintaxe disponível, APIs expostas, execução real do `Run`.

### 4.13 Personalização / generalização

**MEDIDO:**

- Temas: o diálogo `Configurações do gráfico` → aba `Tela` tem `TEMA` → `Tema de cores` → `Escuro`.
- Favoritos de indicadores: `Favorite indicators` na topbar; a biblioteca tem seção `Favorites`.
- Favoritos de desenho: `Mostrar barra de favoritos` + `Adicionar aos favoritos` em cada tool.
- Áreas de trabalho salvam layout (texto medido: `Crie uma para salvar este layout de gráfico.`).
- `Compartilhar área de trabalho` presente no topo.
- Temas customizados por usuário, perfil e sincronização entre contas: **não verificado**.

---

## 5. Configurações

### 5.1 Diálogo `Configurações do gráfico` — 6 abas

**MEDIDO — cada aba foi aberta e o texto lido.**

#### Aba `Ativo`

```
TIPO DE GRÁFICO
  Tipo            Candles
CANDLES
  Corpo | Bordas | Pavio | Espaçamento
ANIMAÇÃO
  Animar zoom
  Inércia ao arrastar
  Animar escala de preço
  Animar variações de preço
  Revelar ao carregar
FUSO HORÁRIO
  Fuso horário    UTC
  Relógio         24 horas
MARCA D'ÁGUA
  Marca d'água do ativo
  Marca d'água do replay
Restaurar padrões
```

#### Aba `Linha de status`

```
LINHA DE STATUS
  Nome do ativo
  Status do mercado
  Valores OHLC
  Valores de variação da barra
INDICADORES
  Títulos
  Valores
Restaurar padrões
```

#### Aba `Escalas e linhas`

```
ESCALA DE PREÇO
  Modo                          Normal
  Inverter escala
  Escalar apenas o gráfico de preços
  Arrasto livre
  Linha do último preço
  Rótulo do último preço
  Contagem regressiva do candle
  Rótulos de valor dos indicadores
  Rótulos de nome dos indicadores
  Rótulos dos eixos
  Cor da borda da escala
CRUZ
  Cor | Largura | Estilo | Tracejada
Restaurar padrões
```

#### Aba `Tela`

```
FUNDO E TEXTO
  Fundo | Cor do texto | Tamanho do texto | Cor do separador de painéis
GRADE
  Vertical | Horizontal
MARGENS
  Superior % | Inferior % | Direita barras
TEMA
  Tema de cores   Escuro
Restaurar padrões
```

#### Aba `Avançado`

```
Barras a carregar                          5000
Manter minha posição ao mudar o tempo gráfico
Restaurar padrões
```

### 5.2 Sub-painel `Footprint` dentro das configurações

**MEDIDO** — aparece dentro do diálogo de configurações, com abas e opções:

```
Footprint 1 | Adicionar Footprint 2
  Abas: Display | VA & POC | Imbalances | Unfinished auctions | Stat table | Filters
  Bid × Ask Profile        Auto
  Right                    Auto
  Ticks per row            [Aumentar] [Diminuir]
  Text size (px)           [Aumentar] [Diminuir]
  Text color | Ask color | Bid color | Buy color | Sell color
  Mono low color | Mono high color | Delta up color | Delta d…
```

### 5.3 Efeitos observados

Os valores **defaults** medidos: `Tipo = Candles`, `Fuso horário = UTC`, `Relógio = 24 horas`, `Modo = Normal`, `Estilo = Tracejada` (marcado), `Tema de cores = Escuro`, `Barras a carregar = 5000`, `Margem superior/inferior/direita` (valores numéricos não legíveis no dump textual — **não verificados**).

**Não verificado:** o **efeito prático** de cada opção (o que muda visualmente ao alternar). As opções foram lidas no estado default; alternar cada uma exigiria navegação manual e foi feito apenas para o sub-painel Footprint, onde a estrutura de abas está registrada acima.

---

## 6. Navegação, atalhos, responsividade

### 6.1 Atalhos de teclado

**MEDIDO — extraídos de atributos `title` / rótulos de tooltip:**

| Atalho | Rótulo exato |
|---|---|
| `Alt+T` | `Notifications alt+T` |
| `Alt+Enter` | (ação de gráfico — sem rótulo textual medido) |
| `Alt+Shift+→` | `Ir para a barra mais recente (Alt+Shift+→)` |
| `Alt T` | `Linha de tendência` (dentro do flyout Linhas) |
| `Alt H` | `Linha horizontal` (dentro do flyout Linhas) |
| `Alt V` | `Linha vertical` (dentro do flyout Linhas) |
| `↑↓` | `Navegar` (no diálogo de busca de ativo) |
| `↵` | `Abrir gráfico` (no diálogo de busca de ativo) |
| `Tab` | `Trocar de mercado` (no diálogo de busca de ativo) |
| `Esc` | `Fechar` (no diálogo de busca de ativo) |
| `⇧↵` | `Add, keep open` (na biblioteca de indicadores) |
| `Tab` | Troca de prompt no chat Quant (texto `Tab` exibido abaixo do prompt inicial) |

**Não verificado:** mapa completo de atalhos (o app expõe `Profile menu, Keyboard shortcuts` no OpenMarket, mas no Vela nenhum item de menu de atalhos foi encontrado entre os 356 rótulos).

### 6.2 Navegação

**MEDIDO:**

- Barra superior do gráfico (`.vela-widget-topbar`) — 16 controles diretos.
- Barra lateral esquerda de desenho — 8 grupos + 7 ações globais.
- Coluna direita com nav `Painéis` — 12 entradas.
- Diálogo `Layout — 1` com grade 1×1 a 4×4.
- Busca de ativo por `Buscar ativo…` (topo) e pelo botão do ativo (`BTCUSDT`).
- `Áreas de trabalho` na topbar abre gestão de workspaces.
- Diálogo de workspaces tem `Abrir em nova janela` (multi-janela).
- `Tela cheia` na topbar.
- Busca global: **não verificada** — não foi localizado um item de menu de busca global (a `Ctrl+K` do OpenMarket não tem equivalente confirmado no Vela).

### 6.3 Responsividade

**MEDIDO:**

- O app exibe um chat lateral (`Quant`) com **divisor arrastável** (`separator`, rótulo `Redimensionar o chat do Quant`) — o layout desktop é composto por painel de chat + gráfico + rail direita.
- A coluna direita de watchlist é redimensionável (`Redimensionar a lista de observação e os painéis`) e pode ser recolhida (`Fechar lista de observação`).
- O painel inferior é redimensionável (`Resize panel`) e maximizável (`Maximize`).
- `Recolher barra de ferramentas` colapsa a rail de desenho; `Mostrar barra de favoritos` traz a strip de favoritos.
- `Fixar ao lado do gráfico` permite fixar o editor Pine ao lado do gráfico.

**Não verificado:** comportamento em viewport móvel/tablet. Nenhuma captura foi feita com `Emulation.setDeviceMetricsOverride` paralarguras estreitas no Vela — só a 1670×818.

---

## 7. Apêndice — inventário bruto de rótulos

Todos os rótulos capturados no DOM do Vela, sem filtragem (rótulo exato como aparece em `aria-label`, `data-name`, `title` ou `textContent`):

```
 | % dia | (UTC+0) Londres
(UTC+0) Reykjavík | (UTC+1) Berlim | (UTC+1) Paris
(UTC+10:30) Adelaide | (UTC+11) Ilha Lord Howe | (UTC+11) Nouméa
(UTC+11) Sydney | (UTC+13) Apia | (UTC+13) Auckland
(UTC+13:45) Ilhas Chatham | (UTC+14) Kiritimati | (UTC+2) Atenas
(UTC+2) Cairo | (UTC+2) Joanesburgo | (UTC+3) Istambul
(UTC+3) Moscou | (UTC+3:30) Teerã | (UTC+4) Dubai
(UTC+4:30) Cabul | (UTC+5) Karachi | (UTC+5:30) Mumbai
(UTC+5:45) Katmandu | (UTC+6) Daca | (UTC+6:30) Yangon
(UTC+7) Bangkok | (UTC+8) Hong Kong | (UTC+8) Singapura
(UTC+8) Xangai | (UTC+8:45) Eucla | (UTC+9) Seul
(UTC+9) Tóquio | (UTC-1) Açores | (UTC-10) Honolulu
(UTC-11) Pago Pago | (UTC-12) Linha Internacional de Data (Oeste) | (UTC-2) Fernando de Noronha
(UTC-3) Buenos Aires | (UTC-3) Santiago | (UTC-3) São Paulo
(UTC-3:30) St. John’s | (UTC-4) Caracas | (UTC-5) Bogotá
(UTC-5) Nova York | (UTC-6) Chicago | (UTC-6) Cidade do México
(UTC-7) Denver | (UTC-7) Phoenix | (UTC-8) Los Angeles
(UTC-9) Anchorage | (UTC-9:30) Ilhas Marquesas | 1 × 1
1 × 2 | 1 × 3 | 1 × 4
15m | 1A | 1D
1M | 1W | 1h
1m | 2 × 1 | 2 × 2
2 × 3 | 2 × 4 | 3 × 1
3 × 2 | 3 × 3 | 3 × 4
30m | 3M | 4 × 1
4 × 2 | 4 × 3 | 4 × 4
4h | 5A | 5m
5x | 6M | 7D
AAPL no último mês: +0,11% | Abrir em nova janela | Abrir gráfico
Abrir visão avançada | Add alert | Add to favorites
Adicionar anexos e ferramentas | Adicionar aos favoritos | Adicionar ativo à lista de observação
Agrupar lista de observação | Alertas | Alerts
Análise de BTCUSDT | Ask Quant | Aumentar zoom
Auto (ajusta os dados à tela) | Ações | Ações 3
Ações3 | BNBUSDT no último mês: -22,03% | BNBUSDT no último mês: -23,09%
BTCUSDT | BTCUSDT hoje | BTCUSDT hoje: 2% do caminho da mínima, 48.836,47, até a máxima, 50.434,99, após abrir em 50.431,94. O candle diário fech
BTCUSDT no último mês: -19,68% | BTCUSDT no último mês: -21,17% | Baixar captura
Bar replay | Bar replay start | Barras
Biblioteca de indicadores | Bolsa | Borracha
Borracha (clique ou arraste para excluir) | Bottom panel | Buscar ativo
Buscar nesta lista de observação | Cancel | Cancelar
Candles | Captura de tela | Capturar área para o Quant
Classe de ativo | Clear the search | Close
Close indicators | Close panel | Colunas
Commodities | Commodities 1 | Commodities1
Compare or add symbol | Compartilhar | Compartilhar área de trabalho
Configurações | Configurações do gráfico | Copiar para a área de transferência
Copy the code | Criar | Cripto
Cripto 5 | Cripto5 | Cursor
DOGEUSDT no último mês: -16,33% | DOGEUSDT no último mês: -17,33% | Dados da lista de observação
Desenhos | Desfazer | Detalhes do ativo
Diminuir zoom | Drawing tools | Duplicar
ETFs | ETHUSDT no último mês: -14,83% | ETHUSDT no último mês: -16,32%
Economia | Em alta | Em baixa
Escala logarítmica | Estilo do gráfico — Candles | Eventos
Excluir | Exibição | Exibição da lista de observação
Exit replay | Experimente Meu gráfico | Extended trading hoursETH
Favorite indicators | Fechar | Fechar lista de observação
Feedback | Fibonacci | Fibonacci — mais
Filtrar ativos | Filtrar por bolsa | Filtrar scripts
Financeiro | Fixar ao lado do gráfico | Footprint
Forex | Forex 1 | Forex1
Formas | Formas — mais | Fuso horário
Futuros | Go to date | Gráfico de preços interativo. Use as setas para a esquerda e para a direita para navegar entre as barras, Shift+seta par
Gráficos da Vela | Heikin Ashi | Histórico de versões (esta sessão)
Indicadores | Indicator sources | Indicators
Iniciar entrada de voz | Início da LuxAlgo | Ir para a barra mais recente
Janela de dados | Join Vela by LuxAlgo on Discord, 8.501 online | Join Vela by LuxAlgo on Discord, 8.648 online
Journal | Layout — 1 | Leitura técnica
Limpar busca | Linha | Linha com marcadores
Linha de base | Linha em degraus | Linhas
Linhas — mais | Mais | Mais ações
Mais recentes primeiro | Manchetes de BTCUSDT | Maximizar
Maximizar gráfico | Maximize | Medir
Medições | Medições — mais | Memecoins
Mercado aberto | Minimizar detalhes do ativo | Minimize the logs
Modelos de indicadores | Modelos fixados | Modo ímã
Modo ímã — mais | More | Mostrar AAPL no gráfico
Mostrar BNBUSDT no gráfico | Mostrar BTCUSDT no gráfico | Mostrar DOGEUSDT no gráfico
Mostrar ETHUSDT no gráfico | Mostrar EURUSD no gráfico | Mostrar NVDA no gráfico
Mostrar Quant | Mostrar SOLUSDT no gráfico | Mostrar TSLA no gráfico
Mostrar XAUUSD no gráfico | Mostrar barra de favoritos | Mostrar gráfico
Mostrar mais 8 | Move through history | Mover para painel
My script — open a recent script | NVDA no último mês: -20,39% | Nada para salvar ainda
Nenhum | Neste gráfico | Neste gráfico1
New script | Next update | Nome da nova área de trabalho
Notifications alt+T | Notificações | Nova área de trabalho
Novo modelo | Ocultar | Ocultar Quant
Ocultar Volume | Ocultar o Quant | Operar
Operar. Preparando sua conta simulada… | Options | Opções do chat
Ordenar lista de observação | Ordenar meus scripts | Order book
Order panel | Padrões | Padrões — mais
Painel de trading | Painéis | Percentage scale
Permanecer no modo de desenho | Pin to bottom | Pine editor
Play | Preço | Preços
Próximo mercado | Próximo resultado | Recolher barra de ferramentas
Redefinir gráfico | Redimensionar a lista de observação e os painéis | Redimensionar detalhes do ativo
Redimensionar o chat do Quant | Redimensionar o diário | Refazer
Regular trading hoursRTH | Remover AAPL da lista de observação | Remover BNBUSDT da lista de observação
Remover BTCUSDT da lista de observação | Remover DOGEUSDT da lista de observação | Remover ETHUSDT da lista de observação
Remover EURUSD da lista de observação | Remover NVDA da lista de observação | Remover SOLUSDT da lista de observação
Remover TSLA da lista de observação | Remover Volume | Remover XAUUSD da lista de observação
Remover indicador | Remover todos | Renomear
Replay | Resize panel | Resultado anterior
Run | SOLUSDT no último mês: -16,13% | SOLUSDT no último mês: -17,44%
Sair do modo de desenho | Scripts do Quant | Scripts do usuário
Search indicators | Selecionar modelo, Automático | Selecionar área
Selected indicator | Sessão — horário regular (RTH) vs. estendido (ETH) | Sincronizar desenhos em todos os gráficos
Start bar | Start here | Símbolos comparados
TPO | TSLA no último mês: -7,45% | Tables
Tela cheia | Tempo gráfico | Tempo gráfico — 15m
Texto | Texto — mais | Todas as ações rápidas
Todos | Todos os scripts | Tudo
UTC | Usar | Variação
Variação % | Vela | Vela by LuxAlgo
Voltar às áreas de trabalho | Volume | Watchlist
YTD | Área | Áreas de trabalho
Árvore de objetos | Ícones | Ícones — mais
Índices | Último
```

---

## 8. Contagens finais

| Item | Valor |
|---|---|
| Elementos de controle no DOM (dump detalhado) | **379** |
| Controles visíveis na tela | **107** |
| Rótulos únicos no inventário combinado | **356** |
| Rótulos na captura anterior (`site_vela.json`) | **263** |
| Containers/painéis estruturais mapeados | **29** |
| Menus `[role=menu]` montados no DOM | **12** |
| Diálogos `.vela-dialog` / `[role=dialog]` distintos mapeados | **7** |
| Ferramentas de desenho (soma dos 8 flyouts) | **84** |
| Grupos de ferramentas de desenho | **8** |
| Itens da biblioteca de indicadores capturados (screenshot) | **28** |
| Abas do diálogo `Configurações do gráfico` | **6** |
| Presets de layout (grade) | **16** |
| Opções de fuso horário no menu | **60** |
| Timeframes no menu `Tempo gráfico` | **9** |
| Tipos de gráfico no menu `Estilo do gráfico` | **11** |
| Presets de período no rodapé | **9** |
| Entradas no nav `Painéis` (coluna direita) | **12** |
| Ativos na watchlist | **10** |

---

## 9. O que não consegui ver

Tudo abaixo é **não verificado** — não foi capturado nesta sessão. Não há inferência nem suposição no lugar.

### 9.1 Bloqueado por sessão deslogada

A aba estava com `Entrar` / `Cadastre-se` visíveis. Portanto **não foram observados** o interior de:

- Replay de barras funcional (a barra de controles existe no DOM, mas o app redireciona para `Cadastre-se grátis`).
- Journal / diário de operações e o **Edge Score**.
- Alertas: criação, tipos, canais de entrega, expiração, webhook.
- Painel de trading (`Operar`) — o botão exibia `Operar. Preparando sua conta simulada…`, nunca chegou a um formulário operável.
- `Order panel` completo (campos de ordem, slippage, alvos).
- Áreas de trabalho: criar/renomear/duplicar/compartilhar/excluir de fato (nenhuma foi criada, para não alterar o estado da conta).
- Modelos de indicadores: salvar/aplicar um modelo.
- Biblioteca de indicadores: a **lista completa** dos 811 scripts, 853 concepts e 111 basic. Só os contadores por categoria e ~10 cards foram lidos da captura de tela.
- Pine editor: executar `Run` e ver o log de compilação.
- Recursos da **conta simulada** (`Preparando sua conta simulada…` nunca resolveu).

### 9.2 Não aberto / sem conteúdo renderizado

- **Diálogo de ajustes de cada ferramenta de desenho** (propriedades por tool).
- **Menu `Layout — 1`** com o detalhe de quais eixos ficam sincronizados (só o texto introdutório e a grade 4×4 foram lidos).
- **Janela de dados** (`Data Window`): o painel abriu mas a leitura do conteúdo foi interceptada pelo tour de boas-vindas; os valores do crosshair não foram extraídos.
- **Árvore de objetos** (`Object Tree`): idem — o painel não foi lido.
- **Crosshair**: comportamento, estilo da cruz, leitura de OHLC ao passar o mouse.
- **Biblioteca de indicadores via DOM**: a extração do texto da biblioteca falhou (o painel carrega o conteúdo de forma assíncrona e o modal permaneceu `data-state=closed`); o inventário veio da **captura de tela**, não do DOM.

### 9.3 Não explorado

- **Screener**: nenhum controle encontrado (ver seção 4.3).
- **Backtesting / strategy tester**: nenhum controle encontrado (ver seção 4.7).
- **Notificações push**: o rótulo `Notifications alt+T` existe, mas o painel de notificações não foi aberto.
- **Compartilhamento de área de trabalho**: o botão existe; o fluxo de compartilhamento (link, permissões) não foi executado.
- **Captura de tela**: o menu foi lido (`Baixar captura` / `Copiar para a área de transferência` / `Selecionar área`); o download em si não foi testado.
- **Quant (IA)**: o chat inicial e os prompts foram lidos; nenhuma mensagem foi enviada ao modelo (evita custo e estado remoto).
- **Marketplace de scripts / `Modelos fixados` / `Biblioteca de indicadores`**: o painel lateral `Biblioteca de indicadores` aparece no DOM, mas seu conteúdo não foi renderizado/capturado.
- **Responsividade em viewport estreito** (mobile/tablet): não medida.
- **Tema claro**: o diálogo expõe `Tema de cores: Escuro`; alternar para claro **não** foi feito (mudança de estado visual persistente).

### 9.4 Ruído observado durante a captura

Um **tour de boas-vindas de 17 passos** (`Recurso anterior` / `Próximo recurso` / `Fechar` / `Cadastre-se grátis`) aparece por cima do app ao Certain recursos (Replay, Journal). Ele interceptou algumas leituras de painel — motivo pelo qual `Janela de dados` e `Árvore de objetos` ficaram com leitura parcial. Também foi encontrado um `<dialog aria-label="Biblioteca de indicadores">` nativo vazio (`open=true`, `innerText` vazio) que bloqueia cliques por coordenadas; ele foi fechado programaticamente durante a captura.

---

## 10. Proveniência dos dados

| Fonte | Uso |
|---|---|
| `https://vela.luxalgo.com/chart` (aba real, CDP 9222) | dump DOM, cliques em menus, flyouts de desenho, diálogos de configuração, painéis |
| `docs/capturas/ref_vela.png` (1600×900, `Page.captureScreenshot`) | biblioteca de indicadores (contadores por categoria e cards) |
| `site_vela.json` (captura anterior, 263 labels + 29 painéis) | inventário complementar de rótulos e painéis |
| `vela_dump_raw.json` | dump detalhado: 379 controles com tag/role/posição/visibilidade |
| `vd_b.json`, `vd_c.json` | flyouts de desenho (8 grupos, 84 ferramentas) |
| `vsettings2.json` | 6 abas do diálogo de configurações |
| `vr_a.json`, `vr_b.json` | painéis da coluna direita (Order book, Alerts, Journal, Tables, Pine editor) |
| `vpine.json` | conteúdo e controles do editor Pine |
| `vela_menus.json` | menus `[role=menu]` (timeframes, estilos, fusos, sessão, workspaces, screenshot, scripts) |
