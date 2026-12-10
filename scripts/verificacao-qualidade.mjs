#!/usr/bin/env node
/**
 * Verificador estático de qualidade do Chartix.
 *
 * Regras:
 * - dados fictícios: Math.random e números de mercado fixos no código;
 * - botões HTML sem handler comprovável;
 * - marcadores TODO/FIXME/placeholder;
 * - console.log no bundle de produção;
 * - CREATE TABLE com SQL multilinha.
 *
 * Uso:
 *   node scripts/verificacao-qualidade.mjs --bundle <diretorio-do-build>
 *   node scripts/verificacao-qualidade.mjs --bundle dist
 */
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXTENSOES_CODIGO = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".astro"]);
const IGNORAR_DIRECTORIOS = new Set([
  ".git",
  ".astro",
  "dist",
  "node_modules",
  "coverage",
  "DOCUMENTACAO_TRANSFERENCIA",
]);

export async function listarArquivos(raiz, predicate = () => true) {
  const encontrados = [];
  async function andar(diretorio) {
    const entradas = await readdir(diretorio, { withFileTypes: true });
    for (const entrada of entradas) {
      if (entrada.name.endsWith(".bak-20261209_205046") || entrada.name.includes(".bak-")) continue;
      const completo = path.join(diretorio, entrada.name);
      if (entrada.isDirectory()) {
        if (!IGNORAR_DIRECTORIOS.has(entrada.name)) await andar(completo);
      } else if (entrada.isFile() && predicate(completo)) {
        encontrados.push(completo);
      }
    }
  }
  await andar(raiz);
  return encontrados.sort();
}

function linhaDe(arquivo, texto, indice) {
  return texto.slice(0, indice).split(/\r?\n/).length;
}

