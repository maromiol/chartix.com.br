/**
 * Layouts (templates de configuração) — backend em D1.
 * GET    /api/layouts           → { itens: [{nome, atualizado_em}] }
 * GET    /api/layouts?nome=...  → { nome, dados }
 * POST   /api/layouts {nome, dados}
 * DELETE /api/layouts?nome=...
 */

import type { D1 } from "../_shared/db.ts";
import { erro, json, lerCorpoJson, metodoNaoSuportado } from "../_shared/http.ts";
import { aplicarMigracoes } from "../_shared/migrations.ts";
import { validarNome } from "../_shared/validation.ts";

interface Env {
  DB?: D1;
}

const LIMITE_DADOS = 200_000;

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;
  const db = env.DB;
  if (!db) return erro("binding DB ausente", 503, "INDISPONIVEL");

  try {
    await aplicarMigracoes(db);
    const nomeCruo = new URL(request.url).searchParams.get("nome");

    if (request.method === "GET") {
      if (nomeCruo !== null) {
        const nome = validarNome(nomeCruo);
        if (!nome.ok) return erro(nome.erro);
        const r = await db
          .prepare("SELECT nome, dados FROM layouts WHERE nome = ?")
          .bind(nome.valor)
          .first<{ nome: string; dados: string }>();
        return r ? json({ nome: r.nome, dados: r.dados }) : erro("layout não encontrado", 404, "NAO_ENCONTRADO");
      }
      const r = await db
        .prepare("SELECT nome, atualizado_em FROM layouts ORDER BY atualizado_em DESC LIMIT 100")
        .all<{ nome: string; atualizado_em: number }>();
      return json({ itens: r.results || [] });
    }

    if (request.method === "POST") {
      const corpo = await lerCorpoJson(request);
      if (!corpo.ok) return erro(corpo.erro);
      const nome = validarNome(corpo.valor.nome);
      if (!nome.ok) return erro(nome.erro);
      if (typeof corpo.valor.dados !== "string") return erro("dados devem ser texto", 400);
      if (corpo.valor.dados.length > LIMITE_DADOS) return erro("layout grande demais", 413, "PAYLOAD_MUITO_GRANDE");
      await db
        .prepare(
          "INSERT INTO layouts (nome, dados, atualizado_em) VALUES (?, ?, ?) ON CONFLICT(nome) DO UPDATE SET dados = excluded.dados, atualizado_em = excluded.atualizado_em",
        )
        .bind(nome.valor, corpo.valor.dados, Date.now())
        .run();
      return json({ ok: true, nome: nome.valor });
    }

    if (request.method === "DELETE") {
      if (nomeCruo === null) return erro("nome obrigatório");
      const nome = validarNome(nomeCruo);
      if (!nome.ok) return erro(nome.erro);
      await db.prepare("DELETE FROM layouts WHERE nome = ?").bind(nome.valor).run();
      return json({ ok: true });
    }

    return metodoNaoSuportado(["GET", "POST", "DELETE"]);
  } catch (falha) {
    console.error("Falha ao executar layouts.ts", falha);
    return erro("erro interno ao acessar os layouts", 500, "ERRO_INTERNO");
  }
};
