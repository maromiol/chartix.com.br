# Chartix

Terminal de análise gráfica **sem servidor e sem mensalidade**.

O site é estático (Astro 5), publicado pelo GitHub via Cloudflare Pages, e consome apenas APIs
públicas da Binance direto do navegador. Não há backend, não há banco de dados e não há chave de API.

## Páginas

| Rota | O que é |
|---|---|
| `/` | apresentação, números medidos do motor, método de publicação sem hospedagem |
| `/chart` | **terminal**: busca, intervalos, estilos, EMA/BB/VWAP, RSI/MACD, desenhos, alertas, replay, lista |
| `/demo` | gráfico enxuto com EMA 20/50 e RSI |
| `/roadmap` | estado medido do motor + cobertura de mercados e on-chain |

## Rodar

```bash
export PATH="/e/Tools/node:$PATH"
npm install
npm run dev        # http://localhost:4321
npm run build      # gera dist/
```

## Verificar o artefato (não o dev server)

```bash
npm run build
ls dist/_astro/*.css                    # o CSS precisa existir
npx tsc -p tsconfig.json --noEmit       # tem de sair vazio
```

## Publicar

GitHub (`chartix.com.br`) → Cloudflare Pages: framework **Astro**, build `npm run build`,
saída `dist`, `NODE_VERSION=22`. Domínio por DNS na Cloudflare.

## Documentação

O dossiê completo está em [`DOCUMENTACAO_TRANSFERENCIA/`](DOCUMENTACAO_TRANSFERENCIA/README.md):
arquitetura, especificação funcional, UI/UX, integrações medidas, build/deploy, testes,
changelog, problemas conhecidos, manifesto e guia de reconstrução.

## Regra do projeto

Número de capacidade só entra na página se estiver medido (`FATOS.json`). Falha de fonte aparece
como indisponibilidade — nunca como dado estimado.
