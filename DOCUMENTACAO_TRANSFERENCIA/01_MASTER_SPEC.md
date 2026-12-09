# 01 — MASTER SPEC

**Projeto:** Chartix · **Domínio:** chartix.com.br · **Data desta versão:** 09/12/2026
**Documento de origem:** esta pasta · **Fonte de números:** `FATOS.json`

---

## 1. Visão

Chartix é um **terminal de análise gráfica que vive num site estático**. O visitante abre a página, escolhe um ativo e opera o gráfico — candles, indicadores, desenhos, alertas, replay — sem cadastro, sem instalação e sem que exista um servidor do projeto ligado em algum lugar.

O site é montado no computador do mantenedor (`npm run build`), versionado no GitHub e distribuído pela Cloudflare Pages. Quem entrega o arquivo ao visitante é a rede de borda da Cloudflare; não há processo, banco ou fila rodando sob responsabilidade do projeto.

## 2. Origem e relação com o motor Merkado

| Item | Papel |
|---|---|
| `E:\Merkado` | motor completo de análise (React + Vite + FastAPI + CCXT). Roda **local**, não é publicado. Serve de referência funcional e de catálogo. |
| `E:\chartix.com.br` | **este projeto**: a camada pública, estática, que demonstra e publica a análise. |

O motor é a fonte dos números de capacidade: **14 rotas de API**, **57 indicadores**, **287.115 símbolos** no catálogo (FinanceDatabase, MIT) e **9 mercados** com sessão própria. Esses valores foram remedidos no código em 09/12/2026 — o `HANDOFF.md` do motor dizia 51 indicadores e estava desatualizado.

## 3. Escopo entregue

### 3.1 Páginas

| Rota | Arquivo | Função | Estado |
|---|---|---|---|
| `/` | `src/pages/index.astro` | landing: proposta, números, recursos do motor, método de publicação sem hospedagem, CTA | entregue |
| `/chart` | `src/pages/chart.astro` | **terminal**: busca, intervalos, estilo, indicadores, desenhos, alertas, replay, dock, ranges | entregue |
| `/demo` | `src/pages/demo.astro` | gráfico enxuto: candles + EMA 20/50 + RSI | entregue |
| `/roadmap` | `src/pages/roadmap.astro` | estado medido do motor + matriz de cobertura de mercados e on-chain | entregue |

### 3.2 Capacidades do terminal (implementadas e exercitadas)

- Busca de ativo com catálogo local de 20 pares e aceitação de ticker digitado (`BTC` → `BTCUSDT`).
- Seis intervalos: 1m, 5m, 15m, 1h, 4h, 1D.
- Três estilos de gráfico: candles, linha, área.
- Sobreposições: EMA 20/50/200, Bandas de Bollinger (20, 2), VWAP.
- Oscilador em painel separado: RSI 14 **ou** MACD (12, 26, 9) com histograma.
- Volume como histograma acoplado à escala de preço (`priceScaleId: "vol"`, margens 0,84/0).
- Desenhos: linha de tendência, raio, linha horizontal, retângulo, retração de Fibonacci (7 níveis), com **ímã** no fechamento dos candles e botão de limpar.
- Alertas de preço por cruzamento, persistidos em `localStorage`, disparando _toast_ no navegador.
- Replay: revela o passado a partir de 55% da amostra, play/pausa (espaço), passo (seta), velocidade.
- Dock lateral com três abas: Ativo (preço, variação, abertura, máxima, mínima, volume, posição no intervalo), Lista (8 ativos, ordenável por nome/variação/volume, clique carrega) e Alertas.
- Rodapé com estado da conexão, relógio UTC e seis faixas de período (1D, 7D, 1M, 3M, 1A, Tudo).
- Persistência de símbolo, intervalo, estilo, indicadores, lista e alertas na chave `chartix.terminal.v1`.

## 4. Escopo negativo (o que o Chartix NÃO faz)

Declarado também na página pública — não é nota interna.

1. **Não guarda carteira, não executa ordem, não conecta em corretora.** Nenhuma chave privada, nenhuma API de negociação.
2. **Não tem conta de usuário.** Não há login, sessão de servidor, e-mail ou senha.
3. **Não cobre todos os mercados do TradingView.** O motor pesquisa 287.115 símbolos, mas **dado de preço** só existe onde há fonte: Binance no navegador; Yahoo via backend local; futuros da B3 sem fonte gratuita (lacuna declarada no código do motor).
4. **Não tem métricas on-chain proprietárias.** SOPR, MVRV, fluxo de exchange e distribuição de holders são dados licenciados (Glassnode/CryptoQuant) e não estão no projeto.
5. **Não tem histórico de liquidações.** A Binance removeu o endpoint REST; só existe o fluxo ao vivo por WebSocket, e ele não foi observado emitindo evento na janela de teste.
6. **Não há multi-gráfico (grades 2×2, 4×4).** Existe um gráfico por aba; a grade é evolução planejada.

## 5. Estado por área

| Área | Estado | Evidência |
|---|---|---|
| Build estático | **funciona** | `npm run build` → 4 páginas; `dist/_astro/*.css` presente |
| Tipos | **limpo** | `npx tsc -p tsconfig.json --noEmit` sem saída |
| Dados ao vivo | **funciona** | preço e variação preenchidos no DOM; 700 candles carregados |
| Terminal | **funciona** | 7 canvases, 8 linhas de lista, relógio ativo |
| Responsividade | **funciona** | overflow 0 em 390px; barra superior com rolagem horizontal |
| Portão de acabamento (Taste Skill) | **aberto** | `GATE: OPEN 50` — ver `11_KNOWN_ISSUES.md` |
| Publicação em produção | **não executada** | depende do login do dono na Cloudflare; procedimento em `08_BUILD_DEPLOY.md` |
| Cobertura multi-mercado | **parcial** | matriz medida em `07_INTEGRATIONS.md` |

## 6. Critérios de sucesso (verificáveis)

1. `npm run build` termina com 4 páginas e CSS emitido.
2. `npx tsc --noEmit` sem erros.
3. Em navegador real: `#hero-price` ≠ `—`, `#a-price` ≠ `—`, `canvas` presente em `/` e `/chart`.
4. `document.documentElement.scrollWidth - innerWidth == 0` em 1440 e 390.
5. Falha de fonte exibe texto de indisponibilidade — nunca número estimado.
6. Toda capacidade publicada tem linha correspondente em `FATOS.json` ou comando reproduzível.
