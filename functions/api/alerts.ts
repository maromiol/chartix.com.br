/**
 * Alertas de preço — backend em D1.
 * GET    /api/alerts            → { itens: [...] }
 * POST   /api/alerts  {simbolo, condicao, preco}
 * PUT    /api/alerts  {id}
 * DELETE /api/alerts?id=...
 */

import type { D1 } from "../_shared/db.ts";
import { erro, json, lerCorpoJson, metodoNaoSuportado } from "../_shared/http.ts";
import { aplicarMigracoes } from "../_shared/migrations.ts";
import { validarCondicao, validarId, validarPreco, validarSimbolo } from "../_shared/validation.ts";

interface Env {
  DB?: D1;
}

export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  const { request, env } = context;
  const db = env.DB;
  if (!db) return erro("binding DB ausente", 503, "INDISPONIVEL");

  try {
    await aplicarMigracoes(db);
    const url = new URL(request.url);

    if (request.method === "GET") {
      const r = await db
        .prepare("SELECT id, simbolo, condicao, preco, criado_em, disparado_em FROM alertas WHERE ativo = 1 ORDER BY criado_em DESC LIMIT 200")
        .all<{ id: string; simbolo: string; condicao: string; preco: number; criado_em: number; disparado_em: number | null }>();
      return json({ itens: r.results || [] });
    }

    if (request.method === "POST") {
      const corpo = await lerCorpoJson(request);
      if (!corpo.ok) return erro(corpo.erro);
      const simbolo = validarSimbolo(corpo.valor.simbolo);
      if (!simbolo.ok) return erro(simbolo.erro);
      const condicao = validarCondicao(corpo.valor.condicao);
      if (!condicao.ok) return erro(condicao.erro);
      const preco = validarPreco(corpo.valor.preco);
      if (!preco.ok) return erro(preco.erro);

      const chave = request.headers.get("Idempotency-Key");
      if (chave !== null) {
        if (!/^[A-Za-z0-9_-]{8,100}$/.test(chave)) return erro("Idempotency-Key inválida");
        const existente = await db
          .prepare("SELECT alerta_id FROM alertas_chaves WHERE chave = ?")
          .bind(chave)
          .first<{ alerta_id: string }>();
        if (existente) return json({ ok: true, id: existente.alerta_id, repetido: true });
      }

      if (chave !== null) {
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(chave));
        const id = Array.from(new Uint8Array(digest).slice(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
        const repetida = await db
          .prepare("SELECT alerta_id FROM alertas_chaves WHERE chave = ?")
          .bind(chave)
          .first<{ alerta_id: string }>();
        if (repetida) return json({ ok: true, id: repetida.alerta_id, repetido: true });
        await db.batch([
          db
            .prepare("INSERT OR IGNORE INTO alertas_chaves (chave, alerta_id, criado_em) VALUES (?, ?, ?)")
            .bind(chave, id, Date.now()),
          db
            .prepare("INSERT OR IGNORE INTO alertas (id, simbolo, condicao, preco, criado_em, ativo) VALUES (?, ?, ?, ?, ?, 1)")
            .bind(id, simbolo.valor, condicao.valor, preco.valor, Date.now()),
        ]);
        const registrada = await db
          .prepare("SELECT alerta_id FROM alertas_chaves WHERE chave = ?")
          .bind(chave)
          .first<{ alerta_id: string }>();
        return json({ ok: true, id: registrada?.alerta_id || id, repetido: registrada?.alerta_id !== id });
      }
      const id = crypto.randomUUID();
      await db
        .prepare("INSERT INTO alertas (id, simbolo, condicao, preco, criado_em, ativo) VALUES (?, ?, ?, ?, ?, 1)")
        .bind(id, simbolo.valor, condicao.valor, preco.valor, Date.now())
        .run();
      return json({ ok: true, id });
    }

    if (request.method === "PUT") {
      const corpo = await lerCorpoJson(request);
      if (!corpo.ok) return erro(corpo.erro);
      const id = validarId(corpo.valor.id);
      if (!id.ok) return erro(id.erro);
      const alerta = await db
        .prepare("SELECT id, simbolo, condicao, preco FROM alertas WHERE id = ? AND ativo = 1")
        .bind(id.valor)
        .first<{ id: string; simbolo: string; condicao: "acima" | "abaixo"; preco: number }>();
      if (!alerta) return erro("alerta não encontrado", 404, "NAO_ENCONTRADO");
      const disparadoEm = Date.now();
      await db.batch([
        db.prepare("UPDATE alertas SET disparado_em = ? WHERE id = ?").bind(disparadoEm, id.valor),
        db
          .prepare("INSERT INTO alertas_disparos (id, alerta_id, simbolo, condicao, preco, disparado_em) VALUES (?, ?, ?, ?, ?, ?)")
          .bind(crypto.randomUUID(), alerta.id, alerta.simbolo, alerta.condicao, alerta.preco, disparadoEm),
      ]);
      return json({ ok: true });
    }

    if (request.method === "DELETE") {
      const idCrua = url.searchParams.get("id");
      if (!idCrua) return erro("id obrigatório");
      const id = validarId(idCrua);
      if (!id.ok) return erro(id.erro);
      await db.prepare("UPDATE alertas SET ativo = 0 WHERE id = ?").bind(id.valor).run();
      return json({ ok: true });
    }

    return metodoNaoSuportado(["GET", "POST", "PUT", "DELETE"]);
  } catch (falha) {
    console.error("Falha ao executar alerts.ts", falha);
    return erro("erro interno ao acessar os alertas", 500, "ERRO_INTERNO");
  }
};
