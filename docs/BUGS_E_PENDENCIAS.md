# BUGS E PENDÊNCIAS — Chartix

> Lista viva. Cada item traz **sintoma → causa → solução → comando de verificação**.
> Nada aqui é “deve funcionar”: só entra o que foi medido.

## 1. Bugs corrigidos nesta ciclo

| # | Sintoma | Causa | Solução | Verificação |
|---|---|---|---|---|
| 1 | Variação de 24h piscava como “—” | o tick do WebSocket não traz `changePercent`; a rotina de ticker sobrescrevia com `NaN` | separar `paintPrice` de `paintChange` e ignorar valor não finito | `+4.66%` estável no herói |
| 2 | Site sumia ao trocar `/demo` por `/chart` | página duplicada com markup próprio | isolar o terminal num componente `Motor.astro` reutilizado por `/chart` e `/demo` | ambas as rotas renderizam o mesmo canvas |
| 3 | `POST /api/state` devolvia “incomplete input” | D1 quebrava o `CREATE TABLE` multilinha dentro de `exec()` | criar o schema com `prepare(...).run()` e SQL em **uma linha** | `POST` → `{"ok":true,...}`; `GET` devolve o valor |
| 4 | Chrome recusava depuração na porta 9222 | Chrome 136+ ignora `--remote-debugging-port` no perfil padrão | copiar o perfil para pasta própria e apontar `--user-data-dir` | `http://127.0.0.1:9222/json/version` responde |
| 5 | `chartix.com.br` não resolvia | zona existia, mas **não havia registro A** e o domínio não estava no Pages | adicionar o domínio em *Custom domains* (Cloudflare cria o CNAME) | apex → `104.21.10.253`; `https://chartix.com.br` → 401 sem sessão, 200 com login |
| 6 | Build quebrado com “Invalid assignment target” | `engine?.drawings.selected = id` — atribuição com optional chaining é inválida | `if (engine) engine.drawings.selected = id` | `npm run build` conclui |
| 7 | CSS com aviso de chave extra | `}` solto em `src/styles/global.css` (linha 356) | remover a chave órfã | build sem `[css-syntax-error]` |
| 8 | Legenda do gráfico sumia ao chegar tick | status da fonte e status “ao vivo” usavam o mesmo elemento | separar `#m-fonte` (fonte/atraso/cache) do `#m-status` (ao vivo) | linha mostra `Binance · 500 candles · atraso 3s` e `ao vivo · 08:00:00` |

## 2. Bugs abertos

| # | Sintoma | Impacto | Estado |
|---|---|---|---|
| A | Ferramentas além de tendência/canal/posição não foram exercitadas item a item | podem falhar em âncora, estilo ou persistência | EM TESTES — a lista está em `docs/STATUS_GERAL.md` |
| B | MACD/Estocástico/ATR são desenhados, mas os valores não foram conferidos contra uma referência externa | erro numérico passaria despercebido | EM TESTES — falta caso de referência |
| C | Volume Profile/footprint exigem dados que a Binance REST não entrega | ordem de fluxo não pode ser exibida sem feed adequado | BLOQUEADO por fonte — decisão documentada |
| D | Sem provedor de ações/forex/índices com CORS | o site só mostra cripto | BLOQUEADO por fonte (sem credencial configurada) |
| E | D1 cria tabelas no bootstrap de cada endpoint, sem migração versionada |evolutionar schema exige cuidado manual | EM DESENVOLVIMENTO (FRENTE A) |
| F | Sem usuário/perfil: uma senha para todos | não há isolamento de dados por pessoa | NÃO INICIADO |

## 3. Pendências técnicas

1. **Métrica de FPS** do motor com 16 painéis e WebSocket ativo — ainda não medida.
2. **Custo do D1**: leitura/escrita por dia em uso real — não medido (plano gratuito generouso).
3. **Flyouts da barra de desenho do TradingView**: os itens internos não abriram para evento sintético; falta captura por coordenada real.
4. **Cobertura de indicadores**: 267 nomes capturados no catálogo do TV como referência; a lista completa continua além da primeira rolagem.
5. **Teste de reconexão**: o WebSocket reconecta em 3 s, mas a reconexão após queda longa não foi exercitada.
6. **Acessibilidade**: foco, navegação por teclado e contraste ainda não auditados (FRENTE J).

## 4. Riscos

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| Limite de requisição da Binance (1.200/min) | média | falhas de carga | cache local de 30 s (medido), cache no D1 por ativo/timeframe |
| D1 sem migração | alta em evolução | quebra de endpoint | migrações versionadas na FRENTE A |
| Calor de CPU em 16 painéis | média | travamento | medição de FPS e limite de painéis por hardware |
| Conflito de edição em arquivos compartilhados | alta | perda de trabalho | propriedade exclusiva por agente; integração pelo orquestrador |
| Domínio sem plano paga de dados | alta (custo) | sem ações/forex | mantido fora do escopo até decisão de orçamento |
