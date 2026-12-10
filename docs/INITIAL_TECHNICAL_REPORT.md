# INITIAL_TECHNICAL_REPORT — Chartix (09/12/2026)

## Resumo executivo
O Chartix já é um terminal funcional: motor gráfico próprio em Canvas, 20 ferramentas de desenho, 11 indicadores com testes de referência, tempo real por WebSocket, multi-painel até 16, replay por data, backtest com custos e slippage, alertas/listas/layouts persistidos em D1, autenticação por sessão e domínio próprio ativo. O que falta é **amplitude** (catálogo de indicadores e ferramentas, order flow, scripting, paper trading) e **acabamento** (design system, home profissional, suíte automatizada).

## Relatório técnico
- **Arquivos**: 20 arquivos de código, 7.577 linhas; 20 documentos em `docs/` + 19 em `DOCUMENTACAO_TRANSFERENCIA/`.
- **Módulos**: engine, draw, indicadores, market, terminal, backend D1.
- **Dependências**: Astro 5, TypeScript estrito; runtime inteiro no navegador e na borda.
- **Testes**: `tsc` verde; 6 casos de referência dos indicadores; RSI conferido contra Python; ~20 verificações manuais de interface via CDP.
- **Resultados**: build ~1,1 s; publicação automática; 401/200 corretos no domínio.
- **Problemas**: motor.ts com 1.606 linhas; código legado de 1.678 linhas; sem suíte automatizada; sem design system formal.
- **Correções aplicadas nesta sessão**: flyouts do TV capturados por painel; D1 com schema corrigido (`exec` multilinha → `prepare`); MTF RSI com projeção de níveis validada; barra do objeto arrastável; layouts 1–16 com sincronização; TF personalizados por agregação; duplo clique abrindo configuração.

## Relatório de qualidade
- **Bugs conhecidos**: replay mantém o WS aberto (R9); D1 sem migrações versionadas (R6); posição da barra do objeto sobrescrita pelo auto-encaminhamento (corrigido com `barraFixa`).
- **Performance**: render incremental (só a vela em formação é redesenhada); indicadores recalculados por série.
- **Segurança**: sessão assinada, CSP, HSTS, nosniff, frame-ancestors; segredos fora do repo (`.env` ignorado).
- **UI/UX**: em revisão — capturas em `docs/capturas/`.
- **Regressões**: ver `TECHNICAL_RISKS.md` (R1–R12).
- **Pendências**: design system, home, suíte automatizada, amplitude de indicadores/ferramentas.
