# INTERACTION_GUIDELINES — Chartix

> Ergonomia do terminal: drag-and-drop, redimensionamento, painéis recolhíveis, atalhos,
> menus contextuais, navegação por teclado e preferências persistentes.
> Tokens em `DESIGN_SYSTEM.md`; componentes em `COMPONENT_LIBRARY.md`.

---

## 1. Princípio da interação

O Chartix é uma ferramenta de uso contínuo. A interação é projetada para **reduzir o número
de ações por unidade de tempo**, não para encher a tela de animação.

| Princípio | Consequência prática |
|---|---|
| **O gráfico nunca é interrompido** | Painel, menu e tooltip abrem **ao lado** ou **sobre outra área**, nunca sobre o canvas durante a leitura |
| **A mão no mouse, o olho no dado** | Tudo que for frequente é acessível com 1 clique. Tudo que for raro vai para menu ou atalho |
| **Nada se perde** | Fechar painel, trocar de layout e limpar tudo são reversíveis ou confirmados |
| **O estado é óbvio** | Modo ativo, objeto selecionado e painel aberto são visíveis sem passar o mouse |
| **Preferência é do usuário** | Tudo que é ajustável é persistido e restaurado |

---

## 2. Áreas de interação e sua política de sobreposição

| Elemento | Pode cobrir o gráfico? | Posição |
|---|---|---|
| Painel lateral (dock) | Não | Direita, 300 px, empurra o conteúdo |
| Trilho de ferramentas | Não | Esquerda, 44 px |
| Barra de objeto flutuante | **Sim** | Sobre o gráfico, ancorada ao objeto selecionado |
| Menu contextual | **Sim** | Junto ao cursor, dentro da viewport |
| Tooltip | **Sim** | Adjacente ao elemento |
| Toast | Não | Canto inferior direito, acima da barra inferior |
| Modal | Sim (com scrim) | Centralizado |
| Barra inferior / seletor de períodos | Não | Fixa no rodapé |

**Regra dura:** a **barra OHLC** e o **cabeçalho do gráfico** nunca são cobertos. São o
referência de leitura contínua.

---

## 3. Drag-and-drop

### 3.1 Objetos de desenho

| Aspecto | Especificação |
|---|---|
| Alvo de captura | Toda a forma, não só a borda; zona de captura ≥ 6 px ao redor do traço |
| Feedback |while dragging, a forma segue o cursor com o **preço e a data** exibidos em tag |
| Ímã | Ativado por padrão (`cfg-magnet` já existe): o ponto encaixa no preço mais próximo |
| Extensão | As âncoras da forma são arrastáveis **independentemente** (já implementado em `drawings.ts`) |
| Grid | Deslocamento mínimo de 1 px de tela; sem snap por padrão (a grade só guia a olho) |
| Cancelamento | `Esc` durante o arraste cancela e restaura a posição original |
| Fim | Ao soltar, o objeto é serializado e persistido por ativo |

### 3.2 Painéis e guias

| Alvo | O que arrasta | Restrição |
|---|---|---|
| Divisor horizontal do painel inferior | Altura do painel | 60 px – 400 px |
| Divisor vertical do dock | Largura do dock | 240 px – 480 px |
| Barra de objeto flutuante | Posição da barra | Fica dentro da área do gráfico; volta à posição padrão ao recarregar |
| Aba do dock | Corpo do painel na ordem do usuário | Reordenar abas persiste em `localStorage` |

### 3.3 Regras de drag-and-drop

1. **Elemento arrastável tem `cursor: grab`**, e `grabbing` durante o arraste.
2. **Handle explícito** (`⠿` hoje — deve virar ícone SVG de 6 pontos) em componentes
   complexos, para não competir com o clique.
3. Durante o arraste, o alvo de drop recebe **realce** (`--bg-active`) quando válido e
   **cursor `not-allowed`** quando inválido.
4. A área de drop nunca é redimensionada em antecipação — só no `drop`.
5. Teclado tem **equivalente** para toda operação de drag: mover a barra de objeto com
   setas quando focada, redimensionar painel com `↑`/`↓`.

