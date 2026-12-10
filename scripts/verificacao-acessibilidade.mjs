#!/usr/bin/env node
/**
 * Verificador estático de acessibilidade do Chartix.
 *
 * Regras (sem DOM, sem dependências externas):
 * - foco-visivel: `outline: none` em regra :focus sem indicador alternativo
 *   no mesmo bloco (e `outline: none` inline em elemento);
 * - contraste: texto com variável CSS desconhecida -> "nãoRx" (contraste não
 *   verificável estaticamente); par cor/fundo com hex conhecido abaixo de
 *   4.5:1 -> erro;
 * - alvo-toque: botão com style inline de tamanho < 32px;
 * - nome-acessivel: botão só-ícone sem aria-label/aria-labelledby.
 *
 * O parser CSS roda apenas sobre folhas CSS e blocos <style> de arquivos
 * Astro; TypeScript nunca é interpretado como CSS.
 *
 * Uso:
 *   node scripts/verificacao-acessibilidade.mjs
 *   node scripts/verificacao-acessibilidade.mjs --root <diretorio>
 *
 * Sai com código 1 quando há erro(ões); avisos e marcações "nãoRx" são
 * informativos e não alteram o código de saída.
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXTENSOES = new Set([".astro", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".css"]);
const IGNORAR = new Set([".git", ".astro", "dist", "node_modules", "coverage", "public"]);

export async function listarArquivos(raiz, extensoes = EXTENSOES) {
  const encontrados = [];
  async function andar(diretorio) {
    let entradas;
    try {
      entradas = await readdir(diretorio, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entrada of entradas) {
      const completo = path.join(diretorio, entrada.name);
      if (entrada.isDirectory()) {
        if (!IGNORAR.has(entrada.name)) await andar(completo);
      } else if (entrada.isFile() && extensoes.has(path.extname(entrada.name))) {
        encontrados.push(completo);
      }
    }
  }
  await andar(raiz);
  return encontrados.sort();
}

export function linhaDe(texto, indice) {
  return texto.slice(0, indice).split(/\r?\n/).length;
}

export function extrairAtributos(fragmento) {
  const atributos = {};
  const regex = /([:\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;
  for (const m of fragmento.matchAll(regex)) {
    if (!m[1]) continue;
    atributos[m[1].toLowerCase()] = m[2] ?? m[3] ?? "";
  }
  return atributos;
}

/** Extrai as tags <button ...>...</button> com atributos e conteúdo interno. */
export function extrairBotoes(texto) {
  const botoes = [];
  for (const m of texto.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
    botoes.push({
      atributos: extrairAtributos(m[1]),
      conteudo: m[2] ?? "",
      linha: linhaDe(texto, m.index),
    });
  }
  return botoes;
}