export function detectarDadosFicticios(arquivo, texto) {
  const achados = [];
  const random = /Math\.random\s*\(/g;
  for (let m = random.exec(texto); m; m = random.exec(texto)) {
    achados.push({
      arquivo,
      linha: linhaDe(arquivo, texto, m.index),
      regra: "dados-ficticios",
      mensagem: "Math.random pode produzir número exibido sem fonte real.",
    });
  }

  // Número fixo associado a preço/OHLC/volume. Renomeie a variável ou
  // derivá-la de uma fonte real para evitar este aviso.
  const valorMercado = /\b(lastPrice|last|precoAtual|preco|price|ticker\.last|candle\.(?:open|high|low|close|volume))\s*=\s*(-?\d+(?:\.\d+)?)\b/g;
  for (let m = valorMercado.exec(texto); m; m = valorMercado.exec(texto)) {
    achados.push({
      arquivo,
      linha: linhaDe(arquivo, texto, m.index),
      regra: "dados-ficticios",
      mensagem: `Valor de mercado fixo (${m[2]}) em "${m[1]}"; ele pode chegar à interface sem fonte real.`,
    });
  }

  const candleFicticia = /\{\s*open\s*:\s*(-?\d+(?:\.\d+)?)\s*,\s*high\s*:\s*(-?\d+(?:\.\d+)?)\s*,\s*low\s*:\s*(-?\d+(?:\.\d+)?)\s*,\s*close\s*:\s*(-?\d+(?:\.\d+)?)\s*,\s*volume\s*:\s*(-?\d+(?:\.\d+)?)/g;
  for (let m = candleFicticia.exec(texto); m; m = candleFicticia.exec(texto)) {
    achados.push({
      arquivo,
      linha: linhaDe(arquivo, texto, m.index),
      regra: "dados-ficticios",
      mensagem: `Objeto de candle com todos os valores fixos (${m[1]}, ${m[2]}, ${m[3]}, ${m[4]}, ${m[5]}).`,
    });
  }
  return achados;
}

export function detectarMarcadores(arquivo, texto) {
  const achados = [];
  const regex = /\b(TODO|FIXME|XXX|HACK)\b|["'`]\s*placeholder\s*["'`]/g;
  for (let m = regex.exec(texto); m; m = regex.exec(texto)) {
    achados.push({
      arquivo,
      linha: linhaDe(arquivo, texto, m.index),
      regra: "marcadores",
      mensagem: `Marcador de trabalho não concluído: ${m[1]}.`,
    });
  }
  return achados;
}

export function detectarSqlMultilinha(arquivo, texto) {
  const achados = [];
  const strings = /"([^"\n]*)"|'([^'\n]*)'|`([^`]*)`/g;
  for (let m = strings.exec(texto); m; m = strings.exec(texto)) {
    const sql = m[1] ?? m[2] ?? m[3] ?? "";
    if (/CREATE\s+TABLE/i.test(sql) && /[\r\n]/.test(sql)) {
      achados.push({
        arquivo,
        linha: linhaDe(arquivo, texto, m.index),
        regra: "sql-multilinha",
        mensagem: "CREATE TABLE usa SQL multilinha; no D1, mantenha a instrução em uma linha.",
      });
    }
  }
  return achados;
}

function atributosDoBotao(fragmento) {
  const atributos = {};
  for (const m of fragmento.matchAll(/([:\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g)) {
    atributos[m[1]] = m[2] ?? m[3] ?? "";
  }
  return atributos;
}

function temHandlerPorId(codigo, id) {
  const escapado = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const direto = new RegExp(`getElementById\\(["']${escapado}["']\\)[\\s\\S]{0,180}?addEventListener\\(["']click["']`, "m");
  if (direto.test(codigo)) return true;
  const helper = new RegExp(`\\bacao\\(\\s*["']${escapado}["']`, "m");
  if (helper.test(codigo)) return true;
  return false;
}

function temHandlerPorDelegacao(codigo, atributos) {
  for (const [nome, valor] of Object.entries(atributos)) {
    if (!nome.startsWith("data-")) continue;
    const seletor = `[${nome}]`;
    if (codigo.includes(seletor)) {
      const pos = codigo.indexOf(seletor);
      const trecho = codigo.slice(pos, pos + 700);
      if (/addEventListener\s*\(\s*["']click["']/.test(trecho)) return true;
    }
    if (!valor) continue;
    const acesso = new RegExp(`dataset\\.${nome.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())}`);
    if (acesso.test(codigo)) return true;
  }

  const classes = (atributos.class ?? "").split(/\s+/).filter(Boolean);
  for (const classe of classes) {
    const seletor = `.${classe}`;
    let pos = codigo.indexOf(seletor);
    while (pos >= 0) {
      const trecho = codigo.slice(pos, pos + 700);
      if (/addEventListener\s*\(\s*["']click["']/.test(trecho)) return true;
      pos = cododeIndexOf(code, seletor, pos + 1);
    }
  }
  return false;
}

function cododeIndexOf(codigo, trecho, inicio) {
  return codigo.indexOf(trecho, inicio);
}

export function detectarBotoesInertes(arquivosAstro, codigoScripts) {
  const achados = [];
  for (const { arquivo, texto } of arquivosAstro) {
    for (const m of texto.matchAll(/<button\b([^>]*)>/gi)) {
      const atributos = atributosDoBotao(m[1]);
      const rotulo = atributos.id
        ? `#${atributos.id}`
        : Object.entries(atributos)
            .filter(([k]) => k.startsWith("data-"))
            .map(([k, v]) => `[${k}${v ? `="${v}"` : ""}]`)
            .join("") || (atributos.class ? `.${atributos.class.split(/\s+/)[0]}` : "sem seletor");

      // Botão submit dentro de formulário possui ação nativa do HTML.
      if ((atributos.type ?? "").toLowerCase() === "submit" && /<form\b/i.test(texto)) continue;

      const porId = atributos.id ? temHandlerPorId(codigoScripts, atributos.id) : false;
      const porDelegacao = temHandlerPorDelegacao(codigoScripts, atributos);
      if (!porId && !porDelegacao) {
        achados.push({
          arquivo,
          linha: linhaDe(arquivo, texto, m.index),
          regra: "botao-inerte",
          mensagem: `Botão ${rotulo} não possui handler de clique comprovável no código carregado pela página.`,
        });
      }
    }
  }
  return achados;
}

export function detectarConsoleLogNoBundle(arquivosBundle) {
  const achados = [];
  for (const { arquivo, texto } of arquivosBundle) {
    if (!/\.[cm]?js$/i.test(arquivo)) continue;
    const regex = /console\.log\s*\(/g;
    for (let m = regex.exec(texto); m; m = regex.exec(texto)) {
      achados.push({
        arquivo,
        linha: linhaDe(arquivo, texto, m.index),
        regra: "console-log-bundle",
        mensagem: "console.log permanece no bundle de produção.",
      });
    }
  }
  return achados;
}

export async function verificarProjeto({ raiz = RAIZ, bundleDir } = {}) {
  const arquivosCodigo = await listarArquivos(raiz, (arquivo) => {
    const extensao = path.extname(arquivo);
    if (!EXTENSOES_CODIGO.has(extensao)) return false;
    const relativos = path.relative(raiz, arquivo).split(path.sep);
    return !relativos.some((parte, indice) => indice === 0 && (parte === "tests" || parte === "_tests" || parte === "scripts"));
  });
  const arquivosAstro = arquivosCodigo.filter((arquivo) => arquivo.endsWith(".astro"));
  const conteudos = await Promise.all(
    arquivosCodigo.map(async (arquivo) => ({ arquivo, texto: await readFile(arquivo, "utf8") })),
  );
  const codigoScripts = conteudos
    .filter(({ arquivo }) => !arquivo.endsWith(".astro"))
    .map(({ texto }) => texto)
    .join("\n");

  let arquivosBundle = [];
  if (bundleDir) {
    const info = await stat(bundleDir);
    if (info.isDirectory()) {
      const candidatos = await listarArquivos(bundleDir, () => true);
      arquivosBundle = await Promise.all(
        candidatos.map(async (arquivo) => ({ arquivo, texto: await readFile(arquivo, "utf8").catch(() => "") })),
      );
    }
  }

  const achados = [];
  for (const { arquivo, texto } of conteudos) {
    achados.push(...detectarDadosFicticios(arquivo, texto));
    achados.push(...detectarMarcadores(arquivo, texto));
    achados.push(...detectarSqlMultilinha(arquivo, texto));
  }
  achados.push(...detectarBotoesInertes(conteudos.filter(({ arquivo }) => arquivosAstro.includes(arquivo)), codigoScripts));
  achados.push(...detectarConsoleLogNoBundle(arquivosBundle));

  return {
    ok: achados.length === 0,
    totalArquivosAnalisados: arquivosCodigo.length,
    totalArquivosBundle: arquivosBundle.length,
    achados,
  };
}

function argumentos() {
  const resultado = { bundleDir: undefined, raiz: RAIZ };
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--bundle") resultado.bundleDir = path.resolve(argv[++i] ?? "");
    if (argv[i] === "--root") resultado.raiz = path.resolve(argv[++i] ?? "");
  }
  return resultado;
}

async function principal() {
  const opcoes = argumentos();
  if (!opcoes.bundleDir) {
    console.error("Uso: node scripts/verificacao-qualidade.mjs --bundle <diretorio-do-build>");
    process.exitCode = 2;
    return;
  }
  const resultado = await verificarProjeto(opcoes);
  console.log(`Arquivos analisados: ${resultado.totalArquivosAnalisados}`);
  console.log(`Arquivos no bundle: ${resultado.totalArquivosBundle}`);
  if (resultado.ok) {
    console.log("RESULTADO: APROVADO — nenhuma violação encontrada.");
    return;
  }
  console.log(`RESULTADO: FALHOU — ${resultado.achados.length} violação(ões).`);
  for (const achado of resultado.achados) {
    const relativo = path.relative(opcoes.raiz, achado.arquivo);
    console.log(`- [${achado.regra}] ${relativo}:${achado.linha}: ${achado.mensagem}`);
  }
  process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await principal();
}
