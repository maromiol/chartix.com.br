/**
 * Calendário macro — proxy server-side.
 *
 * A fonte semanal do ForexFactory responde HTTP 200 quando chamada sem o
 * cabeçalho `Origin`, mas o navegador não pode usá-la direto (o servidor
 * responde 429 quando recebe Origin). Esta Function faz a requisição na
 * borda, onde não há Origin, e devolve o JSON ao cliente.
 *
 * Cache em memória do isolate: 15 minutos, para não estourar o limite da
 * fonte (ela responde 429 sob uso repetido).
 */

const FONTE = "https://nfs.faireconomy.media/ff_calendar_thisweek.json";
const TTL_MS = 15 * 60 * 1000;

interface Cache {
  dados: unknown;
  emMs: number;
  status: number;
}

let cache: Cache | null = null;

export const onRequest = async (): Promise<Response> => {
  const json = (dados: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(dados), {
      status,
      headers: { "content-type": "application/json; charset=utf-8", ...headers },
    });

  const agora = Date.now();
  if (cache && agora - cache.emMs < TTL_MS) {
    return json(cache.dados, 200, { "cache-control": "public, max-age=900", "x-cache": "hit" });
  }

  try {
    const resposta = await fetch(FONTE, {
      headers: { accept: "application/json", "user-agent": "Chartix/1.0 (+calendario)" },
    });
    if (!resposta.ok) {
      return json(
        { erro: "fonte de calendário indisponível", status: resposta.status },
        502,
        { "cache-control": "no-store" },
      );
    }
    const dados = (await resposta.json()) as unknown;
    const lista = Array.isArray(dados) ? dados : [];
    cache = { dados: lista, emMs: agora, status: 200 };
    return json(lista, 200, { "cache-control": "public, max-age=900", "x-cache": "miss" });
  } catch (err) {
    return json(
      { erro: "falha ao consultar a fonte de calendário", detalhe: String((err as Error)?.message || err).slice(0, 160) },
      502,
      { "cache-control": "no-store" },
    );
  }
};
