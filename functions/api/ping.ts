/**
 * Sonda de saúde das Functions.
 * GET /api/ping → { ok, versao, hora }
 *
 * Existe para separar dois diagnósticos: "a Function não sobe" (rota/deploy)
 * de "a Function sobe e falha no trabalho" (código/fonte externa).
 */
export const onRequest = async (): Promise<Response> => {
  return new Response(
    JSON.stringify({ ok: true, versao: 3, hora: new Date().toISOString() }),
    {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    },
  );
};