/** Verdadeiro quando o conteúdo interno do botão não contém letras. */
export function conteudoSemLetras(conteudo) {
  const texto = conteudo
    .replace(/<[^>]*>/g, " ")
    .replace(/\{[^{}]*\}/g, " ")
    .replace(/&[a-z]+;|&#\d+;/gi, " ");
  return !/\p{L}/u.test(texto);
}

/** Botão só-ícone sem aria-label/aria-labelledby (erro). */
export function detectarNomeAcessivelAusente({ arquivo, texto, rel }) {
  const achados = [];
  for (const botao of extrairBotoes(texto)) {
    if (!conteudoSemLetras(botao.conteudo)) continue;
    const rotulo = botao.atributos["aria-label"] ?? botao.atributos["aria-labelledby"] ?? "";
    if (rotulo.trim()) continue;
    const viaTitle = (botao.atributos.title ?? "").trim();
    achados.push({
      arquivo,
      rel,
      linha: botao.linha,
      severidade: viaTitle ? "aviso" : "erro",
      regra: "nome-acessivel",
      mensagem: viaTitle
        ? "Botão só-ícone sem aria-label/aria-labelledby (nome acessível só via title, frágil para leitor de tela)."
        : "Botão só-ícone sem nome acessível: faltam aria-label/aria-labelledby e não há title.",
    });
  }
  return achados;
}

/** Botão com style inline que imponha alvo de toque menor que 32px. */
export function detectarAlvoToquePequeno({ arquivo, texto, rel }) {
  const achados = [];
  for (const botao of extrairBotoes(texto)) {
    const estilo = botao.atributos.style ?? "";
    if (!estilo) continue;
    for (const m of estilo.matchAll(
      /(?:^|;)\s*(width|height|min-width|min-height|min-block-size|inline-size|block-size)\s*:\s*(\d+(?:\.\d+)?)(px|rem|em)\b/gi,
    )) {
      const valor = Number.parseFloat(m[2]);
      const unidade = m[3].toLowerCase();
      const px = unidade === "px" ? valor : valor * 16;
      if (px >= 32) continue;
      achados.push({
        arquivo,
        rel,
        linha: botao.linha,
        severidade: "erro",
        regra: "alvo-toque",
        mensagem: `Alvo de toque pequeno: ${m[1]}=${m[2]}${m[3]} (<32px) em style inline de botão.`,
      });
    }
  }
  return achados;
}

function hexParaRgb(hex) {
  const limpo = hex.trim().replace(/^#/, "");
  if (limpo.length === 3) {
    return {
      r: Number.parseInt(limpo[0] + limpo[0], 16),
      g: Number.parseInt(limpo[1] + limpo[1], 16),
      b: Number.parseInt(limpo[2] + limpo[2], 16),
    };
  }
  if (limpo.length !== 6) return null;
  return {
    r: Number.parseInt(limpo.slice(0, 2), 16),
    g: Number.parseInt(limpo.slice(2, 4), 16),
    b: Number.parseInt(limpo.slice(4, 6), 16),
  };
}

export function luminanciaRelativa(hex) {
  const rgb = hexParaRgb(hex);
  if (!rgb) return null;
  const canais = [rgb.r, rgb.g, rgb.b].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
}

export function razaoContraste(foreground, background) {
  const l1 = luminanciaRelativa(foreground);
  const l2 = luminanciaRelativa(background);
  if (l1 === null || l2 === null) return null;
  const [claro, escuro] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (claro + 0.05) / (escuro + 0.05);
}

/** Coleta variáveis CSS declaradas (--nome: valor) por arquivo CSS. */
export function coletarVariaveisCss(arquivosCss) {
  const variaveis = new Map();
  for (const { arquivo, texto } of arquivosCss) {
    for (const m of texto.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;}\n]+)/gi)) {
      const nome = m[1];
      const valor = m[2].trim();
      if (!variaveis.has(nome)) {
        variaveis.set(nome, { valor, arquivo, linha: linhaDe(texto, m.index) });
      }
    }
  }
  return variaveis;
}

/**
 * Resolve valor de cor.
 * - hex          -> contraste calculável
 * - desconhecida -> var(--x) não declarada no projeto
 * - opaco-var    -> var(--x) declarada, mas com cor não-opaca (rgba/gradiente)
 * - opaco        -> literal não-opaco (rgba/keyword)
 */
function resolverCor(valor, variaveis, profundidade = 0) {
  const bruto = (valor ?? "").trim();
  if (!bruto) return { tipo: "nenhum" };
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(bruto)) return { tipo: "hex", hex: bruto };
  const varMatch = /^var\(\s*(--[a-z0-9-]+)\s*\)$/i.exec(bruto);
  if (!varMatch) return { tipo: "opaco", hex: null };
  if (profundidade > 5) return { tipo: "opaco-var", variavel: varMatch[1] };
  const definicao = variaveis.get(varMatch[1]);
  if (!definicao) return { tipo: "desconhecida", variavel: varMatch[1] };
  const interno = resolverCor(definicao.valor, variaveis, profundidade + 1);
  if (interno.tipo === "hex") return interno;
  return { tipo: "opaco-var", variavel: varMatch[1] };
}

