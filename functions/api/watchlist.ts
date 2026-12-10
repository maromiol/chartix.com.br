/**
 * Lista de acompanhamento — backend em D1.
 * GET    /api/watchlist              → { itens: [{simbolo, ordem}] }
 * POST   /api/watchlist {simbolo}    → cria no fim da lista
 * DELETE /api/watchlist?simbolo=...  → remove
 * PUT    /api/watchlist {simbolo, ordem} → reordena
 */

interface D1Stmt {
  bind(...vals: unknown[]): D1Stmt;
  run(): Promise<unknown>;
  all<T = unknown>(): Promise<{ results?: T[] }>;
  first<T = unknown>(): Promise<T | null>;
}
interface D1 {
  prepare(sql: string): D1Stmt;
}
interface Env {
  DB?: D1;
}

let schemaOk = false;

async function garantir(db: D1) {
  if (schemaOk) return;
  await db.prepare("CREATE TABLE IF NOT EXISTS watchlist (simbolo TEXT PRIMARY KEY, ordem INTEGER NOT NULL)").run();
  schemaOk = true;
}

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;
  const json = (d: unknown, s = 200) =>
    new Response(JSON.stringify(d), {
      status: s,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });

  const db = env.DB;
  if (!db) return json({ erro: "binding DB ausente" }, 503);

  try {
    await garantir(db);
    const simbolo = new URL(request.url).searchParams.get("simbolo");

    if (request.method === "GET") {
      const r = await db.prepare("SELECT simbolo, ordem FROM watchlist ORDER BY ordem ASC, simbolo ASC").all<{ simbolo: string; ordem: number }>();
      return json({ itens: r.results || [] });
    }

    if (request.method === "POST") {
      const b = (await request.json()) as { simbolo?: string };
      const s = (b.simbolo || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!s) return json({ erro: "símbolo obrigatório" }, 400);
      const max = await db.prepare("SELECT COALESCE(MAX(ordem), 0) AS m FROM watchlist").first<{ m: number }>();
      await db.prepare("INSERT INTO watchlist (simbolo, ordem) VALUES (?, ?) ON CONFLICT(simbolo) DO NOTHING").bind(s, (max?.m ?? 0) + 1).run();
      return json({ ok: true, simbolo: s });
    }

    if (request.method === "PUT") {
      const b = (await request.json()) as { simbolo?: string; ordem?: number };
      if (!b.simbolo || typeof b.ordem !== "number") return json({ erro: "dados incompletos" }, 400);
      await db.prepare("UPDATE watchlist SET ordem = ? WHERE simbolo = ?").bind(b.ordem, b.simbolo).run();
      return json({ ok: true });
    }

    if (request.method === "DELETE") {
      if (!simbolo) return json({ erro: "símbolo obrigatório" }, 400);
      await db.prepare("DELETE FROM watchlist WHERE simbolo = ?").bind(simbolo).run();
      return json({ ok: true });
    }

    return json({ erro: "método não suportado" }, 405);
  } catch (err) {
    return json({ erro: String((err as Error)?.message || err).slice(0, 200) }, 500);
  }
};
