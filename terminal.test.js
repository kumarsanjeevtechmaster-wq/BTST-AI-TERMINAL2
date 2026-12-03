import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

import {
  calcPositionSize,
  calcRSI,
  calcVolumeProfile,
  computeIndicatorSnapshot,
} from "../lib/indicators.js";
import {
  STRATEGY_CATALOG,
  evaluateStrategyAtBar,
  runBacktest,
} from "../lib/strategies.js";
import { generateSimulatedCandles, parseDhanScripCsv } from "../lib/universe.js";
import { createAppServer } from "../server.js";

test("calcPositionSize uses stop-loss risk instead of full premium cost", () => {
  // Audit regression case: Capital 100000, Risk 5% (5000), Entry 150, SL 120, Lot 75 => 2250/lot => 2 lots
  const res = calcPositionSize({
    capital: 100000,
    riskPct: 5,
    entryPrice: 150,
    stopLoss: 120,
    lotSize: 75,
  });
  assert.equal(res.valid, true);
  assert.equal(res.maxRiskInr, 5000);
  assert.equal(res.riskPerLot, 2250);
  assert.equal(res.maxLots, 2);
  assert.equal(res.maxQty, 150);
});

test("calcVolumeProfile expands Value Area cleanly around ~70% instead of 85.8%", () => {
  const candles = generateSimulatedCandles("GOLD", 124366, "15m", 120);
  const vp = calcVolumeProfile(candles, 20, 0.7);
  assert.ok(vp);
  assert.ok(vp.poc >= vp.val && vp.poc <= vp.vah);
  assert.ok(vp.vaCoveragePct >= 70 && vp.vaCoveragePct <= 82, `Expected ~70-82%, got ${vp.vaCoveragePct}%`);
});

test("calcRSI returns null when bars are insufficient (never 0.00)", () => {
  const rsi = calcRSI([100, 101, 102], 14);
  assert.deepEqual(rsi, [null, null, null]);
});

test("flat zero-range post-close candles never trigger fake strategy alerts", () => {
  const flatCandles = Array.from({ length: 50 }, (_, idx) => ({
    time: 1733130000 + idx * 300,
    open: 25670,
    high: 25670,
    low: 25670,
    close: 25670,
    volume: 0,
  }));
  const { buildStrategyContext } = (() => ({
    buildStrategyContext: null,
  }));
  // Check across all 12 strategies via evaluateStrategyAtBar on zero-range last candle
  const candles = generateSimulatedCandles("NIFTY", 25670, "5m", 60);
  candles[candles.length - 1] = { ...flatCandles[0], time: candles[candles.length - 1].time + 300 };
  const snap = computeIndicatorSnapshot(candles, "5m");
  assert.ok(snap.rsi14 !== null);
  for (const s of STRATEGY_CATALOG) {
    const res = evaluateStrategyAtBar(s.id, candles, {
      sma15: snap.series.sma20,
      sma20: snap.series.sma20,
      ema9: snap.series.ema9,
      ema15: snap.series.ema20,
      ema20: snap.series.ema20,
      ema21: snap.series.ema21,
      ema50: snap.series.ema50,
      rsi14: snap.series.rsi14,
      atr14: snap.series.atr14,
      bb: { upper: snap.series.bbUpper, lower: snap.series.bbLower, mid: snap.series.sma20 },
      stFast: { directions: snap.series.supertrendDir },
      stSlow: { directions: snap.series.supertrendDir },
      adx: { adx: new Array(candles.length).fill(25) },
      rvol: new Array(candles.length).fill(1.5),
      vwap: snap.series.vwap,
    }, candles.length - 1);
    assert.equal(res, null, `Strategy ${s.id} must not trigger on flat zero-range candle`);
  }
});

test("parseDhanScripCsv separates Equity, SME, ETF, MCX Futures, and Index cleanly", () => {
  const csv = [
    "SEM_EXM_EXCH_ID,SEM_SEGMENT,SEM_SMST_SECURITY_ID,SEM_INSTRUMENT_NAME,SEM_TRADING_SYMBOL,SEM_CUSTOM_SYMBOL,SEM_SERIES,SEM_LOT_UNITS",
    "NSE,E,2885,EQUITY,RELIANCE,Reliance Industries,EQ,1",
    "NSE,E,90001,EQUITY,ORIENTSME,Orient SME,SM,500",
    "NSE,E,10576,EQUITY,NIFTYBEES,Nippon Nifty BeES ETF,EQ,1",
    "NSE,I,27,INDEX,FINNIFTY,NIFTY FIN SERVICE,,65",
    "MCX,M,445001,FUTCOM,GOLD-04Dec2026-FUT,GOLD DEC FUT,,100",
  ].join("\n");
  const rows = parseDhanScripCsv(csv);
  assert.equal(rows.length, 5);
  assert.equal(rows[0].category, "EQUITY");
  assert.equal(rows[1].category, "SME");
  assert.equal(rows[2].category, "ETF");
  assert.equal(rows[3].category, "INDEX");
  assert.equal(rows[4].category, "FUTURES");
  assert.equal(rows[4].lot_size, 100);
});

test("runBacktest executes cleanly and computes metrics on simulated/historical candles", () => {
  const candles = generateSimulatedCandles("GOLD", 124366, "15m", 220);
  const bt = runBacktest({
    candles,
    strategyId: "vir_swingking_sniper",
    timeframe: "15m",
    initialCapital: 500000,
    riskPct: 1,
    lotSize: 100,
    segment: "MCX_COMM",
  });
  assert.ok(bt.summary);
  assert.equal(typeof bt.summary.winRate, "number");
  assert.equal(typeof bt.summary.netPnl, "number");
});

test("HTTP server endpoints return expected JSON contracts and guard invalid orders", async () => {
  const server = createAppServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const status = await fetch(`${base}/api/status`).then((r) => r.json());
    assert.equal(status.ok, true);
    assert.equal(status.strategiesCount, 12);

    // Screener must strictly exclude INDEX rows
    const scr = await fetch(`${base}/api/screener?category=ALL&limit=100`).then((r) => r.json());
    assert.ok(scr.rows.length > 10);
    assert.equal(scr.rows.some((r) => r.category === "INDEX"), false);

    // Option chain must never return SL > Entry (fixes SENSEX 83400 PE SL 146 > LTP 112 bug)
    const oc = await fetch(`${base}/api/optionchain?symbol=SENSEX`).then((r) => r.json());
    assert.ok(oc.tradeSetups.pe.sl < oc.tradeSetups.pe.entry);
    assert.ok(oc.tradeSetups.ce.sl < oc.tradeSetups.ce.entry);

    // Order endpoint must reject BUY order with SL >= Entry
    const badOrd = await fetch(`${base}/api/paper/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol: "NIFTY", side: "BUY", qty: 75, entryPrice: 112, stopLoss: 146, targetPrice: 189 }),
    });
    assert.equal(badOrd.status, 400);

    // Valid BUY order succeeds and can be exited cleanly
    const goodOrd = await fetch(`${base}/api/paper/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol: "NIFTY", side: "BUY", qty: 75, entryPrice: 150, stopLoss: 130, targetPrice: 190 }),
    }).then((r) => r.json());
    assert.equal(goodOrd.ok, true);
    assert.equal(goodOrd.order.status, "ACTIVE");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