---

## 4. Redimensionamento

| Elemento | Como | Mínimo | Máximo | Persistência |
|---|---|---|---|---|
| Painel inferior | Divisor arrastável no topo | 60 px | 400 px | `localStorage` |
| Dock direito | Divisor arrastável na borda esquerda | 240 px | 480 px | `localStorage` |
| Barra OHLC | — | 26 px | 26 px | fixa |
| Colunas da tabela | Sem resize manual | — | — | — |

**Comportamento durante o arraste:**
- A área afetada é redimensionada **em tempo real** (sem preview fantasma).
- O cursor assume `col-resize` / `row-resize`.
- Ao soltar, a transação é salva e o layout é re-renderizado.
- Duplo clique no divisor **restaura o tamanho padrão**.

**Durante o arraste de coluna da tabela**, o texto não quebra: `white-space: nowrap` +
overflow com tooltip.

---

## 5. Painéis recolhíveis

### 5.1 Catálogo

| Painel | Recolher | Onde fica o botão | Estado ao recolher |
|---|---|---|---|
| Dock direito | Sim | Borda esquerda do dock | Botão de 32 px na borda direita do gráfico |
| Trilho de ferramentas | Sim | Topo do trilho | Botão flutuante de 32 px no canto inferior esquerdo |
| Barra de ferramentas flutuante | Sim | Botão na própria barra | some |
| Painel inferior (RSI) | Sim | Botão no cabeçalho do painel | Divisor permanece, com altura 0 |
| Barra OHLC | Não | — | — |
| Barra inferior | Não | — | — |

### 5.2 Comportamento

1. Recolher **não** destrói estado. O conteúdo permanece montado; só a área é recolhida.
2. A transição é de **200 ms** em `grid-template-rows` (não em `height`), evitando
   "pulo" do conteúdo adjacente.
3. O botão de recolher **permanece visível** — um painel recolhido sem afordância de
   reabrir é um painel perdido.
4. `aria-expanded` reflete o estado.
5. A preferência persiste por usuário.

---

## 6. Atalhos de teclado

### 6.1 Mapa completo

| Tecla | Ação | Contexto |
|---|---|---|
| `Ctrl/⌘ + K` | Focar a busca de ativo | Global no terminal |
| `Ctrl/⌘ + /` | Abrir a lista de atalhos | Global no terminal |
| `Esc` | Fechar menu / modal / tooltip; cancelar arraste; sair da ferramenta | Global |
| `↑` `↓` | Navegar na lista de resultados da busca | Busca focada |
| `Enter` | Abrir o ativo selecionado | Busca focada |
| `1` … `9` | Trocar de timeframe (1m, 5m, 15m, 1h, 4h, 1d…) | Gráfico em foco |
| `Space` | Alternar play/pause do replay | Replay ativo |
| `→` | Passo à frente no replay | Replay ativo |
| `←` | Passo atrás no replay | Replay ativo |
| `Ctrl/⌘ + Z` | Desfazer | Desenhos |
| `Ctrl/⌘ + Shift + Z` ou `Ctrl/⌘ + Y` | Refazer | Desenhos |
| `Delete` / `Backspace` | Excluir objeto selecionado | Objeto selecionado |
| `Ctrl/⌘ + D` | Duplicar objeto selecionado | Objeto selecionado |
| `Ctrl/⌘ + L` | Bloquear / desbloquear objeto | Objeto selecionado |
| `Ctrl/⌘ + H` | Mostrar / ocultar objeto | Objeto selecionado |
| `Ctrl/⌘ + Shift + H` | Ocultar todos os objetos | Gráfico |
| `V` | Cursor | Ferramentas |
| `C` | Cruz | Ferramentas |
| `Alt + T` | Linha de tendência | Ferramentas |
| `Alt + H` | Linha horizontal | Ferramentas |
| `Alt + R` | Retração de Fibonacci | Ferramentas |
| `Ctrl/⌘ + B` | Mostrar / ocultar watchlist | Dock |
| `Ctrl/⌘ + Shift + L` | Gerenciador de layouts | Painéis |
| `Ctrl/⌘ + Shift + R` | Iniciar replay | Painéis |
| `Ctrl/⌘ + Shift + B` | Rodar backtest | Painéis |
| `?` | Mostrar atalhos | Gráfico em foco |

