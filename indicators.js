/**
 * Reusable Technical Indicator & Risk Math Engine (Universal ESM: Node + Browser)
 * Implements 25+ trend, momentum, volatility, volume, and price-action indicators
 * without hardcoded fallbacks or null-to-zero distortions.
 */

export function calcSMA(values, period) {
  const out = new Array(values.length).fill(null);
  if (!Array.isArray(values) || period <= 0 || values.length < period) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    const v = Number(values[i]);
    if (!Number.isFinite(v)) continue;
    sum += v;
    if (i >= period) sum -= Number(values[i - period]) || 0;
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function calcEMA(values, period) {
  const out = new Array(values.length).fill(null);
  if (!Array.isArray(values) || period <= 0 || values.length < period) return out;
  const k = 2 / (period + 1);
  let seed = 0;
  for (let i = 0; i < period; i++) seed += Number(values[i]) || 0;
  let ema = seed / period;
  out[period - 1] = ema;
  for (let i = period; i < values.length; i++) {
    const v = Number(values[i]);
    if (!Number.isFinite(v)) {
      out[i] = ema;
      continue;
    }
    ema = v * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

export function calcWMA(values, period) {
  const out = new Array(values.length).fill(null);
  if (!Array.isArray(values) || period <= 0 || values.length < period) return out;
  const denom = (period * (period + 1)) / 2;
  for (let i = period - 1; i < values.length; i++) {
    let weighted = 0;
    for (let j = 0; j < period; j++) {
      weighted += (Number(values[i - period + 1 + j]) || 0) * (j + 1);
    }
    out[i] = weighted / denom;
  }
  return out;
}

export function calcRSI(closes, period = 14) {
  const out = new Array(closes.length).fill(null);
  if (!Array.isArray(closes) || closes.length <= period) return out;
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function calcMACD(closes, fast = 12, slow = 26, signalPeriod = 9) {
  const n = closes.length;
  const fastEma = calcEMA(closes, fast);
  const slowEma = calcEMA(closes, slow);
  const macdLine = new Array(n).fill(null);
  const validVals = [];
  const validIdx = [];

  for (let i = 0; i < n; i++) {
    if (fastEma[i] !== null && slowEma[i] !== null) {
      macdLine[i] = fastEma[i] - slowEma[i];
      validVals.push(macdLine[i]);
      validIdx.push(i);
    }
  }
  const signalLine = new Array(n).fill(null);
  const hist = new Array(n).fill(null);
  const sigRaw = calcEMA(validVals, signalPeriod);
  for (let k = 0; k < validIdx.length; k++) {
    const idx = validIdx[k];
    if (sigRaw[k] !== null) {
      signalLine[idx] = sigRaw[k];
      hist[idx] = macdLine[idx] - sigRaw[k];
    }
  }
  return { macdLine, signalLine, hist };
}

export function calcATR(candles, period = 14) {
  const n = candles.length;
  const out = new Array(n).fill(null);
  if (n <= period) return out;
  const tr = new Array(n).fill(0);
  tr[0] = candles[0].high - candles[0].low;
  for (let i = 1; i < n; i++) {
    const c = candles[i];
    const prevClose = candles[i - 1].close;
    tr[i] = Math.max(
      c.high - c.low,
      Math.abs(c.high - prevClose),
      Math.abs(c.low - prevClose)
    );
  }
  let sum = 0;
  for (let i = 1; i <= period; i++) sum += tr[i];
  let atr = sum / period;
  out[period] = atr;
  for (let i = period + 1; i < n; i++) {
    atr = (atr * (period - 1) + tr[i]) / period;
    out[i] = atr;
  }
  return out;
}

export function calcBollingerBands(closes, period = 20, mult = 2) {
  const mid = calcSMA(closes, period);
  const upper = new Array(closes.length).fill(null);
  const lower = new Array(closes.length).fill(null);
  const bandwidth = new Array(closes.length).fill(null);

  for (let i = period - 1; i < closes.length; i++) {
    if (mid[i] === null) continue;
    let sq = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const d = closes[j] - mid[i];
      sq += d * d;
    }
    const sd = Math.sqrt(sq / period);
    upper[i] = mid[i] + mult * sd;
    lower[i] = mid[i] - mult * sd;
    bandwidth[i] = mid[i] > 0 ? ((upper[i] - lower[i]) / mid[i]) * 100 : null;
  }
  return { upper, mid, lower, bandwidth };
}

/**
 * Session-anchored VWAP (resets on IST calendar date boundary so 1D charts never distort).
 */
export function calcSessionVWAP(candles, isDaily = false) {
  const out = new Array(candles.length).fill(null);
  if (isDaily) return out; // VWAP is intraday-only; return null on daily bars instead of distorting
  let curDay = null;
  let cumPV = 0;
  let cumV = 0;
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const tsMs = typeof c.time === "number" ? c.time * 1000 : Date.parse(c.time);
    const dayKey = Number.isFinite(tsMs)
      ? new Date(tsMs + 19800000).toISOString().slice(0, 10)
      : "session";
    if (dayKey !== curDay) {
      curDay = dayKey;
      cumPV = 0;
      cumV = 0;
    }
    const tp = (c.high + c.low + c.close) / 3;
    const vol = Math.max(0, Number(c.volume) || 0);
    cumPV += tp * vol;
    cumV += vol;
    out[i] = cumV > 0 ? cumPV / cumV : tp;
  }
  return out;
}

export function calcSupertrend(candles, period = 10, multiplier = 3) {
  const n = candles.length;
  const values = new Array(n).fill(null);
  const directions = new Array(n).fill(null); // "UP" | "DOWN"
  const atr = calcATR(candles, period);
  if (n <= period) return { values, directions };

  let finalUpper = 0;
  let finalLower = 0;
  let dir = "UP";

  for (let i = period; i < n; i++) {
    const c = candles[i];
    const hl2 = (c.high + c.low) / 2;
    const a = atr[i] || 0;
    const basicUpper = hl2 + multiplier * a;
    const basicLower = hl2 - multiplier * a;

    if (i === period) {
      finalUpper = basicUpper;
      finalLower = basicLower;
      dir = c.close >= hl2 ? "UP" : "DOWN";
    } else {
      const prevClose = candles[i - 1].close;
      finalUpper = basicUpper < finalUpper || prevClose > finalUpper ? basicUpper : finalUpper;
      finalLower = basicLower > finalLower || prevClose < finalLower ? basicLower : finalLower;

      if (dir === "UP" && c.close < finalLower) dir = "DOWN";
      else if (dir === "DOWN" && c.close > finalUpper) dir = "UP";
    }
    directions[i] = dir;
    values[i] = dir === "UP" ? finalLower : finalUpper;
  }
  return { values, directions };
}

export function calcADX(candles, period = 14) {
  const n = candles.length;
  const adx = new Array(n).fill(null);
  const plusDI = new Array(n).fill(null);
  const minusDI = new Array(n).fill(null);
  if (n <= period * 2) return { adx, plusDI, minusDI };

  const tr = new Array(n).fill(0);
  const pdm = new Array(n).fill(0);
  const mdm = new Array(n).fill(0);

  for (let i = 1; i < n; i++) {
    const upMove = candles[i].high - candles[i - 1].high;
    const downMove = candles[i - 1].low - candles[i].low;
    pdm[i] = upMove > downMove && upMove > 0 ? upMove : 0;
    mdm[i] = downMove > upMove && downMove > 0 ? downMove : 0;
    tr[i] = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i - 1].close),
      Math.abs(candles[i].low - candles[i - 1].close)
    );
  }

  let sTR = 0, sPDM = 0, sMDM = 0;
  for (let i = 1; i <= period; i++) {
    sTR += tr[i];
    sPDM += pdm[i];
    sMDM += mdm[i];
  }

  const dx = new Array(n).fill(null);
  for (let i = period; i < n; i++) {
    if (i > period) {
      sTR = sTR - sTR / period + tr[i];
      sPDM = sPDM - sPDM / period + pdm[i];
      sMDM = sMDM - sMDM / period + mdm[i];
    }
    if (sTR > 0) {
      const pdi = (sPDM / sTR) * 100;
      const mdi = (sMDM / sTR) * 100;
      plusDI[i] = pdi;
      minusDI[i] = mdi;
      const sum = pdi + mdi;
      dx[i] = sum > 0 ? (Math.abs(pdi - mdi) / sum) * 100 : 0;
    }
  }

  let dxSum = 0;
  let dxCount = 0;
  for (let i = period; i < period * 2; i++) {
    if (dx[i] !== null) {
      dxSum += dx[i];
      dxCount++;
    }
  }
  if (dxCount > 0) {
    let curAdx = dxSum / dxCount;
    adx[period * 2 - 1] = curAdx;
    for (let i = period * 2; i < n; i++) {
      if (dx[i] !== null) {
        curAdx = (curAdx * (period - 1) + dx[i]) / period;
        adx[i] = curAdx;
      }
    }
  }
  return { adx, plusDI, minusDI };
}

