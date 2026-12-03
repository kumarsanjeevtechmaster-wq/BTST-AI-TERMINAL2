import { calcPositionSize } from "/lib/indicators.js";

const $ = (id) => document.getElementById(id);
const fmt = (n, d = 2) => (n === null || n === undefined || Number.isNaN(Number(n)) ? "—" : Number(n).toLocaleString("en-IN", { maximumFractionDigits: d }));

const sessionCreds = {
  clientId: sessionStorage.getItem("btst_dhan_client_id") || "",
  accessToken: sessionStorage.getItem("btst_dhan_token") || "",
  geminiKey: sessionStorage.getItem("btst_gemini_key") || "",
};

let appliedStrategies = new Set(["vir_swingking_sniper", "vir_traffic_light", "btst_closing_surge"]);
let allStrategies = [];
let lastScreenerRows = [];
let lastChartData = null;

// Support ?embed=1 when mounted inside parent BTST Dashboard iframe
const isEmbed = new URLSearchParams(location.search).get("embed") === "1";
if (isEmbed) {
  $("embedModeTag").textContent = "(Embedded in BTST Dashboard)";
  try {
    const parentDhanToken = localStorage.getItem("dhan_access_token") || localStorage.getItem("dhanToken") || "";
    const parentDhanClient = localStorage.getItem("dhan_client_id") || localStorage.getItem("dhanClientId") || "";
    const parentGemini = localStorage.getItem("gemini_api_key") || "";
    if (!sessionCreds.accessToken && parentDhanToken) sessionCreds.accessToken = parentDhanToken;
    if (!sessionCreds.clientId && parentDhanClient) sessionCreds.clientId = parentDhanClient;
    if (!sessionCreds.geminiKey && parentGemini) sessionCreds.geminiKey = parentGemini;
  } catch { /* cross-origin safe */ }
}

