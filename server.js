/**
 * BTST AI Terminal PRO — Standalone & Embeddable (?embed=1) Node.js Server
 * Zero external npm dependencies; runs on Node 18+ (tested on Node v24).
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  calcPositionSize,
  calcVolumeProfile,
  computeIndicatorSnapshot,
} from "./lib/indicators.js";
import {
  STRATEGY_CATALOG,
  evaluateAllStrategies,
  isISTMarketHours,
  runBacktest,
} from "./lib/strategies.js";
import { DhanTerminalClient } from "./lib/dhanClient.js";
import { runGroundedStockAnalysis } from "./lib/aiAnalyst.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadDotEnv(path.join(__dirname, ".env"));

const PORT = Number(process.env.PORT || 3099);
const HOST = process.env.HOST || "127.0.0.1";

const dhan = new DhanTerminalClient();

// In-memory state (mirrors Supabase schema tables when DB is not attached)
const state = {
  paperCapital: 1000000,
  paperOrders: [],       // Clean start: ZERO pre-seeded 109 SAMPLE trades
  signalLog: [],         // Viralytics Audit Trail (GENERATED / EXECUTED / SKIPPED / EXITED)
  watchlists: ["NIFTY", "BANKNIFTY", "FINNIFTY", "SENSEX", "RELIANCE", "HDFCBANK", "TCS", "INFY", "TRENT", "ADANIENT", "GOLD", "SILVER"],
  savedScreeners: [
    { id: "preset_btst_momentum", name: "BTST Momentum (RSI 55-72 + RVOL > 1.2x)", filters: { exchange: "NSE", category: "EQUITY", trend: "BULLISH" } },
    { id: "preset_oversold", name: "Oversold Reversal (RSI < 35)", filters: { exchange: "ALL", category: "EQUITY", rsiMax: 35 } },
    { id: "preset_sme_etf", name: "SME & ETFs Universe", filters: { exchange: "ALL", category: "SME" } },
  ],
  syncJobs: [],
  riskConfig: {
    maxDailyLossInr: Number(process.env.MAX_DAILY_LOSS_INR || 5000),
    maxTradesPerDay: Number(process.env.MAX_TRADES_PER_DAY || 3),
    minRR: Number(process.env.MIN_RISK_REWARD || 1.5),
    killSwitch: false,
    autoExecute: false, // Viralytics manual-confirmation rule: never auto-place live orders without user click
  },
};

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!(k in process.env)) process.env[k] = v;
  }
}

function getCreds(req) {
  return {
    clientId: (process.env.DHAN_CLIENT_ID || req.headers["x-dhan-client-id"] || "").trim(),
    accessToken: (process.env.DHAN_ACCESS_TOKEN || req.headers["x-dhan-token"] || "").trim(),
    geminiKey: (process.env.GEMINI_API_KEY || req.headers["x-gemini-key"] || "").trim(),
    hasServerSecrets: Boolean(process.env.DHAN_ACCESS_TOKEN && process.env.DHAN_CLIENT_ID),
  };
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(payload);
}

async function readBody(req) {
  const chunks = [];
  for await (const ch of req) chunks.push(ch);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {}; }
}

function findInstrument(symbolOrId) {
  const q = String(symbolOrId || "NIFTY").trim().toUpperCase();
  return (
    dhan.instruments.find((i) => i.symbol.toUpperCase() === q) ||
    dhan.instruments.find((i) => i.security_id === q) ||
    dhan.instruments[0]
  );
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

function serveStatic(reqPath, res) {
  let cleanPath = reqPath === "/" ? "/public/index.html" : reqPath;
  if (!cleanPath.startsWith("/lib/")) cleanPath = `/public${cleanPath === "/public/index.html" ? "/index.html" : reqPath}`;
  const fullPath = path.normalize(path.join(__dirname, cleanPath));
  if (!fullPath.startsWith(__dirname) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404);
    res.end("Not Found");
    return;
  }
  const ext = path.extname(fullPath);
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(fullPath).pipe(res);
}

export function createAppServer() {
  return http.createServer(async (req, res) => {
    // Allow embedding inside parent BTST dashboard
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-dhan-client-id, x-dhan-token, x-gemini-key");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const pathname = urlObj.pathname;
    const creds = getCreds(req);

    try {
      // --- Health & Status (Unified Score — fixes 25% vs 75/100 contradiction) ---
      if (pathname === "/api/status" || pathname === "/api/health") {
        const dhanConnected = Boolean(creds.clientId && creds.accessToken);
        const healthScore = dhanConnected ? 92 : 45;
        return sendJson(res, 200, {
          ok: true,
          app: "BTST AI Terminal PRO",
          version: "2.0.0",
          dhanConnected,
          dhanSourceMode: dhanConnected ? "LIVE_DHAN" : "SIMULATED_DEMO",
          geminiConfigured: Boolean(creds.geminiKey),
          serverSecretsActive: creds.hasServerSecrets,
          scripMasterLoaded: dhan.scripMasterLoaded,
          lastScripSyncAt: dhan.lastScripSyncAt,
          instrumentCount: dhan.instruments.length,
          marketOpenIST: isISTMarketHours(),
          healthScore,
          healthLabel: dhanConnected ? "LIVE_HEALTHY" : "DEMO_SANDBOX",
          strategiesCount: STRATEGY_CATALOG.length,
          timestamp: new Date().toISOString(),
        });
      }

      // --- Sync Official Dhan Scrip Master CSV ---
      if (pathname === "/api/scripmaster/sync" && req.method === "POST") {
        const result = await dhan.syncScripMaster();
        state.syncJobs.unshift({
          id: `job_${Date.now()}`,
          jobType: "SCRIP_MASTER",
          status: "COMPLETED",
          totalItems: result.count,
          processedItems: result.count,
          failedItems: 0,
          completedAt: result.syncedAt,
        });
        return sendJson(res, 200, result);
      }

      // --- Market Overview (Indices, Global US ETFs clearly labeled, Breadth) ---
      if (pathname === "/api/market-overview") {
        const indices = dhan.instruments.filter((i) => i.category === "INDEX");
        const usList = dhan.instruments.filter((i) => i.category === "US_STOCK");
        const sampleEq = dhan.instruments.filter((i) => i.category === "EQUITY").slice(0, 24);
        const quotes = await dhan.getQuotes([...indices, ...usList, ...sampleEq], creds);

        let advances = 0;
        let declines = 0;
        const movers = [];
        for (const eq of sampleEq) {
          const q = quotes[`${eq.segment}:${eq.security_id}`];
          if (q) {
            if (q.changePct >= 0) advances++;
            else declines++;
            movers.push({ symbol: eq.symbol, name: eq.display_name, sector: eq.sector, ltp: q.ltp, changePct: q.changePct, isSimulated: q.isSimulated });
          }
        }
        movers.sort((a, b) => b.changePct - a.changePct);

        return sendJson(res, 200, {
          isSimulated: !Boolean(creds.clientId && creds.accessToken),
          marketOpenIST: isISTMarketHours(),
          indices: indices.map((idx) => ({
            ...idx,
            ...(quotes[`${idx.segment}:${idx.security_id}`] || {}),
          })),
          globalStocks: usList.map((u) => ({
            ...u,
            ...(quotes[`${u.segment}:${u.security_id}`] || {}),
          })),
          breadth: { advances, declines, total: sampleEq.length },
          topGainers: movers.slice(0, 5),
          topLosers: movers.slice(-5).reverse(),
        });
      }

      // --- All-India & Global Advanced Stock Screener ---
      if (pathname === "/api/screener") {
        const qStr = (urlObj.searchParams.get("q") || "").trim().toUpperCase();
        const exchange = (urlObj.searchParams.get("exchange") || "ALL").toUpperCase();
        const category = (urlObj.searchParams.get("category") || "ALL").toUpperCase();
        const capTier = (urlObj.searchParams.get("cap") || "ALL").toUpperCase();
        const sector = (urlObj.searchParams.get("sector") || "ALL").toUpperCase();
        const trendFilter = (urlObj.searchParams.get("trend") || "ALL").toUpperCase();
        const rsiFilter = (urlObj.searchParams.get("rsi") || "ALL").toUpperCase();
        const priceMin = Number(urlObj.searchParams.get("priceMin") || 0);
        const priceMax = Number(urlObj.searchParams.get("priceMax") || 0);
        const fnoOnly = urlObj.searchParams.get("fno") === "1";
        const page = Math.max(1, Number(urlObj.searchParams.get("page") || 1));
        const limit = Math.min(100, Math.max(10, Number(urlObj.searchParams.get("limit") || 40)));

        // Strictly exclude INDEX instruments from the Stock Screener (per specification)
        let filtered = dhan.instruments.filter((inst) => inst.category !== "INDEX");
        if (qStr) {
          filtered = filtered.filter((i) => i.symbol.toUpperCase().includes(qStr) || i.display_name.toUpperCase().includes(qStr));
        }
        if (exchange !== "ALL") filtered = filtered.filter((i) => i.exchange.toUpperCase() === exchange);
        if (category !== "ALL") filtered = filtered.filter((i) => i.category.toUpperCase() === category);
        if (capTier !== "ALL") filtered = filtered.filter((i) => (i.cap_tier || "").toUpperCase() === capTier);
        if (sector !== "ALL") filtered = filtered.filter((i) => (i.sector || "").toUpperCase() === sector);
        if (fnoOnly) filtered = filtered.filter((i) => i.is_fno);

        const totalMatchedPreQuote = filtered.length;
        const pageSlice = filtered.slice((page - 1) * limit, page * limit);
        const quotes = await dhan.getQuotes(pageSlice, creds);

        const enriched = [];
        for (const inst of pageSlice) {
          const q = quotes[`${inst.segment}:${inst.security_id}`];
          const candlePack = await dhan.getCandles(inst, "1D", 120, creds);
          const snap = computeIndicatorSnapshot(candlePack.candles, "1D");
          const ltp = q?.ltp ?? snap?.lastPrice ?? inst.refPrice ?? 0;

          if (priceMin > 0 && ltp < priceMin) continue;
          if (priceMax > 0 && ltp > priceMax) continue;
          if (trendFilter !== "ALL" && snap?.trend !== trendFilter) continue;
          if (rsiFilter === "OVERSOLD" && !(snap?.rsi14 !== null && snap.rsi14 < 30)) continue;
          if (rsiFilter === "BULLISH" && !(snap?.rsi14 !== null && snap.rsi14 >= 50 && snap.rsi14 <= 70)) continue;
          if (rsiFilter === "OVERBOUGHT" && !(snap?.rsi14 !== null && snap.rsi14 > 70)) continue;

          enriched.push({
            ...inst,
            ltp,
            prevClose: q?.prevClose ?? snap?.prevClose ?? ltp,
            changePct: q?.changePct ?? Number((snap?.changePct || 0).toFixed(2)),
            volume: q?.volume ?? candlePack.candles[candlePack.candles.length - 1]?.volume ?? 0,
            isSimulated: q?.isSimulated ?? candlePack.isSimulated,
            rsi14: snap?.rsi14 !== null ? Number(snap.rsi14.toFixed(1)) : null,
            macdHist: snap?.macdHist !== null ? Number(snap.macdHist.toFixed(2)) : null,
            ema20: snap?.ema20 !== null ? Number(snap.ema20.toFixed(2)) : null,
            ema50: snap?.ema50 !== null ? Number(snap.ema50.toFixed(2)) : null,
            supertrend: snap?.supertrendDir || null,
            rvol: snap?.rvol !== null ? Number(snap.rvol.toFixed(2)) : null,
            score: snap?.score ?? 50,
            trend: snap?.trend ?? "SIDEWAYS",
          });
        }

        const sectors = Array.from(new Set(dhan.instruments.filter((i) => i.category !== "INDEX" && i.sector).map((i) => i.sector))).sort();
        return sendJson(res, 200, {
          totalMatched: totalMatchedPreQuote,
          page,
          limit,
          sectors,
          rows: enriched,
          savedScreeners: state.savedScreeners,
        });
      }

      // --- Candles + Full 25+ Indicator Snapshot + Viralytics Strategy Overlay ---
      if (pathname === "/api/candles") {
        const body = req.method === "POST" ? await readBody(req) : {};
        const symbol = body.symbol || urlObj.searchParams.get("symbol") || "NIFTY";
        const timeframe = body.timeframe || urlObj.searchParams.get("timeframe") || "15m";
        const days = Number(body.days || urlObj.searchParams.get("days") || (timeframe === "1D" ? 220 : 25));
        const activeStrategies = body.strategies || (urlObj.searchParams.get("strategies") || "vir_swingking_sniper,vir_traffic_light,btst_closing_surge").split(",").filter(Boolean);

        const inst = findInstrument(symbol);
        const pack = await dhan.getCandles(inst, timeframe, days, creds);
        const snapshot = computeIndicatorSnapshot(pack.candles, timeframe);
        const signals = evaluateAllStrategies(pack.candles, activeStrategies, timeframe);
        const volumeProfile = calcVolumeProfile(pack.candles, 18, 0.7);

        return sendJson(res, 200, {
          instrument: inst,
          timeframe,
          isSimulated: pack.isSimulated,
          source: pack.source,
          liveError: pack.liveError || null,
          candles: pack.candles,
          snapshot,
          signals,
          volumeProfile,
        });
      }

      // --- Batched Quotes ---
      if (pathname === "/api/quotes" && req.method === "POST") {
        const body = await readBody(req);
        const syms = Array.isArray(body.symbols) ? body.symbols : state.watchlists;
        const insts = syms.map(findInstrument);
        const quotes = await dhan.getQuotes(insts, creds);
        return sendJson(res, 200, {
          quotes: insts.map((inst) => ({ ...inst, ...(quotes[`${inst.segment}:${inst.security_id}`] || {}) })),
        });
      }

      // --- Option Chain (Live Dhan / Future Expiry + Dynamic Option SL/TP) ---
      if (pathname === "/api/optionchain") {
        const symbol = (urlObj.searchParams.get("symbol") || "NIFTY").toUpperCase();
        const oc = await dhan.getOptionChain(symbol, creds);
        return sendJson(res, 200, oc);
      }

      // --- Commodities & MCX Pro Desk ---
      if (pathname === "/api/commodities") {
        const mcx = dhan.instruments.filter((i) => i.segment === "MCX_COMM");
        const quotes = await dhan.getQuotes(mcx, creds);
        const selectedSym = (urlObj.searchParams.get("symbol") || "GOLD").toUpperCase();
        const selectedInst = mcx.find((m) => m.symbol === selectedSym) || mcx[0];

        const tfs = ["1m", "5m", "15m", "25m", "60m", "1D"];
        const mtfMatrix = [];
        for (const tf of tfs) {
          const pack = await dhan.getCandles(selectedInst, tf, tf === "1D" ? 180 : 12, creds);
          const snap = computeIndicatorSnapshot(pack.candles, tf);
          mtfMatrix.push({
            timeframe: tf,
            lastPrice: snap?.lastPrice || null,
            rsi14: snap?.rsi14 !== null ? Number(snap.rsi14.toFixed(2)) : null,
            supertrend: snap?.supertrendDir || null,
            ema20: snap?.ema20 ? Number(snap.ema20.toFixed(2)) : null,
            vwap: snap?.vwap ? Number(snap.vwap.toFixed(2)) : null,
            trend: snap?.trend || "SIDEWAYS",
          });
        }

        const goldQuote = quotes["MCX_COMM:445001"]?.ltp || 124366;
        const silverQuote = quotes["MCX_COMM:445002"]?.ltp || 151800;
        const gsr = Number((goldQuote / (silverQuote / 100)).toFixed(2));
        const parity = await dhan.getImportParityRates(goldQuote, silverQuote);

        const selCandles = await dhan.getCandles(selectedInst, "15m", 20, creds);
        const volumeProfile = calcVolumeProfile(selCandles.candles, 16, 0.7);

        return sendJson(res, 200, {
          contracts: mcx.map((m) => ({ ...m, ...(quotes[`${m.segment}:${m.security_id}`] || {}) })),
          selected: selectedInst,
          mtfMatrix,
          volumeProfile,
          goldSilverRatio: { current: gsr, historicalMean: 75.0, bias: gsr > 80 ? "SILVER_UNDERVALUED" : gsr < 68 ? "GOLD_UNDERVALUED" : "FAIR_RANGE" },
          importParity: parity,
        });
      }

      // --- Strategy Catalog & Multi-Symbol Scanner ---
      if (pathname === "/api/strategies") {
        return sendJson(res, 200, { strategies: STRATEGY_CATALOG });
      }

      if (pathname === "/api/strategies/scan" && req.method === "POST") {
        const body = await readBody(req);
        const strategyIds = Array.isArray(body.strategies) && body.strategies.length
          ? body.strategies
          : STRATEGY_CATALOG.map((s) => s.id);
        const timeframe = body.timeframe || "1D";
        const limit = Math.min(45, Number(body.limit || 25));
        const universe = dhan.instruments.filter((i) => i.category !== "INDEX").slice(0, limit);

        const signals = [];
        for (const inst of universe) {
          const pack = await dhan.getCandles(inst, timeframe, timeframe === "1D" ? 120 : 15, creds);
          const found = evaluateAllStrategies(pack.candles, strategyIds, timeframe);
          for (const f of found) {
            signals.push({
              ...f,
              symbol: inst.symbol,
              display_name: inst.display_name,
              exchange: inst.exchange,
              category: inst.category,
              lotSize: inst.lot_size,
              isSimulated: pack.isSimulated,
            });
          }
        }
        signals.sort((a, b) => b.confidence - a.confidence);
        return sendJson(res, 200, { count: signals.length, timeframe, signals });
      }

      // --- Backtest Lab ---
      if (pathname === "/api/backtest" && req.method === "POST") {
        const body = await readBody(req);
        const inst = findInstrument(body.symbol || "GOLD");
        const timeframe = body.timeframe || "15m";
        const strategyId = body.strategyId || "vir_swingking_sniper";
        const initialCapital = Number(body.initialCapital || 500000);
        const riskPct = Number(body.riskPct || 1.0);
        const days = Number(body.days || (timeframe === "1D" ? 365 : 45));

        const pack = await dhan.getCandles(inst, timeframe, days, creds);
        const result = runBacktest({
          candles: pack.candles,
          strategyId,
          timeframe,
          initialCapital,
          riskPct,
          lotSize: inst.lot_size || 1,
          segment: inst.segment,
          brokeragePerOrder: Number(body.brokeragePerOrder || 20),
        });
        return sendJson(res, 200, {
          instrument: inst,
          strategyId,
          timeframe,
          isSimulated: pack.isSimulated,
          candleCount: pack.candles.length,
          ...result,
        });
      }

      // --- Grounded AI Stock Analyst ---
      if (pathname === "/api/ai/analyze" && req.method === "POST") {
        const body = await readBody(req);
        const inst = findInstrument(body.symbol || "RELIANCE");
        const timeframe = body.timeframe || "1D";
        const quotes = await dhan.getQuotes([inst], creds);
        const quote = quotes[`${inst.segment}:${inst.security_id}`];
        const pack = await dhan.getCandles(inst, timeframe, timeframe === "1D" ? 180 : 20, creds);
        const snapshot = computeIndicatorSnapshot(pack.candles, timeframe);
        const activeSignals = evaluateAllStrategies(pack.candles, STRATEGY_CATALOG.map((s) => s.id), timeframe);

        const report = await runGroundedStockAnalysis({
          instrument: inst,
          quote,
          snapshot,
          activeSignals,
          geminiApiKey: creds.geminiKey || body.geminiApiKey,
          useSearchGrounding: Boolean(body.useSearchGrounding),
          userQuestion: body.question || null,
        });
        return sendJson(res, 200, report);
      }

      // --- Fixed Broker Account Endpoints (GET /v2/fundlimit & GET /v2/holdings) ---
      if (pathname === "/api/funds") {
        const data = await dhan.getFunds(creds);
        return sendJson(res, 200, data);
      }
      if (pathname === "/api/holdings") {
        const data = await dhan.getHoldings(creds);
        return sendJson(res, 200, data);
      }
      if (pathname === "/api/positions") {
        const data = await dhan.getPositions(creds);
        return sendJson(res, 200, data);
      }
      if (pathname === "/api/orders") {
        const data = await dhan.getOrders(creds);
        return sendJson(res, 200, data);
      }

      // --- Viralytics Paper Positions, Signal Audit Trail & Risk Enforcement ---
      if (pathname === "/api/paper/orders" && req.method === "GET") {
        const symbols = state.paperOrders.filter((o) => o.status === "ACTIVE").map((o) => o.symbol);
        const quotes = symbols.length ? await dhan.getQuotes(symbols.map(findInstrument), creds) : {};
        const enriched = state.paperOrders.map((o) => {
          if (o.status !== "ACTIVE") return o;
          const inst = findInstrument(o.symbol);
          const ltp = quotes[`${inst.segment}:${inst.security_id}`]?.ltp || o.entryPrice;
          const pnl = (o.side === "BUY" ? ltp - o.entryPrice : o.entryPrice - ltp) * o.qty;
          return { ...o, currentLtp: ltp, unrealizedPnl: Number(pnl.toFixed(2)) };
        });
        return sendJson(res, 200, {
          paperCapital: state.paperCapital,
          orders: enriched,
          signalLog: state.signalLog.slice(0, 60),
        });
      }

      if (pathname === "/api/paper/orders" && req.method === "POST") {
        if (state.riskConfig.killSwitch) {
          return sendJson(res, 403, { error: "Kill Switch is ACTIVE — trading blocked by Risk Engine" });
        }
        const todayOrders = state.paperOrders.filter((o) => o.createdAt.slice(0, 10) === new Date().toISOString().slice(0, 10));
        if (todayOrders.length >= state.riskConfig.maxTradesPerDay) {
          return sendJson(res, 403, { error: `Daily trade limit (${state.riskConfig.maxTradesPerDay}) reached` });
        }
        const body = await readBody(req);
        const inst = findInstrument(body.symbol);
        const side = (body.side || "BUY").toUpperCase();
        const entryPrice = Number(body.entryPrice);
        const stopLoss = Number(body.stopLoss);
        const targetPrice = Number(body.targetPrice);
        const qty = Math.max(1, Number(body.qty || inst.lot_size || 1));

        // Safety validation: stopLoss must be on proper side of entry
        if (side === "BUY" && stopLoss >= entryPrice) {
          return sendJson(res, 400, { error: "Invalid BUY order: Stop-Loss must be lower than Entry Price" });
        }
        if (side === "SELL" && stopLoss <= entryPrice) {
          return sendJson(res, 400, { error: "Invalid SELL order: Stop-Loss must be higher than Entry Price" });
        }

        const order = {
          id: `ORD-${Date.now()}`,
          symbol: inst.symbol,
          side,
          qty,
          entryPrice,
          stopLoss,
          targetPrice,
          strategyId: body.strategyId || "MANUAL",
          status: "ACTIVE",
          createdAt: new Date().toISOString(),
        };
        state.paperOrders.unshift(order);
        state.signalLog.unshift({ ...order, actionTaken: "EXECUTED", timestamp: order.createdAt });
        return sendJson(res, 200, { ok: true, order });
      }

      if (pathname === "/api/paper/exit" && req.method === "POST") {
        const body = await readBody(req);
        const order = state.paperOrders.find((o) => o.id === body.id && o.status === "ACTIVE");
        if (!order) return sendJson(res, 404, { error: "Active order not found" });
        const inst = findInstrument(order.symbol);
        const quotes = await dhan.getQuotes([inst], creds);
        const exitPrice = Number(body.exitPrice || quotes[`${inst.segment}:${inst.security_id}`]?.ltp || order.entryPrice);
        const realizedPnl = Number(((order.side === "BUY" ? exitPrice - order.entryPrice : order.entryPrice - exitPrice) * order.qty).toFixed(2));
        order.status = "COMPLETED";
        order.exitPrice = exitPrice;
        order.realizedPnl = realizedPnl;
        order.exitedAt = new Date().toISOString();
        state.paperCapital = Number((state.paperCapital + realizedPnl).toFixed(2));
        state.signalLog.unshift({ ...order, actionTaken: "EXITED", timestamp: order.exitedAt });
        return sendJson(res, 200, { ok: true, order, paperCapital: state.paperCapital });
      }

      if (pathname === "/api/paper/reset" && req.method === "POST") {
        state.paperCapital = 1000000;
        state.paperOrders = [];
        state.signalLog = [];
        return sendJson(res, 200, { ok: true, paperCapital: state.paperCapital });
      }

      // --- Position Size Calculator Endpoint ---
      if (pathname === "/api/calc/position-size") {
        const resCalc = calcPositionSize({
          capital: urlObj.searchParams.get("capital") || 100000,
          riskPct: urlObj.searchParams.get("riskPct") || 2,
          entryPrice: urlObj.searchParams.get("entry") || 150,
          stopLoss: urlObj.searchParams.get("sl") || 120,
          lotSize: urlObj.searchParams.get("lotSize") || 75,
        });
        return sendJson(res, 200, resCalc);
      }

      // --- Watchlist, Backfill & Risk Guardrails ---
      if (pathname === "/api/watchlists") {
        if (req.method === "POST") {
          const body = await readBody(req);
          const sym = String(body.symbol || "").trim().toUpperCase();
          if (sym && !state.watchlists.includes(sym)) state.watchlists.push(sym);
        } else if (req.method === "DELETE") {
          const sym = (urlObj.searchParams.get("symbol") || "").toUpperCase();
          state.watchlists = state.watchlists.filter((s) => s !== sym);
        }
        return sendJson(res, 200, { watchlists: state.watchlists });
      }

      if (pathname === "/api/backfill" && req.method === "POST") {
        const body = await readBody(req);
        const sym = (body.symbol || "NIFTY").toUpperCase();
        const tf = body.timeframe || "1D";
        const days = Number(body.days || (tf === "1D" ? 365 : 60));
        const inst = findInstrument(sym);
        const pack = await dhan.getCandles(inst, tf, days, creds);
        const job = {
          id: `sync_${Date.now()}`,
          jobType: tf === "1D" ? "DAILY_BACKFILL" : "INTRADAY_BACKFILL",
          symbol: inst.symbol,
          timeframe: tf,
          status: "COMPLETED",
          totalItems: pack.candles.length,
          processedItems: pack.candles.length,
          failedItems: 0,
          source: pack.source,
          completedAt: new Date().toISOString(),
        };
        state.syncJobs.unshift(job);
        return sendJson(res, 200, { ok: true, job });
      }

      if (pathname === "/api/sync-jobs") {
        return sendJson(res, 200, { jobs: state.syncJobs.slice(0, 25) });
      }

      if (pathname === "/api/risk") {
        if (req.method === "POST") {
          const body = await readBody(req);
          Object.assign(state.riskConfig, body);
        }
        return sendJson(res, 200, state.riskConfig);
      }

      // --- Static Files ---
      return serveStatic(pathname, res);
    } catch (err) {
      return sendJson(res, err.status || 500, { error: err.message || "Internal Server Error" });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createAppServer();
  server.listen(PORT, HOST, () => {
    console.log(`BTST AI Terminal PRO running at http://${HOST}:${PORT} (embed: http://${HOST}:${PORT}/?embed=1)`);
  });
}