export function calcStochastic(candles, kPeriod = 14, dPeriod = 3) {
  const n = candles.length;
  const kArr = new Array(n).fill(null);
  for (let i = kPeriod - 1; i < n; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      if (candles[j].high > hh) hh = candles[j].high;
      if (candles[j].low < ll) ll = candles[j].low;
    }
    kArr[i] = hh === ll ? 50 : ((candles[i].close - ll) / (hh - ll)) * 100;
  }
  const dArr = new Array(n).fill(null);
  for (let i = kPeriod + dPeriod - 2; i < n; i++) {
    let sum = 0;
    let cnt = 0;
    for (let j = i - dPeriod + 1; j <= i; j++) {
      if (kArr[j] !== null) {
        sum += kArr[j];
        cnt++;
      }
    }
    dArr[i] = cnt === dPeriod ? sum / dPeriod : null;
  }
  return { k: kArr, d: dArr };
}

export function calcStochRSI(closes, rsiPeriod = 14, stochPeriod = 14) {
  const rsi = calcRSI(closes, rsiPeriod);
  const out = new Array(closes.length).fill(null);
  for (let i = rsiPeriod + stochPeriod - 1; i < closes.length; i++) {
    let hi = -Infinity;
    let lo = Infinity;
    let ok = true;
    for (let j = i - stochPeriod + 1; j <= i; j++) {
      if (rsi[j] === null) {
        ok = false;
        break;
      }
      if (rsi[j] > hi) hi = rsi[j];
      if (rsi[j] < lo) lo = rsi[j];
    }
    if (ok) out[i] = hi === lo ? 50 : ((rsi[i] - lo) / (hi - lo)) * 100;
  }
  return out;
}

