import { fetchCandles, fetchTicker, fmtPrice, fmtNum, type Candle } from "./market";
import { ChartEngine } from "./engine";
import type { Tool } from "./draw";
import { gruposFerramentas } from "./draw";
import { rodarBacktest as rodarBacktestModulo } from "./backtest";
import { cruzamentoMedias as estrategiaCruzamento } from "./estrategias";
import { rsiNiveis } from "./indicadores";
import { binance, CacheLocal, analisarCandles, tempoDaFonte, medirAtraso as medirAtrasoServidor } from "./provedores";
import { decomporTf } from "./market";

const canvas = document.getElementById("canvas") as HTMLCanvasElement | null;
const status = document.getElementById("m-status");
const priceEl = document.getElementById("m-price");

let engine: ChartEngine | null = null;
let paineis: ChartEngine[] = [];
let nGrade = 1;
let barraFixa = false;
let symbol = "BTCUSDT";
let tf = "1h";
let emaOn = true;
let candles: Candle[] = [];
let loadSeq = 0;

function chaveDesenho(sym = symbol, tfs = tf) {
  return `desenho:${sym}:${tfs}`;
}

async function carregarDesenhos(sym = symbol, tfs = tf): Promise<string | null> {
  let local: string | null = null;
  try {
    local = localStorage.getItem(chaveDesenho(sym, tfs));
  } catch {
    /* modo privado */
  }
  try {
    const r = await fetch(`/api/state?chave=${encodeURIComponent(chaveDesenho(sym, tfs))}`);
    if (r.ok) {
      const d = (await r.json()) as { valor?: string | null };
      if (d.valor) return d.valor;
    }
  } catch {
    /* sem função/API: cai no local */
  }
  return local;
}

function salvarDesenhos(valor: string) {
  try {
    localStorage.setItem(chaveDesenho(), valor);
  } catch {
    /* modo privado */
  }
  void fetch("/api/state", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chave: chaveDesenho(), valor }),
  }).catch(() => {
    /* offline: o local já guardou */
  });
}

function setStatus(t: string) {
  if (status) status.textContent = t;
}

function applyEma() {
  if (!engine) return;
  engine.setEma(
    emaOn
      ? [
          { period: 20, color: "#2962ff" },
          { period: 50, color: "#f5b942" },
        ]
      : [],
  );
}

async function load() {
  if (!engine) return;
  const seq = ++loadSeq;
  const sym = symbol;
  const tfs = tf;
  setStatus(`carregando ${sym} ${tfs}…`);
  try {
    const chaveCache = `candles:${sym}:${tfs}`;
    let novos = cacheCandles.get(chaveCache);
    let origemCache = Boolean(novos);
    if (!novos) {
      novos = await binance.candles(sym, tfs as never, 500);
      cacheCandles.set(chaveCache, novos);
    }
    if (seq !== loadSeq) return;
    candles = novos;
    engine.setData(candles);
    for (const p of paineis) if (p !== engine) p.setData(candles.slice());
    for (const p of paineis) p.setRotulos(sym, tfs);
    const desenhos = await carregarDesenhos(sym, tfs);
    if (seq !== loadSeq) return;
    engine.loadDrawings(desenhos);
    aplicarConfig();
    abrirStream();
    engine.reset();
    const t = await binance.ticker(sym);
    if (seq !== loadSeq) return;
    if (priceEl) priceEl.textContent = `US$ ${fmtPrice(t.last)}`;
    const qualidade = analisarCandles(candles, tfs);
    const atraso = await atrasoFonte();
    const lacuna = qualidade.lacunas ? ` · ${qualidade.lacunas} lacuna(s)` : "";
    const fonte = document.getElementById("m-fonte");
    if (fonte) {
      fonte.textContent = `Binance · ${candles.length} candles · atraso ${atraso}s${lacuna}${origemCache ? " · cache" : ""}`;
    }
    setStatus(`${sym} · ${tfs} · ${candles.length} candles · ${seloQualidade()}`);
  } catch (err) {
    if (seq !== loadSeq) return;
    setStatus("fonte indisponível — sem dado estimado");
    console.warn("[motor] falha ao carregar:", err);
  }
}

function bind() {
  document.querySelectorAll<HTMLButtonElement>("[data-sym]").forEach((b) => {
    b.addEventListener("click", () => {
      symbol = b.dataset.sym || "BTCUSDT";
      const painelMtf = document.getElementById("m-mtf-panel");
      if (painelMtf && !painelMtf.hidden) void carregarRsiMtf();
      document.querySelectorAll<HTMLButtonElement>("[data-sym]").forEach((x) =>
        x.setAttribute("aria-pressed", String(x === b)),
      );
      load();
    });
  });

  document.querySelectorAll<HTMLButtonElement>("[data-tf]").forEach((b) => {
    b.addEventListener("click", () => {
      tf = b.dataset.tf || "1h";
      document.querySelectorAll<HTMLButtonElement>("[data-tf]").forEach((x) =>
        x.setAttribute("aria-pressed", String(x === b)),
      );
      load();
    });
  });

  document.getElementById("m-ema")?.addEventListener("click", (ev) => {
    const b = ev.currentTarget as HTMLButtonElement;
    emaOn = !emaOn;
    b.setAttribute("aria-pressed", String(emaOn));
    applyEma();
  });

  const toolSel = document.getElementById("m-tool") as HTMLSelectElement | null;
  toolSel?.addEventListener("change", () => engine?.setTool(toolSel.value as Tool));

  document.getElementById("m-toolbtn")?.addEventListener("click", () => {
    const p = document.getElementById("m-toolbar");
    if (p) p.hidden = !p.hidden;
  });
  document.getElementById("m-toolbar-x")?.addEventListener("click", () => {
    const p = document.getElementById("m-toolbar");
    if (p) p.hidden = true;
  });
  montarBarraFerramentas();

  document.getElementById("m-undo")?.addEventListener("click", () => engine?.undoDrawing());
  document.getElementById("m-clear")?.addEventListener("click", () => {
    engine?.clearDrawings();
    if (engine) salvarDesenhos(engine.drawings.serialize());
  });

  document.addEventListener("keydown", (ev) => {
    const alvo = ev.target as HTMLElement;
    if (alvo && /INPUT|TEXTAREA|SELECT/.test(alvo.tagName)) return;
    if (ev.key === "Escape") {
      engine?.setTool("none");
      if (toolSel) toolSel.value = "none";
    }
    if (ev.key === "Delete" || ev.key === "Backspace") {
      engine?.removeSelectedDrawing();
    }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") {
      ev.preventDefault();
      engine?.undoDrawing();
    }
  });

  let rsiOn = false;
  document.getElementById("m-rsi")?.addEventListener("click", (ev) => {
    const b = ev.currentTarget as HTMLButtonElement;
    rsiOn = !rsiOn;
    b.setAttribute("aria-pressed", String(rsiOn));
    engine?.setRsi(rsiOn);
  });

  document.getElementById("m-reset")?.addEventListener("click", () => engine?.reset());
  document.getElementById("m-replay")?.addEventListener("click", iniciarReplay);
  document.getElementById("m-data")?.addEventListener("change", aplicarData);
  document.getElementById("m-play")?.addEventListener("click", alternarPlay);
  document.getElementById("m-step")?.addEventListener("click", passo);
  document.getElementById("m-exit-replay")?.addEventListener("click", sairReplay);
  document.getElementById("m-bt")?.addEventListener("click", rodarBacktest);
}


/* ---------------- replay ---------------- */
let replayOn = false;
let replayIdx = 0;
let replayTimer = 0;

