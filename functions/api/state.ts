/**
 * API de estado do Chartix — persistência em D1 (um registro por chave).
 * GET    /api/state?chave=...   → { chave, valor }
 * GET    /api/state             → { itens: { chave: valor, ... } }
 * POST   /api/state  { chave, valor }
 * DELETE /api/state?chave=...
 *
 * O acesso já é barrado pelo middleware de sessão (cookie assinado).
 */

interface D1Result<T = unknown> {
  results?: T[];
}

interface D1Stmt {
  bind(...vals: unknown[]): D1Stmt;
  run(): Promise<unknown>;
  all<T = unknown>(): Promise<D1Result<T>>;
  first<T = unknown>(): Promise<T | null>;
}

interface D1 {
  prepare(sql: string): D1Stmt;
  exec(sql: string): Promise<unknown>;
}

interface Env {
  DB?: D1;
}

let schemaOk = false;

async function garantirSchema(db: D1) {
  if (schemaOk) return;
  await db.exec(
    `CREATE TABLE IF NOT EXISTS estado (
       chave TEXT PRIMARY KEY,
       valor TEXT NOT NULL,
       atualizado_em INTEGER NOT NULL
     );`,
  );
  schemaOk = true;
}

export const onRequest = async (context: {
  request: Request;
  env: Env;
}): Promise<Response> => {
  const { request, env } = context;
  const json = (dados: unknown, status = 200) =>
    new Response(JSON.stringify(dados), {
      status,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });

  const db = env.DB;
  if (!db) return json({ erro: "banco não vinculado (binding DB ausente)" }, 503);

  try {
    await garantirSchema(db);
    const url = new URL(request.url);
    const chave = url.searchParams.get("chave");

    if (request.method === "GET") {
      if (chave) {
        const row = await db.prepare("SELECT chave, valor FROM estado WHERE chave = ?").bind(chave).first<{ chave: string; valor: string }>();
        return row ? json({ chave: row.chave, valor: row.valor }) : json({ chave, valor: null });
      }
      const todas = await db.prepare("SELECT chave, valor FROM estado").all<{ chave: string; valor: string }>();
      const itens: Record<string, string> = {};
      for (const r of todas.results || []) itens[r.chave] = r.valor;
      return json({ itens });
    }

    if (request.method === "POST") {
      const corpo = (await request.json()) as { chave?: string; valor?: unknown };
      if (!corpo.chave || typeof corpo.chave !== "string") return json({ erro: "chave obrigatória" }, 400);
      if (corpo.chave.length > 120) return json({ erro: "chave longa demais" }, 400);
      const valor = typeof corpo.valor === "string" ? corpo.valor : JSON.stringify(corpo.valor ?? null);
      if (valor.length > 200_000) return json({ erro: "valor grande demais" }, 413);
      await db
        .prepare(
          `INSERT INTO estado (chave, valor, atualizado_em) VALUES (?, ?, ?)
           ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor, atualizado_em = excluded.atualizado_em`,
        )
        .bind(corpo.chave, valor, Date.now())
        .run();
      return json({ ok: true, chave: corpo.chave, bytes: valor.length });
    }

    if (request.method === "DELETE") {
      if (!chave) return json({ erro: "chave obrigatória" }, 400);
      await db.prepare("DELETE FROM estado WHERE chave = ?").bind(chave).run();
      return json({ ok: true });
    }

    return json({ erro: "método não suportado" }, 405);
  } catch (err) {
    return json({ erro: String((err as Error)?.message || err).slice(0, 200) }, 500);
  }
};