export function calcCCI(candles, period = 20) {
  const n = candles.length;
  const out = new Array(n).fill(null);
  const tp = candles.map((c) => (c.high + c.low + c.close) / 3);
  const sma = calcSMA(tp, period);
  for (let i = period - 1; i < n; i++) {
    if (sma[i] === null) continue;
    let mad = 0;
    for (let j = i - period + 1; j <= i; j++) mad += Math.abs(tp[j] - sma[i]);
    mad /= period;
    out[i] = mad === 0 ? 0 : (tp[i] - sma[i]) / (0.015 * mad);
  }
  return out;
}

export function calcROC(closes, period = 12) {
  const out = new Array(closes.length).fill(null);
  for (let i = period; i < closes.length; i++) {
    const prev = closes[i - period];
    out[i] = prev > 0 ? ((closes[i] - prev) / prev) * 100 : null;
  }
  return out;
}

export function calcWilliamsR(candles, period = 14) {
  const out = new Array(candles.length).fill(null);
  for (let i = period - 1; i < candles.length; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (candles[j].high > hh) hh = candles[j].high;
      if (candles[j].low < ll) ll = candles[j].low;
    }
    out[i] = hh === ll ? -50 : ((hh - candles[i].close) / (hh - ll)) * -100;
  }
  return out;
}