function isoLocal(ts: number) {
  const d = new Date(ts * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function limitarIndiceReplay(idx: number): number {
  const max = engine ? engine.total - 1 : 0;
  return Math.max(0, Math.min(max, idx));
}

function iniciarReplay() {
  if (!engine || !candles.length) return;
  replayOn = true;
  replayIdx = limitarIndiceReplay(Math.max(10, Math.floor(candles.length * 0.55)));
  engine.setReplay(replayIdx);
  const bar = document.getElementById("m-replay-bar");
  if (bar) bar.hidden = false;
  const input = document.getElementById("m-data") as HTMLInputElement | null;
  if (input) input.value = isoLocal(engine.tempoDoIndice(replayIdx));
  info();
}

function info() {
  const el = document.getElementById("m-replay-info");
  if (!el || !engine) return;
  el.textContent = replayOn ? `vela ${replayIdx + 1} de ${engine.total}` : "";
}

function aplicarData() {
  if (!engine) return;
  const input = document.getElementById("m-data") as HTMLInputElement | null;
  if (!input?.value) return;
  const ts = Math.floor(new Date(input.value).getTime() / 1000);
  const idx = engine.indiceDeTempo(ts);
  replayIdx = limitarIndiceReplay(Math.max(2, idx));
  engine.setReplay(replayIdx);
  info();
}

function passo() {
  if (!engine || !replayOn) return;
  replayIdx = limitarIndiceReplay(replayIdx + 1);
  engine.setReplay(replayIdx);
  info();
}

function alternarPlay() {
  if (!replayOn) return;
  const btn = document.getElementById("m-play");
  if (replayTimer) {
    clearInterval(replayTimer);
    replayTimer = 0;
    if (btn) btn.textContent = "▶";
    return;
  }
  const vel = Number((document.getElementById("m-speed") as HTMLSelectElement | null)?.value || 1);
  const passoMs = Number.isFinite(vel) && vel > 0 ? 900 / vel : 900;
  replayTimer = window.setInterval(passo, passoMs);
  if (btn) btn.textContent = "❚❚";
}

function sairReplay() {
  clearInterval(replayTimer);
  replayTimer = 0;
  replayOn = false;
  engine?.setReplay(null);
  const bar = document.getElementById("m-replay-bar");
  if (bar) bar.hidden = true;
  const btn = document.getElementById("m-play");
  if (btn) btn.textContent = "▶";
}

/* ---------------- backtest ---------------- */
function emaLocal(vals: number[], n: number): (number | null)[] {
  const out: (number | null)[] = new Array(vals.length).fill(null);
  if (vals.length < n) return out;
  const k = 2 / (n + 1);
  let prev = vals.slice(0, n).reduce((a, b) => a + b, 0) / n;
  out[n - 1] = prev;
  for (let i = n; i < vals.length; i++) {
    prev = vals[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function rodarBacktest() {
  const box = document.getElementById("m-bt-body");
  const painel = document.getElementById("m-bt-panel");
  if (!box || !painel) return;
  painel.hidden = false;
  if (candles.length < 60) {
    box.textContent = "Poucos candles para testar.";
    return;
  }

  const cfg = coletarConfig();
  const rapida = Number(cfg.btRapida || 20);
  const lenta = Number(cfg.btLenta || 50);
  const capitalInicial = Number(cfg.btCapital || 10000);
  const custo = Number(cfg.btCusto || 0);
  const slippage = Number(cfg.btSlippage || 0);
  const stop = Number(cfg.btStop || 0);
  const alvo = Number(cfg.btAlvo || 0);

  const serie = candles.map((c) => ({ time: c.time, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume }));
  const resultado = rodarBacktestModulo(serie as never, {
    capitalInicial,
    estrategia: estrategiaCruzamento({ rapida, lenta }),
    custos: { taxaPorLado: custo, slippagePorLado: slippage },
    risco: {
      ...(stop > 0 ? { stopLoss: stop } : {}),
      ...(alvo > 0 ? { takeProfit: alvo } : {}),
    },
  });

  const m = resultado.metricas as unknown as Record<string, number>;
  const moeda = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pct = (v: number) => `${fmtNum((v * 100), 2)}%`;

  box.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px">
      <div><b>${resultado.operacoes.length}</b><br>operações</div>
      <div><b>${fmtNum((m.taxaAcerto ?? 0), 1)}%</b><br>acertos</div>
      <div><b>${moeda(m.capitalFinal ?? capitalInicial)}</b><br>capital final</div>
      <div><b>${pct(m.retornoTotal ?? 0)}</b><br>retorno</div>
      <div><b>${pct(m.drawdownMaximo ?? 0)}</b><br>drawdown máx.</div>
      <div><b>${fmtNum((m.profitFactor ?? 0), 2)}</b><br>profit factor</div>
      <div><b>${fmtNum((m.sharpe ?? 0), 2)}</b><br>Sharpe</div>
      <div><b>${fmtNum((m.sortino ?? 0), 2)}</b><br>Sortino</div>
      <div><b>${fmtNum((m.expectancy ?? 0), 3)}</b><br>expectativa</div>
      <div><b>${fmtNum((m.payoff ?? 0), 2)}</b><br>payoff</div>
    </div>
    <div style="margin-top:8px">EMA ${rapida}/${lenta} · custo ${fmtNum(custo, 2)}% + slippage ${fmtNum(slippage, 2)}% por lado · capital inicial ${moeda(capitalInicial)}${stop > 0 ? ` · stop ${stop}%` : ""}${alvo > 0 ? ` · alvo ${alvo}%` : ""}</div>`;
}


/* ---------------- timeframes favoritos ---------------- */
const TFS_TODOS = ["1m", "3m", "5m", "15m", "30m", "1h", "2h", "4h", "6h", "8h", "12h", "1d", "3d", "1w", "1M"];
const TFS_PADRAO = ["5m", "15m", "1h", "4h", "1d", "1w"];

function tfValido(tf: string): boolean {
  return TFS_TODOS.includes(tf) || decomporTf(tf) !== null;
}

function tfsFavoritos(): string[] {
  const cfg = lerConfig();
  const bruto = typeof cfg.tfs === "string" ? cfg.tfs : "";
  const lista = bruto ? bruto.split(",").map((t) => t.trim()).filter(tfValido) : [];
  return lista.length ? lista : TFS_PADRAO;
}

function renderTfBar() {
  const barra = document.getElementById("m-tfs");
  if (!barra) return;
  barra.innerHTML = "";
  for (const t of tfsFavoritos()) {
    const b = document.createElement("button");
    b.className = "m-btn";
    b.dataset.tf = t;
    b.textContent = t === "1d" ? "1D" : t === "1w" ? "1S" : t === "1M" ? "1Mês" : t;
    b.setAttribute("aria-pressed", String(t === tf));
    b.addEventListener("click", () => {
      tf = t;
      barra.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      void load();
    });
    barra.appendChild(b);
  }
  // se o timeframe atual não está entre os favoritos, inclui um botão para ele
  if (!tfsFavoritos().includes(tf)) {
    const b = document.createElement("button");
    b.className = "m-btn";
    b.dataset.tf = tf;
    b.textContent = tf;
    b.setAttribute("aria-pressed", "true");
    barra.appendChild(b);
  }
}

function lerTfsDaTela(): string[] {
  const marcados = Array.from(document.querySelectorAll<HTMLInputElement>("[data-tfop]"))
    .filter((c) => c.checked)
    .map((c) => c.dataset.tfop as string);
  const ordem = ((document.getElementById("cfg-tforder") as HTMLInputElement | null)?.value || "")
    .split(",")
    .map((t) => t.trim())
    .filter((t) => marcados.includes(t));
  const resto = TFS_TODOS.filter((t) => marcados.includes(t) && !ordem.includes(t));
  return [...ordem, ...resto];
}

function pintarTfsNaTela(lista: string[]) {
  document.querySelectorAll<HTMLInputElement>("[data-tfop]").forEach((c) => {
    c.checked = lista.includes(c.dataset.tfop as string);
  });
  const campo = document.getElementById("cfg-tforder") as HTMLInputElement | null;
  if (campo && !campo.value) campo.value = lista.join(",");
}

/* ---------------- configurações ---------------- */
const CFG_KEY = "config:grafico";

function campo(id: string) {
  return document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
}

function lerConfig(): Record<string, string | number | boolean> {
  try {
    return JSON.parse(localStorage.getItem(CFG_KEY) || "{}") as Record<string, string | number | boolean>;
  } catch {
    return {};
  }
}

function coletarConfig(): Record<string, string | number | boolean> {
  const v = (id: string) => campo(id)?.value ?? "";
  const c = (id: string) => Boolean((campo(id) as HTMLInputElement | null)?.checked);
  return {
    tfs: lerTfsDaTela().join(","),
    tipo: v("cfg-tipo"), painel: v("cfg-painel"), escala: v("cfg-escala"),
    overlays: Array.from(document.querySelectorAll<HTMLInputElement>("[data-ov]")).filter((x) => x.checked).map((x) => x.dataset.ov!).join(","),
    barras: Number(v("cfg-barras") || 0), direita: Number(v("cfg-direita") || 0),
    largvela: Number(v("cfg-largvela") || 0.62), autoescala: c("cfg-autoescala"),
    up: v("cfg-up"), down: v("cfg-down"), colorPrev: c("cfg-colorprev"),
    body: c("cfg-corpo"), border: c("cfg-borda"), wick: c("cfg-pavio"),
    bg: v("cfg-bg"), gridH: c("cfg-gradeh"), gridV: c("cfg-gradev"),
    crosshair: c("cfg-cross"), volume: c("cfg-volume"), log: c("cfg-log"), legenda: c("cfg-legenda"),
    watermark: v("cfg-marca"), precision: Number(v("cfg-precisao") || 2),
    marginTop: Number(v("cfg-mtop") || 10), marginBottom: Number(v("cfg-mbot") || 24),
    ema1: Number(v("cfg-ema1") || 20), ema2: Number(v("cfg-ema2") || 50), rsi: Number(v("cfg-rsi") || 14),
    cor: v("cfg-cor"), largura: Number(v("cfg-largura") || 2), traco: v("cfg-traco"),
    opacidade: Number(v("cfg-opacidade") || 1), alvo: v("cfg-alvo"), magnet: c("cfg-magnet"),
    dir: c("cfg-dir"), esq: c("cfg-esq"), keep: c("cfg-keep"), preenchida: c("cfg-preenchida"),
    btRapida: Number(v("bt-rapida") || 20), btLenta: Number(v("bt-lenta") || 50),
    btCapital: Number(v("bt-capital") || 10000), btCusto: Number(v("bt-custo") || 0.05),
    btStop: Number(v("bt-stop") || 0), btAlvo: Number(v("bt-alvo") || 0),
    btSlippage: Number(v("bt-slippage") || 0.02),
  };
}

let salvarTimer = 0;
function gravarConfig() {
  const cfg = coletarConfig();
  try {
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  } catch {
    /* modo privado */
  }
  clearTimeout(salvarTimer);
  salvarTimer = window.setTimeout(() => {
    void fetch("/api/state", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chave: CFG_KEY, valor: JSON.stringify(cfg) }),
    }).catch(() => {});
  }, 600);
}

function aplicarNoMotor() {
  if (!engine) return;
  const c = coletarConfig();
  engine.setOptions({
    tipo: (String(c.tipo || "candle") as "candle" | "vazia" | "heikin" | "barra" | "linha" | "area"),
    up: String(c.up), down: String(c.down), colorPrev: Boolean(c.colorPrev),
    body: Boolean(c.body), border: Boolean(c.border), wick: Boolean(c.wick),
    bg: String(c.bg), gridH: Boolean(c.gridH), gridV: Boolean(c.gridV),
    crosshair: Boolean(c.crosshair), volume: Boolean(c.volume), log: Boolean(c.log), legenda: Boolean(c.legenda),
    watermark: String(c.watermark || ""), precision: Number(c.precision),
    marginTop: Number(c.marginTop), marginBottom: Number(c.marginBottom),
  });
  const traco = String(c.traco ?? "0");
  engine.drawings.aplicarEstilo(
    {
      cor: String(c.cor ?? "#2962ff"),
      largura: Number(c.largura ?? 2),
      tracejado: traco === "0" ? [] : traco.split(",").map(Number),
      opacidade: Number(c.opacidade ?? 1),
      direita: Boolean(c.dir),
      esquerda: Boolean(c.esq),
      preenchida: Boolean(c.preenchida),
    },
    c.alvo === "selecionado",
  );
  engine.drawings.magnet = Boolean(c.magnet);
  engine.drawings.manterAtiva = Boolean(c.keep);
  engine.setEmaPeriodos([Number(c.ema1 ?? 20), Number(c.ema2 ?? 50)]);
  engine.setRsiPeriodo(Number(c.rsi ?? 14));
  engine.setSubIndicador(
    String(c.painel || "rsi") as "rsi" | "macd" | "stoch" | "atr" | "adx" | "cci" | "mfi" | "roc" | "williams" | "trix" | "ao" | "ultimate",
  );
  engine.setOverlays(String(c.overlays || "").split(",").filter(Boolean));
  engine.setEscala((String(c.escala || "linear") as "linear" | "log" | "percent"));
  engine.setLarguraVela(Number(c.largvela ?? 0.62));
  engine.setBarras(Number(c.barras ?? 0));
  engine.setBarrasDireita(Number(c.direita ?? 8));
  engine.setAutoEscala(c.autoescala === undefined ? true : Boolean(c.autoescala));
  engine.drawings.onChange?.();
  for (const p of paineis) if (p !== engine) aplicarOpcoesEm(p);
}

function aplicarConfig() {
  const cfg = lerConfig();
  const set = (id: string, v: unknown) => {
    const el = campo(id);
    if (!el || v === undefined || v === null) return;
    if (el instanceof HTMLInputElement && el.type === "checkbox") el.checked = Boolean(v);
    else el.value = String(v);
  };
  const pares: [string, string][] = [
    ["cfg-tipo", "tipo"], ["cfg-painel", "painel"], ["cfg-escala", "escala"],
    ["cfg-barras", "barras"], ["cfg-direita", "direita"], ["cfg-largvela", "largvela"],
    ["cfg-autoescala", "autoescala"],
    ["cfg-up", "up"], ["cfg-down", "down"], ["cfg-colorprev", "colorPrev"],
    ["cfg-corpo", "body"], ["cfg-borda", "border"], ["cfg-pavio", "wick"],
    ["cfg-bg", "bg"], ["cfg-gradeh", "gridH"], ["cfg-gradev", "gridV"],
    ["cfg-cross", "crosshair"], ["cfg-volume", "volume"], ["cfg-log", "log"], ["cfg-legenda", "legenda"],
    ["cfg-marca", "watermark"], ["cfg-precisao", "precision"],
    ["cfg-mtop", "marginTop"], ["cfg-mbot", "marginBottom"],
    ["cfg-ema1", "ema1"], ["cfg-ema2", "ema2"], ["cfg-rsi", "rsi"],
    ["cfg-cor", "cor"], ["cfg-largura", "largura"], ["cfg-traco", "traco"],
    ["cfg-opacidade", "opacidade"], ["cfg-alvo", "alvo"], ["cfg-magnet", "magnet"],
    ["cfg-dir", "dir"], ["cfg-esq", "esq"], ["cfg-keep", "keep"], ["cfg-preenchida", "preenchida"],
    ["bt-rapida", "btRapida"], ["bt-lenta", "btLenta"], ["bt-capital", "btCapital"],
    ["bt-custo", "btCusto"], ["bt-slippage", "btSlippage"], ["bt-stop", "btStop"], ["bt-alvo", "btAlvo"],
  ];
  for (const [id, chave] of pares) set(id, cfg[chave]);
  const tfsSalvos = typeof cfg.tfs === "string" && cfg.tfs ? cfg.tfs.split(",") : TFS_PADRAO;
  const ovSalvos = typeof cfg.overlays === "string" ? cfg.overlays.split(",").filter(Boolean) : [];
  document.querySelectorAll<HTMLInputElement>("[data-ov]").forEach((x) => {
    x.checked = ovSalvos.includes(x.dataset.ov as string);
  });
  pintarTfsNaTela(tfsSalvos);
  const campoTf = document.getElementById("cfg-tforder") as HTMLInputElement | null;
  if (campoTf) campoTf.value = tfsSalvos.join(",");
  const custom = tfsSalvos.filter((t) => !TFS_TODOS.includes(t));
  const campoCustom = document.getElementById("cfg-tfcustom") as HTMLInputElement | null;
  if (campoCustom && !campoCustom.value) campoCustom.value = custom.join(",");
  const listaCustom = document.getElementById("cfg-tfcustom-lista");
  if (listaCustom) {
    listaCustom.textContent = custom.length
      ? `personalizados: ${custom.join(", ")} (agregados de candles base)`
      : "";
  }
  renderTfBar();
  aplicarNoMotor();
}

function ligarConfig() {
  document.getElementById("m-config")?.addEventListener("click", () => {
    const painel = document.getElementById("m-config-panel");
    if (painel) painel.hidden = !painel.hidden;
  });

  document.querySelectorAll<HTMLButtonElement>(".cfg-tab").forEach((aba) => {
    aba.addEventListener("click", () => {
      const alvo = aba.dataset.cfg!;
      document.querySelectorAll<HTMLButtonElement>(".cfg-tab").forEach((b) => b.setAttribute("aria-pressed", String(b === aba)));
      document.querySelectorAll<HTMLElement>(".cfg-body").forEach((painel) => {
        painel.hidden = painel.dataset.pane !== alvo;
      });
    });
  });

  document.getElementById("cfg-tfadd")?.addEventListener("click", () => {
    const campo = document.getElementById("cfg-tfcustom") as HTMLInputElement | null;
    const novos = (campo?.value || "")
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t && tfValido(t));
    if (!novos.length) {
      const st = document.getElementById("lay-status");
      if (st) st.textContent = "intervalo inválido (use 45m, 10m, 2d…)";
      return;
    }
    const cfg = lerConfig();
    const atuais = String(cfg.tfs || "").split(",").filter(Boolean);
    const merged = [...atuais, ...novos.filter((t) => !atuais.includes(t))];
    try {
      localStorage.setItem(CFG_KEY, JSON.stringify({ ...cfg, tfs: merged.join(",") }));
    } catch {
      /* modo privado */
    }
    if (campo) campo.value = "";
    aplicarConfig();
    gravarConfig();
  });

  document.querySelectorAll("[data-tfop], #cfg-tforder").forEach((el) => {
    el.addEventListener("input", () => {
      const lista = lerTfsDaTela();
      if (!lista.length) return;
      renderTfBar();
      gravarConfig();
    });
  });

  document.querySelectorAll("#m-config-panel input, #m-config-panel select").forEach((el) => {
    el.addEventListener("input", () => {
      aplicarNoMotor();
      gravarConfig();
    });
  });

  document.getElementById("bt-rodar")?.addEventListener("click", () => {
    gravarConfig();
    rodarBacktest();
  });
}

/* ---------------- alertas (D1) ---------------- */
type Alerta = { id: string; simbolo: string; condicao: string; preco: number; criado_em: number; disparado_em: number | null };
let alertas: Alerta[] = [];

async function carregarAlertas() {
  try {
    const r = await fetch("/api/alerts");
    if (!r.ok) return;
    const d = (await r.json()) as { itens?: Alerta[] };
    alertas = d.itens || [];
    renderAlertas();
  } catch {
    /* offline */
  }
}

function renderAlertas() {
  const ul = document.getElementById("al-lista");
  if (!ul) return;
  ul.innerHTML = "";
  for (const a of alertas) {
    const li = document.createElement("li");
    const marca = a.disparado_em ? " ✅" : "";
    li.innerHTML = `<span>${a.simbolo} ${a.condicao} ${a.preco}${marca}</span>`;
    const bt = document.createElement("button");
    bt.textContent = "remover";
    bt.addEventListener("click", () => void removerAlerta(a.id));
    li.appendChild(bt);
    ul.appendChild(li);
  }
}

async function criarAlerta() {
  const preco = Number((document.getElementById("al-preco") as HTMLInputElement | null)?.value);
  const condicao = (document.getElementById("al-condicao") as HTMLSelectElement | null)?.value || "acima";
  const st = document.getElementById("al-status");
  if (!Number.isFinite(preco) || preco <= 0) {
    if (st) st.textContent = "informe um preço válido";
    return;
  }
  try {
    const r = await fetch("/api/alerts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ simbolo: symbol, condicao, preco }),
    });
    const d = (await r.json()) as { ok?: boolean; erro?: string };
    if (st) st.textContent = d.ok ? "alerta criado" : d.erro || "falhou";
    await carregarAlertas();
  } catch {
    if (st) st.textContent = "sem conexão";
  }
}

async function removerAlerta(id: string) {
  try {
    await fetch(`/api/alerts?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await carregarAlertas();
  } catch {
    /* offline */
  }
}

function verificarAlertas(preco: number) {
  for (const a of alertas) {
    if (a.disparado_em || a.simbolo !== symbol) continue;
    const bateu = a.condicao === "acima" ? preco >= a.preco : preco <= a.preco;
    if (!bateu) continue;
    a.disparado_em = Date.now();
    renderAlertas();
    void fetch("/api/alerts", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: a.id }),
    }).catch(() => {});
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification(`Chartix: ${symbol}`, { body: `${a.condicao} ${a.preco}` });
    }
    const st = document.getElementById("al-status");
    if (st) st.textContent = `disparou: ${symbol} ${a.condicao} ${a.preco}`;
  }
}

