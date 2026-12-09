# 08 — BUILD & DEPLOY

**Data:** 09/12/2026 · **Modelo:** Astro estático → GitHub → Cloudflare Pages

---

## 1. Pré-requisitos na máquina

| Item | Valor medido |
|---|---|
| Node | v26.14.0 em `E:/Tools/node/node.exe` (portátil, sem PATH global) |
| npm | 11.21.3 |
| Chrome | 158.0.8127.108 (usado nas verificações) |

Ativar o Node na sessão:
```bash
export PATH="/e/Tools/node:$PATH"
```
Caminhos passados a binários nativos usam `E:/...`; nunca `/e/...`.

## 2. Build

```bash
cd E:/chartix.com.br
export PATH="/e/Tools/node:$PATH"
npm install --no-fund --no-audit
npm run build
```

Saída esperada (medida):

```
4 page(s) built in ~1 s
dist/index.html, dist/chart/index.html, dist/demo/index.html, dist/roadmap/index.html
dist/_astro/*.css                     ← CSS emitido (prova obrigatória)
dist/sitemap-index.xml, dist/sitemap-0.xml
```

Tamanho do artefato: **247.832 bytes em 14 arquivos**; **81.606 bytes** com gzip nível 9.

### Verificação de que o CSS entrou
```bash
ls dist/_astro/*.css
```
Ausência de CSS em `dist` é o defeito clássico de Astro: acontece quando o layout usa
`<link href="/src/styles/global.css">` (funciona em dev, morre no build). O correto é
`import "../styles/global.css"` no frontmatter do layout. **Este projeto já foi corrigido desse defeito** (ver `10_CHANGELOG.md`).

## 3. Verificação local sobre o artefato

Não validar com `astro dev`: o dev server serve `/src/...` e esconde exatamente os erros de build.

```bash
# servidor estático mínimo (script fora do projeto)
(nohup node "$TMPDIR/serve.mjs" dist 4322 > "$TMPDIR/serve.log" 2>&1 &)
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:4322/   # deve ser 200
```

O servidor precisa responder **antes** de abrir o navegador. Se o processo morrer com `stdin is not a tty`, subir em subshell com `nohup` — armadilha já registrada.

Checagens por DOM (navegador real):
- `/` → `#hero-price` ≠ `—`, `#hero-chg` com `+x%`.
- `/chart` → `#a-price` ≠ `—`, `#f-status` = “BTCUSDT · 1h · 700 candles”, linhas na lista > 0.
- `/demo` → `#d-msg` contendo “candles”.
- overflow: `document.documentElement.scrollWidth - innerWidth === 0` em 1440 e 390.

## 4. Publicação no GitHub

O repositório `chartix.com.br` já existe na conta do dono. Fluxo:

```bash
cd E:/chartix.com.br
git init                     # se ainda não houver .git nesta pasta
git add -A
git commit -m "Chartix: site estatico com terminal de graficos"
git remote add origin https://github.com/<usuario>/chartix.com.br.git
git push -u origin main
```

Regras:
- **Nunca** `git init` na raiz do drive: um `git add -A` ali colocaria acervo jurídico no repositório.
- `.gitignore` deve excluir `node_modules/`, `dist/`, `.astro/`, `DOCUMENTACAO_TRANSFERENCIA/capturas/*.png` se o dono não quiser imagens no repo (opcional).
- Nenhum `.env` — o projeto não tem segredo.
- O push é a rede de segurança: cada commit é um ponto de retorno.

## 5. Cloudflare Pages

1. Painel Cloudflare → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Autorizar o GitHub e escolher o repositório `chartix.com.br`.
3. Configuração de build:

| Campo | Valor |
|---|---|
| Framework preset | **Astro** |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | `/` (vazio) |
| Variável de ambiente | `NODE_VERSION = 22` (a Cloudflare costuma usar 18/20; o projeto foi medido em 26 local) |

4. **Save and Deploy**. O primeiro build gera um endereço `*.pages.dev`.
5. Domínio próprio: **Custom domains** → `chartix.com.br` e `www.chartix.com.br`. Como o DNS já está na Cloudflare, o registro é criado automaticamente (CNAME para `*.pages.dev`); aceitar a substituição de registros conflitantes.
6. SSL/TLS: modo **Full (strict)**; “Always Use HTTPS” ligado.

### Critério de aceite da publicação
- `https://chartix.com.br/` responde 200 e mostra o gráfico do herói preenchido.
- `https://chartix.com.br/chart/` abre o terminal com 700 candles.
- `view-source` contém a meta `og:url` com o domínio correto.
- `https://chartix.com.br/sitemap-index.xml` responde 200.

## 6. Cache e atualização

- Arquivos em `_astro/` têm hash no nome: cache longo é seguro (padrão da Cloudflare).
- HTML é revalidado a cada deploy.
- Deploy de correção = novo `git push` na branch conectada; a Cloudflare reconstrói sozinha.
- **Rollback:** painel Pages → *Deployments* → escolher build anterior → *Rollback*. Nada é apagado do histórico.

## 7. O que ainda **não** foi feito

| Item | Estado |
|---|---|
| `git init` + primeiro commit | não executado nesta sessão |
| push para o GitHub | não executado (depende de credencial do dono) |
| criação do projeto na Cloudflare Pages | não executado (depende de login do dono) |
| apontamento do domínio | não executado |
| teste em produção | não executado |

Tudo acima está descrito passo a passo; nenhuma etapa foi simulada nem declarada concluída.