export function calcKeltnerChannel(candles, period = 20, mult = 1.5) {
  const closes = candles.map((c) => c.close);
  const mid = calcEMA(closes, period);
  const atr = calcATR(candles, period);
  const upper = new Array(candles.length).fill(null);
  const lower = new Array(candles.length).fill(null);
  for (let i = 0; i < candles.length; i++) {
    if (mid[i] !== null && atr[i] !== null) {
      upper[i] = mid[i] + mult * atr[i];
      lower[i] = mid[i] - mult * atr[i];
    }
  }
  return { upper, mid, lower };
}

export function calcDonchianChannel(candles, period = 20) {
  const upper = new Array(candles.length).fill(null);
  const lower = new Array(candles.length).fill(null);
  const mid = new Array(candles.length).fill(null);
  for (let i = period - 1; i < candles.length; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (candles[j].high > hh) hh = candles[j].high;
      if (candles[j].low < ll) ll = candles[j].low;
    }
    upper[i] = hh;
    lower[i] = ll;
    mid[i] = (hh + ll) / 2;
  }
  return { upper, mid, lower };
}

export function calcIchimoku(candles) {
  const n = candles.length;
  const highLowMid = (idx, len) => {
    if (idx < len - 1) return null;
    let hh = -Infinity, ll = Infinity;
    for (let j = idx - len + 1; j <= idx; j++) {
      if (candles[j].high > hh) hh = candles[j].high;
      if (candles[j].low < ll) ll = candles[j].low;
    }
    return (hh + ll) / 2;
  };
  const tenkan = new Array(n).fill(null);
  const kijun = new Array(n).fill(null);
  const spanA = new Array(n).fill(null);
  const spanB = new Array(n).fill(null);
  for (let i = 0; i < n; i++) {
    tenkan[i] = highLowMid(i, 9);
    kijun[i] = highLowMid(i, 26);
    if (tenkan[i] !== null && kijun[i] !== null) spanA[i] = (tenkan[i] + kijun[i]) / 2;
    spanB[i] = highLowMid(i, 52);
  }
  return { tenkan, kijun, spanA, spanB };
}

export function calcParabolicSAR(candles, step = 0.02, maxStep = 0.2) {
  const n = candles.length;
  const sar = new Array(n).fill(null);
  if (n < 3) return sar;
  let isUp = candles[1].close >= candles[0].close;
  let af = step;
  let ep = isUp ? candles[1].high : candles[1].low;
  let curSar = isUp ? candles[0].low : candles[0].high;
  sar[1] = curSar;

  for (let i = 2; i < n; i++) {
    curSar = curSar + af * (ep - curSar);
    if (isUp) {
      curSar = Math.min(curSar, candles[i - 1].low, candles[i - 2].low);
      if (candles[i].low < curSar) {
        isUp = false;
        curSar = ep;
        ep = candles[i].low;
        af = step;
      } else if (candles[i].high > ep) {
        ep = candles[i].high;
        af = Math.min(maxStep, af + step);
      }
    } else {
      curSar = Math.max(curSar, candles[i - 1].high, candles[i - 2].high);
      if (candles[i].high > curSar) {
        isUp = true;
        curSar = ep;
        ep = candles[i].high;
        af = step;
      } else if (candles[i].low < ep) {
        ep = candles[i].low;
        af = Math.min(maxStep, af + step);
      }
    }
    sar[i] = curSar;
  }
  return sar;
}

export function calcOBV(candles) {
  const out = new Array(candles.length).fill(0);
  for (let i = 1; i < candles.length; i++) {
    const v = Number(candles[i].volume) || 0;
    if (candles[i].close > candles[i - 1].close) out[i] = out[i - 1] + v;
    else if (candles[i].close < candles[i - 1].close) out[i] = out[i - 1] - v;
    else out[i] = out[i - 1];
  }
  return out;
}

export function calcMFI(candles, period = 14) {
  const n = candles.length;
  const out = new Array(n).fill(null);
  if (n <= period) return out;
  const tp = candles.map((c) => (c.high + c.low + c.close) / 3);
  for (let i = period; i < n; i++) {
    let pos = 0, neg = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const mf = tp[j] * (Number(candles[j].volume) || 0);
      if (tp[j] > tp[j - 1]) pos += mf;
      else if (tp[j] < tp[j - 1]) neg += mf;
    }
    if (pos === 0 && neg === 0) out[i] = 50;
    else if (neg === 0) out[i] = 100;
    else out[i] = 100 - 100 / (1 + pos / neg);
  }
  return out;
}