let precoTimer = 0;
async function vigiarPreco() {
  if (!/USDT$|BTC$|ETH$|BNB$/.test(symbol)) return;
  try {
    const r = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${symbol}`);
    if (!r.ok) return;
    const d = (await r.json()) as { price?: string };
    const preco = Number(d.price);
    if (Number.isFinite(preco)) verificarAlertas(preco);
  } catch {
    /* fonte indisponível */
  }
}

function ligarAlertas() {
  document.getElementById("m-alertas")?.addEventListener("click", () => {
    const p = document.getElementById("m-alertas-panel");
    if (p) p.hidden = !p.hidden;
    if (p && !p.hidden) {
      const campo = document.getElementById("al-preco") as HTMLInputElement | null;
      if (campo && !campo.value && candles.length) campo.value = String(candles[candles.length - 1].close);
      void carregarAlertas();
    }
  });
  document.getElementById("al-criar")?.addEventListener("click", () => void criarAlerta());
  precoTimer = window.setInterval(() => void vigiarPreco(), 15000);
}

/* ---------------- layouts (D1) ---------------- */
async function carregarLayouts() {
  const sel = document.getElementById("lay-lista") as HTMLSelectElement | null;
  if (!sel) return;
  try {
    const r = await fetch("/api/layouts");
    if (!r.ok) return;
    const d = (await r.json()) as { itens?: { nome: string }[] };
    sel.innerHTML = "";
    for (const it of d.itens || []) {
      const op = document.createElement("option");
      op.value = it.nome;
      op.textContent = it.nome;
      sel.appendChild(op);
    }
  } catch {
    /* offline */
  }
}

async function salvarLayout() {
  const nome = (document.getElementById("lay-nome") as HTMLInputElement | null)?.value.trim();
  const st = document.getElementById("lay-status");
  if (!nome) {
    if (st) st.textContent = "dê um nome ao layout";
    return;
  }
  try {
    const r = await fetch("/api/layouts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nome, dados: JSON.stringify(coletarConfig()) }),
    });
    const d = (await r.json()) as { ok?: boolean; erro?: string };
    if (st) st.textContent = d.ok ? "layout salvo" : d.erro || "falhou";
    await carregarLayouts();
  } catch {
    if (st) st.textContent = "sem conexão";
  }
}

async function carregarLayout() {
  const sel = document.getElementById("lay-lista") as HTMLSelectElement | null;
  const st = document.getElementById("lay-status");
  if (!sel?.value) return;
  try {
    const r = await fetch(`/api/layouts?nome=${encodeURIComponent(sel.value)}`);
    if (!r.ok) {
      if (st) st.textContent = "layout não encontrado";
      return;
    }
    const d = (await r.json()) as { dados?: string };
    const cfg = JSON.parse(d.dados || "{}") as Record<string, unknown>;
    try {
      localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
    } catch {
      /* modo privado */
    }
    aplicarConfig();
    if (st) st.textContent = `layout "${sel.value}" carregado`;
  } catch {
    if (st) st.textContent = "sem conexão";
  }
}

async function apagarLayout() {
  const sel = document.getElementById("lay-lista") as HTMLSelectElement | null;
  if (!sel?.value) return;
  await fetch(`/api/layouts?nome=${encodeURIComponent(sel.value)}`, { method: "DELETE" }).catch(() => {});
  await carregarLayouts();
}

function ligarLayouts() {
  document.getElementById("m-layouts")?.addEventListener("click", () => {
    const p = document.getElementById("m-layouts-panel");
    if (p) p.hidden = !p.hidden;
    if (p && !p.hidden) void carregarLayouts();
  });
  document.getElementById("lay-salvar")?.addEventListener("click", () => void salvarLayout());
  document.getElementById("lay-carregar")?.addEventListener("click", () => void carregarLayout());
  document.getElementById("lay-apagar")?.addEventListener("click", () => void apagarLayout());
}

/* ---------------- RSI multi-timeframe ---------------- */
const TFS_MTF = ["1m", "3m", "5m", "15m", "1h", "4h", "1d", "1w", "1M"];
let mtfTimer = 0;

async function carregarRsiMtf() {
  const corpo = document.getElementById("mtf-corpo");
  if (!corpo) return;
  const rodape = document.getElementById("mtf-rodape");
  if (!/USDT$/.test(symbol)) {
    corpo.innerHTML = '<tr><td colspan="5">fonte indisponível para este ativo</td></tr>';
    if (rodape) rodape.textContent = "Atualizado —";
    return;
  }
  const linhas: string[] = [];
  for (const t of TFS_MTF) {
    try {
      const r = await fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${t}&limit=300`);
      if (!r.ok) throw new Error(String(r.status));
      const k = (await r.json()) as unknown[][];
      const fechos = k.map((c) => Number(c[4]));
      const info = rsiNiveis(fechos, 14, [30, 70]);
      if (!info) throw new Error("sem valor");
      const cor = info.anterior === null ? "neutro" : info.rsi > info.anterior ? "alta" : info.rsi < info.anterior ? "baixa" : "neutro";
      const seta = cor === "alta" ? "▲" : cor === "baixa" ? "▼" : "–";
      const classeRsi = info.rsi >= 70 ? "sc" : info.rsi <= 30 ? "sv" : "";
      const rotulo = t === "1d" ? "1D" : t === "1w" ? "1S" : t;
      linhas.push(
        `<tr><td>${rotulo}</td><td class="${classeRsi}">${fmtNum(info.rsi, 2)}</td>` +
          `<td>${info.precos["30"] ? info.precos["30"].toFixed(2) : "—"}</td>` +
          `<td>${info.precos["70"] ? info.precos["70"].toFixed(2) : "—"}</td>` +
          `<td class="mtf-cor"><span class="${cor}">${seta}</span></td></tr>`,
      );
    } catch {
      linhas.push(`<tr><td>${t}</td><td colspan="4">indisponível</td></tr>`);
    }
  }
  corpo.innerHTML = linhas.join("");
  if (rodape) rodape.textContent = `Atualizado ${new Date().toLocaleTimeString("pt-BR")}`;
}

