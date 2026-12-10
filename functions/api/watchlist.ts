/**
 * Lista de acompanhamento — backend em D1.
 * GET    /api/watchlist              → { itens: [{simbolo, ordem}] }
 * POST   /api/watchlist {simbolo}    → cria no fim da lista
 * DELETE /api/watchlist?simbolo=...  → remove
 * PUT    /api/watchlist {simbolo, ordem} → reordena
 */

import type { D1 } from "../_shared/db.ts";
import { erro, json, lerCorpoJson, metodoNaoSuportado } from "../_shared/http.ts";
import { aplicarMigracoes } from "../_shared/migrations.ts";
import { validarOrdem, validarSimbolo } from "../_shared/validation.ts";

interface Env {
  DB?: D1;
}

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;
  const db = env.DB;
  if (!db) return erro("binding DB ausente", 503, "INDISPONIVEL");

  try {
    await aplicarMigracoes(db);
    const simboloCruo = new URL(request.url).searchParams.get("simbolo");

    if (request.method === "GET") {
      const r = await db
        .prepare("SELECT simbolo, ordem FROM watchlist ORDER BY ordem ASC, simbolo ASC")
        .all<{ simbolo: string; ordem: number }>();
      return json({ itens: r.results || [] });
    }

    if (request.method === "POST") {
      const corpo = await lerCorpoJson(request);
      if (!corpo.ok) return erro(corpo.erro);
      const simbolo = validarSimbolo(corpo.valor.simbolo);
      if (!simbolo.ok) return erro(simbolo.erro);
      const max = await db.prepare("SELECT COALESCE(MAX(ordem), 0) AS m FROM watchlist").first<{ m: number }>();
      await db
        .prepare("INSERT INTO watchlist (simbolo, ordem) VALUES (?, ?) ON CONFLICT(simbolo) DO NOTHING")
        .bind(simbolo.valor, (max?.m ?? 0) + 1)
        .run();
      return json({ ok: true, simbolo: simbolo.valor });
    }

    if (request.method === "PUT") {
      const corpo = await lerCorpoJson(request);
      if (!corpo.ok) return erro(corpo.erro);
      const simbolo = validarSimbolo(corpo.valor.simbolo);
      if (!simbolo.ok) return erro(simbolo.erro);
      const ordem = validarOrdem(corpo.valor.ordem);
      if (!ordem.ok) return erro(ordem.erro);
      await db.prepare("UPDATE watchlist SET ordem = ? WHERE simbolo = ?").bind(ordem.valor, simbolo.valor).run();
      return json({ ok: true });
    }

    if (request.method === "DELETE") {
      if (simboloCruo === null) return erro("símbolo obrigatório");
      const simbolo = validarSimbolo(simboloCruo);
      if (!simbolo.ok) return erro(simbolo.erro);
      await db.prepare("DELETE FROM watchlist WHERE simbolo = ?").bind(simbolo.valor).run();
      return json({ ok: true });
    }

    return metodoNaoSuportado(["GET", "POST", "PUT", "DELETE"]);
  } catch (falha) {
    console.error("Falha ao executar watchlist.ts", falha);
    return erro("erro interno ao acessar a watchlist", 500, "ERRO_INTERNO");
  }
};