async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (sessionCreds.clientId) headers["x-dhan-client-id"] = sessionCreds.clientId;
  if (sessionCreds.accessToken) headers["x-dhan-token"] = sessionCreds.accessToken;
  if (sessionCreds.geminiKey) headers["x-gemini-key"] = sessionCreds.geminiKey;
  if (opts.body && typeof opts.body === "object") {
    headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// --- Navigation Tabs ---
document.querySelectorAll(".nav-tab").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

function switchTab(tabId) {
  document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabId));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabId}`));
  if (tabId === "chart" && !lastChartData) loadChart();
  if (tabId === "options") loadOptionChain();
  if (tabId === "commodities") loadCommodities();
  if (tabId === "orders") loadPaperAndLog();
  if (tabId === "system") loadSyncJobs();
}

// --- Clock & Global Status ---
function updateISTClock() {
  const ist = new Date(Date.now() + 19800000);
  const hh = String(ist.getUTCHours()).padStart(2, "0");
  const mm = String(ist.getUTCMinutes()).padStart(2, "0");
  const ss = String(ist.getUTCSeconds()).padStart(2, "0");
  $("marketClockPill").textContent = `${hh}:${mm}:${ss} IST`;
}
setInterval(updateISTClock, 1000);
updateISTClock();

async function refreshGlobalStatus() {
  try {
    const s = await api("/api/status");
    const pill = $("feedStatusPill");
    if (s.dhanConnected) {
      pill.className = "pill pill-live";
      pill.textContent = `● DHAN LIVE (${s.instrumentCount} instruments)`;
    } else {
      pill.className = "pill pill-demo";
      pill.textContent = `● DEMO SANDBOX (${s.instrumentCount} instruments)`;
    }
    $("healthScorePill").textContent = `Health: ${s.healthScore}% (${s.healthLabel})`;
    $("footerModeStatus").textContent = `Mode: ${s.dhanSourceMode} | Market ${s.marketOpenIST ? "OPEN" : "CLOSED"} | Instruments: ${s.instrumentCount}`;
  } catch (err) {
    $("feedStatusPill").className = "pill pill-danger";
    $("feedStatusPill").textContent = `Offline: ${err.message}`;
  }
}

// --- Credentials Modal & Kill Switch ---
$("openCredsBtn").onclick = () => {
  $("inpDhanClient").value = sessionCreds.clientId;
  $("inpDhanToken").value = sessionCreds.accessToken;
  $("inpGeminiKey").value = sessionCreds.geminiKey;
  $("credsModal").classList.add("open");
};
$("closeCredsBtn").onclick = () => $("credsModal").classList.remove("open");
$("saveCredsBtn").onclick = async () => {
  sessionCreds.clientId = $("inpDhanClient").value.trim();
  sessionCreds.accessToken = $("inpDhanToken").value.trim();
  sessionCreds.geminiKey = $("inpGeminiKey").value.trim();
  sessionStorage.setItem("btst_dhan_client_id", sessionCreds.clientId);
  sessionStorage.setItem("btst_dhan_token", sessionCreds.accessToken);
  sessionStorage.setItem("btst_gemini_key", sessionCreds.geminiKey);
  $("credsModal").classList.remove("open");
  await refreshGlobalStatus();
  await loadOverview();
};
$("clearCredsBtn").onclick = async () => {
  sessionCreds.clientId = "";
  sessionCreds.accessToken = "";
  sessionCreds.geminiKey = "";
  sessionStorage.removeItem("btst_dhan_client_id");
  sessionStorage.removeItem("btst_dhan_token");
  sessionStorage.removeItem("btst_gemini_key");
  $("credsModal").classList.remove("open");
  await refreshGlobalStatus();
  await loadOverview();
};

let killActive = false;
$("killSwitchBtn").onclick = async () => {
  killActive = !killActive;
  await api("/api/risk", { method: "POST", body: { killSwitch: killActive } });
  $("killSwitchBtn").textContent = `⏻ Kill Switch: ${killActive ? "ACTIVE (BLOCKED)" : "OFF"}`;
};

// --- TAB 1: MARKET OVERVIEW ---
async function loadOverview() {
  try {
    const data = await api("/api/market-overview");
    $("indexCards").innerHTML = data.indices.map((idx) => {
      const cls = idx.changePct >= 0 ? "up" : "dn";
      const tag = idx.isSimulated ? '<span class="pill pill-demo">DEMO</span>' : '<span class="pill pill-live">LIVE</span>';
      return `<div class="card">
        <div class="card-header"><span class="card-title">${idx.display_name}</span>${tag}</div>
        <div class="stat-val">₹${fmt(idx.ltp)}</div>
        <div class="${cls}">${idx.changeAbs >= 0 ? "▲" : "▼"} ${fmt(idx.changeAbs)} (${fmt(idx.changePct)}%) <span class="muted">vs prev ₹${fmt(idx.prevClose)}</span></div>
      </div>`;
    }).join("");

    $("globalTable").querySelector("tbody").innerHTML = data.globalStocks.map((g) => `
      <tr style="cursor:pointer" data-open="${g.symbol}">
        <td><strong>${g.symbol}</strong></td>
        <td>${g.display_name}</td>
        <td>$${fmt(g.ltp)}</td>
        <td class="${g.changePct >= 0 ? "up" : "dn"}">${fmt(g.changePct)}%</td>
      </tr>`).join("");

    $("breadthSummary").textContent = `Adv ${data.breadth.advances} / Dec ${data.breadth.declines} (${data.breadth.total} sampled)`;
    const renderMover = (m) => `<tr style="cursor:pointer" data-open="${m.symbol}"><td><strong>${m.symbol}</strong></td><td>₹${fmt(m.ltp)}</td><td class="${m.changePct >= 0 ? "up" : "dn"}">${fmt(m.changePct)}%</td></tr>`;
    $("gainersTable").querySelector("tbody").innerHTML = data.topGainers.map(renderMover).join("");
    $("losersTable").querySelector("tbody").innerHTML = data.topLosers.map(renderMover).join("");

    document.querySelectorAll("[data-open]").forEach((tr) => {
      tr.onclick = () => openInChart(tr.dataset.open);
    });
  } catch (err) {
    $("indexCards").innerHTML = `<div class="card dn">Failed to load Market Overview: ${err.message}</div>`;
  }
}
$("refreshOverviewBtn").onclick = loadOverview;

// --- TAB 2: ALL-INDIA & GLOBAL SCREENER ---
async function loadScreener() {
  const params = new URLSearchParams({
    q: $("scrSearch").value,
    exchange: $("scrExch").value,
    category: $("scrCat").value,
    cap: $("scrCap").value,
    sector: $("scrSector").value,
    trend: $("scrTrend").value,
    rsi: $("scrRsi").value,
    priceMin: $("scrMinP").value || "0",
    priceMax: $("scrMaxP").value || "0",
    fno: $("scrFno").value,
  });
  const data = await api(`/api/screener?${params}`);
  lastScreenerRows = data.rows;
  $("screenerCountBadge").textContent = `${data.rows.length} shown / ${data.totalMatched} matched`;

  const secSel = $("scrSector");
  if (secSel.options.length <= 1 && data.sectors?.length) {
    for (const s of data.sectors) {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s;
      secSel.appendChild(opt);
    }
  }

  $("screenerTable").querySelector("tbody").innerHTML = data.rows.map((r) => `
    <tr>
      <td><strong>${r.symbol}</strong><div class="muted">${r.display_name}</div></td>
      <td>${r.exchange}</td>
      <td><span class="pill">${r.category}</span></td>
      <td>${r.sector || "—"}</td>
      <td>${r.currency === "USD" ? "$" : "₹"}${fmt(r.ltp)}</td>
      <td class="${r.changePct >= 0 ? "up" : "dn"}">${fmt(r.changePct)}%</td>
      <td>${r.rsi14 ?? "—"}</td>
      <td class="${r.supertrend === "UP" ? "up" : "dn"}">${r.supertrend || "—"}</td>
      <td>${r.rvol ?? "—"}x</td>
      <td><strong>${r.score}</strong>/100</td>
      <td class="${r.trend === "BULLISH" ? "up" : r.trend === "BEARISH" ? "dn" : "gold"}">${r.trend}</td>
      <td>
        <button class="btn btn-sm btn-gold" data-chart="${r.symbol}">Chart</button>
        <button class="btn btn-sm btn-blue" data-ai="${r.symbol}">AI</button>
      </td>
    </tr>`).join("") || `<tr><td colspan="12" class="muted">No matching instruments for current filters.</td></tr>`;

  document.querySelectorAll("[data-chart]").forEach((b) => (b.onclick = () => openInChart(b.dataset.chart)));
  document.querySelectorAll("[data-ai]").forEach((b) => (b.onclick = () => openInAi(b.dataset.ai)));
}

$("runScreenerBtn").onclick = loadScreener;
$("syncScripMasterBtn").onclick = async () => {
  $("syncScripMasterBtn").textContent = "⏳ Syncing CSV...";
  try {
    const res = await api("/api/scripmaster/sync", { method: "POST" });
    $("syncScripMasterBtn").textContent = `✓ Synced ${res.count} instruments`;
    await refreshGlobalStatus();
    await loadScreener();
  } catch (err) {
    $("syncScripMasterBtn").textContent = `⚠ Sync Error: ${err.message}`;
  }
};
$("exportScreenerCsvBtn").onclick = () => {
  if (!lastScreenerRows.length) return;
  const cols = ["symbol", "exchange", "category", "sector", "ltp", "changePct", "rsi14", "supertrend", "rvol", "score", "trend"];
  const csv = [cols.join(","), ...lastScreenerRows.map((r) => cols.map((c) => JSON.stringify(r[c] ?? "")).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "btst_screener_export.csv";
  a.click();
};

function openInChart(symbol) {
  $("chartSymbolInput").value = symbol;
  switchTab("chart");
  loadChart();
}
function openInAi(symbol) {
  $("aiSymbolInput").value = symbol;
  switchTab("ai");
  runAiAnalysis();
}

// --- TAB 3: CHART & VIRALYTICS OVERLAY ---
async function loadChart() {
  const symbol = $("chartSymbolInput").value.trim() || "NIFTY";
  const timeframe = $("chartTfSelect").value;
  const data = await api("/api/candles", {
    method: "POST",
    body: { symbol, timeframe, strategies: Array.from(appliedStrategies) },
  });
  lastChartData = data;
  $("chartFeedTag").className = data.isSimulated ? "pill pill-demo" : "pill pill-live";
  $("chartFeedTag").textContent = `${data.instrument.symbol} · ${data.isSimulated ? "DEMO SIMULATED" : "DHAN LIVE"}`;

  renderCandlestickChart(data);
  renderSnapshotPanel(data.snapshot);
  renderViralyticsSetupPill(data);
}

function renderViralyticsSetupPill(data) {
  const sig = data.signals?.[0];
  const pill = $("viralyticsSetupPill");
  if (!sig) {
    pill.style.display = "none";
    const last = data.candles[data.candles.length - 1];
    if (last) {
      $("ordSym").value = data.instrument.symbol;
      $("ordEntry").value = last.close;
      $("ordSl").value = Number((last.close * 0.985).toFixed(2));
      $("ordTp").value = Number((last.close * 1.03).toFixed(2));
      $("ordQty").value = data.instrument.lot_size || 1;
      updateOrderRR();
    }
    return;
  }
  pill.style.display = "flex";
  $("viralyticsPillTitle").textContent = `${sig.strategyName} · ${sig.direction} ${data.instrument.symbol}`;
  $("viralyticsPillSub").textContent = `Entry ${sig.entry} | SL ${sig.stopLoss} | TP ${sig.targetPrice} (1:${sig.rrRatio})`;
  $("viralyticsOneTapBtn").onclick = () => {
    $("ordSym").value = data.instrument.symbol;
    $("ordSide").value = sig.direction;
    $("ordQty").value = data.instrument.lot_size || 1;
    $("ordEntry").value = sig.entry;
    $("ordSl").value = sig.stopLoss;
    $("ordTp").value = sig.targetPrice;
    updateOrderRR();
  };
  // Pre-fill ticket automatically for quick review
  $("viralyticsOneTapBtn").onclick();
}

function renderCandlestickChart(data) {
  const canvas = $("mainChartCanvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#080c13";
  ctx.fillRect(0, 0, W, H);

  const candles = data.candles.slice(-90);
  if (!candles.length) return;
  const offset = data.candles.length - candles.length;
  const ser = data.snapshot?.series || {};
  const toggles = new Set(Array.from(document.querySelectorAll(".ind-toggle:checked")).map((c) => c.value));

  let minP = Infinity, maxP = -Infinity, maxVol = 1;
  for (const c of candles) {
    if (c.low < minP) minP = c.low;
    if (c.high > maxP) maxP = c.high;
    if (c.volume > maxVol) maxVol = c.volume;
  }
  const sig = data.signals?.[0];
  if (sig) {
    minP = Math.min(minP, sig.stopLoss, sig.targetPrice);
    maxP = Math.max(maxP, sig.stopLoss, sig.targetPrice);
  }
  const pad = (maxP - minP) * 0.08 || 1;
  minP -= pad;
  maxP += pad;

  const leftPad = 14, rightPad = 74, topPad = 18, botPad = 58;
  const plotW = W - leftPad - rightPad;
  const plotH = H - topPad - botPad;
  const yOf = (p) => topPad + ((maxP - p) / (maxP - minP)) * plotH;
  const stepX = plotW / candles.length;

  // Grid lines & right price axis
  ctx.strokeStyle = "#172030";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "11px monospace";
  for (let g = 0; g <= 5; g++) {
    const p = minP + ((maxP - minP) * g) / 5;
    const y = yOf(p);
    ctx.beginPath(); ctx.moveTo(leftPad, y); ctx.lineTo(W - rightPad, y); ctx.stroke();
    ctx.fillText(p.toFixed(2), W - rightPad + 6, y + 4);
  }

  // Candles & Volume
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const x = leftPad + i * stepX + stepX / 2;
    const up = c.close >= c.open;
    ctx.strokeStyle = up ? "#10b981" : "#ef4444";
    ctx.fillStyle = up ? "#10b981" : "#ef4444";

    ctx.beginPath(); ctx.moveTo(x, yOf(c.high)); ctx.lineTo(x, yOf(c.low)); ctx.stroke();
    const yO = yOf(c.open), yC = yOf(c.close);
    const bodyH = Math.max(2, Math.abs(yC - yO));
    const cw = Math.max(2, stepX * 0.62);
    ctx.fillRect(x - cw / 2, Math.min(yO, yC), cw, bodyH);

    // Volume bar at bottom
    const vh = (c.volume / maxVol) * 38;
    ctx.fillStyle = up ? "rgba(16,185,129,0.28)" : "rgba(239,68,68,0.28)";
    ctx.fillRect(x - cw / 2, H - 10 - vh, cw, vh);
  }

  const drawLine = (arr, color, dash = []) => {
    if (!arr) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash(dash);
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < candles.length; i++) {
      const v = arr[offset + i];
      if (v === null || v === undefined) continue;
      const x = leftPad + i * stepX + stepX / 2;
      const y = yOf(v);
      if (!started) { ctx.moveTo(x, y); started = true; }
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  };

  if (toggles.has("ema20")) drawLine(ser.ema20, "#38bdf8");
  if (toggles.has("ema50")) drawLine(ser.ema50, "#f59e0b");
  if (toggles.has("vwap")) drawLine(ser.vwap, "#c084fc", [4, 3]);
  if (toggles.has("bb")) { drawLine(ser.bbUpper, "#64748b", [2, 2]); drawLine(ser.bbLower, "#64748b", [2, 2]); }
  if (toggles.has("supertrend")) drawLine(ser.supertrendVal, "#22c55e", [3, 2]);

  // Viralytics Overlay TP & SL Price Lines
  if (sig) {
    const drawLevel = (price, label, color) => {
      const y = yOf(price);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(leftPad, y); ctx.lineTo(W - rightPad, y); ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillRect(W - rightPad + 2, y - 9, 70, 18);
      ctx.fillStyle = "#080c13";
      ctx.font = "bold 10px monospace";
      ctx.fillText(`${label} ${price}`, W - rightPad + 5, y + 3);
      ctx.restore();
    };
    drawLevel(sig.targetPrice, "TP", "#10b981");
    drawLevel(sig.stopLoss, "SL", "#ef4444");
  }

  // Sub-panel (RSI / MACD / ATR)
  const subC = $("subChartCanvas");
  const sctx = subC.getContext("2d");
  sctx.clearRect(0, 0, subC.width, subC.height);
  sctx.fillStyle = "#0b1019";
  sctx.fillRect(0, 0, subC.width, subC.height);

  const subMode = $("subIndSelect").value;
  const subArr = subMode === "rsi" ? ser.rsi14 : subMode === "macd" ? ser.macdHist : ser.atr14;
  if (subArr) {
    const slice = subArr.slice(offset).filter((v) => v !== null);
    let sMin = subMode === "rsi" ? 0 : Math.min(0, ...slice);
    let sMax = subMode === "rsi" ? 100 : Math.max(1, ...slice);
    if (sMax <= sMin) sMax = sMin + 1;
    const sy = (v) => 12 + ((sMax - v) / (sMax - sMin)) * (subC.height - 24);
    sctx.strokeStyle = subMode === "rsi" ? "#f5b942" : "#38bdf8";
    sctx.lineWidth = 1.5;
    sctx.beginPath();
    let started = false;
    for (let i = 0; i < candles.length; i++) {
      const v = subArr[offset + i];
      if (v === null || v === undefined) continue;
      const x = leftPad + i * stepX + stepX / 2;
      const y = sy(v);
      if (!started) { sctx.moveTo(x, y); started = true; }
      else sctx.lineTo(x, y);
    }
    sctx.stroke();
    sctx.fillStyle = "#94a3b8";
    sctx.font = "11px monospace";
    sctx.fillText(`${subMode.toUpperCase()}: ${slice.length ? slice[slice.length - 1].toFixed(2) : "—"}`, 14, 15);
  }
}

function renderSnapshotPanel(s) {
  if (!s) return;
  $("snapScorePill").textContent = `${s.score}/100 · ${s.trend}`;
  $("snapScorePill").className = `pill ${s.trend === "BULLISH" ? "pill-live" : s.trend === "BEARISH" ? "pill-danger" : "pill-demo"}`;
  const items = [
    ["Last", fmt(s.lastPrice)], ["RSI (14)", fmt(s.rsi14)],
    ["EMA 20", fmt(s.ema20)], ["EMA 50", fmt(s.ema50)],
    ["EMA 200", fmt(s.ema200)], ["VWAP", fmt(s.vwap)],
    ["Supertrend", s.supertrendDir || "—"], ["ADX (14)", fmt(s.adx14, 1)],
    ["ATR (14)", fmt(s.atr14)], ["MACD Hist", fmt(s.macdHist)],
    ["Stoch %K", fmt(s.stochK, 1)], ["MFI (14)", fmt(s.mfi14, 1)],
    ["CCI (20)", fmt(s.cci20, 1)], ["RVOL", s.rvol ? `${fmt(s.rvol)}x` : "—"],
    ["Pivot PP", fmt(s.pivots?.pp)], ["Fib 61.8%", fmt(s.fib?.fib618)],
  ];
  $("snapshotGrid").innerHTML = items.map(([k, v]) => `<div style="display:flex;justify-content:space-between;border-bottom:1px solid #1e293b;padding:2px 0;"><span class="muted">${k}</span><strong>${v}</strong></div>`).join("");
}

$("loadChartBtn").onclick = loadChart;
$("subIndSelect").onchange = () => lastChartData && renderCandlestickChart(lastChartData);
document.querySelectorAll(".ind-toggle").forEach((c) => (c.onchange = () => lastChartData && renderCandlestickChart(lastChartData)));

function updateOrderRR() {
  const e = Number($("ordEntry").value);
  const sl = Number($("ordSl").value);
  const tp = Number($("ordTp").value);
  const risk = Math.abs(e - sl);
  const rew = Math.abs(tp - e);
  $("ordRrText").textContent = risk > 0 ? `Risk: ₹${risk.toFixed(2)}/unit | Target: ₹${rew.toFixed(2)} | R:R 1:${(rew / risk).toFixed(2)}` : "Enter valid Entry & Stop-Loss";
}
["ordEntry", "ordSl", "ordTp"].forEach((id) => ($(id).oninput = updateOrderRR));

$("submitPaperOrderBtn").onclick = async () => {
  try {
    await api("/api/paper/orders", {
      method: "POST",
      body: {
        symbol: $("ordSym").value,
        side: $("ordSide").value,
        qty: Number($("ordQty").value),
        entryPrice: Number($("ordEntry").value),
        stopLoss: Number($("ordSl").value),
        targetPrice: Number($("ordTp").value),
        strategyId: lastChartData?.signals?.[0]?.strategyId || "VIRALYTICS_MANUAL",
      },
    });
    $("ordRrText").innerHTML = `<span class="up">✓ Paper order confirmed & added to Your Positions!</span>`;
    await loadPaperAndLog();
  } catch (err) {
    $("ordRrText").innerHTML = `<span class="dn">⚠ ${err.message}</span>`;
  }
};
$("sendToAiBtn").onclick = () => openInAi($("ordSym").value);

// --- TAB 4: VIRALYTICS STRATEGY MARKETPLACE ---
async function loadStrategies() {
  const data = await api("/api/strategies");
  allStrategies = data.strategies;
  $("btStrat").innerHTML = allStrategies.map((s) => `<option value="${s.id}">${s.source}: ${s.name}</option>`).join("");
  renderStrategyChipsAndCards();
}

function renderStrategyChipsAndCards() {
  $("chartStrategyChips").innerHTML = allStrategies.map((s) => `
    <span class="strategy-chip ${appliedStrategies.has(s.id) ? "applied" : ""}" data-sid="${s.id}">
      ${appliedStrategies.has(s.id) ? "✓" : "+"} ${s.name}
    </span>`).join("");

  $("strategyCardsGrid").innerHTML = allStrategies.map((s) => {
    const on = appliedStrategies.has(s.id);
    return `<div class="card">
      <div class="card-header">
        <span class="card-title">${s.name}</span>
        <span class="pill ${s.source === "Viralytics Pro" ? "pill-demo" : "pill-info"}">${s.source}</span>
      </div>
      <div class="muted" style="min-height:34px;">${s.description}</div>
      <div style="display:flex; gap:10px; margin:8px 0; font-size:12px;">
        <span>Win: <strong class="up">${s.winRateHist}%</strong></span>
        <span>Ret: <strong>+${s.pastReturnPct}%</strong></span>
        <span>DD: <strong class="dn">${s.maxDrawdownPct}%</strong></span>
      </div>
      <div class="muted" style="margin-bottom:8px;">R:R ${s.rrLabel} · ${s.windowIST}</div>
      <button class="btn btn-sm ${on ? "btn-gold" : ""}" data-sid="${s.id}">${on ? "✓ Applied on Chart" : "Apply Strategy"}</button>
    </div>`;
  }).join("");

  document.querySelectorAll("[data-sid]").forEach((el) => {
    el.onclick = () => {
      const id = el.dataset.sid;
      if (appliedStrategies.has(id)) appliedStrategies.delete(id);
      else appliedStrategies.add(id);
      renderStrategyChipsAndCards();
      if (lastChartData) loadChart();
    };
  });
}

$("runUniverseScanBtn").onclick = async () => {
  $("scanResultCount").textContent = "Scanning...";
  const res = await api("/api/strategies/scan", {
    method: "POST",
    body: { strategies: Array.from(appliedStrategies), timeframe: $("scanTfSelect").value, limit: 35 },
  });
  $("scanResultCount").textContent = `${res.count} active signals (${res.timeframe})`;
  $("scannerResultsTable").querySelector("tbody").innerHTML = res.signals.map((s) => `
    <tr>
      <td><strong>${s.symbol}</strong></td>
      <td>${s.strategyName}</td>
      <td class="${s.direction === "BUY" ? "up" : "dn"}">${s.direction}</td>
      <td>${fmt(s.entry)}</td>
      <td class="dn">${fmt(s.stopLoss)}</td>
      <td class="up">${fmt(s.targetPrice)}</td>
      <td>1:${s.rrRatio}</td>
      <td>${s.confidence}%</td>
      <td style="max-width:260px; white-space:normal;">${s.reason}</td>
      <td><button class="btn btn-sm btn-gold" data-open-scan="${s.symbol}">Chart</button></td>
    </tr>`).join("") || `<tr><td colspan="10" class="muted">No signals triggered across applied strategies.</td></tr>`;

  document.querySelectorAll("[data-open-scan]").forEach((b) => (b.onclick = () => openInChart(b.dataset.openScan)));
};

// --- TAB 5: OPTIONS CHAIN & 3:15 ---
async function loadOptionChain() {
  const sym = $("ocSymbolSelect").value;
  const oc = await api(`/api/optionchain?symbol=${sym}`);
  $("ocSummaryPills").innerHTML = `
    <span class="pill ${oc.isSimulated ? "pill-demo" : "pill-live"}">${oc.isSimulated ? "SIMULATED CHAIN" : "LIVE DHAN CHAIN"}</span>
    <span class="pill">Spot: ₹${fmt(oc.spot)}</span>
    <span class="pill">Expiry: ${oc.expiry}</span>
    <span class="pill pill-info">PCR: ${oc.pcr ?? "N/A"}</span>
    <span class="pill">Max Pain: ${oc.maxPain ?? "—"}</span>
  `;

  const ts = oc.tradeSetups;
  $("ocDynamicSetups").innerHTML = ts ? ["ce", "pe"].map((side) => {
    const s = ts[side];
    if (!s || !s.entry) return "";
    return `<div class="card">
      <div class="card-header"><span class="card-title">${sym} ${s.strike} ${s.type} Dynamic Setup (Bias: ${ts.bias})</span></div>
      <div>Entry (Live LTP): <strong>₹${s.entry}</strong> | SL (-15%): <strong class="dn">₹${s.sl}</strong> | T1: <strong class="up">₹${s.t1}</strong> | T2: <strong class="up">₹${s.t2}</strong></div>
    </div>`;
  }).join("") : "";

  $("ocTable").querySelector("tbody").innerHTML = oc.rows.map((r) => `
    <tr style="${r.strike === oc.atmStrike ? "background:rgba(245,185,66,0.12);" : ""}">
      <td>${fmt(r.ceOI, 0)}</td><td>${fmt(r.ceChgOI, 0)}</td><td>${r.ceIV}%</td><td class="up">₹${fmt(r.ceLtp)}</td>
      <td><strong>${r.strike}</strong></td>
      <td class="dn">₹${fmt(r.peLtp)}</td><td>${r.peIV}%</td><td>${fmt(r.peChgOI, 0)}</td><td>${fmt(r.peOI, 0)}</td>
    </tr>`).join("");
}
$("loadOcBtn").onclick = loadOptionChain;
$("ocSymbolSelect").onchange = loadOptionChain;

// --- TAB 6: COMMODITIES & MCX PRO ---
async function loadCommodities() {
  const sym = $("mcxSelect").value;
  const data = await api(`/api/commodities?symbol=${sym}`);
  const p = data.importParity;
  const vp = data.volumeProfile;
  $("mcxSummaryCards").innerHTML = `
    <div class="card"><div class="muted">Gold-Silver Ratio</div><div class="stat-val gold">${data.goldSilverRatio.current}</div><div class="muted">Mean ${data.goldSilverRatio.historicalMean} · ${data.goldSilverRatio.bias}</div></div>
    <div class="card"><div class="muted">Live Import Parity (USD/INR ₹${p.usdInr})</div><div class="stat-val">${p.goldSpreadPct >= 0 ? "+" : ""}${p.goldSpreadPct}%</div><div class="muted">COMEX $${p.comexGoldOz}/oz · Fair ₹${fmt(p.fairGold10g)}</div></div>
    <div class="card"><div class="muted">70% Market Profile POC (${sym})</div><div class="stat-val up">₹${fmt(vp?.poc)}</div><div class="muted">VA Coverage: ${vp?.vaCoveragePct || 70}%</div></div>
    <div class="card"><div class="muted">Value Area High / Low</div><div class="stat-val" style="font-size:15px;">₹${fmt(vp?.val)} – ₹${fmt(vp?.vah)}</div><div class="muted">Real Lot Size: ${data.selected.lot_size}</div></div>
  `;

  $("mcxContractsTable").querySelector("tbody").innerHTML = data.contracts.map((c) => `
    <tr>
      <td><strong>${c.symbol}</strong></td><td>${c.lot_size}</td><td>₹${fmt(c.ltp)}</td>
      <td class="${c.changePct >= 0 ? "up" : "dn"}">${fmt(c.changePct)}%</td>
      <td>${fmt(c.volume, 0)}</td><td>${fmt(c.oi, 0)}</td>
    </tr>`).join("");

  $("mcxMtfTable").querySelector("tbody").innerHTML = data.mtfMatrix.map((m) => `
    <tr>
      <td><strong>${m.timeframe}</strong></td><td>₹${fmt(m.lastPrice)}</td><td>${m.rsi14 ?? "—"}</td>
      <td class="${m.supertrend === "UP" ? "up" : "dn"}">${m.supertrend || "—"}</td>
      <td>${fmt(m.ema20)}</td><td>${m.vwap ? fmt(m.vwap) : "— (1D)"}</td>
      <td class="${m.trend === "BULLISH" ? "up" : m.trend === "BEARISH" ? "dn" : "gold"}">${m.trend}</td>
    </tr>`).join("");
}
$("refreshMcxBtn").onclick = loadCommodities;
$("mcxSelect").onchange = loadCommodities;

// --- TAB 7: GROUNDED AI ANALYST ---
async function runAiAnalysis() {
  $("aiReportOutput").innerHTML = "Analyzing stored OHLCV & 25+ indicators...";
  const res = await api("/api/ai/analyze", {
    method: "POST",
    body: {
      symbol: $("aiSymbolInput").value.trim() || "RELIANCE",
      timeframe: $("aiTfSelect").value,
      useSearchGrounding: $("aiGroundingChk").checked,
      question: $("aiQuestionInput").value.trim() || null,
    },
  });
  const nar = res.llmNarrative;
  $("aiReportOutput").innerHTML = `
    <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
      <strong>${res.symbol} · Trend: <span class="${res.trend === "BULLISH" ? "up" : res.trend === "BEARISH" ? "dn" : "gold"}">${res.trend} (${res.compositeScore}/100)</span></strong>
      <span class="pill pill-info">${res.provider} | ${res.dataFreshness}</span>
    </div>
    ${res.aiError ? `<div class="pill pill-danger" style="margin-bottom:8px;">AI Note: ${res.aiError}</div>` : ""}
    ${res.note ? `<div class="muted" style="margin-bottom:8px;">${res.note}</div>` : ""}
    <div class="grid-2">
      <div>
        <p><strong>Support Levels:</strong> ${res.supportLevels.join(" / ")}<br/><strong>Resistance Levels:</strong> ${res.resistanceLevels.join(" / ")}</p>
        <p><strong>Bullish Scenario:</strong> ${nar?.bullishScenario || res.bullishScenario}</p>
        <p><strong>Bearish Scenario:</strong> ${nar?.bearishScenario || res.bearishScenario}</p>
      </div>
      <div>
        <p><strong>Invalidation Conditions:</strong> <span class="dn">${nar?.invalidationConditions || res.invalidationConditions}</span></p>
        <p><strong>Risk/Reward Context:</strong> ${nar?.riskRewardContext || res.riskRewardContext}</p>
        <p><strong>Supporting Indicator Reasons:</strong> ${(res.reasons || []).join(" · ") || "Neutral consolidation"}</p>
      </div>
    </div>
    ${nar?.summary ? `<div style="margin-top:8px; padding-top:8px; border-top:1px solid var(--border);"><strong>Gemini Narrative:</strong> ${nar.summary}</div>` : ""}
  `;
}
$("runAiAnalyzeBtn").onclick = runAiAnalysis;

// --- TAB 8: BACKTEST LAB ---
$("runBacktestBtn").onclick = async () => {
  const res = await api("/api/backtest", {
    method: "POST",
    body: {
      symbol: $("btSym").value.trim() || "GOLD",
      strategyId: $("btStrat").value,
      timeframe: $("btTf").value,
      initialCapital: Number($("btCap").value),
      riskPct: Number($("btRisk").value),
    },
  });
  const s = res.summary;
  $("btSummaryCards").innerHTML = `
    <div class="card"><div class="muted">Net P&amp;L (${res.candleCount} bars)</div><div class="stat-val ${s.netPnl >= 0 ? "up" : "dn"}">₹${fmt(s.netPnl)}</div><div class="muted">ROI: ${s.roiPct}%</div></div>
    <div class="card"><div class="muted">Win Rate</div><div class="stat-val">${s.winRate}%</div><div class="muted">${s.wins}W / ${s.losses}L (${s.totalTrades} trades)</div></div>
    <div class="card"><div class="muted">Profit Factor &amp; Sharpe</div><div class="stat-val gold">${s.profitFactor} / ${s.sharpe}</div><div class="muted">Max DD: ${s.maxDrawdownPct}%</div></div>
    <div class="card"><div class="muted">Final Equity</div><div class="stat-val">₹${fmt(s.finalEquity)}</div><div class="muted">${res.isSimulated ? "Simulated Feed" : "Live Dhan History"}</div></div>
  `;
  $("btTradesTable").querySelector("tbody").innerHTML = res.trades.map((t) => `
    <tr>
      <td class="${t.direction === "BUY" ? "up" : "dn"}">${t.direction}</td>
      <td>${t.entryTime}</td><td>${t.entry}</td><td>${t.stopLoss}</td><td>${t.targetPrice}</td>
      <td>${t.exitPrice}</td><td>${t.exitReason}</td><td>₹${t.costs}</td>
      <td class="${t.netPnl >= 0 ? "up" : "dn"}"><strong>₹${t.netPnl}</strong></td>
    </tr>`).join("") || `<tr><td colspan="9" class="muted">No trades triggered in selected lookback.</td></tr>`;
};

// --- TAB 9: PAPER, LIVE & SIGNAL LOG ---
async function loadPaperAndLog() {
  const res = await api("/api/paper/orders");
  $("paperCapPill").textContent = `₹${fmt(res.paperCapital)}`;
  $("paperPositionsTable").querySelector("tbody").innerHTML = res.orders.map((o) => {
    const pnl = o.status === "ACTIVE" ? o.unrealizedPnl : o.realizedPnl;
    return `<tr>
      <td><strong>${o.symbol}</strong></td>
      <td class="${o.side === "BUY" ? "up" : "dn"}">${o.side}</td>
      <td>${o.qty}</td><td>₹${fmt(o.entryPrice)}</td><td>${o.stopLoss} / ${o.targetPrice}</td>
      <td>₹${fmt(o.status === "ACTIVE" ? o.currentLtp : o.exitPrice)}</td>
      <td class="${pnl >= 0 ? "up" : "dn"}">₹${fmt(pnl)}</td>
      <td>${o.status === "ACTIVE" ? `<button class="btn btn-sm btn-red" data-exit="${o.id}">Exit</button>` : `<span class="pill">${o.status}</span>`}</td>
    </tr>`;
  }).join("") || `<tr><td colspan="8" class="muted">Clean Paper Wallet — 0 positions. Use Viralytics Chart Overlay to confirm a trade.</td></tr>`;

  document.querySelectorAll("[data-exit]").forEach((b) => {
    b.onclick = async () => {
      await api("/api/paper/exit", { method: "POST", body: { id: b.dataset.exit } });
      await loadPaperAndLog();
    };
  });

  $("signalLogTable").querySelector("tbody").innerHTML = res.signalLog.map((l) => `
    <tr><td>${l.timestamp.slice(11, 19)}</td><td>${l.symbol}</td><td>${l.strategyId}</td><td>${l.actionTaken}</td><td>₹${fmt(l.entryPrice)}</td><td>${l.realizedPnl !== undefined ? `₹${fmt(l.realizedPnl)}` : "—"}</td></tr>`).join("") || `<tr><td colspan="6" class="muted">No signals logged yet.</td></tr>`;
}
$("resetPaperBtn").onclick = async () => {
  await api("/api/paper/reset", { method: "POST" });
  await loadPaperAndLog();
};

$("refreshBrokerAccountBtn").onclick = async () => {
  $("liveBrokerAccountBox").textContent = "Querying DhanHQ v2 GET /v2/fundlimit & /v2/holdings...";
  try {
    const [funds, holdings, positions] = await Promise.all([api("/api/funds"), api("/api/holdings"), api("/api/positions")]);
    $("liveBrokerAccountBox").innerHTML = `
      <div class="pill ${funds.isSimulated ? "pill-demo" : "pill-live"}" style="margin-bottom:8px;">${funds.isSimulated ? "DEMO VIRTUAL ACCOUNT" : "DHAN LIVE ACCOUNT"}</div>
      <p><strong>Available Balance:</strong> ₹${fmt(funds.availabelBalance ?? funds.availableBalance ?? 0)} | <strong>Utilized:</strong> ₹${fmt(funds.utilizedAmount ?? 0)}</p>
      <p><strong>Holdings Count:</strong> ${holdings.holdings?.length || 0} | <strong>Open Positions:</strong> ${positions.positions?.length || 0}</p>
    `;
  } catch (err) {
    $("liveBrokerAccountBox").innerHTML = `<span class="dn">Dhan Account Sync Error: ${err.message}</span>`;
  }
};

// --- TAB 10: POSITION SIZE CALC & BACKFILL ---
function recalcPositionSize() {
  const res = calcPositionSize({
    capital: $("calcCap").value,
    riskPct: $("calcRisk").value,
    entryPrice: $("calcEntry").value,
    stopLoss: $("calcSl").value,
    lotSize: $("calcLot").value,
  });
  $("calcOutput").innerHTML = res.valid
    ? `Max Risk Budget: <strong>₹${fmt(res.maxRiskInr)}</strong> | Risk/Lot: <strong>₹${fmt(res.riskPerLot)}</strong> | <span class="up">Max Lots: <strong>${res.maxLots}</strong> (${res.maxQty} qty)</span> | Capital Used: ₹${fmt(res.capitalRequired)}`
    : `<span class="dn">Enter valid Capital, Entry, and distinct Stop-Loss.</span>`;
}
["calcCap", "calcRisk", "calcEntry", "calcSl", "calcLot"].forEach((id) => ($(id).oninput = recalcPositionSize));
recalcPositionSize();

async function loadSyncJobs() {
  const res = await api("/api/sync-jobs");
  $("syncJobsTable").querySelector("tbody").innerHTML = res.jobs.map((j) => `
    <tr><td>${j.jobType}</td><td>${j.symbol || "ALL"}</td><td>${j.timeframe || "—"}</td><td>${j.processedItems}</td><td>${j.source || "DHAN"}</td><td class="up">${j.status}</td></tr>`).join("") || `<tr><td colspan="6" class="muted">No sync jobs run in this session yet.</td></tr>`;
}
$("runBackfillBtn").onclick = async () => {
  await api("/api/backfill", { method: "POST", body: { symbol: $("backfillSym").value, timeframe: $("backfillTf").value } });
  await loadSyncJobs();
};

// --- Boot ---
(async function init() {
  await refreshGlobalStatus();
  await loadStrategies();
  await loadOverview();
  await loadScreener();
})();