function ligarMtf() {
  document.getElementById("m-mtf")?.addEventListener("click", () => {
    const p = document.getElementById("m-mtf-panel");
    if (p) p.hidden = !p.hidden;
    if (p && !p.hidden) void carregarRsiMtf();
  });
  mtfTimer = window.setInterval(() => {
    const p = document.getElementById("m-mtf-panel");
    if (p && !p.hidden) void carregarRsiMtf();
  }, 30000);
}

/* ---------------- preço em tempo real (WebSocket Binance) ---------------- */
let ws: WebSocket | null = null;
let wsTimer = 0;

function fecharStream() {
  if (ws) {
    ws.onclose = null;
    try {
      ws.close();
    } catch {
      /* já fechado */
    }
    ws = null;
  }
  clearTimeout(wsTimer);
}

function aplicarVelaAoVivo(c: Candle) {
  if (replayOn) return;
  const ult = candles[candles.length - 1];
  if (ult && c.time === ult.time) candles[candles.length - 1] = c;
  else if (!ult || c.time > ult.time) candles.push(c);
  for (const p of paineis) p.atualizarVela(c);
  if (priceEl) priceEl.textContent = fmtPrice(c.close);
  const cab = document.getElementById("m-last");
  if (cab) cab.textContent = fmtPrice(c.close);
  verificarAlertas(c.close);
  avaliarAlertasIndicador(c.close);
  const st = document.getElementById("m-status");
  if (st) st.textContent = `ao vivo · ${new Date(c.time * 1000).toLocaleTimeString("pt-BR")}`;
}

function abrirStream() {
  fecharStream();
  if (!/USDT$/.test(symbol)) {
    const st = document.getElementById("m-status");
    if (st) st.textContent = "atualização por consulta (fonte sem WebSocket para este ativo)";
    return;
  }
  const url = `wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@kline_${tf}`;
  try {
    ws = new WebSocket(url);
  } catch {
    return;
  }
  ws.onopen = () => {
    const st = document.getElementById("m-status");
    if (st) st.textContent = "ao vivo";
  };
  ws.onmessage = (ev) => {
    try {
      const d = JSON.parse(ev.data as string) as { k?: { t: number; o: string; h: string; l: string; c: string; v: string } };
      const k = d.k;
      if (!k) return;
      aplicarVelaAoVivo({
        time: Math.floor(k.t / 1000) as unknown as Candle["time"],
        open: Number(k.o),
        high: Number(k.h),
        low: Number(k.l),
        close: Number(k.c),
        volume: Number(k.v),
      });
    } catch {
      /* mensagem inesperada: ignora */
    }
  };
  ws.onclose = () => {
    const st = document.getElementById("m-status");
    if (st) st.textContent = "reconectando…";
    wsTimer = window.setTimeout(abrirStream, 3000);
  };
}

/* ---------------- múltiplos gráficos (até 16, como o TV) ---------------- */
function opcoesDoPainel() {
  const c = coletarConfig();
  return {
    tipo: String(c.tipo || "candle") as "candle" | "vazia" | "heikin" | "barra" | "linha" | "area",
    up: String(c.up), down: String(c.down), colorPrev: Boolean(c.colorPrev),
    body: Boolean(c.body), border: Boolean(c.border), wick: Boolean(c.wick),
    bg: String(c.bg), gridH: Boolean(c.gridH), gridV: Boolean(c.gridV),
    crosshair: Boolean(c.crosshair), volume: Boolean(c.volume),
    watermark: String(c.watermark || ""), precision: Number(c.precision),
    marginTop: Number(c.marginTop), marginBottom: Number(c.marginBottom),
  };
}

function aplicarOpcoesEm(eng: ChartEngine) {
  const c = coletarConfig();
  eng.setOptions(opcoesDoPainel());
  eng.setEmaPeriodos([Number(c.ema1 ?? 20), Number(c.ema2 ?? 50)]);
  eng.setRsiPeriodo(Number(c.rsi ?? 14));
  eng.setSubIndicador(String(c.painel || "rsi") as "rsi" | "macd" | "stoch" | "atr");
  eng.setEscala(String(c.escala || "linear") as "linear" | "log" | "percent");
  eng.setLarguraVela(Number(c.largvela ?? 0.62));
  eng.setBarras(Number(c.barras ?? 0));
  eng.setBarrasDireita(Number(c.direita ?? 8));
  eng.setAutoEscala(c.autoescala === undefined ? true : Boolean(c.autoescala));
}

function montarGrade(n: number, cols?: number, rows?: number) {
  const grade = document.getElementById("m-grade");
  if (!grade || !engine) return;
  nGrade = Math.max(1, Math.min(16, n));
  grade.dataset.n = String(nGrade);
  if (cols && rows) {
    grade.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    grade.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
  }

  const existentes = Array.from(grade.querySelectorAll<HTMLElement>(".pane"));
  for (let i = 1; i < existentes.length; i++) existentes[i].remove();

  paineis = [engine];
  for (let i = 1; i < nGrade; i++) {
    const div = document.createElement("div");
    div.className = "pane";
    const cv = document.createElement("canvas");
    div.appendChild(cv);
    grade.appendChild(div);
    const novo = new ChartEngine(cv, { volume: true });
    if (candles.length) novo.setData(candles.slice());
    paineis.push(novo);
  }
  for (const p of paineis) aplicarOpcoesEm(p);
}

/* ---------------- barra de ferramentas por grupos (padrão TV) ---------------- */
const GRUPOS_FERRAMENTAS = gruposFerramentas();


function selecionarFerramenta(id: string) {
  engine?.setTool(id as Tool);
  if (engine) engine.redesenhar();
  document.querySelectorAll<HTMLElement>(".m-tg-itens button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tool === id)));
  const painel = document.getElementById("m-toolbar");
  if (painel && id !== "none") painel.hidden = true;
}

function montarBarraFerramentas() {
  const corpo = document.getElementById("m-toolbar-corpo");
  if (!corpo) return;

  // mantém o <select> oculto em sincronia (usado por atalhos e teclado)
  const sel = document.getElementById("m-tool") as HTMLSelectElement | null;
  if (sel && !sel.options.length) {
    for (const g of GRUPOS_FERRAMENTAS) {
      for (const it of g.itens) {
        const op = document.createElement("option");
        op.value = it.id;
        op.textContent = it.rotulo;
        sel.appendChild(op);
      }
    }
  }
  corpo.innerHTML = "";
  for (const g of GRUPOS_FERRAMENTAS) {
    const div = document.createElement("div");
    div.className = "m-tg";
    const cab = document.createElement("button");
    cab.textContent = `▸ ${g.nome}`;
    const itens = document.createElement("div");
    itens.className = "m-tg-itens";
    itens.hidden = true;
    cab.addEventListener("click", () => {
      itens.hidden = !itens.hidden;
      cab.textContent = `${itens.hidden ? "▸" : "▾"} ${g.nome}`;
    });
    for (const it of g.itens) {
      const b = document.createElement("button");
      b.dataset.tool = it.id;
      b.textContent = it.rotulo;
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => selecionarFerramenta(it.id));
      itens.appendChild(b);
    }
    div.appendChild(cab);
    div.appendChild(itens);
    corpo.appendChild(div);
  }
}

/* ---------------- sincronização no layout ---------------- */
const sync = { simbolo: true, tf: true, mira: false, clock: false, watch: false };

function ligarSync() {
  const map: [string, keyof typeof sync][] = [
    ["sy-simbolo", "simbolo"], ["sy-tempo", "tf"], ["sy-mira", "mira"], ["sy-clock", "clock"], ["sy-watch", "watch"],
  ];
  for (const [id, chave] of map) {
    const el = document.getElementById(id) as HTMLInputElement | null;
    el?.addEventListener("change", () => {
      sync[chave] = el.checked;
      gravarConfig();
    });
  }
}

function aplicarJanelaEmTodos() {
  if (!sync.clock || !engine) return;
  const barras = engine.barrasVisiveis;
  const off = engine.deslocamento;
  for (const p of paineis) if (p !== engine) p.definirJanela(off, barras);
}

/* ---------------- barra lateral direita: árvore de objetos e janela de dados ---------------- */
const NOMES_FERRAMENTA: Record<string, string> = {
  trend: "Linha de tendência", ray: "Raio", hray: "Raio horizontal", hline: "Linha horizontal",
  vline: "Linha vertical", cross: "Cruz", channel: "Canal paralelo", pitchfork: "Pitchfork",
  triangle: "Triângulo", rect: "Retângulo", ellipse: "Elipse", fib: "Retração de Fib",
  fibext: "Extensão de Fib", arrow: "Seta", text: "Texto", measure: "Medir",
  pos: "Posição", brush: "Pincel",
};

function renderArvore() {
  const alvo = document.getElementById("arvore-lista");
  if (!alvo || !engine) return;
  const objs = engine.drawings.objetos;
  const ind = engine.legenda();
  const linhas: string[] = ['<div class="sp-sec">Indicadores</div>'];
  for (const i of ind) {
    linhas.push(`<div class="sp-linha"><span></span><span style="color:${i.cor}">${i.nome}</span><span class="sp-valor">${i.valor}</span><span></span></div>`);
  }
  linhas.push('<div class="sp-sec">Desenhos</div>');
  if (!objs.length) linhas.push('<div class="sp-linha"><span></span><span>nenhum desenho</span><span></span><span></span></div>');
  for (const o of objs) {
    linhas.push(
      `<div class="sp-linha"><button data-vis="${o.id}" title="Ocultar">${o.oculto ? "◌" : "◉"}</button>` +
        `<span>${NOMES_FERRAMENTA[o.tool] || o.tool}</span>` +
        `<button data-lock="${o.id}" title="Bloquear">${o.bloqueado ? "🔒" : "🔓"}</button>` +
        `<span></span></div>`,
    );
  }
  alvo.innerHTML = linhas.join("");
  alvo.querySelectorAll<HTMLButtonElement>("[data-vis]").forEach((b) =>
    b.addEventListener("click", () => {
      engine?.drawings.alternarVisivelPorId(Number(b.dataset.vis));
      engine?.redesenhar();
      renderArvore();
    }),
  );
  alvo.querySelectorAll<HTMLButtonElement>("[data-lock]").forEach((b) =>
    b.addEventListener("click", () => {
      engine?.drawings.alternarBloqueioPorId(Number(b.dataset.lock));
      renderArvore();
    }),
  );
}

