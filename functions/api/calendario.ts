/**
 * Calendário macro — proxy server-side (versão de diagnóstico).
 *
 * A fonte semanal do ForexFactory responde HTTP 200 sem cabeçalho `Origin`,
 * mas devolve 429 quando o navegador a chama direto. Esta Function busca na
 * borda e devolve o JSON ao cliente.
 *
 * Esta versão devolve sempre HTTP 200 com um campo `erro` explícito quando a
 * fonte falha — assim o cliente sabe o motivo e a borda não mascara a falha
 * como 502.
 */

const FONTE = "https://nfs.faireconomy.media/ff_calendar_thisweek.json";

const json = (dados: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(dados), {
    status: 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=600", ...headers },
  });

export const onRequest = async (): Promise<Response> => {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), 3500);
  try {
    const resposta = await fetch(FONTE, {
      headers: { accept: "application/json" },
      signal: controle.signal,
    });
    if (!resposta.ok) {
      return json({ erro: `fonte respondeu HTTP ${resposta.status}`, eventos: [] });
    }
    const dados = (await resposta.json()) as unknown;
    if (!Array.isArray(dados)) {
      return json({ erro: "fonte devolveu formato inesperado", eventos: [] });
    }
    return json(dados);
  } catch (err) {
    const motivo = String((err as Error)?.name || (err as Error)?.message || err).slice(0, 160);
    return json({ erro: `falha na fonte: ${motivo}`, eventos: [] });
  } finally {
    clearTimeout(timer);
  }
};
