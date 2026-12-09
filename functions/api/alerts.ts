/**
 * Alertas de preço — backend em D1.
 * GET    /api/alerts            → { itens: [...] }
 * POST   /api/alerts  {simbolo, condicao, preco}
 * PUT    /api/alerts  {id, disparado: true}
 * DELETE /api/alerts?id=...
 */

interface D1Stmt {
  bind(...vals: unknown[]): D1Stmt;
  run(): Promise<unknown>;
  all<T = unknown>(): Promise<{ results?: T[] }>;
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
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS alertas (id TEXT PRIMARY KEY, simbolo TEXT NOT NULL, condicao TEXT NOT NULL, preco REAL NOT NULL, criado_em INTEGER NOT NULL, disparado_em INTEGER, ativo INTEGER NOT NULL DEFAULT 1)",
    )
    .run();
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
    const url = new URL(request.url);

    if (request.method === "GET") {
      const r = await db
        .prepare("SELECT id, simbolo, condicao, preco, criado_em, disparado_em FROM alertas WHERE ativo = 1 ORDER BY criado_em DESC LIMIT 200")
        .all<{ id: string; simbolo: string; condicao: string; preco: number; criado_em: number; disparado_em: number | null }>();
      return json({ itens: r.results || [] });
    }

    if (request.method === "POST") {
      const b = (await request.json()) as { simbolo?: string; condicao?: string; preco?: number };
      if (!b.simbolo || !b.condicao || typeof b.preco !== "number") return json({ erro: "dados incompletos" }, 400);
      if (!["acima", "abaixo"].includes(b.condicao)) return json({ erro: "condição inválida" }, 400);
      const id = crypto.randomUUID();
      await db
        .prepare("INSERT INTO alertas (id, simbolo, condicao, preco, criado_em, ativo) VALUES (?, ?, ?, ?, ?, 1)")
        .bind(id, b.simbolo.slice(0, 40), b.condicao, b.preco, Date.now())
        .run();
      return json({ ok: true, id });
    }

    if (request.method === "PUT") {
      const b = (await request.json()) as { id?: string };
      if (!b.id) return json({ erro: "id obrigatório" }, 400);
      await db.prepare("UPDATE alertas SET disparado_em = ? WHERE id = ?").bind(Date.now(), b.id).run();
      return json({ ok: true });
    }

    if (request.method === "DELETE") {
      const id = url.searchParams.get("id");
      if (!id) return json({ erro: "id obrigatório" }, 400);
      await db.prepare("UPDATE alertas SET ativo = 0 WHERE id = ?").bind(id).run();
      return json({ ok: true });
    }

    return json({ erro: "método não suportado" }, 405);
  } catch (err) {
    return json({ erro: String((err as Error)?.message || err).slice(0, 200) }, 500);
  }
};
