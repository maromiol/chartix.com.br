/**
 * Layouts (templates de configuração) — backend em D1.
 * GET    /api/layouts           → { itens: [{nome, atualizado_em}] }
 * GET    /api/layouts?nome=...  → { nome, dados }
 * POST   /api/layouts {nome, dados}
 * DELETE /api/layouts?nome=...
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
  await db
    .prepare("CREATE TABLE IF NOT EXISTS layouts (nome TEXT PRIMARY KEY, dados TEXT NOT NULL, atualizado_em INTEGER NOT NULL)")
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
    const nome = new URL(request.url).searchParams.get("nome");

    if (request.method === "GET") {
      if (nome) {
        const r = await db.prepare("SELECT nome, dados FROM layouts WHERE nome = ?").bind(nome).first<{ nome: string; dados: string }>();
        return r ? json({ nome: r.nome, dados: r.dados }) : json({ erro: "layout não encontrado" }, 404);
      }
      const r = await db.prepare("SELECT nome, atualizado_em FROM layouts ORDER BY atualizado_em DESC LIMIT 100").all<{ nome: string; atualizado_em: number }>();
      return json({ itens: r.results || [] });
    }

    if (request.method === "POST") {
      const b = (await request.json()) as { nome?: string; dados?: string };
      if (!b.nome || !b.dados) return json({ erro: "nome e dados obrigatórios" }, 400);
      if (b.nome.length > 60) return json({ erro: "nome longo demais" }, 400);
      if (b.dados.length > 200_000) return json({ erro: "layout grande demais" }, 413);
      await db
        .prepare(
          "INSERT INTO layouts (nome, dados, atualizado_em) VALUES (?, ?, ?) ON CONFLICT(nome) DO UPDATE SET dados = excluded.dados, atualizado_em = excluded.atualizado_em",
        )
        .bind(b.nome, b.dados, Date.now())
        .run();
      return json({ ok: true, nome: b.nome });
    }

    if (request.method === "DELETE") {
      if (!nome) return json({ erro: "nome obrigatório" }, 400);
      await db.prepare("DELETE FROM layouts WHERE nome = ?").bind(nome).run();
      return json({ ok: true });
    }

    return json({ erro: "método não suportado" }, 405);
  } catch (err) {
    return json({ erro: String((err as Error)?.message || err).slice(0, 200) }, 500);
  }
};
