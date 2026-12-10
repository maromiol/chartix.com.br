import { LIMITE_CORPO, objetoRegistro } from "./validation.ts";
import type { Resultado } from "./validation.ts";

export function json(dados: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(dados), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

export function erro(mensagem: string, status = 400, codigo?: string): Response {
  return json({ erro: mensagem, codigo: codigo || "REQUISICAO_INVALIDA" }, status);
}

export function metodoNaoSuportado(metodos: string[]): Response {
  return json({ erro: "método não suportado", codigo: "METODO_NAO_SUPORTADO" }, 405, {
    allow: metodos.join(", "),
  });
}

export async function lerCorpoJson(request: Request): Promise<Resultado<Record<string, unknown>>> {
  const tipo = request.headers.get("content-type") || "";
  if (!tipo.toLowerCase().includes("application/json")) {
    return { ok: false, erro: "content-type deve ser application/json" };
  }
  const texto = await request.text();
  if (texto.length > LIMITE_CORPO) {
    return { ok: false, erro: "corpo JSON grande demais" };
  }
  try {
    return objetoRegistro(JSON.parse(texto));
  } catch {
    return { ok: false, erro: "corpo JSON inválido" };
  }
}
