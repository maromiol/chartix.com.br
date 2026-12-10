/**
 * Calendário macro — proxy server-side.
 *
 * A fonte semanal do ForexFactory responde HTTP 200 quando chamada sem o
 * cabeçalho `Origin`, mas o navegador não pode usá-la direto (o servidor
 * responde 429 quando recebe Origin). Esta Function faz a requisição na
 * borda, onde não há Origin, e devolve o JSON ao cliente.
 *
 * Resiliência (medida: a fonte devolve 429 sob uso repetido):
 *   1. cache fresco em memória do isolate (15 min);
 *   2. se a fonte falhar, devolve o ÚLTIMO payload bom (até 6 h) — dado velho
 *      com aviso, nunca erro nem evento inventado;
 *   3. tenta a semana seguinte como fonte alternativa;
 *   4. por fim, tenta de novo uma vez (backoff curto).
 */

const FONTES = [
  "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
  "https://nfs.faireconomy.media/ff_calendar_nextweek.json",
];
const TTL_MS = 15 * 60 * 1000;
const TTL_ESTALADO_MS = 6 * 60 * 60 * 1000;

interface Cache {
  dados: unknown[];
  emMs: number;
}

let cache: Cache | null = null;

async function buscarFonte(): Promise<{ dados?: unknown[]; status: number }> {
  for (const url of FONTES) {
    try {
      const resposta = await fetch(url, {
        headers: { accept: "application/json", "user-agent": "Chartix/1.0 (+calendario)" },
        // sem timeout, uma origem pendurada estoura o limite de wall time da
        // Function e a borda devolve 502 — o que foi medido em produção.
        signal: AbortSignal.timeout(5000),
      });
      if (!resposta.ok) continue;
      const dados = (await resposta.json()) as unknown;
      if (Array.isArray(dados)) return { dados, status: 200 };
    } catch {
      // tenta a próxima fonte
    }
  }
  return { status: 502 };
}

export const onRequest = async (): Promise<Response> => {
  const json = (dados: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(dados), {
      status,
      headers: { "content-type": "application/json; charset=utf-8", ...headers },
    });

  const agora = Date.now();

  // 1) cache fresco
  if (cache && agora - cache.emMs < TTL_MS) {
    return json(cache.dados, 200, { "cache-control": "public, max-age=900", "x-cache": "hit" });
  }

  // 2) busca na fonte (com uma segunda tentativa)
  let resultado = await buscarFonte();
  if (!resultado.dados) {
    await new Promise((r) => setTimeout(r, 800));
    resultado = await buscarFonte();
  }

  if (resultado.dados) {
    cache = { dados: resultado.dados, emMs: agora };
    return json(resultado.dados, 200, { "cache-control": "public, max-age=900", "x-cache": "miss" });
  }

  // 3) último payload bom (até 6 h) — com aviso explícito no cabeçalho
  if (cache && agora - cache.emMs < TTL_ESTALADO_MS) {
    return json(cache.dados, 200, {
      "cache-control": "public, max-age=300",
      "x-cache": "stale",
      "x-aviso": "fonte indisponivel; servindo o ultimo payload bom",
    });
  }

  return json(
    { erro: "fonte de calendario indisponivel", status: resultado.status },
    502,
    { "cache-control": "no-store" },
  );
};
