/**
 * Viralytics Pro (8 Curated Intraday Strategies) + BTST Overnight (4 Strategies) Engine
 * Universal ESM (runs identically in Node backend, unit tests, and Browser Chart Overlay).
 * Includes market-hours & flat-tick guards to prevent false post-close Doji alerts.
 */

import {
  calcATR,
  calcBollingerBands,
  calcEMA,
  calcRSI,
  calcRVOL,
  calcSessionVWAP,
  calcSMA,
  calcSupertrend,
  calcADX,
} from "./indicators.js";

export const STRATEGY_CATALOG = [
  // --- 8 Viralytics Pro Intraday Strategies ---
  {
    id: "vir_scalping_pulse",
    source: "Viralytics Pro",
    name: "Scalping Pulse",
    category: "Intraday Scalp",
    timeframe: "1m",
    rrLabel: "1:1 (Fixed / ATR)",
    windowIST: "09:16–15:10 IST (Exit 15:20)",
    winRateHist: 58.4,
    pastReturnPct: 24.6,
    maxDrawdownPct: -6.2,
    description: "Fast/Slow EMA trend pullback followed by strong breakout confirmation candle.",
  },
  {
    id: "vir_prime_scalper_ema",
    source: "Viralytics Pro",
    name: "Prime Scalper EMA",
    category: "Momentum Scalp",
    timeframe: "1m",
    rrLabel: "1:1.2 (1.0x ATR SL / 1.2x ATR TP)",
    windowIST: "09:20–15:25 IST (Exit 15:26)",
    winRateHist: 56.8,
    pastReturnPct: 29.1,
    maxDrawdownPct: -7.1,
    description: "3-candle EMA slope normalized by ATR with price alignment and confirmation.",
  },
  {
    id: "vir_inside_candle",
    source: "Viralytics Pro",
    name: "Inside Candle",
    category: "Price Action",
    timeframe: "5m",
    rrLabel: "1:2.0 (Mother Candle Range)",
    windowIST: "09:30–15:20 IST",
    winRateHist: 51.2,
    pastReturnPct: 33.4,
    maxDrawdownPct: -8.0,
    description: "Mother + baby candle compression breakout with 35% proximity filter.",
  },
  {
    id: "vir_mean_reversion_bb",
    source: "Viralytics Pro",
    name: "Mean Reversion Bollinger",
    category: "Mean Reversion",
    timeframe: "5m",
    rrLabel: "1:1.5 (Snap-back to SMA 20)",
    windowIST: "09:25–15:15 IST",
    winRateHist: 54.7,
    pastReturnPct: 21.8,
    maxDrawdownPct: -6.8,
    description: "Fades over-extended Bollinger Band extremes back toward the 20-period mean.",
  },
  {
    id: "vir_ema_cross",
    source: "Viralytics Pro",
    name: "EMA Cross (9/21)",
    category: "Trend Crossover",
    timeframe: "5m",
    rrLabel: "1:1.2",
    windowIST: "09:15–15:10 IST (Exit 15:20)",
    winRateHist: 47.5,
    pastReturnPct: 19.3,
    maxDrawdownPct: -7.5,
    description: "EMA 9 / EMA 21 crossover evaluated over rolling 50-candle trend structure.",
  },
  {
    id: "vir_swingking_sniper",
    source: "Viralytics Pro",
    name: "SwingKing Sniper",
    category: "Intraday Swing",
    timeframe: "15m",
    rrLabel: "1:2.2",
    windowIST: "09:30–15:15 IST",
    winRateHist: 67.0,
    pastReturnPct: 41.2,
    maxDrawdownPct: -5.4,
    description: "High-conviction ADX > 22 trend + EMA20 pullback sniper setup.",
  },
  {
    id: "vir_traffic_light",
    source: "Viralytics Pro",
    name: "Traffic Light (OCO)",
    category: "Reversal Breakout",
    timeframe: "5m",
    rrLabel: "1:1.2 (+0.01% SL Buffer)",
    windowIST: "09:20–15:15 IST",
    winRateHist: 55.9,
    pastReturnPct: 26.4,
    maxDrawdownPct: -6.9,
    description: "SMA 15 + EMA 15 bias paired with two-candle green/red reversal breakout.",
  },
  {
    id: "vir_booming_bulls_st",
    source: "Viralytics Pro",
    name: "Booming Bulls Supertrend",
    category: "Trend Following",
    timeframe: "5m",
    rrLabel: "1:1.5 (5% SL / 7.5% TP on Option)",
    windowIST: "09:30–15:00 IST (Exit 15:15)",
    winRateHist: 59.3,
    pastReturnPct: 35.7,
    maxDrawdownPct: -7.2,
    description: "SMA 20 + Dual Supertrend (Fast 7,2 + Slow 10,3) alignment.",
  },
  // --- 4 BTST Overnight Strategies ---
  {
    id: "btst_closing_surge",
    source: "BTST Engine",
    name: "BTST 3:15 Closing Surge",
    category: "BTST Overnight",
    timeframe: "1D",
    rrLabel: "1:1.8 (1.2x ATR SL / 2.2x ATR TP)",
    windowIST: "14:45–15:25 IST",
    winRateHist: 61.5,
    pastReturnPct: 38.0,
    maxDrawdownPct: -6.5,
    description: "Strong upper-third daily close above EMA 20 with RVOL >= 1.3x for overnight continuation.",
  },
  {
    id: "btst_vwap_accumulation",
    source: "BTST Engine",
    name: "VWAP Institutional Accumulation",
    category: "BTST / Swing",
    timeframe: "15m",
    rrLabel: "1:2.0",
    windowIST: "13:30–15:20 IST",
    winRateHist: 57.4,
    pastReturnPct: 28.9,
    maxDrawdownPct: -5.9,
    description: "Price holding above session VWAP & EMA 50 with rising RVOL and RSI 55–70.",
  },
  {
    id: "btst_nr7_expansion",
    source: "BTST Engine",
    name: "NR7 Compression Breakout",
    category: "Breakout",
    timeframe: "1D",
    rrLabel: "1:2.0",
    windowIST: "End-of-Day / Opening Breakout",
    winRateHist: 54.0,
    pastReturnPct: 31.2,
    maxDrawdownPct: -7.8,
    description: "Narrowest 7-day range expansion breakout in direction of EMA 50 trend.",
  },
  {
    id: "btst_gap_continuation",
    source: "BTST Engine",
    name: "Pullback Trend Continuation",
    category: "Swing",
    timeframe: "1D",
    rrLabel: "1:2.0",
    windowIST: "14:30–15:25 IST",
    winRateHist: 56.2,
    pastReturnPct: 27.5,
    maxDrawdownPct: -6.4,
    description: "Uptrend (EMA 20 > EMA 50) pullback toward EMA 20 with bullish candle close.",
  },
];

