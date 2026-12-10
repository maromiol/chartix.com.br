/**
 * Histórico de disparos de alertas — backend em D1.
 * GET /api/alerts/history?alerta_id=... → { itens: [...] }
 *
 * O registro é criado por `PUT /api/alerts` quando um alerta é marcado como disparado.
 */

import type { D1 } from "../../_shared/db.ts";
import { erro, json, metodoNaoSuportado } from "../../_shared/http.ts";
import { aplicarMigracoes } from "../../_shared/migrations.ts";
import { validarId } from "../../_shared/validation.ts";

interface Env {
  DB?: D1;
}

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;
  const db = env.DB;
  if (!db) return erro("binding DB ausente", 503, "INDISPONIVEL");

  try {
    await aplicarMigracoes(db);
    if (request.method !== "GET") return metodoNaoSuportado(["GET"]);

    const url = new URL(request.url);
    const alertaCruo = url.searchParams.get("alerta_id");
    if (alertaCruo !== null) {
      const alerta = validarId(alertaCruo);
      if (!alerta.ok) return erro(alerta.erro);
      const r = await db
        .prepare(
          "SELECT id, alerta_id, simbolo, condicao, preco, disparado_em FROM alertas_disparos WHERE alerta_id = ? ORDER BY disparado_em DESC LIMIT 200",
        )
        .bind(alerta.valor)
        .all<{ id: string; alerta_id: string; simbolo: string; condicao: string; preco: number; disparado_em: number }>();
      return json({ itens: r.results || [] });
    }

    const r = await db
      .prepare(
        "SELECT id, alerta_id, simbolo, condicao, preco, disparado_em FROM alertas_disparos ORDER BY disparado_em DESC LIMIT 200",
      )
      .all<{ id: string; alerta_id: string; simbolo: string; condicao: string; preco: number; disparado_em: number }>();
    return json({ itens: r.results || [] });
  } catch {
    return erro("erro interno ao acessar o histórico de alertas", 500, "ERRO_INTERNO");
  }
};
