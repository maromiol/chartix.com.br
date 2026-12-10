import test from "node:test";
import assert from "node:assert/strict";

import {
  abrirPosicao,
  aplicarTrailing,
  atualizarPrecos,
  criarConta,
  equityDaConta,
  fecharPosicao,
  historicoMovimentacoes,
  resultadoLiquido,
  reconstruirCurva,
  resumoDePerformance,
  serieDeEquity,
  validarConta,
  type ContaPaper,
} from "../src/scripts/paper.ts";

const TOL = 1e-6;

function aproximadamente(atual: number | null | undefined, esperado: number, mensagem = ""): void {
  assert.ok(atual !== null && atual !== undefined, `${mensagem} (valor nulo)`);
  assert.ok(
    Math.abs((atual as number) - esperado) <= TOL * Math.max(1, Math.abs(esperado)),
    `${mensagem}: esperado ${esperado}, obtido ${atual}`,
  );
}

/** Conta base: 10.000 de capital, 0,05% de custo por lado. */
function contaBase(capital = 10_000, custo = 0.05): ContaPaper {
  return criarConta(capital, { custoPorLado: custo });
}

test("abrirPosicao rejeita quantidade, preço e stop incoerentes", () => {
  const conta = contaBase();

  const semQuantidade = abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0,
    preco: 50_000,
  });
  assert.equal(semQuantidade.ok, false);
  assert.match(semQuantidade.erro ?? "", /quantidade/);

  const precoInvalido = abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 0,
  });
  assert.equal(precoInvalido.ok, false);
  assert.match(precoInvalido.erro ?? "", /preço/);

  const stopIncoerente = abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 52_000,
  });
  assert.equal(stopIncoerente.ok, false);
  assert.match(stopIncoerente.erro ?? "", /stop/);

  const semSimbolo = abrirPosicao(conta, {
    simbolo: "  ",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
  });
  assert.equal(semSimbolo.ok, false);
  assert.match(semSimbolo.erro ?? "", /símbolo/);

  assert.equal(conta.posicoes.length, 0, "nenhuma posição inválida deve ser registrada");
  assert.equal(conta.pnlRealizado, 0);
});

test("abrirPosicao registra o risco de 200 US$ e bloqueia o capital", () => {
  const conta = contaBase();
  const abertura = abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
  });

  assert.equal(abertura.ok, true);
  const posicao = abertura.posicao;
  assert.ok(posicao);
  // Risco: |50.000 - 48.000| = 2.000 por unidade × 0,1 = 200 US$.
  assert.equal(posicao.riscoPorUnidade, 2_000);
  assert.equal(posicao.margem, 200);
  assert.equal(posicao.status, "aberta");
  assert.equal(posicao.precoAtual, 50_000);
  assert.equal(conta.posicoes.length, 1);

  const equity = equityDaConta(conta);
  assert.equal(conta.capitalInicial, 10_000);
  assert.equal(equity.capitalEmPosicao, 200);
  assert.equal(equity.capitalLivre, 9_800);
  assert.equal(equity.patrimonio, 10_000);
  assert.equal(equity.pnlRealizado, 0);
  assert.equal(equity.pnlNaoRealizado, 0);
  // Exposição: notional 5.000 / patrimônio 10.000.
  assert.equal(equity.exposicao, 0.5);
  assert.equal(equity.simulacao, true);
});

test("fecharPosicao calcula o resultado líquido e libera o capital usado", () => {
  const conta = contaBase();
  const abertura = abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
  });
  const id = abertura.posicao!.id;

  const fechamento = fecharPosicao(conta, id, 52_000, 0.05);
  assert.equal(fechamento.ok, true);
  const dados = fechamento.fechamento;
  assert.ok(dados);

  // Bruto 200 (2.000 × 0,1) − custo de entrada 2,50 − custo de saída 2,60.
  assert.equal(dados.resultado, 194.9);
  // Em R: 194,90 / 200 de risco = 0,9745.
  aproximadamente(dados.resultadoR, 0.9745, "resultado em R");
  assert.equal(dados.riscoInicial, 200);
  assert.equal(dados.motivo, "manual");

  const equity = equityDaConta(conta);
  assert.equal(equity.patrimonio, 10_194.9);
  assert.equal(equity.pnlRealizado, 194.9);
  assert.equal(equity.pnlNaoRealizado, 0);
  assert.equal(equity.capitalEmPosicao, 0, "capital usado é liberado no fechamento");
  assert.equal(equity.capitalLivre, 10_194.9);
});

