export type Resultado<T> =
  | { ok: true; valor: T }
  | { ok: false; erro: string; campo?: string };

export const LIMITE_CORPO = 1_000_000;

export function objetoRegistro(valor: unknown): Resultado<Record<string, unknown>> {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
    return { ok: false, erro: "corpo JSON deve ser um objeto" };
  }
  return { ok: true, valor: valor as Record<string, unknown> };
}

export function validarChave(valor: unknown, maximo = 120): Resultado<string> {
  if (typeof valor !== "string") return { ok: false, erro: "chave deve ser texto", campo: "chave" };
  if (!valor || valor !== valor.trim()) return { ok: false, erro: "chave inválida", campo: "chave" };
  if (valor.length > maximo) return { ok: false, erro: `chave deve ter no máximo ${maximo} caracteres`, campo: "chave" };
  if (/\p{Cc}/u.test(valor)) return { ok: false, erro: "chave contém caracteres de controle", campo: "chave" };
  return { ok: true, valor };
}

export function validarNome(valor: unknown, maximo = 60): Resultado<string> {
  if (typeof valor !== "string") return { ok: false, erro: "nome deve ser texto", campo: "nome" };
  if (!valor || valor !== valor.trim()) return { ok: false, erro: "nome inválido", campo: "nome" };
  if (valor.length > maximo) return { ok: false, erro: `nome deve ter no máximo ${maximo} caracteres`, campo: "nome" };
  if (/\p{Cc}/u.test(valor)) return { ok: false, erro: "nome contém caracteres de controle", campo: "nome" };
  return { ok: true, valor };
}

export function validarSimbolo(valor: unknown): Resultado<string> {
  if (typeof valor !== "string") return { ok: false, erro: "símbolo deve ser texto", campo: "simbolo" };
  const original = valor.trim().toUpperCase();
  if (!original) return { ok: false, erro: "símbolo é obrigatório", campo: "simbolo" };
  if (original.includes("/")) return { ok: false, erro: "símbolo inválido", campo: "simbolo" };
  const simbolo = original.replace(/-/g, "");
  if (!/^[A-Z0-9]{1,20}$/.test(simbolo)) {
    return { ok: false, erro: "símbolo inválido: use de 1 a 20 letras ou números", campo: "simbolo" };
  }
  return { ok: true, valor: simbolo };
}

export function validarPreco(valor: unknown): Resultado<number> {
  if (typeof valor !== "number" || !Number.isFinite(valor)) {
    return { ok: false, erro: "preço deve ser um número finito", campo: "preco" };
  }
  if (valor <= 0) return { ok: false, erro: "preço deve ser maior que zero", campo: "preco" };
  return { ok: true, valor };
}

export function validarOrdem(valor: unknown): Resultado<number> {
  if (typeof valor !== "number" || !Number.isInteger(valor) || valor < 0 || valor > 100000) {
    return { ok: false, erro: "ordem deve ser um inteiro entre 0 e 100000", campo: "ordem" };
  }
  return { ok: true, valor };
}

export function validarId(valor: unknown): Resultado<string> {
  if (typeof valor !== "string") return { ok: false, erro: "id deve ser texto", campo: "id" };
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(valor)) {
    return { ok: false, erro: "id inválido", campo: "id" };
  }
  return { ok: true, valor };
}

export function validarCondicao(valor: unknown): Resultado<"acima" | "abaixo"> {
  if (valor === "acima" || valor === "abaixo") return { ok: true, valor };
  return { ok: false, erro: "condição deve ser 'acima' ou 'abaixo'", campo: "condicao" };
}

export function validarTextoOpcional(valor: unknown, maximo: number, campo: string): Resultado<string | null> {
  if (valor === undefined || valor === null) return { ok: true, valor: null };
  if (typeof valor !== "string") return { ok: false, erro: `${campo} deve ser texto`, campo };
  if (valor.length > maximo) return { ok: false, erro: `${campo} deve ter no máximo ${maximo} caracteres`, campo };
  return { ok: true, valor };
}