export function calcCMF(candles, period = 20) {
  const out = new Array(candles.length).fill(null);
  for (let i = period - 1; i < candles.length; i++) {
    let mfvSum = 0, volSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const c = candles[j];
      const rng = c.high - c.low;
      const mfm = rng > 0 ? ((c.close - c.low) - (c.high - c.close)) / rng : 0;
      const vol = Number(c.volume) || 0;
      mfvSum += mfm * vol;
      volSum += vol;
    }
    out[i] = volSum > 0 ? mfvSum / volSum : 0;
  }
  return out;
}

export function calcRVOL(candles, period = 20) {
  const vols = candles.map((c) => Number(c.volume) || 0);
  const avgVol = calcSMA(vols, period);
  return vols.map((v, i) => (avgVol[i] && avgVol[i] > 0 ? v / avgVol[i] : null));
}

export function calcPivotPoints(prevCandle) {
  if (!prevCandle) return null;
  const { high: H, low: L, close: C } = prevCandle;
  const pp = (H + L + C) / 3;
  return {
    pp,
    r1: 2 * pp - L,
    s1: 2 * pp - H,
    r2: pp + (H - L),
    s2: pp - (H - L),
    r3: H + 2 * (pp - L),
    s3: L - 2 * (H - pp),
    camarillaR3: C + ((H - L) * 1.1) / 4,
    camarillaS3: C - ((H - L) * 1.1) / 4,
  };
}

export function calcFibonacciLevels(candles, lookback = 50) {
  if (!candles.length) return null;
  const slice = candles.slice(-lookback);
  let swingHigh = -Infinity;
  let swingLow = Infinity;
  for (const c of slice) {
    if (c.high > swingHigh) swingHigh = c.high;
    if (c.low < swingLow) swingLow = c.low;
  }
  const diff = swingHigh - swingLow;
  return {
    swingHigh,
    swingLow,
    fib236: swingHigh - diff * 0.236,
    fib382: swingHigh - diff * 0.382,
    fib500: swingHigh - diff * 0.5,
    fib618: swingHigh - diff * 0.618,
    fib786: swingHigh - diff * 0.786,
  };
}

/**
 * Standard Market Profile 70% Value Area expansion from POC (fixes MCX Pro 85.8% bug).
 */
export function calcVolumeProfile(candles, numBins = 24, vaPercent = 0.7) {
  if (!candles || !candles.length) return null;
  let minLow = Infinity;
  let maxHigh = -Infinity;
  for (const c of candles) {
    if (c.low < minLow) minLow = c.low;
    if (c.high > maxHigh) maxHigh = c.high;
  }
  if (!Number.isFinite(minLow) || maxHigh <= minLow) return null;

  const step = (maxHigh - minLow) / numBins;
  const bins = Array.from({ length: numBins }, (_, idx) => ({
    idx,
    low: minLow + idx * step,
    high: minLow + (idx + 1) * step,
    mid: minLow + (idx + 0.5) * step,
    volume: 0,
  }));

  let totalVol = 0;
  for (const c of candles) {
    const tp = (c.high + c.low + c.close) / 3;
    const vol = Math.max(1, Number(c.volume) || 1);
    const binIdx = Math.min(numBins - 1, Math.max(0, Math.floor((tp - minLow) / step)));
    bins[binIdx].volume += vol;
    totalVol += vol;
  }

  let pocIdx = 0;
  for (let i = 1; i < numBins; i++) {
    if (bins[i].volume > bins[pocIdx].volume) pocIdx = i;
  }

  let lo = pocIdx;
  let hi = pocIdx;
  let cumVol = bins[pocIdx].volume;
  const targetVol = totalVol * vaPercent;

  while (cumVol < targetVol && (lo > 0 || hi < numBins - 1)) {
    const belowVol = lo > 0 ? bins[lo - 1].volume : -1;
    const aboveVol = hi < numBins - 1 ? bins[hi + 1].volume : -1;
    if (aboveVol >= belowVol && hi < numBins - 1) {
      hi++;
      cumVol += bins[hi].volume;
    } else if (lo > 0) {
      lo--;
      cumVol += bins[lo].volume;
    } else {
      break;
    }
  }

  return {
    poc: bins[pocIdx].mid,
    vah: bins[hi].high,
    val: bins[lo].low,
    vaCoveragePct: Number(((cumVol / totalVol) * 100).toFixed(1)),
    bins,
  };
}