export function isISTMarketHours(date = new Date()) {
  const ist = new Date(date.getTime() + 19800000);
  const day = ist.getUTCDay(); // 0=Sun, 6=Sat
  if (day === 0 || day === 6) return false;
  const mins = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  return mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30;
}

/**
 * Evaluates a single candle index i across a selected strategy.
 * Returns null if no setup triggers (never fabricates setups on flat ticks).
 */
export function evaluateStrategyAtBar(strategyId, candles, ctx, i) {
  if (i < 25 || i >= candles.length) return null;
  const c = candles[i];
  const prev = candles[i - 1];
  const range = c.high - c.low;
  const atr = ctx.atr14[i] || (c.close * 0.008);

  // Guard against zero-range flat post-close candles (prevents fake 95% Doji bug!)
  if (range <= 0 || atr <= 0) return null;

  const entry = c.close;
  const round2 = (x) => Number(x.toFixed(2));
  let direction = null;
  let sl = null;
  let tp = null;
  let confidence = 65;
  let reason = "";
  let invalidation = "";

  switch (strategyId) {
    case "vir_scalping_pulse": {
      const f = ctx.ema9[i], s = ctx.ema21[i];
      if (f === null || s === null) return null;
      const body = Math.abs(c.close - c.open);
      if (f > s && prev.low <= ctx.ema9[i - 1] * 1.001 && c.close > prev.high && body >= range * 0.4) {
        direction = "BUY";
        const risk = Math.max(atr * 0.8, entry * 0.003);
        sl = entry - risk;
        tp = entry + risk;
        confidence = 72;
        reason = "EMA 9 > EMA 21 pullback bounce + breakout above prior candle high";
        invalidation = `Close below ${round2(sl)} or EMA 9 crossing under EMA 21`;
      } else if (f < s && prev.high >= ctx.ema9[i - 1] * 0.999 && c.close < prev.low && body >= range * 0.4) {
        direction = "SELL";
        const risk = Math.max(atr * 0.8, entry * 0.003);
        sl = entry + risk;
        tp = entry - risk;
        confidence = 72;
        reason = "EMA 9 < EMA 21 rejection + breakdown below prior candle low";
        invalidation = `Close above ${round2(sl)} or EMA 9 crossing above EMA 21`;
      }
      break;
    }

    case "vir_prime_scalper_ema": {
      const e20 = ctx.ema20[i], e20Prev3 = ctx.ema20[i - 3];
      if (e20 === null || e20Prev3 === null) return null;
      const slopeNorm = (e20 - e20Prev3) / atr;
      if (slopeNorm > 0.25 && c.close > e20 && c.close > c.open && c.close > prev.high) {
        direction = "BUY";
        sl = entry - 1.0 * atr;
        tp = entry + 1.2 * atr;
        confidence = 74;
        reason = `Normalized EMA20 slope +${slopeNorm.toFixed(2)} ATR with breakout confirmation`;
        invalidation = `Loss of 1.0x ATR (${round2(sl)}) or flat EMA slope`;
      } else if (slopeNorm < -0.25 && c.close < e20 && c.close < c.open && c.close < prev.low) {
        direction = "SELL";
        sl = entry + 1.0 * atr;
        tp = entry - 1.2 * atr;
        confidence = 74;
        reason = `Normalized EMA20 slope ${slopeNorm.toFixed(2)} ATR downward breakdown`;
        invalidation = `Reclaim above 1.0x ATR (${round2(sl)})`;
      }
      break;
    }

    case "vir_inside_candle": {
      const mother = candles[i - 2];
      const baby = candles[i - 1];
      const isInside = baby.high <= mother.high && baby.low >= mother.low;
      const motherRng = mother.high - mother.low;
      if (!isInside || motherRng <= 0) return null;
      if (c.close > mother.high && (c.close - mother.high) <= motherRng * 0.35) {
        direction = "BUY";
        sl = mother.low;
        tp = entry + 2 * (entry - sl);
        confidence = 76;
        reason = "Inside candle upside breakout within 35% mother-range proximity";
        invalidation = `Break below mother candle low (${round2(sl)})`;
      } else if (c.close < mother.low && (mother.low - c.close) <= motherRng * 0.35) {
        direction = "SELL";
        sl = mother.high;
        tp = entry - 2 * (sl - entry);
        confidence = 76;
        reason = "Inside candle downside breakdown within 35% mother-range proximity";
        invalidation = `Break above mother candle high (${round2(sl)})`;
      }
      break;
    }

    case "vir_mean_reversion_bb": {
      const u = ctx.bb.upper[i], l = ctx.bb.lower[i], m = ctx.bb.mid[i];
      const rsi = ctx.rsi14[i];
      if (u === null || l === null || m === null || rsi === null) return null;
      if (prev.low <= ctx.bb.lower[i - 1] && c.close > l && c.close > c.open && rsi < 42) {
        direction = "BUY";
        const risk = Math.max(entry - Math.min(c.low, prev.low), atr * 0.8);
        sl = entry - risk;
        tp = Math.max(m, entry + 1.5 * risk);
        confidence = 70;
        reason = `Lower Bollinger Band snap-back (RSI ${rsi.toFixed(1)}) targeting SMA 20 mean`;
        invalidation = `Breakdown below recent low ${round2(sl)}`;
      } else if (prev.high >= ctx.bb.upper[i - 1] && c.close < u && c.close < c.open && rsi > 58) {
        direction = "SELL";
        const risk = Math.max(Math.max(c.high, prev.high) - entry, atr * 0.8);
        sl = entry + risk;
        tp = Math.min(m, entry - 1.5 * risk);
        confidence = 70;
        reason = `Upper Bollinger Band rejection (RSI ${rsi.toFixed(1)}) targeting SMA 20 mean`;
        invalidation = `Breakout above recent high ${round2(sl)}`;
      }
      break;
    }

    case "vir_ema_cross": {
      const f = ctx.ema9[i], s = ctx.ema21[i];
      const fp = ctx.ema9[i - 1], sp = ctx.ema21[i - 1];
      if (f === null || s === null || fp === null || sp === null) return null;
      if (fp <= sp && f > s) {
        direction = "BUY";
        const risk = Math.max(atr * 1.1, entry * 0.004);
        sl = entry - risk;
        tp = entry + 1.2 * risk;
        confidence = 68;
        reason = "Fresh EMA 9 bullish crossover above EMA 21";
        invalidation = `EMA 9 crossing back below EMA 21 or close < ${round2(sl)}`;
      } else if (fp >= sp && f < s) {
        direction = "SELL";
        const risk = Math.max(atr * 1.1, entry * 0.004);
        sl = entry + risk;
        tp = entry - 1.2 * risk;
        confidence = 68;
        reason = "Fresh EMA 9 bearish crossunder below EMA 21";
        invalidation = `EMA 9 crossing back above EMA 21 or close > ${round2(sl)}`;
      }
      break;
    }

    case "vir_swingking_sniper": {
      const adx = ctx.adx.adx[i], e20 = ctx.ema20[i], e50 = ctx.ema50[i], rsi = ctx.rsi14[i];
      if (adx === null || e20 === null || e50 === null || rsi === null) return null;
      if (adx > 22 && e20 > e50 && c.low <= e20 * 1.003 && c.close > e20 && c.close > c.open && rsi >= 50) {
        direction = "BUY";
        const risk = Math.max(entry - Math.min(c.low, e20 - 0.5 * atr), atr);
        sl = entry - risk;
        tp = entry + 2.2 * risk;
        confidence = 82;
        reason = `Strong trend (ADX ${adx.toFixed(1)}) + EMA 20 sniper pullback (1:2.2 R:R)`;
        invalidation = `Close below EMA 20 / ${round2(sl)}`;
      } else if (adx > 22 && e20 < e50 && c.high >= e20 * 0.997 && c.close < e20 && c.close < c.open && rsi <= 50) {
        direction = "SELL";
        const risk = Math.max(Math.max(c.high, e20 + 0.5 * atr) - entry, atr);
        sl = entry + risk;
        tp = entry - 2.2 * risk;
        confidence = 82;
        reason = `Bearish trend (ADX ${adx.toFixed(1)}) + EMA 20 rejection (1:2.2 R:R)`;
        invalidation = `Close above EMA 20 / ${round2(sl)}`;
      }
      break;
    }

    case "vir_traffic_light": {
      const s15 = ctx.sma15[i], e15 = ctx.ema15[i];
      if (s15 === null || e15 === null) return null;
      const twoCandleRevUp = prev.close < prev.open && c.close > c.open && c.close > prev.high;
      const twoCandleRevDn = prev.close > prev.open && c.close < c.open && c.close < prev.low;
      if (e15 > s15 && twoCandleRevUp) {
        direction = "BUY";
        const rawSl = Math.min(c.low, prev.low) * (1 - 0.0001); // 0.01% buffer
        const risk = Math.max(entry - rawSl, atr * 0.7);
        sl = entry - risk;
        tp = entry + 1.2 * risk;
        confidence = 73;
        reason = "Traffic Light OCO: EMA15 > SMA15 + Red-to-Green reversal breakout";
        invalidation = `Stop-loss hit at ${round2(sl)}`;
      } else if (e15 < s15 && twoCandleRevDn) {
        direction = "SELL";
        const rawSl = Math.max(c.high, prev.high) * (1 + 0.0001);
        const risk = Math.max(rawSl - entry, atr * 0.7);
        sl = entry + risk;
        tp = entry - 1.2 * risk;
        confidence = 73;
        reason = "Traffic Light OCO: EMA15 < SMA15 + Green-to-Red reversal breakdown";
        invalidation = `Stop-loss hit at ${round2(sl)}`;
      }
      break;
    }

    case "vir_booming_bulls_st": {
      const s20 = ctx.sma20[i];
      const stFast = ctx.stFast.directions[i], stSlow = ctx.stSlow.directions[i];
      const stFastPrev = ctx.stFast.directions[i - 1];
      if (s20 === null || !stFast || !stSlow) return null;
      if (stFast === "UP" && stSlow === "UP" && c.close > s20 && (stFastPrev !== "UP" || c.close > prev.high)) {
        direction = "BUY";
        sl = entry * 0.95;   // 5% SL
        tp = entry * 1.075;  // 7.5% TP (1.5:1 R:R)
        confidence = 78;
        reason = "Dual Supertrend (7,2 & 10,3) UP + Price > SMA 20 confluence";
        invalidation = `Close below SMA 20 (${round2(s20)}) or Fast Supertrend flip`;
      } else if (stFast === "DOWN" && stSlow === "DOWN" && c.close < s20 && (stFastPrev !== "DOWN" || c.close < prev.low)) {
        direction = "SELL";
        sl = entry * 1.05;
        tp = entry * 0.925;
        confidence = 78;
        reason = "Dual Supertrend (7,2 & 10,3) DOWN + Price < SMA 20 confluence";
        invalidation = `Close above SMA 20 (${round2(s20)}) or Fast Supertrend flip`;
      }
      break;
    }

    case "btst_closing_surge": {
      const e20 = ctx.ema20[i], rvol = ctx.rvol[i], rsi = ctx.rsi14[i];
      if (e20 === null || rsi === null) return null;
      const closePos = (c.close - c.low) / range;
      const rvolVal = rvol || 1;
      if (c.close > e20 && closePos >= 0.7 && c.close > prev.high && rvolVal >= 1.2 && rsi >= 54 && rsi <= 76) {
        direction = "BUY";
        sl = entry - 1.2 * atr;
        tp = entry + 2.16 * atr; // 1.8:1
        confidence = Math.min(90, Math.round(70 + rvolVal * 6));
        reason = `BTST Closing Surge: Top-${Math.round((1 - closePos) * 100)}% close above EMA20, RVOL ${rvolVal.toFixed(2)}x`;
        invalidation = `Gap-down below ${round2(sl)} or failure to hold EMA20 (${round2(e20)})`;
      }
      break;
    }

    case "btst_vwap_accumulation": {
      const vwap = ctx.vwap[i], e50 = ctx.ema50[i], rsi = ctx.rsi14[i], rvol = ctx.rvol[i] || 1;
      if (e50 === null || rsi === null) return null;
      const refVwap = vwap !== null ? vwap : ctx.ema20[i];
      if (refVwap !== null && c.close > refVwap && c.close > e50 && rsi >= 52 && rsi <= 72 && c.close > c.open && rvol >= 1.1) {
        direction = "BUY";
        sl = entry - 1.1 * atr;
        tp = entry + 2.2 * atr;
        confidence = 75;
        reason = `Sustained above ${vwap !== null ? "VWAP" : "EMA20"} & EMA50 with institutional RVOL ${rvol.toFixed(2)}x`;
        invalidation = `Sustained breakdown below ${round2(sl)}`;
      }
      break;
    }

    case "btst_nr7_expansion": {
      const e50 = ctx.ema50[i];
      if (e50 === null || i < 7) return null;
      const prevRanges = [];
      for (let k = i - 7; k < i; k++) prevRanges.push(candles[k].high - candles[k].low);
      const minPrev = Math.min(...prevRanges);
      const isNR7Break = prevRanges[6] === minPrev && c.close > candles[i - 1].high && c.close > e50;
      if (isNR7Break) {
        direction = "BUY";
        sl = Math.min(candles[i - 1].low, entry - 1.2 * atr);
        tp = entry + 2.0 * (entry - sl);
        confidence = 77;
        reason = "NR7 volatility contraction breakout above prior day high in uptrend";
        invalidation = `False breakout back below NR7 low (${round2(sl)})`;
      }
      break;
    }

    case "btst_gap_continuation": {
      const e20 = ctx.ema20[i], e50 = ctx.ema50[i], rsi = ctx.rsi14[i];
      if (e20 === null || e50 === null || rsi === null) return null;
      if (e20 > e50 && prev.low <= e20 * 1.006 && c.close > e20 && c.close > c.open && rsi > 48) {
        direction = "BUY";
        sl = entry - 1.2 * atr;
        tp = entry + 2.4 * atr;
        confidence = 75;
        reason = "EMA20 > EMA50 uptrend pullback bounce for BTST continuation";
        invalidation = `Close below swing low / ${round2(sl)}`;
      }
      break;
    }
  }

  if (!direction || sl === null || tp === null) return null;
  const risk = Math.abs(entry - sl);
  const reward = Math.abs(tp - entry);
  if (risk <= 0 || reward <= 0) return null;

  return {
    strategyId,
    direction,
    entry: round2(entry),
    stopLoss: round2(sl),
    targetPrice: round2(tp),
    rrRatio: Number((reward / risk).toFixed(2)),
    confidence,
    reason,
    invalidation,
    barTime: c.time,
  };
}

