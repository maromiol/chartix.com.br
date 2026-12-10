# Dossiê de transferência — Chartix

**Projeto:** Chartix · **Domínio:** chartix.com.br · **Pasta:** `E:\chartix.com.br`
**Documento gerado em:** 09/12/2026, 16:58 (America/Sao_Paulo)
**Fonte dos números:** `FATOS.json` (medido por script) e o código desta pasta. Documento de terceiro (inclusive `HANDOFF.md` do motor) **não** é fonte: quando divergiu, a medição venceu.

---

## Para que serve este pacote

Permitir que outro engenheiro (ou outro agente de IA) **reconstrua, opere e evolua** o Chartix sem acesso a esta conversa e sem depender da memória de quem construiu. Cada afirmação de capacidade tem origem rastreável: arquivo, comando ou requisição.

## Estado do projeto em uma linha

Site **100% estático** (Astro 5, saída `dist/`), com quatro páginas — landing, demo, terminal de gráficos e roadmap — publicado por GitHub + Cloudflare Pages, consumindo apenas APIs públicas da Binance no navegador. **Zero servidor, zero chave de API, zero banco de dados.**

## Números medidos (não estimados)

| Métrica | Valor | Como foi medido |
|---|---:|---|
| Arquivos-fonte do site | 19 | varredura de `E:\chartix.com.br` sem `node_modules`/`dist` |
| Linhas de código do site | 9.134 | contagem por arquivo (`FATOS.json`) |
| Linhas em `src/` | 3.376 | idem |
| Páginas publicadas | 4 | `dist/` após build |
| Tamanho do build | 247.832 bytes | soma dos 14 arquivos de `dist/` |
| Build comprimido (gzip) | 81.606 bytes | compressão nível 9 de cada arquivo |
| Rotas da API do motor (Merkado) | 14 | `grep '@app\.(get\|post\|…)` |
| Indicadores expostos pelo motor | 57 | `elif name == "…"` em `/api/indicators` |
| Símbolos no catálogo do motor | 287.115 | soma das 7 classes do `catalog.json.gz` |
| Mercados do motor | 9 | `markets.py` |

## Índice

| # | Documento | Para quê |
|---|---|---|
| 00 | **README.md** (este) | porta de entrada, estado, números, índice |
| 01 | [01_MASTER_SPEC.md](01_MASTER_SPEC.md) | visão, escopo, escopo negativo, estado por área |
| 02 | [02_ARCHITECTURE.md](02_ARCHITECTURE.md) | camadas, fluxo de dados, decisões e limites |
| 03 | [03_FUNCTIONAL_SPEC.md](03_FUNCTIONAL_SPEC.md) | telas, regras de negócio, contratos de dados |
| 04 | [04_UI_UX_SPEC.md](04_UI_UX_SPEC.md) | design system, layout, referências, responsividade |
| 05 | [05_CONFIGURATION.md](05_CONFIGURATION.md) | build, TypeScript, estado persistido |
| 06 | [06_DATABASE.md](06_DATABASE.md) | não há banco: schema do `localStorage` e dados em memória |
| 07 | [07_INTEGRATIONS.md](07_INTEGRATIONS.md) | Binance REST/WS, CORS medido, motor Merkado |
| 08 | [08_BUILD_DEPLOY.md](08_BUILD_DEPLOY.md) | build, verificação local, GitHub, Cloudflare Pages, DNS |
| 09 | [09_TESTS.md](09_TESTS.md) | o que foi executado, com resultado real |
| 10 | [10_CHANGELOG.md](10_CHANGELOG.md) | histórico da construção, incluindo defeitos corrigidos |
| 11 | [11_KNOWN_ISSUES.md](11_KNOWN_ISSUES.md) | pendências, lacunas e o que **não** foi verificado |
| 12 | [12_FILE_MANIFEST.md](12_FILE_MANIFEST.md) | inventário gerado: caminho, linhas, bytes, hash |
| 13 | [13_RECONSTRUCTION_GUIDE.md](13_RECONSTRUCTION_GUIDE.md) | reconstruir do zero, na ordem |
| 14 | [14_ARQUITETURA_ALVO.md](14_ARQUITETURA_ALVO.md) | arquitetura alvo do produto |
| 15 | [15_REFERENCIAS_E_PARIDADE.md](15_REFERENCIAS_E_PARIDADE.md) | referências e paridade inicial |
| 16 | [16_LEVANTAMENTO_FUNCIONALIDADES.md](16_LEVANTAMENTO_FUNCIONALIDADES.md) | inventário medido dos 5 sites |
| 17 | [17_ARQUITETURA.md](17_ARQUITETURA.md) | arquitetura, banco e API |
| 18 | [18_MATRIZ_EQUIVALENCIA.md](18_MATRIZ_EQUIVALENCIA.md) | matriz de equivalência com evidência |
| — | [FATOS.json](FATOS.json) | dado bruto da medição (consumível por script) |
| — | `capturas/` | 6 capturas reais (desktop 1440 e mobile 390) |

## Regra de leitura

1. **Capacidade declarada = capacidade medida.** Se um número não estiver em `FATOS.json` ou num comando reproduzível, ele não deve entrar em página pública.
2. **O que não foi testado está marcado `NÃO VERIFICADO`.** Isso inclui integrações de terceiros que bloquearam inspeção (OpenMarket, ProRealTime) e o histórico de liquidações.
3. **A página nunca preenche gráfico com dado estimado.** Falha de fonte vira mensagem de indisponibilidade.

## Proveniência

- **Chartix** é projeto novo, criado nesta pasta em 09/12/2026.
- **Merkado** (`E:\Merkado`) é o motor de análise auditado como referência funcional — frontend React/Vite e backend FastAPI. Não é publicado; roda localmente. Os números de capacidade do motor vêm dele e foram **remedidos**, não copiados de documentação.