function renderDados() {
  const alvo = document.getElementById("dados-lista");
  if (!alvo || !engine) return;
  const i = engine.ponteiro ? Math.max(0, engine.deslocamento + Math.floor(engine.ponteiro.x / Math.max(1, (engine as unknown as { plotW: number }).plotW / engine.barrasVisiveis))) : -1;
  const vela = i >= 0 ? engine.velaEm(engine.ponteiro?.x ?? 0) : null;
  const candle = vela || engine.legenda().length ? null : null;
  const ult = engine.legenda();
  const linhas: string[] = [];
  if (vela) {
    linhas.push(`<div class="sp-sec">Data · ${new Date(vela.time * 1000).toLocaleDateString("pt-BR")}</div>`);
    linhas.push(`<div class="sp-linha"><span></span><span>Abertura</span><span class="sp-valor">${fmtPrice(vela.open)}</span><span></span></div>`);
    linhas.push(`<div class="sp-linha"><span></span><span>Alta</span><span class="sp-valor">${fmtPrice(vela.high)}</span><span></span></div>`);
    linhas.push(`<div class="sp-linha"><span></span><span>Baixa</span><span class="sp-valor">${fmtPrice(vela.low)}</span><span></span></div>`);
    linhas.push(`<div class="sp-linha"><span></span><span>Fechar</span><span class="sp-valor">${fmtPrice(vela.close)}</span><span></span></div>`);
    const varpct = vela.open ? ((vela.close - vela.open) / vela.open) * 100 : 0;
    linhas.push(`<div class="sp-linha"><span></span><span>Variação</span><span class="sp-valor">${varpct >= 0 ? "+" : ""}${fmtNum(varpct, 2)}%</span><span></span></div>`);
    linhas.push(`<div class="sp-linha"><span></span><span>Vol</span><span class="sp-valor">${vela.volume >= 1000 ? `${fmtNum((vela.volume / 1000), 2)} K` : fmtNum(vela.volume)}</span><span></span></div>`);
  } else {
    linhas.push('<div class="sp-sec">Dados</div>');
  }
  linhas.push('<div class="sp-sec">Indicadores</div>');
  for (const l of ult) {
    linhas.push(`<div class="sp-linha"><span></span><span style="color:${l.cor}">${l.nome}</span><span class="sp-valor">${l.valor}</span><span></span></div>`);
  }
  alvo.innerHTML = linhas.join("");
}

function ligarLateral() {
  const abrir = (id: string) => {
    document.querySelectorAll(".m-sidepanel").forEach((p) => {
      if (p.id !== id) (p as HTMLElement).hidden = true;
    });
    const p = document.getElementById(id);
    if (p) {
      p.hidden = !p.hidden;
      if (!p.hidden) {
        if (id === "m-arvore-panel") renderArvore();
        if (id === "m-dados-panel") renderDados();
      }
    }
  };
  document.querySelectorAll<HTMLElement>("[data-side]").forEach((b) => {
    b.addEventListener("click", () => {
      const destino = b.dataset.side;
      if (destino === "lista") abrir("m-watch-panel");
      else if (destino === "alertas") abrir("m-alertas-panel");
      else if (destino === "arvore") abrir("m-arvore-panel");
      else if (destino === "dados") abrir("m-dados-panel");
      else if (destino === "config") {
        const p = document.getElementById("m-config-panel");
        if (p) p.hidden = !p.hidden;
      }
    });
  });
  document.querySelectorAll<HTMLElement>("[data-close]").forEach((b) =>
    b.addEventListener("click", () => {
      const p = document.getElementById(b.dataset.close || "");
      if (p) p.hidden = true;
    }),
  );
  window.setInterval(() => {
    if (!document.getElementById("m-dados-panel")?.hidden) renderDados();
    if (!document.getElementById("m-arvore-panel")?.hidden) renderArvore();
  }, 700);
}

/* ---------------- watchlist (D1) ---------------- */
type ItemLista = { simbolo: string; ordem: number };