export function buildStrategyContext(candles, timeframe = "1D") {
  const closes = candles.map((c) => c.close);
  return {
    sma15: calcSMA(closes, 15),
    sma20: calcSMA(closes, 20),
    ema9: calcEMA(closes, 9),
    ema15: calcEMA(closes, 15),
    ema20: calcEMA(closes, 20),
    ema21: calcEMA(closes, 21),
    ema50: calcEMA(closes, 50),
    rsi14: calcRSI(closes, 14),
    atr14: calcATR(candles, 14),
    bb: calcBollingerBands(closes, 20, 2),
    stFast: calcSupertrend(candles, 7, 2),
    stSlow: calcSupertrend(candles, 10, 3),
    adx: calcADX(candles, 14),
    rvol: calcRVOL(candles, 20),
    vwap: calcSessionVWAP(candles, timeframe === "1D"),
  };
}

export function evaluateAllStrategies(candles, strategyIds, timeframe = "1D") {
  if (!candles || candles.length < 30) return [];
  const ctx = buildStrategyContext(candles, timeframe);
  const lastIdx = candles.length - 1;
  const results = [];
  for (const sid of strategyIds) {
    const meta = STRATEGY_CATALOG.find((s) => s.id === sid);
    const sig = evaluateStrategyAtBar(sid, candles, ctx, lastIdx);
    if (sig) {
      results.push({
        ...sig,
        strategyName: meta?.name || sid,
        source: meta?.source || "Engine",
      });
    }
  }
  return results;
}

