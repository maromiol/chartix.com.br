/**
 * Calendário macro — proxy server-side.
 *
 * A fonte do ForexFactory não envia CORS: com o cabeçalho `Origin` o servidor
 * responde 429/502 e o navegador não pode usá-la direto. Esta Function busca
 * na borda (sem Origin) e repassa o JSON cru ao terminal.
 *
 * Causa do 502 medido: sem timeout, uma origem pendurada estoura o wall time
 * da Function e a borda devolve "error code: 502" (texto puro). Aqui cada
 * requisição tem 3 s de limite e existe cache em memória do isolate como
 * reserva — quando a fonte falha, servimos o último payload bom (com aviso),
 * nunca erro e nunca evento inventado.
 */

const FONTES = [
  "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
  "https://nfs.faireconomy.media/ff_calendar_nextweek.json",
];
const TIMEOUT_MS = 3000;
const TTL_MS = 15 * 60 * 1000;
const TTL_ESTALADO_MS = 6 * 60 * 60 * 1000;

interface Cache {
  corpo: string;
  emMs: number;
}

let cache: Cache | null = null;

async function buscar(url: string): Promise<string | null> {
  const controle = new AbortController();
  const temporizador = setTimeout(() => controle.abort(), TIMEOUT_MS);
  try {
    const resposta = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "Chartix/1.0 (+calendario)" },
      signal: controle.signal,
    });
    if (!resposta.ok) return null;
    const corpo = await resposta.text();
    if (!corpo.trim().startsWith("[")) return null;
    return corpo;
  } catch {
    return null;
  } finally {
    clearTimeout(temporizador);
  }
}

export const onRequest = async (): Promise<Response> => {
  const agora = Date.now();

  // 1) cache fresco
  if (cache && agora - cache.emMs < TTL_MS) {
    return new Response(cache.corpo, {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=900",
        "x-versao": "2",
        "x-cache": "hit",
      },
    });
  }

  // 2) fonte (janela curta: 2 URLs × 3 s)
  for (const url of FONTES) {
    const corpo = await buscar(url);
    if (!corpo) continue;
    cache = { corpo, emMs: agora };
    return new Response(corpo, {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=900",
        "x-versao": "2",
        "x-cache": "miss",
      },
    });
  }

  // 3) último payload bom (até 6 h) — com aviso explícito
  if (cache && agora - cache.emMs < TTL_ESTALADO_MS) {
    return new Response(cache.corpo, {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=300",
        "x-versao": "2",
        "x-cache": "stale",
        "x-aviso": "fonte indisponivel; servindo o ultimo payload bom",
      },
    });
  }

  return new Response(JSON.stringify({ erro: "fonte de calendario indisponivel" }), {
    status: 502,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-versao": "2" },
  });
};
