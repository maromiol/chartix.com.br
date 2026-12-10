/**
 * API de estado do Chartix — persistência em D1 (um registro por chave).
 * GET    /api/state?chave=...   → { chave, valor }
 * GET    /api/state             → { itens: { chave: valor, ... } }
 * POST   /api/state  { chave, valor }
 * DELETE /api/state?chave=...
 */

import type { D1 } from "../_shared/db.ts";
import { erro, json, lerCorpoJson, metodoNaoSuportado } from "../_shared/http.ts";
import { aplicarMigracoes } from "../_shared/migrations.ts";
import { validarChave } from "../_shared/validation.ts";

interface Env {
  DB?: D1;
}

const LIMITE_VALOR = 200_000;

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;
  const db = env.DB;
  if (!db) return erro("banco não vinculado (binding DB ausente)", 503, "INDISPONIVEL");

  try {
    await aplicarMigracoes(db);
    const url = new URL(request.url);
    const chaveCrua = url.searchParams.get("chave");

    if (request.method === "GET") {
      if (chaveCrua !== null) {
        const chave = validarChave(chaveCrua);
        if (!chave.ok) return erro(chave.erro);
        const row = await db
          .prepare("SELECT chave, valor FROM estado WHERE chave = ?")
          .bind(chave.valor)
          .first<{ chave: string; valor: string }>();
        return row ? json({ chave: row.chave, valor: row.valor }) : json({ chave: chave.valor, valor: null });
      }
      const todas = await db
        .prepare("SELECT chave, valor FROM estado ORDER BY chave ASC")
        .all<{ chave: string; valor: string }>();
      const itens: Record<string, string> = {};
      for (const r of todas.results || []) itens[r.chave] = r.valor;
      return json({ itens });
    }

    if (request.method === "POST") {
      const corpo = await lerCorpoJson(request);
      if (!corpo.ok) return erro(corpo.erro);
      const chave = validarChave(corpo.valor.chave);
      if (!chave.ok) return erro(chave.erro);
      const valor =
        typeof corpo.valor.valor === "string"
          ? corpo.valor.valor
          : JSON.stringify(corpo.valor.valor ?? null);
      if (valor.length > LIMITE_VALOR) return erro("valor grande demais", 413, "PAYLOAD_MUITO_GRANDE");
      await db
        .prepare(
          "INSERT INTO estado (chave, valor, atualizado_em) VALUES (?, ?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor, atualizado_em = excluded.atualizado_em",
        )
        .bind(chave.valor, valor, Date.now())
        .run();
      return json({ ok: true, chave: chave.valor, bytes: valor.length });
    }

    if (request.method === "DELETE") {
      if (chaveCrua === null) return erro("chave obrigatória");
      const chave = validarChave(chaveCrua);
      if (!chave.ok) return erro(chave.erro);
      await db.prepare("DELETE FROM estado WHERE chave = ?").bind(chave.valor).run();
      return json({ ok: true });
    }

    return metodoNaoSuportado(["GET", "POST", "DELETE"]);
  } catch (falha) {
    console.error("Falha ao executar state.ts", falha);
    return erro("erro interno ao acessar o estado", 500, "ERRO_INTERNO");
  }
};