/**
 * Historical Backtester with FY2026-27 Equity STT / MCX CTT Cost Model
 */
export function runBacktest({
  candles,
  strategyId,
  timeframe = "1D",
  initialCapital = 500000,
  riskPct = 1.0,
  lotSize = 1,
  segment = "NSE_EQ",
  brokeragePerOrder = 20,
}) {
  if (!candles || candles.length < 35) {
    return { trades: [], summary: { totalTrades: 0, netPnl: 0, winRate: 0, profitFactor: 0, maxDrawdownPct: 0, sharpe: 0 } };
  }
  const ctx = buildStrategyContext(candles, timeframe);
  const trades = [];
  let equity = initialCapital;
  let peakEquity = initialCapital;
  let maxDdPct = 0;
  let openTrade = null;

  for (let i = 25; i < candles.length; i++) {
    const c = candles[i];
    if (openTrade) {
      let exitPrice = null;
      let exitReason = null;
      if (openTrade.direction === "BUY") {
        if (c.low <= openTrade.stopLoss) { exitPrice = openTrade.stopLoss; exitReason = "SL"; }
        else if (c.high >= openTrade.targetPrice) { exitPrice = openTrade.targetPrice; exitReason = "TP"; }
      } else {
        if (c.high >= openTrade.stopLoss) { exitPrice = openTrade.stopLoss; exitReason = "SL"; }
        else if (c.low <= openTrade.targetPrice) { exitPrice = openTrade.targetPrice; exitReason = "TP"; }
      }
      if (exitPrice !== null || i === candles.length - 1) {
        const finalExit = exitPrice !== null ? exitPrice : c.close;
        const reason = exitReason || "EOD_MARK";
        const rawPnl = (openTrade.direction === "BUY" ? finalExit - openTrade.entry : openTrade.entry - finalExit) * openTrade.qty;
        const turnover = (openTrade.entry + finalExit) * openTrade.qty;
        const sellVal = (openTrade.direction === "BUY" ? finalExit : openTrade.entry) * openTrade.qty;
        const sttOrCtt = segment === "MCX_COMM" ? sellVal * 0.0001 : turnover * 0.00025;
        const txnAndGst = turnover * 0.000035 + brokeragePerOrder * 2 * 1.18;
        const totalCosts = brokeragePerOrder * 2 + sttOrCtt + txnAndGst;
        const netPnl = rawPnl - totalCosts;
        equity += netPnl;
        if (equity > peakEquity) peakEquity = equity;
        const dd = peakEquity > 0 ? ((equity - peakEquity) / peakEquity) * 100 : 0;
        if (dd < maxDdPct) maxDdPct = dd;

        trades.push({
          ...openTrade,
          exitTime: c.time,
          exitPrice: Number(finalExit.toFixed(2)),
          exitReason: reason,
          grossPnl: Number(rawPnl.toFixed(2)),
          costs: Number(totalCosts.toFixed(2)),
          netPnl: Number(netPnl.toFixed(2)),
          equityAfter: Number(equity.toFixed(2)),
        });
        openTrade = null;
      }
      continue;
    }

    const sig = evaluateStrategyAtBar(strategyId, candles, ctx, i);
    if (sig) {
      const riskBudget = equity * (riskPct / 100);
      const slDist = Math.abs(sig.entry - sig.stopLoss);
      const rawQty = slDist > 0 ? Math.floor(riskBudget / slDist) : 1;
      const qty = Math.max(lotSize, Math.floor(rawQty / lotSize) * lotSize || lotSize);
      const maxAffordableQty = Math.floor(equity / sig.entry);
      const finalQty = Math.max(lotSize, Math.min(qty, maxAffordableQty || lotSize));

      openTrade = {
        strategyId,
        direction: sig.direction,
        entryTime: c.time,
        entry: sig.entry,
        stopLoss: sig.stopLoss,
        targetPrice: sig.targetPrice,
        qty: finalQty,
        reason: sig.reason,
      };
    }
  }

  const wins = trades.filter((t) => t.netPnl > 0);
  const losses = trades.filter((t) => t.netPnl <= 0);
  const grossWin = wins.reduce((a, b) => a + b.netPnl, 0);
  const grossLoss = Math.abs(losses.reduce((a, b) => a + b.netPnl, 0));
  const netPnl = equity - initialCapital;
  const returns = trades.map((t) => (t.netPnl / initialCapital) * 100);
  const meanRet = returns.length ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
  const sdRet = returns.length > 1
    ? Math.sqrt(returns.reduce((a, r) => a + (r - meanRet) ** 2, 0) / (returns.length - 1))
    : 0;
  const sharpe = sdRet > 0 ? Number(((meanRet / sdRet) * Math.sqrt(252)).toFixed(2)) : 0;

  return {
    trades,
    summary: {
      totalTrades: trades.length,
      wins: wins.length,
      losses: losses.length,
      winRate: trades.length ? Number(((wins.length / trades.length) * 100).toFixed(1)) : 0,
      netPnl: Number(netPnl.toFixed(2)),
      roiPct: Number(((netPnl / initialCapital) * 100).toFixed(2)),
      profitFactor: grossLoss > 0 ? Number((grossWin / grossLoss).toFixed(2)) : grossWin > 0 ? 99 : 0,
      maxDrawdownPct: Number(maxDdPct.toFixed(2)),
      sharpe,
      finalEquity: Number(equity.toFixed(2)),
    },
  };
}