### 6.2 Regras de implementação

1. **O teclado nunca é bloqueado** por campo de texto: o handler global já ignora
   `INPUT`, `TEXTAREA` e `SELECT` — manter esse comportamento.
2. `Esc` no primeiro nível (fecha o que está aberto) e no segundo nível (cancela a
   ferramenta ativa). **Nunca** impede a ação de um elemento nativo.
3. Atalhos com `Alt` ou `Ctrl/⌘` não colidem com o navegador.
4. Todo atalho é **descobrivível**: a lista de atalhos (`Ctrl/⌘ + /`) é a fonte, e os
   tooltips de botão relevantes mostram o atalho.
5. O atalho de um botão aparece no tooltip no formato do sistema: `⌘K` no macOS,
   `Ctrl+K` em Windows/Linux.
6. Navegação por teclado em menus e abas segue o padrão ARIA: `↑`/`↓` em `role="menu"`,
   `←`/`→` em `role="tablist"`, `Home`/`End` no início/fim.

### 6.3 Estado atual

O `motor.ts` implementa hoje apenas 3 atalhos: `Esc` (cancela ferramenta), `Delete` /
`Backspace` (exclui desenho) e `Ctrl/⌘+Z` (desfazer). O restante da tabela acima é
**especificação nova**, a ser implementada.

---

## 7. Menus contextuais

### 7.1 Quando abrir

| Alvo | Menu |
|---|---|
| Clique direito no canvas vazio | Reframe, Salvar imagem, Configurar gráfico, Adicionar alerta neste preço, Limpar drawings |
| Clique direito em objeto | Editar cor, Espessura, Traço, Opacidade, Trazer para frente, Enviar para trás, Duplicar, Bloquear, Ocultar, Excluir |
| Clique direito em série da legenda | Cor da série, Ocultar série, Remover indicador |
| Clique direito em linha da watchlist | Abrir, Remover, Criar alerta |

### 7.2 Comportamento

1. Abre no `contextmenu` (clique direito), com `preventDefault`.
2. **Posicionamento dentro da viewport**: prefere direita e abaixo do cursor; se não
   couber, inverte horizontal ou verticalmente.
3. **Foco automático** no primeiro item.
4. Navegação por `↑`/`↓`; `Enter` executa; `Esc` fecha e devolve o foco ao canvas.
5. Fecha ao clicar fora, ao rolar o gráfico, ao mudar de objeto ou ao pressionar `Esc`.
6. `role="menu"`, `aria-label` descritivo.
7. Item destrutivo (Excluir) em `--down` e **separado** por divisor.
8. Submenu (ex.: "Mais gráficos →") abre em hover **e** em `→`.

### 7.3 Menus suspensos da barra superior

Os grupos "Ferramentas", "Painéis" e "Layouts" abrem **dropdown** (não menu
contextual):

- Abre em clique; alterna em novo clique.
- `Esc` fecha e devolve o foco ao botão.
- `aria-expanded` no botão; `aria-haspopup="menu"`.
- Fecha ao clicar fora ou ao navegar para outra página.

---

## 8. Navegação por teclado

### 8.1 Ordem de tabulação

A ordem do DOM já deve refletir a ordem visual:

```
marca → busca → timeframes → ferramentas → estudos → painéis → status
     → dock (abas → conteúdo) → gráfico (crosshair, objetos)
     → painel inferior → barra inferior
```

- O canvas do gráfico recebe **1 ponto de tabulação** e é operável por teclado
  (setas movem o crosshair, `+`/`-` mudam o zoom).
- Elementos do canvas que não são focáveis **não recebem `tabindex`**.
- `tabindex="0"` apenas em: canvas, divisor redimensionável, painel de dados, item
  selecionado do canvas.