test("fecharPosicao recusa posição inexistente, já fechada e preço inválido", () => {
  const conta = contaBase();
  const abertura = abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
  });
  const id = abertura.posicao!.id;

  const inexistente = fecharPosicao(conta, "P-inexistente", 50_000);
  assert.equal(inexistente.ok, false);
  assert.match(inexistente.erro ?? "", /não encontrada/);

  const precoInvalido = fecharPosicao(conta, id, -1);
  assert.equal(precoInvalido.ok, false);
  assert.match(precoInvalido.erro ?? "", /preço/);

  assert.equal(fecharPosicao(conta, id, 52_000).ok, true);
  const segunda = fecharPosicao(conta, id, 52_000);
  assert.equal(segunda.ok, false);
  assert.match(segunda.erro ?? "", /já está fechada/);
});

test("stop de long dispara ao tocar 48.000 com o motivo 'stop'", () => {
  const conta = contaBase();
  abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
  });

  const atualizacao = atualizarPrecos(conta, { BTC: 48_000 });
  assert.equal(atualizacao.ok, true);
  assert.equal(atualizacao.fechamentos.length, 1);

  const fechamento = atualizacao.fechamentos[0];
  assert.equal(fechamento.motivo, "stop");
  assert.equal(fechamento.preco, 48_000);
  // Bruto −200 − custo de entrada 2,50 − custo de saída 2,40.
  assert.equal(fechamento.resultado, -204.9);
  aproximadamente(fechamento.resultadoR, -1.0245, "R do stop");

  const equity = equityDaConta(conta);
  assert.equal(equity.patrimonio, 9_795.1);
  assert.equal(conta.posicoes[0].motivoFechamento, "stop");
  assert.equal(conta.posicoes[0].status, "fechada");
});

test("take profit dispara ao tocar o alvo e preenche no nível do alvo", () => {
  const conta = contaBase();
  abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
    alvo: 52_000,
  });

  const atualizacao = atualizarPrecos(conta, { BTC: 52_000 });
  const fechamento = atualizacao.fechamentos[0];
  assert.equal(fechamento.motivo, "take");
  assert.equal(fechamento.preco, 52_000);
  assert.equal(fechamento.resultado, 194.9);
});

test("stop de short dispara acima do preço e lucra quando o preço cai", () => {
  const conta = contaBase();
  abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "short",
    quantidade: 0.1,
    preco: 50_000,
    stop: 52_000,
  });

  const atualizacao = atualizarPrecos(conta, { BTC: 52_000 });
  const fechamento = atualizacao.fechamentos[0];
  assert.equal(fechamento.motivo, "stop");
  assert.equal(fechamento.preco, 52_000);
  // Short: bruto −200 − custo de entrada 2,50 − custo de saída 2,60.
  assert.equal(fechamento.resultado, -205.1);
});

test("short fechado abaixo da entrada gera lucro de 195,10", () => {
  const conta = contaBase();
  const abertura = abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "short",
    quantidade: 0.1,
    preco: 50_000,
    stop: 52_000,
  });
  const fechamento = fecharPosicao(conta, abertura.posicao!.id, 48_000, 0.05);
  assert.equal(fechamento.fechamento?.resultado, 195.1);
  aproximadamente(fechamento.fechamento?.resultadoR, 0.9755, "R do short");
});

test("trailing move o stop com o pico e fecha com o motivo 'trailing'", () => {
  const conta = contaBase();
  abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
  });
  // Habilita o trailing de 5% no nível da conta.
  conta.config.trailingDistancia = 5;

  const primeira = atualizarPrecos(conta, { BTC: 52_000 });
  assert.equal(primeira.fechamentos.length, 0);
  assert.equal(primeira.ajustes.length, 1);
  // Pico 52.000 − 5% = 49.400.
  assert.equal(primeira.ajustes[0].stopNovo, 49_400);
  assert.equal(primeira.ajustes[0].stopAnterior, 48_000);
  assert.equal(conta.posicoes[0].stop, 49_400);
  assert.equal(conta.posicoes[0].origemStop, "trailing");

  const segunda = atualizarPrecos(conta, { BTC: 49_300 });
  const fechamento = segunda.fechamentos[0];
  assert.equal(fechamento.motivo, "trailing");
  assert.equal(fechamento.preco, 49_300, "preenche pelo preço pior quando passa do nível");
});

test("trailing usa o pico anterior e não olha para o preço informado", () => {
  const conta = contaBase();
  abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
  });
  conta.config.trailingDistancia = 5;

  // Com o pico anterior em 50.000 o nível é 47.500; 48.000 não o atinge.
  const atualizacao = atualizarPrecos(conta, { BTC: 48_000 });
  assert.equal(atualizacao.fechamentos.length, 0, "sem look-ahead: 48.000 não fecha");
  assert.equal(conta.posicoes[0].status, "aberta");
});