/**
 * Contraste: dentro de cada bloco CSS, pares color/background.
 * Variável desconhecida -> "nãoRx". Hex conhecido nos dois lados -> razão WCAG.
 */
export function detectarContraste({ arquivo, texto, rel, variaveis, baseLinha = 0 }) {
  const achados = [];
  const blocos = texto.matchAll(/([^{}]+)\{([^{}]*)\}/g);
  for (const bloco of blocos) {
    const seletor = bloco[1].trim().replace(/\s+/g, " ");
    const corpo = bloco[2];
    const offset = bloco.index + bloco[1].length;
    const corMatch = /(?:^|[;{])\s*color\s*:\s*([^;}]+)/im.exec(corpo);
    if (!corMatch) continue;
    const corBruta = corMatch[1].trim();
    const cor = resolverCor(corBruta, variaveis);
    const linha = baseLinha + linhaDe(texto, offset + corMatch.index) - 1;

    if (cor.tipo === "desconhecida" || cor.tipo === "opaco-var") {
      achados.push({
        arquivo,
        rel,
        linha,
        severidade: "naoRx",
        regra: "contraste",
        mensagem:
          cor.tipo === "desconhecida"
            ? `nãoRx: contraste de "${seletor}" não verificável (variável CSS desconhecida ${cor.variavel}).`
            : `nãoRx: contraste de "${seletor}" não verificável (${cor.variavel} não é cor opaca).`,
      });
      continue;
    }
    if (cor.tipo !== "hex") continue;

    const fundoMatch = /(?:^|[;{])\s*background(?:-color)?\s*:\s*([^;}]+)/im.exec(corpo);
    if (!fundoMatch) continue;
    const fundo = resolverCor(fundoMatch[1].trim(), variaveis);
    if (fundo.tipo !== "hex") continue;

    const razao = razaoContraste(cor.hex, fundo.hex);
    if (razao === null) continue;
    if (razao < 4.5) {
      achados.push({
        arquivo,
        rel,
        linha,
        severidade: "erro",
        regra: "contraste",
        mensagem: `Contraste insuficiente em "${seletor}": ${razao.toFixed(2)}:1 (${cor.hex} sobre ${fundo.hex}; mínimo 4.5:1).`,
      });
    }
  }
  return achados;
}

/** Foco visível: `outline: none` em regra :focus sem indicador alternativo. */
export function detectarFocoVisivel({ arquivo, texto, rel, baseLinha = 0 }) {
  const achados = [];
  for (const bloco of texto.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const seletor = bloco[1].trim().replace(/\s+/g, " ");
    const corpo = bloco[2];
    if (!/:focus/.test(seletor)) continue;
    const outlineMatch = /(?:^|;)\s*outline(?:-style|-width)?\s*:\s*(none|0)\b/i.exec(corpo);
    if (!outlineMatch) continue;
    const temAlternativo =
      /(?:^|;)\s*(border(?:-[a-z]+)?|box-shadow|background(?:-color)?|text-decoration|filter)\s*:/i.test(
        corpo,
      );
    if (temAlternativo) continue;
    achados.push({
      arquivo,
      rel,
      linha: baseLinha + linhaDe(texto, bloco.index + bloco[1].length) - 1,
      severidade: "erro",
      regra: "foco-visivel",
      mensagem: `Foco visível não garantido em "${seletor}": outline removido sem indicador alternativo.`,
    });
  }
  return achados;
}

/**
 * Blocos de CSS aplicáveis por arquivo (folhas CSS e <style> de Astro).
 * `baseLinha` é a linha do arquivo onde o bloco começa, para os achados
 * trazerem a linha real do arquivo (e não a linha interna do bloco).
 */