### 8.2 Foco visível

```css
:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
```

- Nunca `outline: none` sem substituto.
- Em componente escuro sobre canvas, o anel usa `--focus-ring` com contraste ≥ 3:1 sobre
  `--bg-chart`.
- O foco **nunca é escondido** por conteúdo fixo: barras Inferiores e a barra OHLC
  precisam de `scroll-padding` para não cobrir o item focado.

### 8.3 Skip link

O header da home já tem "Ir para o conteúdo". O terminal precisa do equivalente:
**"Ir para o gráfico"** — primeiro item focável, aparece ao foco.

---

## 9. Preferências persistentes

### 9.1 O que persiste

| Preferência | Onde | Chave |
|---|---|---|
| Tema (claro/escuro) | `localStorage` | `chartix:tema` |
| Timeframes favoritos | `localStorage` | `config:grafico` → `tfs` |
| Ordem dos favoritos | `localStorage` | `config:grafico` → `tforder` |
| Timeframes personalizados | `localStorage` | `config:grafico` → `tfcustom` |
| Configuração do gráfico | `localStorage` | `config:grafico` |
| Estado dos painéis (aberto/fechado) | `localStorage` | `config:grafico` → `painels` |
| Aba ativa do dock | `localStorage` | `config:grafico` → `dockTab` |
| Ordem das abas do dock | `localStorage` | `config:grafico` → `dockOrder` |
| Tamanho do painel inferior | `localStorage` | `config:grafico` → `panelH` |
| Largura do dock | `localStorage` | `config:grafico` → `dockW` |
| Favoritos de ativo | `localStorage` | `config:grafico` → `ativos` |
| Drawings por ativo | `localStorage` + D1 | `config:desenhos:<símbolo>` |
| Watchlist | D1 | `/api/watchlist` |
| Alertas | D1 | `/api/alerts` |
| Layouts | D1 | `/api/layouts` |

### 9.2 Regras

1. **Escrita imediata**, sem botão "salvar preferências". A preferência é o ato.
2. **Falha de escrita não pode quebrar a tela**: `try/catch` no acesso ao `localStorage`
   (o `lerConfig()` atual já faz isso) e o app segue com o padrão.
3. **Restaurar no primeiro paint** do script, antes de desenhar o gráfico — evita o
   "flash" de layout que hoje acontece ao recarregar.
4. **Botão "Restaurar padrões"** na aba Configuração, com confirmação.
5. Migração de formato: se o JSON guardado não parsear, usar o padrão (já coberto pelo
   `try/catch` atual) — nunca quebrar a aplicação por uma preferência corrompida.
6. Preferência de tema **não** segue `prefers-color-scheme` automaticamente: quem
   trabalha em terminal escuro à noite não quer inversão surpresa às 6h.

---

## 10. Feedback

### 10.1 Latência percebida

| Ação | Feedback imediato | Confirmação |
|---|---|---|
| Alternar indicador | 0 ms — o estado novo já aparece | Toast só se falhar |
| Abrir painel | 0 ms — o painel começa a abrir | — |
| Salvar layout | Botão em loading | Toast "Layout salvo" |
| Excluir objeto | Desenho some | Toast com "Desfazer" (5 s) |
| Alternar tema | 0 ms | — |
| Trocar de ativo | Botão "Abrir" em loading | Toast só se falhar |

**Regra:** nada bloqueia a interface por mais de 300 ms sem feedback visual.

### 10.2 Toast

- Canto inferior direito, acima da barra inferior.
- `role="status"`, `aria-live="polite"`. `role="alert"` só em erro crítico.
- 4 s (info/sucesso) · 6 s (erro, com "Desfazer" quando aplicável).
- Empilhável, máximo 3 visíveis; os mais antigos saem primeiro.
- Pausa a contagem no hover.
- **Nunca** usado para confirmar algo que o usuário precisa ler com calma (carga de
  arquivo, erro de conexão) — nesses casos, painel de estado persistente.