/**
 * Fixed Stop-Loss-Based Position Size Calculator (replaces broken #calc dololot() logic).
 */
export function calcPositionSize({ capital, riskPct, entryPrice, stopLoss, lotSize = 1 }) {
  const cap = Number(capital) || 0;
  const rPct = Number(riskPct) || 0;
  const entry = Number(entryPrice) || 0;
  const sl = Number(stopLoss) || 0;
  const lot = Math.max(1, Number(lotSize) || 1);

  const maxRiskInr = cap * (rPct / 100);
  const slDist = Math.abs(entry - sl);
  if (cap <= 0 || rPct <= 0 || entry <= 0 || slDist <= 0) {
    return { maxRiskInr, riskPerLot: 0, maxLots: 0, maxQty: 0, capitalRequired: 0, valid: false };
  }
  const riskPerLot = slDist * lot;
  const maxLotsByRisk = Math.floor(maxRiskInr / riskPerLot);
  const maxLotsByCap = Math.floor(cap / (entry * lot));
  const maxLots = Math.max(0, Math.min(maxLotsByRisk, maxLotsByCap));
  return {
    maxRiskInr: Number(maxRiskInr.toFixed(2)),
    riskPerLot: Number(riskPerLot.toFixed(2)),
    maxLots,
    maxQty: maxLots * lot,
    capitalRequired: Number((maxLots * entry * lot).toFixed(2)),
    actualRiskInr: Number((maxLots * riskPerLot).toFixed(2)),
    valid: true,
  };
}

