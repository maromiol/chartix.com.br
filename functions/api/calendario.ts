/**
 * Calendário macro — proxy server-side.
 *
 * A fonte semanal do ForexFactory responde HTTP 200 sem cabeçalho `Origin`,
 * mas devolve 429 quando chamada do navegador (e sob uso repetido, até da
 * borda). Esta Function busca na borda e devolve o JSON ao cliente.
 *
 * Contrato: sempre HTTP 200.
 *   - sucesso: a lista bruta da fonte (array);
 *   - falha  : { erro: "...", eventos: [] } — o cliente mostra o motivo;
 *   - falha com cache: último payload bom (até 6 h) + campo `aviso`.
 * Resiliência medida em produção: janela curta de 3,5 s por requisição para
 * não estourar o wall time da Function (a borda devolve 502 text/plain).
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

const json = (dados: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(dados), {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=600", ...headers },
  });

async function buscarFonte(): Promise<unknown[] | null> {
  for (const url of FONTES) {
    const controle = new AbortController();
    const timer = setTimeout(() => controle.abort(), 3500);
    try {
      const resposta = await fetch(url, {
        headers: { accept: "application/json", "user-agent": "Chartix/1.0 (+calendario)" },
        signal: controle.signal,
      });
      if (!resposta.ok) continue;
      const dados = (await resposta.json()) as unknown;
      if (Array.isArray(dados)) return dados;
    } catch {
      // tenta a próxima fonte
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export const onRequest = async (): Promise<Response> => {
  const agora = Date.now();

  if (cache && agora - cache.emMs < TTL_MS) {
    return json(cache.dados, { "x-cache": "hit" });
  }

  const dados = await buscarFonte();
  if (dados) {
    cache = { dados, emMs: agora };
    return json(dados, { "x-cache": "miss" });
  }

  // último payload bom (até 6 h): dado velho com aviso, nunca erro nem inventado
  if (cache && agora - cache.emMs < TTL_ESTALADO_MS) {
    return json(
      { eventos: cache.dados, aviso: "fonte indisponível; servindo o último payload bom" },
      { "x-cache": "stale", "cache-control": "public, max-age=300" },
    );
  }

  return json({ erro: "fonte de calendário indisponível", eventos: [] });
};
