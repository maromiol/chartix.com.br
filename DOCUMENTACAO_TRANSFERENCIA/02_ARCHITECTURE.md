# 02 — ARCHITECTURE

**Data:** 09/12/2026 · **Base:** código em `E:\chartix.com.br` · **Números:** `FATOS.json`

---

## 1. Modelo em uma frase

Não existe backend. O navegador do visitante baixa HTML/CSS/JS da borda da Cloudflare e fala **direto** com a API pública da Binance. Toda a inteligência (indicadores, desenhos, alertas, replay) vive no cliente.

```
                    ┌──────────────────────────────┐
   autor              │  E:\chartix.com.br (fonte)   │
   ──────►  npm run build  ──►  dist/  ──►  git push  ──►  GitHub
                    └──────────────────────────────┘         │
                                                             ▼
                                              Cloudflare Pages (build + borda)
                                                             │
                                              HTML/CSS/JS estáticos (edge)
                                                             ▼
   visitante  ◄───────────────  navegador  ────────────────►  api.binance.com
                              (gráficos, indicadores,          wss://stream.binance
                               desenhos, alertas, replay)
```

## 2. Camadas do site

| Camada | Arquivos | Linhas | Responsabilidade |
|---|---:|---:|---|
| Páginas | `src/pages/*.astro` (4) | 722 | markup, conteúdo, composição |
| Layout | `src/layouts/Base.astro` | 84 | `<head>`, SEO, header/footer, import do CSS |
| Lógica de dados | `src/scripts/market.ts` | 140 | REST da Binance, `Candle`, EMA, RSI, formatação pt-BR |
| Lógica do terminal | `src/scripts/terminal.ts` | 932 | séries, indicadores, desenho, alertas, replay, dock |
| Lógica do demo | `src/scripts/chart.ts` | 255 | gráfico simples com 3 séries e painel RSI |
| Lógica do herói | `src/scripts/hero.ts` | 111 | mini-gráfico da home com ticker ao vivo |
| Estilo global | `src/styles/global.css` | 696 | tokens e componentes das páginas de conteúdo |
| Estilo do terminal | `src/styles/terminal.css` | 436 | grid do workspace, rail, dock, rodapé |

Total em `src/`: **3.376 linhas** em 11 arquivos.

## 3. Grafo de dependências

```
Base.astro ──import──► styles/global.css
index.astro ──import──► scripts/hero.ts ──► market.ts ──► lightweight-charts
demo.astro  ──import──► scripts/chart.ts ──► market.ts
chart.astro ──import──► styles/terminal.css
            └─import──► scripts/terminal.ts ──► market.ts
roadmap.astro (sem script)
```

`market.ts` é a **única** porta para a rede. Nenhuma página monta URL de API por conta própria — isso mantém um só lugar para mudar fonte, tratar erro e formatar números.

## 4. Fluxo de dados (terminal)

1. `loadData()` → `fetchCandles(símbolo, intervalo, 700)` → `Candle[]` com `time` em segundos (`UTCTimestamp`).
2. `render()` distribui: preço na série escolhida (candle/linha/área), volume no histograma, EMA/BB/VWAP nas linhas de sobreposição, oscilador no gráfico separado.
3. `subscribe()` abre `wss://stream.binance.com:9443/ws/<par>@kline_<intervalo>`; cada mensagem atualiza a última vela, o preço, os alertas e o rodapé.
4. `paintSummary()` busca `/ticker/24hr?symbol=` para abertura/máxima/mínima/volume/posição no intervalo.
5. `paintWatch()` busca `/ticker/24hr?symbols=[...]` a cada 20 s para a lista.
6. Interações (desenho) convertem pixel → `(tempo, preço)` usando `coordinateToTime`/`coordinateToPrice`; o desenho é redesenhado a cada mudança de escala visível.

## 5. Decisões de arquitetura (ADR resumido)

### ADR-1 — Site estático em vez de aplicação com backend
**Decisão:** Astro com `output: "static"`.
**Por quê:** o requisito do dono é publicar sem hospedagem/mensalidade; a análise não precisa de segredo de servidor.
**Custo aceito:** sem proxy, fontes sem CORS (Yahoo, KuCoin, Kraken, Coinbase) ficam fora; sem histórico próprio; sem contas.
**Alternativa descartada:** FastAPI na borda — resolveria CORS, mas cria superfície de servidor e custo.

### ADR-2 — Astro, não React/Vite
**Decisão:** Astro 5 com scripts TypeScript por página.
**Por quê:** páginas são majoritariamente conteúdo com ilhas de interação; Astro entrega HTML pronto, sem hidratação de framework, e o build sai pequeno (247.832 bytes; 81.606 gzip).
**Custo:** sem ecossistema de componentes React; estado do terminal é escrito à mão (932 linhas).

### ADR-3 — lightweight-charts 4.2.0
**Decisão:** mesma biblioteca do motor Merkado, versão fixa (sem `^`).
**Por quê:** canvas rápido, API pequena, licença Apache-2.0, e o código do motor já usa — conhecimento transferível.
**Custo:** v5 mudou a API; a fixação em 4.2.0 é intencional e deve ser mantida até migração planejada.

### ADR-4 — Estado no `localStorage`, versão na chave
**Decisão:** chave `chartix.terminal.v1`, leitura tolerante (merge com defaults, `try/catch`).
**Por quê:** não há conta; o visitante espera reabrir e encontrar o mesmo ativo/lista/alertas.
**Custo:** estado é por navegador; não sincroniza entre dispositivos.

### ADR-5 — Erro de fonte é estado visível, não fallback inventado
**Decisão:** `catch` exibe “fonte indisponível”, mantém gráfico vazio e registra `console.warn`.
**Por quê:** número inventado em ferramenta de análise é o pior modo de falha possível.
**Custo:** página parece “vazia” quando a Binance falha — comportamento correto e intencional.

## 6. Modos de falha conhecidos

| Falha | Sintoma | Comportamento atual |
|---|---|---|
| Binance REST indisponível/bloqueada | gráfico vazio | mensagem no rodapé e no painel; sem dado estimado |
| WebSocket cai | preço congela | snapshot REST continua válido; rodapé indica “ao vivo indisponível” |
| Símbolo inválido digitado | 400 da API | `console.warn`, estado de erro; lista anterior permanece |
| `localStorage` bloqueado (modo privado) | — | `try/catch` engole e a sessão segue sem persistir |
| Resize/rotação | gráfico desalinhado | `ResizeObserver` reaplica largura/altura e redesenha desenhos |

## 7. Limites estruturais

- **Um gráfico por vez.** A grade multi-gráfico não existe; exigiria um gerenciador de múltiplas instâncias e sincronização de eixo.
- **Sem worker.** Indicadores rodam na thread principal; 700 candles é barato (medido), mas 10 mil exigiriam Web Worker.
- **Sem cache de candles.** Trocar de ativo refaz a requisição.
- **Sem teste automatizado de UI.** Verificação é manual e por DOM (ver `09_TESTS.md`).