test("aplicarTrailing move o stop do pico e registra o ajuste", () => {
  const conta = contaBase();
  const abertura = abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
    trailingDistancia: 5,
  });

  const ajuste = aplicarTrailing(conta, 52_000, "BTC");
  assert.equal(ajuste.ok, true);
  assert.equal(ajuste.ajustes.length, 1);
  assert.equal(ajuste.ajustes[0].stopNovo, 49_400);
  assert.equal(conta.posicoes[0].stop, 49_400);
  assert.equal(conta.posicoes[0].pico, 52_000);
  assert.equal(conta.posicoes[0].stopInicial, 48_000, "o stop inicial é preservado em stopInicial");
  assert.equal(conta.posicoes[0].origemStop, "trailing");

  const invalido = aplicarTrailing(conta, 0, "BTC");
  assert.equal(invalido.ok, false);
  assert.match(invalido.erro ?? "", /preço/);

  // Preço além do stop é gatilho de fechamento: o trailing não se aplica.
  const abaixoDoStop = aplicarTrailing(conta, 47_000, "BTC");
  assert.equal(abaixoDoStop.ajustes.length, 0);
  assert.equal(conta.posicoes[0].stop, 49_400, "o stop não é movido para baixo do preço");
});

test("atualizarPreços ignora símbolos sem posição e recusa preços inválidos", () => {
  const conta = contaBase();
  abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
  });

  const semPosicao = atualizarPrecos(conta, { ETH: 3_000 });
  assert.equal(semPosicao.ok, true);
  assert.equal(semPosicao.fechamentos.length, 0);
  assert.equal(conta.posicoes[0].precoAtual, 50_000);

  const invalido = atualizarPrecos(conta, { BTC: 0 });
  assert.equal(invalido.ok, false);
  assert.match(invalido.erro ?? "", /preço/);
});

test("atualizarPreços atualiza o P&L não realizado e o valor de mercado", () => {
  const conta = contaBase(10_000, 0);
  abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
  });

  const atualizacao = atualizarPrecos(conta, { BTC: 51_000 });
  assert.equal(atualizacao.fechamentos.length, 0);
  const equity = equityDaConta(conta);
  assert.equal(conta.posicoes[0].precoAtual, 51_000);
  assert.equal(equity.pnlNaoRealizado, 100);
  assert.equal(equity.patrimonio, 10_100);
  assert.equal(equity.capitalEmPosicao, 200);
  assert.equal(equity.capitalLivre, 9_900);
});

test("o histórico registra abertura, fechamento e ajuste de stop", () => {
  const conta = contaBase();
  const abertura = abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
  });
  conta.config.trailingDistancia = 5;
  atualizarPrecos(conta, { BTC: 52_000 });
  fecharPosicao(conta, abertura.posicao!.id, 53_000);

  const historico = historicoMovimentacoes(conta);
  const tipos = historico.map((movimentacao) => movimentacao.tipo);
  assert.ok(tipos.includes("abertura"));
  assert.ok(tipos.includes("ajuste_stop"));
  assert.ok(tipos.includes("fechamento"));

  const aberturaMov = historico.find((movimentacao) => movimentacao.tipo === "abertura");
  assert.equal(aberturaMov?.simbolo, "BTC");
  assert.equal(aberturaMov?.preco, 50_000);
  assert.equal(aberturaMov?.quantidade, 0.1);

  const fechamentoMov = historico.find((movimentacao) => movimentacao.tipo === "fechamento");
  assert.equal(fechamentoMov?.motivo, "manual");
  // Bruto 300 − custo de entrada 2,50 − custo de saída 2,65.
  assert.equal(fechamentoMov?.resultado, 294.85);
  assert.equal(fechamentoMov?.equity, 10_294.85);
});

test("serieDeEquity devolve a curva bruta e a série interpolada", () => {
  const conta = contaBase(10_000, 0);
  const primeira = abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
  });
  fecharPosicao(conta, primeira.posicao!.id, 52_000);
  const segunda = abrirPosicao(conta, {
    simbolo: "ETH",
    direcao: "long",
    quantidade: 1,
    preco: 3_000,
    stop: 2_900,
  });
  fecharPosicao(conta, segunda.posicao!.id, 2_900);

  const bruta = serieDeEquity(conta, 0);
  assert.equal(bruta.length, conta.curva.length);
  assert.equal(bruta[0].equity, 10_000);
  assert.ok(bruta.every((ponto) => Number.isFinite(ponto.equity)));
  assert.ok(bruta.every((ponto) => ponto.pico >= ponto.equity && ponto.vale <= ponto.equity));

  const interpolada = serieDeEquity(conta, 11);
  assert.equal(interpolada.length, 11);
  assert.equal(interpolada[0].equity, 10_000);
  assert.equal(interpolada[10].equity, bruta[bruta.length - 1].equity);
  assert.ok(interpolada.every((ponto) => Number.isFinite(ponto.equity)));
});