async function carregarWatchlist() {
  const ul = document.getElementById("w-lista");
  if (!ul) return;
  let itens: ItemLista[] = [];
  try {
    const r = await fetch("/api/watchlist");
    if (r.ok) {
      const d = (await r.json()) as { itens?: ItemLista[] };
      itens = d.itens || [];
    }
  } catch {
    ul.innerHTML = "<li><span>sem conexão com a lista</span></li>";
    return;
  }
  if (!itens.length) {
    ul.innerHTML = "<li><span>lista vazia — use \"Adicionar ativo atual\"</span></li>";
    return;
  }
  const simbolos = itens.map((i) => i.simbolo);
  const precos: Record<string, { preco: number; variacao: number }> = {};
  try {
    const q = encodeURIComponent(JSON.stringify(simbolos));
    const r = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbols=${q}`);
    if (r.ok) {
      const arr = (await r.json()) as { symbol: string; lastPrice: string; priceChangePercent: string }[];
      for (const t of arr) precos[t.symbol] = { preco: Number(t.lastPrice), variacao: Number(t.priceChangePercent) };
    }
  } catch {
    /* preço fica indisponível, símbolo permanece */
  }

  ul.innerHTML = "";
  for (const it of itens) {
    const li = document.createElement("li");
    const p = precos[it.simbolo];
    const classe = p ? (p.variacao >= 0 ? "up" : "down") : "";
    li.innerHTML = `<span><b>${it.simbolo}</b></span>
      <span>${p ? fmtPrice(p.preco) : "—"}</span>
      <span class="${classe}">${p ? `${p.variacao >= 0 ? "+" : ""}${fmtNum(p.variacao, 2)}%` : "—"}</span>
      <button title="remover">✕</button>`;
    li.addEventListener("click", (ev) => {
      if ((ev.target as HTMLElement).tagName === "BUTTON") return;
      symbol = it.simbolo;
      const campo = document.getElementById("m-busca") as HTMLInputElement | null;
      if (campo) campo.value = it.simbolo;
      void load();
    });
    li.querySelector("button")?.addEventListener("click", async () => {
      await fetch(`/api/watchlist?simbolo=${encodeURIComponent(it.simbolo)}`, { method: "DELETE" }).catch(() => {});
      void carregarWatchlist();
    });
    ul.appendChild(li);
  }
}

async function adicionarWatchlist() {
  const st = document.getElementById("w-status");
  try {
    const r = await fetch("/api/watchlist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ simbolo: symbol }),
    });
    const d = (await r.json()) as { ok?: boolean; erro?: string };
    if (st) st.textContent = d.ok ? `${symbol} adicionado` : d.erro || "falhou";
    void carregarWatchlist();
  } catch {
    if (st) st.textContent = "sem conexão";
  }
}

function ligarWatchlist() {
  document.getElementById("m-watch")?.addEventListener("click", () => {
    const p = document.getElementById("m-watch-panel");
    if (p) p.hidden = !p.hidden;
    if (p && !p.hidden) void carregarWatchlist();
  });
  document.getElementById("w-add")?.addEventListener("click", () => void adicionarWatchlist());
  window.setInterval(() => {
    const p = document.getElementById("m-watch-panel");
    if (p && !p.hidden) void carregarWatchlist();
  }, 20000);
}

/* ---------------- busca de ativo ---------------- */
function ligarBusca() {
  const abrir = () => {
    const campo = document.getElementById("m-busca") as HTMLInputElement | null;
    const valor = (campo?.value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!valor) return;
    symbol = valor;
    void load();
  };
  document.getElementById("m-abrir")?.addEventListener("click", abrir);
  const gradeLayout = document.getElementById("m-layout-grade");
  const ARRAJOS: { n: number; cols: number; rows: number; rotulo: string }[] = [
    { n: 1, cols: 1, rows: 1, rotulo: "1 gráfico" },
    { n: 2, cols: 2, rows: 1, rotulo: "2 gráficos" },
    { n: 2, cols: 1, rows: 2, rotulo: "2 gráficos" },
    { n: 3, cols: 3, rows: 1, rotulo: "3 gráficos" },
    { n: 3, cols: 2, rows: 2, rotulo: "3 gráficos" },
    { n: 4, cols: 2, rows: 2, rotulo: "4 gráficos" },
    { n: 5, cols: 3, rows: 2, rotulo: "5 gráficos" },
    { n: 6, cols: 3, rows: 2, rotulo: "6 gráficos" },
    { n: 7, cols: 4, rows: 2, rotulo: "7 gráficos" },
    { n: 8, cols: 4, rows: 2, rotulo: "8 gráficos" },
    { n: 9, cols: 3, rows: 3, rotulo: "9 gráficos" },
    { n: 10, cols: 5, rows: 2, rotulo: "10 gráficos" },
    { n: 12, cols: 4, rows: 3, rotulo: "12 gráficos" },
    { n: 14, cols: 7, rows: 2, rotulo: "14 gráficos" },
    { n: 16, cols: 4, rows: 4, rotulo: "16 gráficos" },
  ];
  const desenharGradeLayout = () => {
    if (!gradeLayout) return;
    gradeLayout.innerHTML = "";
    for (const a of ARRAJOS) {
      const b = document.createElement("button");
      b.textContent = String(a.n);
      b.title = `${a.rotulo} (${a.cols}×${a.rows})`;
      const ativo = gradeLayout.dataset.n === String(a.n) && gradeLayout.dataset.cols === String(a.cols);
      b.setAttribute("aria-pressed", String(ativo));
      b.addEventListener("click", () => {
        gradeLayout.dataset.n = String(a.n);
        gradeLayout.dataset.cols = String(a.cols);
        gradeLayout.dataset.rows = String(a.rows);
        montarGrade(a.n, a.cols, a.rows);
        desenharGradeLayout();
      });
      gradeLayout.appendChild(b);
    }
  };
  document.getElementById("m-layoutbtn")?.addEventListener("click", () => {
    const g = document.getElementById("m-layout-grid");
    if (!g) return;
    g.hidden = !g.hidden;
    if (!g.hidden) desenharGradeLayout();
  });
  document.getElementById("m-layout-x")?.addEventListener("click", () => {
    const g = document.getElementById("m-layout-grid");
    if (g) g.hidden = true;
  });
  document.getElementById("m-busca")?.addEventListener("keydown", (ev) => {
    if ((ev as KeyboardEvent).key === "Enter") abrir();
  });
}

/* ---------------- cache de dados e medição de atraso ---------------- */
const cacheCandles = new CacheLocal<import("./market").Candle[]>(30_000);

let ultimoAtraso = 0;
let ultimoAtrasoEm = 0;
async function atrasoFonte(): Promise<number> {
  const agora = Date.now();
  if (agora - ultimoAtrasoEm < 60_000 && ultimoAtraso >= 0) return ultimoAtraso;
  try {
    const servidor = await tempoDaFonte();
    ultimoAtraso = medirAtrasoServidor(servidor, agora);
    ultimoAtrasoEm = agora;
    return ultimoAtraso;
  } catch {
    return ultimoAtraso;
  }
}

/* ---------------- cabeçalho OHLC, barra do objeto e períodos ---------------- */
function minutosDoTf(t: string): number {
  const mapa: Record<string, number> = { "1m": 1, "3m": 3, "5m": 5, "15m": 15, "30m": 30, "1h": 60, "2h": 120, "4h": 240, "6h": 360, "8h": 480, "12h": 720, "1d": 1440, "3d": 4320, "1w": 10080, "1M": 43200 };
  return mapa[t] ?? 60;
}

function atualizarOhlc() {
  if (!engine) return;
  const alvo = engine.ponteiro ? engine.velaEm(engine.ponteiro.x) : candles[candles.length - 1];
  if (!alvo) return;
  const set = (id: string, v: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };
  set("oh-open", fmtPrice(alvo.open));
  set("oh-high", fmtPrice(alvo.high));
  set("oh-low", fmtPrice(alvo.low));
  set("oh-close", fmtPrice(alvo.close));
  set("oh-vol", alvo.volume >= 1000 ? `${fmtNum((alvo.volume / 1000), 1)}k` : fmtNum(alvo.volume, 1));
  const varEl = document.getElementById("oh-var");
  if (varEl) {
    const v = alvo.open ? ((alvo.close - alvo.open) / alvo.open) * 100 : 0;
    varEl.textContent = `${v >= 0 ? "+" : ""}${fmtNum(v)}%`;
    varEl.className = v >= 0 ? "up" : "down";
  }
}

function atualizarBarraObjeto() {
  const barra = document.getElementById("m-objbar");
  if (!barra || !engine) return;
  const caixa = engine.caixaSelecao();
  if (!caixa) {
    barra.hidden = true;
    return;
  }
  barra.hidden = false;
  if (barraFixa) return;
  const largura = barra.offsetWidth || 300;
  const area = document.getElementById("m-grade");
  const refArea = area?.getBoundingClientRect();
  const refBarra = barra.parentElement?.getBoundingClientRect();
  if (!refArea || !refBarra) return;
  const esq = Math.max(4, Math.min(caixa.x + caixa.w / 2 - largura / 2, refArea.width - largura - 4));
  const topo = Math.max(4, caixa.y - 40);
  barra.style.left = `${refArea.left - refBarra.left + esq}px`;
  barra.style.top = `${refArea.top - refBarra.top + topo}px`;
}

function ligarObjeto() {
  const cor = document.getElementById("ob-cor") as HTMLInputElement | null;
  cor?.addEventListener("input", () => {
    engine?.drawings.aplicarEstilo({ cor: cor.value }, true);
    engine?.redesenhar();
  });
  const largura = document.getElementById("ob-largura") as HTMLSelectElement | null;
  largura?.addEventListener("change", () => {
    engine?.drawings.aplicarEstilo({ largura: Number(largura.value) }, true);
    engine?.redesenhar();
  });
  const traco = document.getElementById("ob-traco") as HTMLSelectElement | null;
  traco?.addEventListener("change", () => {
    const v = traco.value;
    engine?.drawings.aplicarEstilo({ tracejado: v === "0" ? [] : v.split(",").map(Number) }, true);
    engine?.redesenhar();
  });
  const opacidade = document.getElementById("ob-opacidade") as HTMLSelectElement | null;
  opacidade?.addEventListener("change", () => {
    engine?.drawings.aplicarEstilo({ opacidade: Number(opacidade.value) }, true);
    engine?.redesenhar();
  });
  document.getElementById("ob-fill")?.addEventListener("click", () => {
    const atual = engine?.drawings.shapes.find((x) => x.id === engine?.drawings.selected);
    const novo = !atual?.estilo?.preenchida;
    engine?.drawings.aplicarEstilo({ preenchida: novo }, true);
    engine?.redesenhar();
  });
  document.getElementById("ob-dir")?.addEventListener("click", () => {
    engine?.drawings.aplicarEstilo({ direita: true }, true);
    engine?.redesenhar();
  });
  document.getElementById("ob-esq")?.addEventListener("click", () => {
    engine?.drawings.aplicarEstilo({ esquerda: true }, true);
    engine?.redesenhar();
  });
  document.getElementById("ob-tras")?.addEventListener("click", () => {
    const sel = engine?.drawings.selected ?? null;
    if (sel !== null && engine) {
      const formas = engine.drawings.shapes;
      const s = formas.find((x) => x.id === sel);
      if (s) {
        const resto = formas.filter((x) => x.id !== sel);
        engine.drawings.shapes = [s, ...resto];
        engine.drawings.onChange?.();
      }
    }
    engine?.redesenhar();
  });

  // barra arrastável
  const alca = document.getElementById("ob-arrastar");
  const barra = document.getElementById("m-objbar");
  if (alca && barra) {
    let arrastando = false;
    let dx = 0;
    let dy = 0;
    alca.addEventListener("pointerdown", (ev) => {
      arrastando = true;
      barraFixa = true;
      const r = barra.getBoundingClientRect();
      dx = ev.clientX - r.left;
      dy = ev.clientY - r.top;
      barra.setPointerCapture(ev.pointerId);
      alca.style.cursor = "grabbing";
      ev.preventDefault();
    });
    alca.addEventListener("pointermove", (ev) => {
      if (!arrastando) return;
      const area = document.getElementById("m-grade");
      const pai = barra.parentElement?.getBoundingClientRect();
      const refArea = area?.getBoundingClientRect();
      if (!pai || !refArea) return;
      const x = Math.max(2, Math.min(refArea.width - barra.offsetWidth - 2, ev.clientX - refArea.left - dx));
      const y = Math.max(2, Math.min(refArea.height - barra.offsetHeight - 2, ev.clientY - refArea.top - dy));
      barra.style.left = `${refArea.left - pai.left + x}px`;
      barra.style.top = `${refArea.top - pai.top + y}px`;
    });
    const soltar = () => {
      arrastando = false;
      alca.style.cursor = "grab";
      try {
        localStorage.setItem("chartix:objbar", JSON.stringify({ left: barra.style.left, top: barra.style.top }));
      } catch {
        /* modo privado */
      }
    };
    alca.addEventListener("pointerup", soltar);
    alca.addEventListener("pointercancel", soltar);
    try {
      const pos = JSON.parse(localStorage.getItem("chartix:objbar") || "null") as { left: string; top: string } | null;
      if (pos?.left) {
        barra.style.left = pos.left;
        barra.style.top = pos.top;
      }
    } catch {
      /* posição padrão */
    }
  }

  const acao = (id: string, fn: () => void) => document.getElementById(id)?.addEventListener("click", () => { fn(); engine?.redesenhar(); atualizarBarraObjeto(); });
  acao("ob-lock", () => engine?.drawings.alternarBloqueio());
  acao("ob-hide", () => engine?.drawings.alternarOculto());
  acao("ob-dup", () => engine?.drawings.duplicarSelecionado());
  acao("ob-frente", () => engine?.drawings.trazerParaFrente());
  acao("ob-del", () => engine?.drawings.apagarSelecionado());
  acao("ob-undo", () => engine?.drawings.undo());
  acao("ob-redo", () => engine?.drawings.refazer());

  document.querySelectorAll<HTMLButtonElement>("[data-range]").forEach((b) => {
    b.addEventListener("click", () => {
      const dias = Number(b.dataset.range);
      document.querySelectorAll("[data-range]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      if (!engine) return;
      if (!dias) {
        engine.setBarras(0);
        return;
      }
      const velas = Math.round((dias * 1440) / minutosDoTf(tf));
      engine.setBarras(Math.min(candles.length, Math.max(10, velas)));
    });
  });

  document.getElementById("m-auto")?.addEventListener("click", (ev) => {
    const b = ev.currentTarget as HTMLButtonElement;
    const ligado = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(ligado));
    engine?.setAutoEscala(ligado);
  });
  document.getElementById("m-log")?.addEventListener("click", (ev) => {
    const b = ev.currentTarget as HTMLButtonElement;
    const log = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(log));
    engine?.setEscala(log ? "log" : "linear");
  });

  window.setInterval(() => {
    atualizarOhlc();
    atualizarBarraObjeto();
  }, 400);
}

/* ---------------- integração: qualidade, fluxo e screener ---------------- */
import { validarSerie, detectarDuplicatas, medirAtraso as medirAtrasoDados } from "./qualidade-dados";
import { volumeProfile, cumulativeDelta, deltaDeVela } from "./orderflow";
import { executarScreener } from "./screener";
import { sharpe, sortino, expectancy, payoff, recoveryFactor, exposicaoAoMercado, duracaoMedia, curvaDeCapital, drawdownMaximo, tamanhoPosicao } from "./gestao-risco";
import { fonteDeEventos, ordenarEventos, agruparPorDia, diferencaParaEvento } from "./calendario.ts";
import { avaliarAlertas } from "./alertas-indicador.ts";
import { arvoreDeObjetos } from "./objetos.ts";
import { rsi, macd } from "./indicadores.ts";

function seloQualidade() {
  if (!candles.length) return "";
  const serie = validarSerie(candles);
  const dups = detectarDuplicatas(candles);
  const atraso = medirAtrasoDados(candles[candles.length - 1], Math.floor(Date.now() / 1000));
  const partes = [`${serie.ok ? "dados íntegros" : `${serie.invalidas.length} velas inválidas`}`];
  const qtdDup = dups.total ?? 0;
  if (qtdDup > 0) partes.push(`${qtdDup} duplicadas`);
  partes.push((atraso as { rotulo?: string }).rotulo ?? "atraso desconhecido");
  return partes.join(" · ");
}

function painelFluxo() {
  const corpo = document.getElementById("fl-corpo");
  const status = document.getElementById("fl-status");
  if (!corpo || !candles.length) return;
  const perfil = volumeProfile(candles, 24);
  const cvd = cumulativeDelta(candles);
  const delta = deltaDeVela(candles[candles.length - 1]);
  const topo = [...perfil.faixas].sort((a, b) => b.volume - a.volume).slice(0, 3);
  const volTotal = perfil.volumeTotal;
  const poc = perfil.pontoDeControle;
  if (status) {
    status.textContent = `perfil de volume · ${perfil.faixas.length} faixas${poc ? ` · POC ${fmtNum(poc.central, 2)}` : ""}`;
  }
  corpo.innerHTML = `
    <div><b>${poc ? fmtNum(poc.central) : "—"}</b>POC (ponto de controle)</div>
    <div><b>${fmtNum(delta.delta, 2)}</b>delta da última vela</div>
    <div><b>${fmtNum(cvd.acumuladoFinal, 2)}</b>CVD acumulado (${cvd.pontos.length} velas)</div>
    <div><b>${fmtNum(volTotal, 2)}</b>volume total no perfil</div>
    ${topo.map((f) => `<div><b>${fmtNum(f.precoMin, 2)}–${fmtNum(f.precoMax, 2)}</b>vol ${fmtNum(f.volume, 2)}</div>`).join("")}
    <div class="fl-aviso">${perfil.aviso} ${cvd.aviso} Delta por agressão, footprint e imbalance exigem trades individuais — ainda não expostos no terminal.</div>`;
}

async function rodarScreener() {
  const corpo = document.getElementById("sc-corpo");
  const status = document.getElementById("sc-status");
  if (!corpo) return;
  const varMax = Number((document.getElementById("sc-varmax") as HTMLInputElement | null)?.value ?? -100);
  const varMin = Number((document.getElementById("sc-varmin") as HTMLInputElement | null)?.value ?? 100);
  const rsiMin = Number((document.getElementById("sc-rsimin") as HTMLInputElement | null)?.value ?? 0);
  const rsiMax = Number((document.getElementById("sc-rsimax") as HTMLInputElement | null)?.value ?? 100);
  const volMin = Number((document.getElementById("sc-volmin") as HTMLInputElement | null)?.value ?? 0);
  if (status) status.textContent = "consultando a Binance…";
  const filtros: unknown[] = [
    { tipo: "variacao", minimo: varMax, maximo: varMin },
    { tipo: "volume", minimo: volMin },
  ];
  if (rsiMin > 0 || rsiMax < 100) filtros.push({ tipo: "rsi", minimo: rsiMin, maximo: rsiMax });
  try {
    const resultado = await executarScreener({
      filtros: filtros as never,
      limiteRequisicoes: 150,
      delayEntreRequisicoesMs: 150,
      buscarPrecos: async () => {
        const r = await fetch("https://api.binance.com/api/v3/ticker/24hr");
        const payload = (await r.json()) as Record<string, unknown>[];
        return payload
          .map((linha) => ({
            symbol: String(linha.symbol ?? ""),
            preco: Number(linha.lastPrice),
            variacao: Number(linha.priceChangePercent),
            volume: Number(linha.volume),
            quoteVolume: Number(linha.quoteVolume),
          }))
          .filter((a) => a.symbol.endsWith("USDT") && Number.isFinite(a.quoteVolume))
          .sort((a, b) => b.quoteVolume - a.quoteVolume);
      },
    });
    const linhas = resultado.resultados
      .slice(0, 60)
      .map(
        (r) => {
          const preco = r.preco ?? 0;
          const variacao = r.variacao ?? 0;
          const volume = r.volume ?? 0;
          return `<tr><td>${r.symbol}</td><td>${fmtNum(preco, 4)}</td><td class="${variacao >= 0 ? "up" : "down"}">${variacao >= 0 ? "+" : ""}${fmtNum(variacao, 2)}%</td><td>${fmtNum((volume / 1000), 0)}k</td></tr>`;
        },
      )
      .join("");
    corpo.innerHTML = `<table><thead><tr><th>Símbolo</th><th>Preço</th><th>Var 24h</th><th>Volume</th></tr></thead><tbody>${linhas || "<tr><td colspan=4>nenhum ativo passou nos filtros</td></tr>"}</tbody></table>`;
    if (status) {
      status.textContent = `${resultado.resultados.length} ativos · ${resultado.tempoMs} ms${resultado.truncado ? " · universo truncado pelo limite de requisições" : ""}${resultado.erros.length ? ` · ${resultado.erros.length} erros` : ""}`;
    }
  } catch (err) {
    if (status) status.textContent = `falha: ${String((err as Error)?.message || err).slice(0, 80)}`;
  }
}

function ligarIntegracoes() {
  document.getElementById("m-fluxo")?.addEventListener("click", () => {
    const p = document.getElementById("m-fluxo-panel");
    if (p) p.hidden = !p.hidden;
    if (p && !p.hidden) painelFluxo();
  });
  document.getElementById("m-screener")?.addEventListener("click", () => {
    const p = document.getElementById("m-screener-panel");
    if (p) p.hidden = !p.hidden;
  });
  document.getElementById("sc-rodar")?.addEventListener("click", () => void rodarScreener());
}



/* ---------------- painel de gestão de risco ---------------- */
function calcularRiscoPainel() {
  const corpo = document.getElementById("rk-corpo");
  const status = document.getElementById("rk-status");
  if (!corpo) return;
  const capital = Number((document.getElementById("rk-capital") as HTMLInputElement | null)?.value || 0);
  const riscoPct = Number((document.getElementById("rk-risco") as HTMLInputElement | null)?.value || 0);
  const entrada = Number((document.getElementById("rk-entrada") as HTMLInputElement | null)?.value || 0);
  const stop = Number((document.getElementById("rk-stop") as HTMLInputElement | null)?.value || 0);
  const alvo = Number((document.getElementById("rk-alvo") as HTMLInputElement | null)?.value || 0);
  if (!entrada || !stop) {
    corpo.innerHTML = "<div>informe entrada e stop</div>";
    if (status) status.textContent = "";
    return;
  }
  const fracionario = Boolean((document.getElementById("rk-fracionario") as HTMLInputElement | null)?.checked);
  const tamanho = tamanhoPosicao(capital, riscoPct, entrada, stop, fracionario);
  const riscoUnit = Math.abs(entrada - stop);
  const razaoR = riscoUnit ? Math.abs(alvo - entrada) / riscoUnit : 0;
  corpo.innerHTML = `
    <div><b>${fmtNum(tamanho, 6)}</b>unidades</div>
    <div><b>${fmtNum((tamanho * entrada), 2)}</b>valor da posição</div>
    <div><b>${fmtNum((tamanho * riscoUnit), 2)}</b>risco em US$</div>
    <div><b>${fmtNum(razaoR, 2)}</b>R:R</div>
    <div><b>${alvo ? fmtNum(tamanho * Math.abs(alvo - entrada)) : "—"}</b>ganho potencial</div>`;
  if (status) status.textContent = `${fmtNum(capital, 0)} US$ · risco ${riscoPct}%`;
}

function ligarPainelRisco() {
  document.getElementById("m-risco")?.addEventListener("click", () => {
    const p = document.getElementById("m-risco-panel");
    if (!p) return;
    p.hidden = !p.hidden;
    if (!p.hidden) {
      const entrada = document.getElementById("rk-entrada") as HTMLInputElement | null;
      if (entrada && !entrada.value && candles.length) {
        entrada.value = String(candles[candles.length - 1].close);
        const stop = document.getElementById("rk-stop") as HTMLInputElement | null;
        if (stop && !stop.value) stop.value = (Number(entrada.value) * 0.98).toFixed(2);
        const alvo = document.getElementById("rk-alvo") as HTMLInputElement | null;
        if (alvo && !alvo.value) alvo.value = (Number(entrada.value) * 1.04).toFixed(2);
      }
      calcularRiscoPainel();
    }
  });
  document.getElementById("rk-calcular")?.addEventListener("click", calcularRiscoPainel);
  ["rk-capital", "rk-risco", "rk-entrada", "rk-stop", "rk-alvo"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", calcularRiscoPainel);
  });
}



/* ---------------- calendário econômico ---------------- */
async function carregarCalendario() {
  const corpo = document.getElementById("cal-corpo");
  const status = document.getElementById("cal-status");
  if (!corpo) return;
  if (status) status.textContent = "consultando fontes públicas…";
  try {
    // a fonte macro não tem CORS: consumimos o proxy da borda (/api/calendario)
    const resultado = await fonteDeEventos({
      fontes: ["forexfactory-semanal"],
      buscar: async () => {
        const r = await fetch("/api/calendario");
        const corpo = await r.text();
        // o proxy pode devolver o array puro ou { erro, eventos }
        let lista: unknown[] = [];
        try {
          const j = JSON.parse(corpo) as unknown;
          lista = Array.isArray(j) ? j : (((j as { eventos?: unknown[] }).eventos) ?? []);
        } catch {
          lista = [];
        }
        return { ok: true, status: 200, text: async () => JSON.stringify(lista) } as never;
      },
    });
    const eventos = ordenarEventos(resultado.eventos || []);
    if (!eventos.length) {
      const erros = (resultado.erros || []).map((e) => e.mensagem || e.fonte).join("; ");
      corpo.innerHTML = `<div>nenhum evento obtido${erros ? ` — ${erros}` : ""}</div>`;
      if (status) status.textContent = "fonte indisponível";
      return;
    }
    const agoraIso = Math.floor(Date.now() / 1000);
    const futuros = eventos.filter((ev) => {
      const t = Date.parse(ev.dataHora);
      return Number.isFinite(t) ? t / 1000 >= agoraIso - 3600 : false;
    });
    const grupos = agruparPorDia(futuros.length ? futuros : eventos, "America/Sao_Paulo");
    const agora = Math.floor(Date.now() / 1000);
    corpo.innerHTML = grupos
      .map((grupo) => {
        const itens = grupo.eventos
          .map((ev) => {
            const dif = diferencaParaEvento(ev, agora);
            const em = dif && !dif.passou ? `em ${Math.max(0, Math.round(dif.segundos / 3600))}h` : "passado";
            const hora = ev.dataHora ? ev.dataHora.slice(11, 16) : "";
            return `<div class="cal-item"><span>${hora} UTC</span><span>${ev.titulo}</span>` +
              `<span class="${ev.impacto}">${ev.impacto} · ${em}</span></div>`;
          })
          .join("");
        return `<div class="cal-dia">${grupo.dia}</div>${itens}`;
      })
      .join("");
    if (status) status.textContent = `${eventos.length} eventos · fonte ${resultado.fonte || "n/d"}`;
  } catch (err) {
    corpo.innerHTML = `<div>falha: ${String((err as Error)?.message || err).slice(0, 90)}</div>`;
    if (status) status.textContent = "erro";
  }
}


function ligarCalendario() {
  document.getElementById("m-calendario")?.addEventListener("click", () => {
    const p = document.getElementById("m-calendario-panel");
    if (!p) return;
    p.hidden = !p.hidden;
    if (!p.hidden) void carregarCalendario();
  });
  document.getElementById("cal-atualizar")?.addEventListener("click", () => void carregarCalendario());
}



/* ---------------- alertas de indicador ---------------- */
type AlertaIndicadorUI = {
  id: string;
  simbolo: string;
  tipo: string;
  nivel: number | null;
  disparado_em: number | null;
  ativo: number;
};

let alertasIndicador: AlertaIndicadorUI[] = [];

async function carregarAlertasIndicador() {
  const ul = document.getElementById("ai-lista");
  if (!ul) return;
  try {
    const r = await fetch("/api/alertas-indicador");
    if (!r.ok) {
      ul.innerHTML = "<li><span>endpoint indisponível</span></li>";
      return;
    }
    const d = (await r.json()) as { itens?: AlertaIndicadorUI[] };
    alertasIndicador = d.itens || [];
    ul.innerHTML = "";
    for (const a of alertasIndicador) {
      const li = document.createElement("li");
      li.innerHTML = `<span>${a.simbolo} · ${a.tipo}${a.nivel !== null ? ` ${a.nivel}` : ""}${a.disparado_em ? " ✅" : ""}</span>`;
      const bt = document.createElement("button");
      bt.textContent = "remover";
      bt.addEventListener("click", async () => {
        await fetch(`/api/alertas-indicador?id=${encodeURIComponent(a.id)}`, { method: "DELETE" }).catch(() => {});
        void carregarAlertasIndicador();
      });
      li.appendChild(bt);
      ul.appendChild(li);
    }
    if (!alertasIndicador.length) ul.innerHTML = "<li><span>nenhum alerta de indicador</span></li>";
  } catch {
    ul.innerHTML = "<li><span>sem conexão</span></li>";
  }
}

async function criarAlertaIndicador() {
  const tipo = (document.getElementById("ai-indicador") as HTMLSelectElement | null)?.value || "rsi_nivel";
  const nivel = Number((document.getElementById("ai-nivel") as HTMLInputElement | null)?.value || 0);
  const st = document.getElementById("al-status");
  try {
    const r = await fetch("/api/alertas-indicador", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ simbolo: symbol, tipo, nivel }),
    });
    const d = (await r.json()) as { ok?: boolean; erro?: string };
    if (st) st.textContent = d.ok ? "alerta de indicador criado" : d.erro || "falhou";
    void carregarAlertasIndicador();
  } catch {
    if (st) st.textContent = "sem conexão";
  }
}

function avaliarAlertasIndicador(preco: number) {
  if (!alertasIndicador.length || candles.length < 30) return;
  const fechos = candles.map((c) => c.close);
  const serieRsi = rsi(fechos, 14);
  const serieMacd = macd(fechos, 12, 26, 9);
  const valores: Record<string, { atual: number; anterior: number }> = {};
  const rsiAtual = serieRsi.at(-1);
  const rsiAnterior = serieRsi.at(-2);
  if (rsiAtual !== null && rsiAtual !== undefined && rsiAnterior !== null && rsiAnterior !== undefined) {
    valores.rsi = { atual: rsiAtual, anterior: rsiAnterior };
  }
  const macdAtual = serieMacd.linha.at(-1);
  const macdAnterior = serieMacd.linha.at(-2);
  const sinalAtual = serieMacd.sinal.at(-1);
  const sinalAnterior = serieMacd.sinal.at(-2);
  if (macdAtual !== null && macdAtual !== undefined && macdAnterior !== null && macdAnterior !== undefined && sinalAtual !== null && sinalAtual !== undefined && sinalAnterior !== null && sinalAnterior !== undefined) {
    valores.macd = { atual: macdAtual - sinalAtual, anterior: macdAnterior - sinalAnterior };
  }
  if (!Object.keys(valores).length) return;

  const contexto = { preco, valores, linhas: {} };
  for (const a of alertasIndicador) {
    if (a.disparado_em || a.simbolo !== symbol) continue;
    const disparados = avaliarAlertas(
      [
        {
          id: a.id,
          simbolo: a.simbolo,
          tipo: a.tipo,
          indicador: a.tipo.startsWith("macd") ? "macd" : a.tipo.startsWith("adx") ? "adx" : a.tipo.startsWith("atr") ? "atr" : "rsi",
          nivel: a.nivel,
          condicao: a.tipo.includes("cruzamento") ? "cruzamento" : "acima",
          direcao: "acima",
          estado: "armado",
          historico: [],
        } as never,
      ],
      contexto as never,
    );
    for (const d of disparados) {
      a.disparado_em = Date.now();
      void fetch("/api/alertas-indicador", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: a.id }),
      }).catch(() => {});
      const st = document.getElementById("al-status");
      if (st) st.textContent = `disparou: ${d.descricao}`;
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification(`Chartix: ${a.simbolo}`, { body: d.descricao });
      }
    }
  }
  if (alertasIndicador.some((a) => a.disparado_em)) void carregarAlertasIndicador();
}

function ligarAlertasIndicador() {
  document.getElementById("ai-criar")?.addEventListener("click", () => void criarAlertaIndicador());
}



/* ---------------- árvore de objetos e janela de dados ---------------- */
function renderArvoreObjetos() {
  const caixa = document.getElementById("ob-arvore");
  if (!caixa || !engine) return;
  const filtro = ((document.getElementById("ob-filtro") as HTMLInputElement | null)?.value || "").toLowerCase();
  const formas = engine.drawings.shapes.map((sh) => ({
    id: sh.id,
    tool: sh.tool,
    pts: sh.pts.map((p) => ({ t: p.t, p: p.p })),
    locked: sh.locked === true,
    hidden: sh.hidden === true,
  }));
  const grupos = arvoreDeObjetos(formas as never);
  const filtrados = filtro
    ? grupos
        .map((g) => ({ ...g, itens: g.itens.filter((i) => i.rotulo.toLowerCase().includes(filtro) || i.tool.includes(filtro)) }))
        .filter((g) => g.itens.length)
    : grupos;

  if (!filtrados.length) {
    caixa.innerHTML = `<div>${formas.length ? "nenhum objeto com esse filtro" : "nenhum desenho no gráfico"}</div>`;
    return;
  }
  caixa.innerHTML = filtrados
    .map(
      (g) =>
        `<div class="ob-grupo"><b>${g.grupo}</b> · ${g.escopo}</div>` +
        g.itens
          .map(
            (it) =>
              `<div class="ob-item" data-id="${it.id}">` +
              `<span>${it.rotulo}${it.bloqueado ? " 🔒" : ""}${it.visivel ? "" : " (oculto)"}</span>` +
              `<button data-acao="lock" title="bloquear">🔒</button>` +
              `<button data-acao="hide" title="ocultar">👁</button>` +
              `<button data-acao="del" title="excluir">🗑</button></div>`,
          )
          .join(""),
    )
    .join("");

  caixa.querySelectorAll<HTMLElement>(".ob-item").forEach((item) => {
    const id = Number(item.dataset.id);
    item.addEventListener("click", async (ev) => {
      const alvo = ev.target as HTMLElement;
      const acao = alvo.dataset.acao;
      const motor = engine;
      if (!motor) return;
      const forma = motor.drawings.shapes.find((x) => x.id === id);
      if (!forma) return;
      if (acao === "lock") forma.locked = !forma.locked;
      else if (acao === "hide") forma.hidden = !forma.hidden;
      else if (acao === "del") motor.drawings.shapes = motor.drawings.shapes.filter((x) => x.id !== id);
      else motor.drawings.selected = id;
      motor.redesenhar();
      motor.drawings.onChange?.();
      renderArvoreObjetos();
    });
  });
}

/* ---------------- paper trading (simulação) ---------------- */
type RespostaPaper = {
  ok?: boolean;
  erro?: string;
  simulacao?: boolean;
  conta?: { capitalInicial: number; capitalLivre: number; patrimonio: number; pnlRealizado: number; pnlNaoRealizado: number };
  posicoes?: { id: string; simbolo: string; direcao: string; quantidade: number; precoEntrada: number; stop?: number | null; alvo?: number | null; pnl?: number; r?: number }[];
  performance?: { totalOperacoes?: number; taxaAcerto?: number; retornoTotal?: number };
  validacao?: { ok?: boolean; erros?: string[] };
};

async function carregarPaper() {
  const corpo = document.getElementById("pp-corpo");
  if (!corpo) return;
  try {
    const r = await fetch("/api/paper");
    if (!r.ok) {
      corpo.innerHTML = `<div>endpoint de simulação indisponível (${r.status})</div>`;
      return;
    }
    const d = (await r.json()) as RespostaPaper;
    const conta = d.conta;
    const pos = d.posicoes || [];
    const perf = d.performance || {};
    corpo.innerHTML = `
      <div><b>${conta ? fmtNum(conta.patrimonio) : "—"}</b>patrimônio (simulação)</div>
      <div><b>${conta ? fmtNum(conta.capitalLivre) : "—"}</b>capital livre</div>
      <div><b>${conta ? fmtNum(conta.pnlRealizado) : "—"}</b>P&L realizado</div>
      <div><b>${conta ? fmtNum(conta.pnlNaoRealizado) : "—"}</b>P&L não realizado</div>
      <div><b>${perf.totalOperacoes ?? 0}</b>operações</div>
      <div><b>${fmtNum((perf.taxaAcerto ?? 0), 1)}%</b>acertos</div>
      ${pos
        .map(
          (p) =>
            `<div><b>${p.simbolo}</b> ${p.direcao} ${p.quantidade} @ ${fmtNum(p.precoEntrada, 2)} · P&L ${fmtNum((p.pnl ?? 0), 2)} · R ${fmtNum((p.r ?? 0), 2)} ` +
            `<button data-fechar="${p.id}" title="fechar">fechar</button></div>`,
        )
        .join("")}`;
    corpo.querySelectorAll<HTMLButtonElement>("button[data-fechar]").forEach((bt) => {
      bt.addEventListener("click", async () => {
        const preco = candles.length ? candles[candles.length - 1].close : 0;
        await fetch("/api/paper", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ tipo: "fechar", id: bt.dataset.fechar, preco }),
        }).catch(() => {});
        void carregarPaper();
      });
    });
  } catch {
    corpo.innerHTML = "<div>sem conexão com a simulação</div>";
  }
}

async function abrirPaper() {
  const st = document.getElementById("pp-status");
  const direcao = (document.getElementById("pp-direcao") as HTMLSelectElement | null)?.value || "long";
  const quantidade = Number((document.getElementById("pp-qtd") as HTMLInputElement | null)?.value || 0);
  const preco = Number((document.getElementById("pp-preco") as HTMLInputElement | null)?.value || 0);
  const stop = Number((document.getElementById("pp-stop") as HTMLInputElement | null)?.value || 0);
  const alvo = Number((document.getElementById("pp-alvo") as HTMLInputElement | null)?.value || 0);
  if (!quantidade || !preco) {
    if (st) st.textContent = "informe quantidade e preço";
    return;
  }
  try {
    const r = await fetch("/api/paper", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tipo: "abrir",
        simbolo: symbol,
        direcao,
        quantidade,
        preco,
        ...(stop > 0 ? { stop } : {}),
        ...(alvo > 0 ? { alvo } : {}),
      }),
    });
    const d = (await r.json()) as RespostaPaper;
    if (st) st.textContent = d.ok ? "posição de simulação aberta" : d.erro || "falhou";
    void carregarPaper();
  } catch {
    if (st) st.textContent = "sem conexão";
  }
}

function ligarObjetosEPaper() {
  document.getElementById("m-objetos")?.addEventListener("click", () => {
    const p = document.getElementById("m-objetos-panel");
    if (!p) return;
    p.hidden = !p.hidden;
    if (!p.hidden) renderArvoreObjetos();
  });
  document.getElementById("ob-filtro")?.addEventListener("input", renderArvoreObjetos);
  document.getElementById("m-paper")?.addEventListener("click", () => {
    const p = document.getElementById("m-paper-panel");
    if (!p) return;
    p.hidden = !p.hidden;
    if (!p.hidden) {
      const preco = document.getElementById("pp-preco") as HTMLInputElement | null;
      if (preco && !preco.value && candles.length) preco.value = String(candles[candles.length - 1].close);
      void carregarPaper();
    }
  });
  document.getElementById("pp-abrir")?.addEventListener("click", () => void abrirPaper());
}


if (canvas) {
  engine = new ChartEngine(canvas, { volume: true });
  engine.drawings.onToolChange = (t) => {
    const sel = document.getElementById("m-tool") as HTMLSelectElement | null;
    if (sel) sel.value = t;
    document.querySelectorAll<HTMLElement>(".m-tg-itens button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tool === t)));
  };
  engine.drawings.onChange = () => {
    salvarDesenhos(engine!.drawings.serialize());
  };
  paineis = [engine];
  engine.aoDuploClique = (idObjeto) => {
    const painel = document.getElementById("m-config-panel");
    if (painel) painel.hidden = false;
    const alvo = idObjeto !== null ? "desenho" : "indicadores";
    document.querySelectorAll<HTMLButtonElement>(".cfg-tab").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.cfg === alvo)),
    );
    document.querySelectorAll<HTMLElement>(".cfg-body").forEach((p) => {
      p.hidden = p.dataset.pane !== alvo;
    });
    if (idObjeto !== null) {
      const d = engine?.drawings;
      if (d) d.selected = idObjeto;
      engine?.redesenhar();
      atualizarBarraObjeto();
    }
  };
  engine.aoMudarJanela = () => {
    const principal = engine;
    if (!principal || !sync.clock) return;
    const barras = principal.barrasVisiveis;
    const off = principal.deslocamento;
    for (const p of paineis) if (p !== principal) p.definirJanela(off, barras);
  };
  (window as unknown as { __chartix: ChartEngine }).__chartix = engine;
  bind();
  ligarConfig();
  ligarAlertas();
  ligarLayouts();
  ligarMtf();
  ligarPainelRisco();
  ligarCalendario();
  ligarAlertasIndicador();
  ligarObjetosEPaper();
  ligarSync();
  renderTfBar();
  ligarLateral();
  ligarObjeto();
  ligarWatchlist();
  ligarBusca();
  ligarIntegracoes();
  aplicarConfig();
  load();
}