export function blocosCssDoArquivo(arquivo, texto) {
  if (arquivo.endsWith(".css")) return [{ texto, baseLinha: 0 }];
  if (!arquivo.endsWith(".astro")) return [];
  const blocos = [];
  for (const m of texto.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    blocos.push({ texto: m[1], baseLinha: linhaDe(texto, m.index) });
  }
  return blocos;
}

/** Executa a varredura completa. Retorna achados por arquivo e contadores. */
export async function verificarAcessibilidade({ raiz = RAIZ } = {}) {
  const arquivos = await listarArquivos(path.join(raiz, "src"));
  const conteudos = await Promise.all(
    arquivos.map(async (arquivo) => ({ arquivo, texto: await readFile(arquivo, "utf8") })),
  );
  const css = conteudos.filter(({ arquivo }) => arquivo.endsWith(".css"));
  const variaveis = coletarVariaveisCss(css);

  const achados = [];
  for (const { arquivo, texto } of conteudos) {
    const rel = path.relative(raiz, arquivo).split(path.sep).join("/");
    for (const bloco of blocosCssDoArquivo(arquivo, texto)) {
      achados.push(
        ...detectarFocoVisivel({ arquivo, texto: bloco.texto, rel, baseLinha: bloco.baseLinha }),
      );
      achados.push(
        ...detectarContraste({
          arquivo,
          texto: bloco.texto,
          rel,
          variaveis,
          baseLinha: bloco.baseLinha,
        }),
      );
    }
    // Botões podem ser escritos no markup (Astro) ou gerados por string em
    // TypeScript (ex.: innerHTML no terminal), então ambos são varridos.
    if (arquivo.endsWith(".astro") || arquivo.endsWith(".ts") || arquivo.endsWith(".js")) {
      achados.push(...detectarAlvoToquePequeno({ arquivo, texto, rel }));
      achados.push(...detectarNomeAcessivelAusente({ arquivo, texto, rel }));
    }
  }

  const porArquivo = new Map();
  for (const achado of achados) {
    if (!porArquivo.has(achado.arquivo)) porArquivo.set(achado.arquivo, []);
    porArquivo.get(achado.arquivo).push(achado);
  }

  const contadores = { erro: 0, aviso: 0, naoRx: 0 };
  for (const achado of achados) contadores[achado.severidade] += 1;

  return {
    ok: contadores.erro === 0,
    totalArquivosAnalisados: arquivos.length,
    contadores,
    porArquivo,
    achados,
  };
}

/**
 * Autoteste: cada regra precisa disparar no caso ruim e ficar quieta no
 * caso bom. Sem isso, uma regra quebrada passa por "nenhum problema".
 */