test("resumoDePerformance calcula retorno, acerto, profit factor e drawdown", () => {
  const conta = contaBase(10_000, 0);
  const vencedora = abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
  });
  fecharPosicao(conta, vencedora.posicao!.id, 52_000);

  const perdedora = abrirPosicao(conta, {
    simbolo: "ETH",
    direcao: "long",
    quantidade: 1,
    preco: 3_000,
    stop: 2_900,
  });
  fecharPosicao(conta, perdedora.posicao!.id, 2_900);

  const resumo = resumoDePerformance(conta);
  assert.equal(resumo.simulacao, true);
  assert.equal(resumo.numeroOperacoes, 2);
  assert.equal(resumo.posicoesAbertas, 0);
  assert.equal(resumo.taxaAcerto, 50);
  // Ganho 200 / perda 100 = 2.
  assert.equal(resumo.profitFactor, 2);
  assert.equal(resumo.patrimonio, 10_100);
  assert.equal(resumo.retornoTotal, 0.01);
  assert.equal(resumo.pnlRealizado, 100);
  // Equity 10.000 → 10.200 → 10.100: drawdown de 10.100/10.200 − 1.
  aproximadamente(resumo.drawdownMaximo, 10_100 / 10_200 - 1, "drawdown máximo");
  // Em R: +1R e −1R ⇒ expectancy 0 e payoff 1.
  assert.equal(resumo.expectancy, 0);
  assert.equal(resumo.payoff, 1);
});

test("validarConta aceita a conta íntegra e aponta stop acima do preço em long", () => {
  const conta = contaBase();
  abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
  });
  const validacao = validarConta(conta);
  assert.equal(validacao.ok, true, validacao.erros.join("; "));
  assert.equal(validacao.erros.length, 0);
  assert.equal(validacao.simulacao, true);

  // Stop acima do preço em long viola a invariante.
  conta.posicoes[0].stop = 60_000;
  const invalida = validarConta(conta);
  assert.equal(invalida.ok, false);
  assert.ok(invalida.erros.some((erro) => /stop/.test(erro)));

  // P&L realizado sem posição correspondente também é apontado.
  const semPosicao = contaBase();
  semPosicao.pnlRealizado = 10;
  const semPnl = validarConta(semPosicao);
  assert.equal(semPnl.ok, false);
  assert.ok(semPnl.erros.some((erro) => /pnl realizado/.test(erro)));
});

test("nenhum resultado devolve NaN e todo estado expõe simulação", () => {
  const conta = contaBase();
  abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
  });
  const equity = equityDaConta(conta);
  const resumo = resumoDePerformance(conta);
  const serie = serieDeEquity(conta, 5);

  assert.equal(equity.simulacao, true);
  assert.equal(resumo.simulacao, true);
  for (const valor of [
    equity.capitalLivre,
    equity.capitalEmPosicao,
    equity.patrimonio,
    equity.pnlRealizado,
    equity.pnlNaoRealizado,
    equity.exposicao,
    resumo.retornoTotal,
    resumo.taxaAcerto,
    resumo.drawdownMaximo,
  ]) {
    assert.ok(Number.isFinite(valor), `valor não finito: ${valor}`);
  }
  assert.ok(serie.every((ponto) => Number.isFinite(ponto.equity)));

  // Sem operações fechadas as métricas de R são nulas, nunca NaN.
  assert.equal(resumo.sharpe, null);
  assert.equal(resumo.expectancy, null);
  assert.equal(resumo.payoff, null);
  assert.equal(resumo.profitFactor, 0);
});

test("reconstruirCurva recompõe a curva a partir das movimentações", () => {
  const conta = contaBase(10_000, 0);
  const abertura = abrirPosicao(conta, {
    simbolo: "BTC",
    direcao: "long",
    quantidade: 0.1,
    preco: 50_000,
    stop: 48_000,
  });
  fecharPosicao(conta, abertura.posicao!.id, 52_000);

  const curva = reconstruirCurva(conta);
  assert.equal(curva.length, conta.curva.length);
  assert.equal(curva[0].equity, 10_000);
  assert.equal(curva[curva.length - 1].equity, 10_200);
  assert.ok(curva.every((ponto) => Number.isFinite(ponto.equity)));
});

test("resultadoLiquido aplica o custo por lado nos dois sentidos", () => {
  assert.equal(resultadoLiquido("long", 50_000, 52_000, 0.1, 0.05), 194.9);
  assert.equal(resultadoLiquido("short", 50_000, 48_000, 0.1, 0.05), 195.1);
  assert.equal(resultadoLiquido("long", 50_000, 50_000, 1, 0), 0);
});
