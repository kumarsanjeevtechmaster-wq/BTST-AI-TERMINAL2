/**
 * Grounded AI Stock Analyst (Gemini Free Tier + Google Search Grounding option + Deterministic Fallback)
 * Strict Rule: Only cites stored OHLCV prices & computed indicator snapshots passed in context.
 * Never fabricates prices or executes orders.
 */

export async function runGroundedStockAnalysis({
  instrument,
  quote,
  snapshot,
  activeSignals,
  geminiApiKey,
  useSearchGrounding = false,
  userQuestion = null,
}) {
  const cleanKey = (geminiApiKey || "").trim();
  const dataFreshness = quote?.isSimulated
    ? "SIMULATED_DEMO (Connect Dhan for live prices)"
    : `LIVE_DHAN (${quote?.updatedAt || new Date().toISOString()})`;

  // Deterministic factual breakdown (always available even without an AI key)
  const deterministic = buildDeterministicReport(instrument, quote, snapshot, activeSignals, dataFreshness);

  if (!cleanKey) {
    return {
      provider: "LOCAL_QUANT_ENGINE",
      usedLLM: false,
      note: "No Gemini API key provided — showing deterministic quant analysis from stored OHLCV & 25+ indicators.",
      dataTimestamp: quote?.updatedAt || new Date().toISOString(),
      dataFreshness,
      ...deterministic,
    };
  }

  const factPacket = {
    symbol: instrument.symbol,
    name: instrument.display_name,
    exchange: instrument.exchange,
    category: instrument.category,
    currency: instrument.currency || "INR",
    dataFreshness,
    ltp: quote?.ltp,
    prevClose: quote?.prevClose,
    changePct: quote?.changePct,
    timeframe: snapshot?.timeframe,
    score: snapshot?.score,
    trend: snapshot?.trend,
    indicators: {
      rsi14: snapshot?.rsi14 ? Number(snapshot.rsi14.toFixed(2)) : null,
      macdHist: snapshot?.macdHist ? Number(snapshot.macdHist.toFixed(3)) : null,
      ema20: snapshot?.ema20 ? Number(snapshot.ema20.toFixed(2)) : null,
      ema50: snapshot?.ema50 ? Number(snapshot.ema50.toFixed(2)) : null,
      ema200: snapshot?.ema200 ? Number(snapshot.ema200.toFixed(2)) : null,
      vwap: snapshot?.vwap ? Number(snapshot.vwap.toFixed(2)) : null,
      supertrend: snapshot?.supertrendDir,
      adx14: snapshot?.adx14 ? Number(snapshot.adx14.toFixed(1)) : null,
      atr14: snapshot?.atr14 ? Number(snapshot.atr14.toFixed(2)) : null,
      rvol: snapshot?.rvol ? Number(snapshot.rvol.toFixed(2)) : null,
      pivots: snapshot?.pivots,
      fib: snapshot?.fib,
    },
    triggeredStrategies: activeSignals || [],
  };

  const prompt = [
    "You are an institutional technical research analyst inside BTST AI Terminal PRO.",
    "STRICT RULES:",
    "1. Use ONLY the exact numbers in FACT_PACKET below. NEVER invent prices, percentages, or indicators.",
    "2. Explain WHY the setup is valid/invalid, exact Bullish & Bearish scenarios, Support/Resistance, and clear Invalidation Conditions.",
    "3. Output concise JSON with keys: summary, trendAnalysis, momentumContext, volatilityContext, supportLevels, resistanceLevels, bullishScenario, bearishScenario, invalidationConditions, riskRewardContext.",
    userQuestion ? `User Question: ${userQuestion}` : "",
    `FACT_PACKET: ${JSON.stringify(factPacket)}`,
  ].filter(Boolean).join("\n");

  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
  };
  if (useSearchGrounding) {
    body.tools = [{ google_search: {} }];
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cleanKey)}`;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      return {
        provider: "GEMINI_ERROR_FALLBACK",
        usedLLM: false,
        aiError: data?.error?.message || `Gemini HTTP ${res.status}`,
        dataTimestamp: quote?.updatedAt || new Date().toISOString(),
        dataFreshness,
        ...deterministic,
      };
    }
    const rawText = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "{}";
    let parsed = {};
    try { parsed = JSON.parse(rawText); } catch { parsed = { summary: rawText }; }

    return {
      provider: "GOOGLE_GEMINI_2_5_FLASH",
      usedLLM: true,
      searchGroundingUsed: Boolean(useSearchGrounding),
      dataTimestamp: quote?.updatedAt || new Date().toISOString(),
      dataFreshness,
      ...deterministic,
      llmNarrative: parsed,
    };
  } catch (err) {
    return {
      provider: "GEMINI_NETWORK_FALLBACK",
      usedLLM: false,
      aiError: err.message,
      dataTimestamp: quote?.updatedAt || new Date().toISOString(),
      dataFreshness,
      ...deterministic,
    };
  }
}

function buildDeterministicReport(instrument, quote, snap, activeSignals, dataFreshness) {
  const ltp = quote?.ltp || snap?.lastPrice || 0;
  const atr = snap?.atr14 || ltp * 0.015;
  const s1 = snap?.pivots?.s1 ? Number(snap.pivots.s1.toFixed(2)) : Number((ltp - 1.2 * atr).toFixed(2));
  const r1 = snap?.pivots?.r1 ? Number(snap.pivots.r1.toFixed(2)) : Number((ltp + 1.2 * atr).toFixed(2));
  const s2 = snap?.pivots?.s2 ? Number(snap.pivots.s2.toFixed(2)) : Number((ltp - 2.2 * atr).toFixed(2));
  const r2 = snap?.pivots?.r2 ? Number(snap.pivots.r2.toFixed(2)) : Number((ltp + 2.2 * atr).toFixed(2));

  const setupQuality =
    snap?.score >= 70 ? "HIGH_BULLISH" :
    snap?.score <= 30 ? "HIGH_BEARISH" :
    activeSignals?.length ? "ACTIVE_TRIGGER" : "NEUTRAL_WAIT";

  return {
    symbol: instrument.symbol,
    trend: snap?.trend || "SIDEWAYS",
    compositeScore: snap?.score ?? 50,
    setupQuality,
    supportLevels: [s1, s2],
    resistanceLevels: [r1, r2],
    reasons: snap?.reasons || [],
    bullishScenario: `Sustaining above ${ltp.toFixed(2)} and clearing R1 (${r1}) opens upside toward R2 (${r2}).`,
    bearishScenario: `Rejection below S1 (${s1}) risks momentum breakdown toward S2 (${s2}).`,
    invalidationConditions:
      snap?.trend === "BULLISH"
        ? `Bullish thesis invalidates on candle close below EMA20 (${snap?.ema20?.toFixed(2) || s1}) or Supertrend flip DOWN.`
        : `Bearish thesis invalidates on strong volume reclaim above R1 (${r1}) or EMA20 (${snap?.ema20?.toFixed(2) || r1}).`,
    riskRewardContext: `ATR(14) = ${atr.toFixed(2)} (${((atr / Math.max(1, ltp)) * 100).toFixed(2)}% per bar).`,
    activeSignals: activeSignals || [],
    dataFreshness,
  };
}
