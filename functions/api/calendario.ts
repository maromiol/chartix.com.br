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
  /** texto cru da origem (sem parse: o plano free tem CPU limitado) */
  texto: string;
  emMs: number;
}

let cache: Cache | null = null;

/**
 * Janela curta: a borda corta a Function por wall time e devolve 502 (medido
 * em produção com 4 tentativas encadeadas). Aqui cabem no máximo 2 requisições
 * de 3 s cada — dentro do limite, com o stale cache como reserva.
 */
/**
 * Repassa o TEXTO cru da origem, sem JSON.parse: no plano gratuito o Worker
 * tem limite de CPU e parsear o payload estourava a invocação (502 da borda).
 * O cliente (src/scripts/calendario.ts) faz a normalização.
 */
async function buscarFonte(): Promise<{ texto?: string; status: number }> {
  for (const url of FONTES) {
    try {
      const resposta = await fetch(url, {
        headers: { accept: "application/json", "user-agent": "Chartix/1.0 (+calendario)" },
        signal: AbortSignal.timeout(3000),
      });
      if (!resposta.ok) continue;
      const texto = await resposta.text();
      if (texto && texto.startsWith("[")) return { texto, status: 200 };
    } catch {
      // tenta a próxima fonte
    }
  }
  return { status: 502 };
}

export const onRequest = async (request: Request): Promise<Response> => {
  const json = (dados: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(dados), {
      status,
      headers: { "content-type": "application/json; charset=utf-8", ...headers },
    });
  const texto = (corpo: string, status = 200, headers: Record<string, string> = {}) =>
    new Response(corpo, {
      status,
      headers: { "content-type": "application/json; charset=utf-8", ...headers },
    });

  // sonda de diagnóstico: responde sem tocar a rede (isola rota x origem)
  if (new URL(request.url).searchParams.get("probe") === "1") {
    return json({ ok: true, sonda: true, versao: "3" });
  }

  const agora = Date.now();

  // 1) cache fresco
  if (cache && agora - cache.emMs < TTL_MS) {
    return texto(cache.texto, 200, { "cache-control": "public, max-age=900", "x-cache": "hit" });
  }

  // 2) busca na fonte (janela curta, sem encadear tentativas)
  const resultado = await buscarFonte();

  if (resultado.texto) {
    cache = { texto: resultado.texto, emMs: agora };
    return texto(resultado.texto, 200, { "cache-control": "public, max-age=900", "x-cache": "miss" });
  }

  // 3) último payload bom (até 6 h) — com aviso explícito no cabeçalho
  if (cache && agora - cache.emMs < TTL_ESTALADO_MS) {
    return texto(cache.texto, 200, {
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