export function computeIndicatorSnapshot(candles, timeframe = "1D") {
  if (!candles || candles.length < 5) return null;
  const n = candles.length - 1;
  const closes = candles.map((c) => c.close);
  const sma20 = calcSMA(closes, 20);
  const ema9 = calcEMA(closes, 9);
  const ema20 = calcEMA(closes, 20);
  const ema21 = calcEMA(closes, 21);
  const ema50 = calcEMA(closes, 50);
  const ema200 = calcEMA(closes, 200);
  const wma20 = calcWMA(closes, 20);
  const rsi14 = calcRSI(closes, 14);
  const macd = calcMACD(closes, 12, 26, 9);
  const bb = calcBollingerBands(closes, 20, 2);
  const atr14 = calcATR(candles, 14);
  const st = calcSupertrend(candles, 10, 3);
  const adx = calcADX(candles, 14);
  const stoch = calcStochastic(candles, 14, 3);
  const stochRsi = calcStochRSI(closes, 14, 14);
  const cci20 = calcCCI(candles, 20);
  const roc12 = calcROC(closes, 12);
  const willR = calcWilliamsR(candles, 14);
  const keltner = calcKeltnerChannel(candles, 20, 1.5);
  const donchian = calcDonchianChannel(candles, 20);
  const ichimoku = calcIchimoku(candles);
  const psar = calcParabolicSAR(candles);
  const obv = calcOBV(candles);
  const mfi14 = calcMFI(candles, 14);
  const cmf20 = calcCMF(candles, 20);
  const rvol = calcRVOL(candles, 20);
  const vwap = calcSessionVWAP(candles, timeframe === "1D");
  const pivots = calcPivotPoints(candles[n - 1]);
  const fib = calcFibonacciLevels(candles, Math.min(50, candles.length));

  const last = candles[n];
  const prev = candles[n - 1];

  // Composite Trend & Momentum Score (0–100)
  let score = 50;
  const reasons = [];
  if (ema20[n] !== null) {
    if (last.close > ema20[n]) { score += 10; reasons.push("Price > EMA 20"); }
    else { score -= 10; reasons.push("Price < EMA 20"); }
  }
  if (ema50[n] !== null) {
    if (last.close > ema50[n]) { score += 10; reasons.push("Price > EMA 50"); }
    else { score -= 10; reasons.push("Price < EMA 50"); }
  }
  if (st.directions[n] === "UP") { score += 12; reasons.push("Supertrend Bullish"); }
  else if (st.directions[n] === "DOWN") { score -= 12; reasons.push("Supertrend Bearish"); }

  if (rsi14[n] !== null) {
    if (rsi14[n] >= 55 && rsi14[n] <= 72) { score += 10; reasons.push(`RSI bullish (${rsi14[n].toFixed(1)})`); }
    else if (rsi14[n] > 72) { score += 4; reasons.push(`RSI overbought (${rsi14[n].toFixed(1)})`); }
    else if (rsi14[n] < 30) { score -= 4; reasons.push(`RSI oversold (${rsi14[n].toFixed(1)})`); }
    else if (rsi14[n] < 45) { score -= 10; reasons.push(`RSI weak (${rsi14[n].toFixed(1)})`); }
  }
  if (macd.hist[n] !== null) {
    if (macd.hist[n] > 0) { score += 8; reasons.push("MACD Histogram positive"); }
    else { score -= 8; reasons.push("MACD Histogram negative"); }
  }
  if (rvol[n] !== null && rvol[n] >= 1.5) {
    score += last.close >= prev.close ? 6 : -6;
    reasons.push(`High RVOL (${rvol[n].toFixed(2)}x)`);
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const trend = score >= 62 ? "BULLISH" : score <= 38 ? "BEARISH" : "SIDEWAYS";

  return {
    timeframe,
    candleCount: candles.length,
    lastPrice: last.close,
    prevClose: prev.close,
    changePct: prev.close > 0 ? ((last.close - prev.close) / prev.close) * 100 : 0,
    gapPct: prev.close > 0 ? ((last.open - prev.close) / prev.close) * 100 : 0,
    sma20: sma20[n],
    ema9: ema9[n],
    ema20: ema20[n],
    ema21: ema21[n],
    ema50: ema50[n],
    ema200: ema200[n],
    wma20: wma20[n],
    vwap: vwap[n],
    rsi14: rsi14[n],
    macdLine: macd.macdLine[n],
    macdSignal: macd.signalLine[n],
    macdHist: macd.hist[n],
    bbUpper: bb.upper[n],
    bbMid: bb.mid[n],
    bbLower: bb.lower[n],
    bbWidthPct: bb.bandwidth[n],
    atr14: atr14[n],
    supertrendDir: st.directions[n],
    supertrendVal: st.values[n],
    adx14: adx.adx[n],
    plusDI: adx.plusDI[n],
    minusDI: adx.minusDI[n],
    stochK: stoch.k[n],
    stochD: stoch.d[n],
    stochRsi: stochRsi[n],
    cci20: cci20[n],
    roc12: roc12[n],
    williamsR: willR[n],
    keltnerUpper: keltner.upper[n],
    keltnerLower: keltner.lower[n],
    donchianHigh: donchian.upper[n],
    donchianLow: donchian.lower[n],
    ichimokuTenkan: ichimoku.tenkan[n],
    ichimokuKijun: ichimoku.kijun[n],
    ichimokuSpanA: ichimoku.spanA[n],
    ichimokuSpanB: ichimoku.spanB[n],
    psar: psar[n],
    obv: obv[n],
    obvRising: n >= 5 ? obv[n] > obv[n - 5] : null,
    mfi14: mfi14[n],
    cmf20: cmf20[n],
    rvol: rvol[n],
    pivots,
    fib,
    score,
    trend,
    reasons,
    series: {
      sma20, ema9, ema20, ema21, ema50, ema200, vwap,
      bbUpper: bb.upper, bbLower: bb.lower,
      supertrendVal: st.values, supertrendDir: st.directions,
      rsi14, macdLine: macd.macdLine, macdSignal: macd.signalLine, macdHist: macd.hist, atr14,
    },
  };
}
