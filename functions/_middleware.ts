/**
 * Portão de acesso do Chartix (Cloudflare Pages Functions).
 * - Toda requisição passa por aqui.
 * - Sem cookie de sessão válido, entrega a tela de login (HTTP 401).
 * - A senha vive em variável de ambiente (CHARTIX_SENHA), nunca no código.
 * - Cookie assinado com HMAC-SHA256; HttpOnly, Secure, SameSite=Strict.
 */

interface Env {
  CHARTIX_SENHA?: string;
  CHARTIX_SENHA_V2?: string;
}

const COOKIE = "chartix_sessao";
const DIAS = 30;

const enc = new TextEncoder();

function b64url(bytes: ArrayBuffer): string {
  const b = String.fromCharCode(...new Uint8Array(bytes));
  return btoa(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function assinar(senha: string, dados: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(senha),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(dados)));
}

function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function lerCookie(req: Request, nome: string): string | null {
  const raw = req.headers.get("Cookie") || "";
  for (const parte of raw.split(";")) {
    const [k, ...v] = parte.trim().split("=");
    if (k === nome) return v.join("=");
  }
  return null;
}

async function sessaoValida(req: Request, senha: string | undefined): Promise<boolean> {
  if (!senha) return false;
  const valor = lerCookie(req, COOKIE);
  if (!valor) return false;
  const [exp, sig] = valor.split(".");
  if (!exp || !sig) return false;
  if (Number(exp) < Date.now()) return false;
  return iguais(sig, await assinar(senha, exp));
}

function respostaNaoAutenticado(url: URL): Response {
  if (url.pathname.startsWith("/api/")) {
    return new Response(JSON.stringify({ erro: "sessão inválida ou expirada", codigo: "SESSAO_INVALIDA" }), {
      status: 401,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }
  return paginaLogin(false);
}

function paginaLogin(erro = false): Response {
  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Chartix — acesso restrito</title>
<style>
:root{--bg:#090b11;--panel:#12161f;--bd:#2b334b;--tx:#e2e8f0;--dim:#94a3b8;--ac:#2962ff;--rd:#ef4444}
*{box-sizing:border-box}
body{margin:0;min-height:100svh;display:grid;place-items:center;background:radial-gradient(900px 520px at 78% -8%,rgba(41,98,255,.16),transparent 62%),var(--bg);color:var(--tx);font-family:"Plus Jakarta Sans",-apple-system,Segoe UI,Roboto,sans-serif}
.card{width:min(92vw,380px);background:rgba(18,22,33,.85);border:1px solid var(--bd);border-radius:14px;padding:28px}
.logo{display:flex;align-items:center;gap:9px;font-weight:800;font-size:1.05rem;margin-bottom:18px}
.logo b{color:var(--ac)}
h1{font-size:1.15rem;margin:0 0 6px}
p{color:var(--dim);font-size:.86rem;margin:0 0 18px}
label{display:block;font-size:.75rem;letter-spacing:.08em;text-transform:uppercase;color:var(--dim);margin-bottom:6px}
input{width:100%;height:44px;background:#0d111a;border:1px solid var(--bd);border-radius:9px;color:var(--tx);padding:0 12px;font-size:.95rem}
input:focus{outline:none;border-color:#2962ff}
button{width:100%;height:46px;margin-top:14px;border:0;border-radius:9px;background:var(--ac);color:#fff;font-weight:700;font-size:.95rem;cursor:pointer}
button:hover{filter:brightness(1.08)}
.erro{color:var(--rd);font-size:.82rem;margin-top:12px}
small{display:block;color:#6b7a96;font-size:.7rem;margin-top:16px;line-height:1.5}
</style></head>
<body><form class="card" method="POST" action="/api/login">
  <div class="logo"><svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true"><rect x="1" y="1" width="30" height="30" rx="8" fill="#0f1420" stroke="#2b334b"/><path d="M7 21.5 12.2 15l4.1 3.6L25 9.5" fill="none" stroke="#2962ff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="25" cy="9.5" r="2.1" fill="#10b981"/></svg><span>Chart<b>ix</b></span></div>
  <h1>Acesso restrito</h1>
  <p>Este ambiente é privado. Informe a senha para entrar.</p>
  <label for="s">Senha</label>
  <input id="s" name="senha" type="password" autocomplete="current-password" required autofocus>
  <button type="submit">Entrar</button>
  ${erro ? '<div class="erro">Senha incorreta. Tente novamente.</div>' : ""}
  <small>Cookie de sessão válido por ${DIAS} dias neste navegador. Sem cadastro, sem rastreamento.</small>
</form></body></html>`;
  return new Response(html, {
    status: erro ? 401 : 401,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}

type Contexto = {
  request: Request;
  env: Env;
  next: () => Promise<Response>;
};

export const onRequest = async (context: Contexto): Promise<Response> => {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const senha = (env.CHARTIX_SENHA_V2 || env.CHARTIX_SENHA || "").trim();

  // login
  if (url.pathname === "/api/login" && request.method === "POST") {
    const dados = await request.formData();
    const informada = String(dados.get("senha") || "");
    if (senha && iguais(informada, senha)) {
      const exp = String(Date.now() + DIAS * 864e5);
      const sig = await assinar(senha, exp);
      return new Response(null, {
        status: 303,
        headers: {
          Location: "/",
          "Set-Cookie": `${COOKIE}=${exp}.${sig}; Path=/; Max-Age=${DIAS * 86400}; HttpOnly; Secure; SameSite=Strict`,
          "cache-control": "no-store",
        },
      });
    }
    await new Promise((r) => setTimeout(r, 400));
    return paginaLogin(true);
  }

  if (url.pathname === "/api/logout") {
    return new Response(null, {
      status: 303,
      headers: {
        Location: "/login",
        "Set-Cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`,
      },
    });
  }

  if (await sessaoValida(request, senha)) {
    return next();
  }
  return respostaNaoAutenticado(url);
};
