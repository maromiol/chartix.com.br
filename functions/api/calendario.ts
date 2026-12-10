/**
 * Calendário macro — proxy server-side (versão mínima, para isolar o 1101).
 *
 * A fonte do ForexFactory não envia CORS: o navegador não pode usá-la direto.
 * Esta Function busca na borda (sem Origin) e repassa o texto cru.
 */

export const onRequest = async (): Promise<Response> => {
  try {
    const resposta = await fetch("https://nfs.faireconomy.media/ff_calendar_thisweek.json", {
      headers: { "user-agent": "Chartix/1.0 (+calendario)" },
    });
    if (!resposta.ok) {
      return new Response(JSON.stringify({ erro: "fonte indisponivel", status: resposta.status }), {
        status: 502,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
      });
    }
    const corpo = await resposta.text();
    return new Response(corpo, {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=900",
        "x-versao": "min",
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ erro: "falha ao consultar a fonte", detalhe: String((err as Error)?.message || err).slice(0, 160) }),
      { status: 502, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } },
    );
  }
};