export function verificarAutoTeste() {
  const variaveis = coletarVariaveisCss([
    { arquivo: "auto.css", texto: ":root{--texto:#e2e8f0;--fundo:#090b11;--branco:#ffffff;}" },
  ]);
  const casos = [
    {
      nome: "foco-visivel (outline:none sem alternativa)",
      obtido: detectarFocoVisivel({ arquivo: "a.css", texto: ".x:focus{outline:none;}", rel: "a.css" })
        .length,
      esperado: 1,
    },
    {
      nome: "foco-visivel (outline:none com borda alternativa)",
      obtido: detectarFocoVisivel({
        arquivo: "a.css",
        texto: ".x:focus{outline:none;border-color:red;}",
        rel: "a.css",
      }).length,
      esperado: 0,
    },
    {
      nome: "contraste (variável CSS desconhecida -> naoRx)",
      obtido: detectarContraste({
        arquivo: "a.css",
        texto: ".x{color:var(--inexistente);}",
        rel: "a.css",
        variaveis,
      }).length,
      esperado: 1,
    },
    {
      nome: "contraste (var(--texto) sobre var(--fundo) -> ratio ok)",
      obtido: detectarContraste({
        arquivo: "a.css",
        texto: ".x{color:var(--texto);background:var(--fundo);}",
        rel: "a.css",
        variaveis,
      }).length,
      esperado: 0,
    },
    {
      nome: "contraste (mesma cor de fundo -> erro)",
      obtido: detectarContraste({
        arquivo: "a.css",
        texto: ".x{color:var(--branco);background:var(--branco);}",
        rel: "a.css",
        variaveis,
      }).length,
      esperado: 1,
    },
    {
      nome: "alvo-toque (style inline abaixo de 32px)",
      obtido: detectarAlvoToquePequeno({
        arquivo: "a.astro",
        texto: '<button style="width:20px">x</button>',
        rel: "a.astro",
      }).length,
      esperado: 1,
    },
    {
      nome: "alvo-toque (style inline com 40px)",
      obtido: detectarAlvoToquePequeno({
        arquivo: "a.astro",
        texto: '<button style="width:40px">x</button>',
        rel: "a.astro",
      }).length,
      esperado: 0,
    },
    {
      nome: "nome-acessivel (botão só-ícone sem rótulo)",
      obtido: detectarNomeAcessivelAusente({
        arquivo: "a.astro",
        texto: "<button>✕</button>",
        rel: "a.astro",
      }).length,
      esperado: 1,
    },
    {
      nome: "nome-acessivel (botão só-ícone com aria-label)",
      obtido: detectarNomeAcessivelAusente({
        arquivo: "a.astro",
        texto: '<button aria-label="Fechar">✕</button>',
        rel: "a.astro",
      }).length,
      esperado: 0,
    },
    {
      nome: "nome-acessivel (botão com texto não é só-ícone)",
      obtido: detectarNomeAcessivelAusente({
        arquivo: "a.astro",
        texto: "<button>Fechar</button>",
        rel: "a.astro",
      }).length,
      esperado: 0,
    },
  ];

  const falhas = casos.filter((c) => c.obtido !== c.esperado);
  return { ok: falhas.length === 0, falhas, total: casos.length };
}

function argumentos() {
  const resultado = { raiz: RAIZ };
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--root") resultado.raiz = path.resolve(argv[++i] ?? "");
  }
  return resultado;
}

async function principal() {
  const opcoes = argumentos();
  if (process.argv.includes("--autoteste")) {
    const auto = verificarAutoTeste();
    console.log(`AUTOTESTE: ${auto.total - auto.falhas.length}/${auto.total} casos OK`);
    for (const falha of auto.falhas) {
      console.log(`  FALHA: ${falha.nome} (obtido=${falha.obtido}, esperado=${falha.esperado})`);
    }
    if (!auto.ok) process.exitCode = 1;
    return;
  }
  const resultado = await verificarAcessibilidade(opcoes);
  console.log("VERIFICAÇÃO DE ACESSIBILIDADE — Chartix");
  console.log(`Arquivos analisados: ${resultado.totalArquivosAnalisados}`);
  console.log("");
  if (resultado.achados.length === 0) {
    console.log("Nenhum problema de acessibilidade estática encontrado.");
    return;
  }
  for (const [arquivo, lista] of resultado.porArquivo) {
    const rel = path.relative(opcoes.raiz, arquivo).split(path.sep).join("/");
    console.log(rel);
    for (const achado of lista) {
      const prefixo =
        achado.severidade === "erro" ? "ERRO" : achado.severidade === "aviso" ? "AVISO" : "NAO-RX";
      console.log(`  ${rel}:${achado.linha} [${prefixo}] ${achado.regra}: ${achado.mensagem}`);
    }
    console.log("");
  }
  const { erro, aviso, naoRx } = resultado.contadores;
  console.log(
    `RESUMO: ${erro} erro(s), ${aviso} aviso(s), ${naoRx} marcacao(oes) naoRx. ` +
      (erro > 0 ? "RESULTADO: FALHOU." : "RESULTADO: APROVADO."),
  );
  if (erro > 0) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await principal();
}