### 10.3 Confirmação

Ação destrutiva e **irreversível** → confirmação. Ação reversível → desfazer, sem
diálogo.

| Ação | Tratamento |
|---|---|
| Excluir um desenho | Desfazer no toast |
| Excluir layout salvo | Confirmação ("Excluir o layout 'X'?") |
| Limpar todos os desenhos do ativo | Confirmação |
| Apagar alerta | Desfazer no toast |
| Restaurar padrões | Confirmação |
| Fechar painel com dados não salvos | Confirmação |

---

## 11. Estados vazios e de erro como interação

Cada painel segue a mesma regra de **ação sempre disponível**:

| Painel | Vazio | Erro |
|---|---|---|
| Watchlist | "Sua lista está vazia" + [Adicionar ativo atual] | "Sem conexão com a lista" + [Tentar de novo] |
| Alertas | "Nenhum alerta definido" + [Criar o primeiro] | "Não foi possível carregar os alertas" + [Tentar de novo] |
| Objetos | "Nenhum desenho neste gráfico" + [Escolher uma ferramenta] | idem |
| Backtest | "Execute o backtest para ver os números" + [Rodar backtest] | "O backtest falhou: <causa>" + [Rodar de novo] |
| MTF | "Calculando…" | "Fonte indisponível para este ativo" + [Tentar de novo] |
| Busca | "Nenhum par encontrado" | "Busca indisponível" + [Tentar de novo] |

**Erro nunca é uma tela inteira sem saída.** Sempre há caminho de recuperação.

---

## 12. Toque e gesto (mobile)

| Gesto | Ação |
|---|---|
| Toque simples | Selecionar / ativar |
| Toque longo (500 ms) | Menu contextual |
| Arrastar horizontal no gráfico | Mover a janela de tempo |
| Pinça | Zoom |
| Toque duplo no gráfico | Resetar o zoom |
| Arrastar no divisor | Redimensionar |

- Alvo mínimo **44×44 px**, garantido por `::after` expandido nos controles de 28 px.
- Nenhum gesto é o **único** caminho: todo gesto tem equivalente em botão ou atalho.
- `touch-action` declarado para evitar conflito entre zoom do navegador e gesto da
  aplicação.

---

## 13. Microinterações

| Interação | Duração | Curva |
|---|---|---|
| Hover de botão | 140 ms | `--ease-standard` |
| Pressionar | 80 ms | `--ease-standard` |
| Abrir tooltip | 140 ms (após 400 ms de hover) | `--ease-out` |
| Abrir dropdown | 200 ms | `--ease-out` |
| Recolher painel | 200 ms | `--ease-spring` |
| Abrir modal | 320 ms | `--ease-out` |
| Toast entra | 200 ms | `--ease-spring` |
| Pulso do ponto "ao vivo" | 2 s, loop | `ease-in-out` |

**Regras:**
- Nada anima em loop exceto o ponto "ao vivo".
- `prefers-reduced-motion: reduce` zera toda transição e animação (já implementado).
- Sem animação de `width`/`height` — usar `transform` ou `grid-template-rows`.
- Nada pisca (blink) sem ser sinal de estado real.

---

## 14. Checklist de ergonomia

- [ ] Toda ação de drag-and-drop tem equivalente por teclado
- [ ] Todo painel recolhível tem afordância de reabrir visível
- [ ] Nenhum painel cobre a barra OHLC ou o cabeçalho do gráfico
- [ ] `Esc` fecha o que está aberto, em ordem de camadas
- [ ] Foco visível em todos os controles, nunca coberto por barra fixa
- [ ] Preferência é salva na hora e restaurada sem flash
- [ ] Ação destrutiva irreversível pede confirmação; reversível oferece desfazer
- [ ] Nenhum erro sem causa e sem remedy
- [ ] Nenhum estado vazio sem ação
- [ ] Feedback visível em toda ação acima de 300 ms
- [ ] Alvo de toque ≥ 44 px no mobile
- [ ] `prefers-reduced-motion` respeitado em tudo
