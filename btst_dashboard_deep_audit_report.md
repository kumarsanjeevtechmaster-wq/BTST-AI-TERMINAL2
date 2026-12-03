# BTST Ultimate PRO Dashboard — Final Master Audit Report (Issues + Exact Samadhan)

**Target URL:** `https://viralytics.co.in/btst/app.html` (`BTST — Smart Trading Dashboard`)  
**Audit Date:** 02 Dec 2026 (16:34–18:10 IST)  
**Audit Methodology:** Merged 3-Phase Live Audit — **Phase 1** (Uncredentialed 27-tab baseline) + **Phase 2** (Live Dhan Client ID/Token, Marketstack, and Gemini session testing in strictly read-only mode) + **Phase 3** (Focused deep-dive across all **8 sub-pages of `BTST AI Terminal`**, **`Commodities`**, and all **5 sub-tabs of `MCX Pro`**; all credentials redacted).

---

## 1. Executive Summary

- **Live Connections Tested:**
  - **Dhan Broker Auth:** Connected on `https://viralytics.co.in/btst` (`Bridge v1.2+`, `0.1s`, `DHAN AUTH OK`, `NIFTY ₹25,670`, `BANKNIFTY ₹63,786`, `SENSEX ₹83,631`, 7/7 MCX Futures).
  - **Built-in Free NSE & News Bridge (`/btst/api/...`):** Live without any API keys (`NSE Indices`, `FII/DII`, `Top Movers`, `Intraday Chart History`, `Google News`).
  - **Marketstack Global Feed:** Connected (`✓ DIA/QQQ/SPY`), though labeled misleadingly as index names instead of ETFs.
  - **Google Gemini Override (`#aiqa`):** Switched to `🟢 ACTIVE: Gemini (FREE)`, confirming routing works, but returned `HTTP 400: API key not valid` for the pasted key.
  - **Yummy AI (`#oyBtn`):** Live via `POST /sanket/owner-yummy` (`HTTP 200`), **lekin frontend ke broken post-close alerts ko sach maan kar dangerous trade calls pitch kar raha hai.**
- **Sabse Badi Root Causes (Why Things Feel Broken):**
  1. **`BTST AI Terminal` (`/btst/ai/`) aadha live aur aadha hardcoded demo hai:** Browser token se quotes/candles toh aa jate hain, lekin `/api/funds` (`400`), `/api/holdings` (`500`), simulated Options Chain (`29 Nov 2026` expired!), `109 SAMPLE` pre-seeded trades, aur pre-split stock prices (`TATAMOTORS ₹891.98` vs `₹262.85`, `RELIANCE ₹2,801` vs `₹1,349.1`) ke karan user ko disconnected aur galat data milta hai.
  2. **`Commodities` & `MCX Pro` sirf 7 MCX Commodity Futures ke liye bane hain:** Inme **All-India NSE/BSE Equity Stocks ka list ya stock filter code hi nahi hai** (jabki backend par Dhan Scrip Master me `10,137 equities` pehle se loaded hain!). Sath hi `HTTP 429` rate-limiting, `Lot: 1.0` normalization, stale MTF matrix, aur `+53.38%` hardcoded Import Parity bugs maujood hain.
  3. **Core Trading Engines me P0 Hardcoded Constants:** `#options`, `#btst`, aur `#btst315` me hardcoded `SL 146 / T1 189 / T2 212 / T3 252` print hota hai (jisse `SENSEX 83400 PE` Entry `₹112` se upar `SL 146` dikhta hai!), aur `#voltick` market close ke baad `95% Confidence` wale 16 fake Doji signals (`06:15 pm`) banata hai.

---

## 2. Deep-Dive #1: `🧠 BTST AI Terminal` (`#aiterm` → `/btst/ai/?embed=1`) — Issues & Exact Samadhan

### A. Dhan Connected Kyun Nahi Lagta & Kya-Kya Broken Hai?
- **Token Flow:** `#aiterm` main dashboard se browser storage ke through Dhan token auto-share karta hai (`token auto-share main dashboard se`), aur `Paper & Live → Live` me standalone `Dhan Client ID` / `Access Token` box bhi hai.
- **Backend Broker API Failures (`Paper & Live → Live`):**
  - `POST /btst/ai/api/funds` → **`HTTP 400`** (`Funds available: —`)
  - `GET /btst/ai/api/holdings` → **`HTTP 500`** (`Holdings nahi mili`)
  - `GET /btst/ai/api/positions` → `HTTP 200` (`Open Positions (0)`)
  - `GET /btst/ai/api/orders` → `HTTP 200` (1 `REJECTED` order)
- **Contradictory UI & Demo Locks:**
  - `Home → Recent Alerts & Events` me ek sath `"Dhan broker: not connected (demo build)"` aur `"Dhan LIVE connected"` likha aata hai.
  - `Arm Live Mode` likhta hai `"यह डेमो इसे अनुमति नहीं देगा"` (`"This demo will not allow it"`), aur footer hamesha `"simulated/sample"` bolta hai.
  - Outer wrapper permanently `"⚠️ terminal slow/blocked — '↗ full-screen kholo' dabao"` dikhata hai.

### B. All 8 Iframe Sub-Pages: Observed Bugs & Samadhan

| Sub-Page | Observed Bugs (Live Dhan Connected Hone Par Bhi) | Exact Samadhan (Kaise Thik Karein) |
| :--- | :--- | :--- |
| **1. `▦ Home`** | Sabhi 4 indices (`NIFTY 25,670`, `BANKNIFTY 63,785.55`, `FINNIFTY 28,635.3`, `SENSEX 83,630.69`) **`+0.00% vs prev close <exact same LTP>`** dikhate hain; P&L me **`109 SAMPLE`** trades (`₹11,73,113.98`) pre-seeded hain. | `/api/quotes` me Dhan quote response ka `ohlc.close` (previous day close) map karein taaki real `% change` nikle. Production build me `109 SAMPLE` seed data aur live P&L metrics ko alag `DEMO_SEED` flag me rakhein aur live mode par clear karein. |
| **2. `◮ Market & Options`** | Watchlist ke 11 stocks `+0.00%` dikhate hain. **Chart Workspace** `● REAL candles` ke sath `simulated demo feed` dikhata hai aur galat stale Key Levels (`Prev Day High 23,796` vs Spot `25,670`) dikhata hai. **Options Chain** 100% simulated hai (`29 Nov 2026` expired date, simulated `PCR 0.97` vs real `0.68`, no `SENSEX`, hardcoded `0.50` OTM LTPs). | (1) Chart levels (`PDH/PDL/S1/R1`) ko live Dhan `/v2/charts/historical` ke last completed candle se compute karein; (2) Options Chain sub-tab ko main dashboard ki tarah **live Dhan `/v2/optionchain` + `/v2/optionchain/expirylist`** endpoints par wire karein (SENSEX `BSE_FNO` support ke sath) aur expired `29 Nov 2026` static list hatayein. |
| **3. `⚡ Signals`** | Post-market `17:35` timestamps; rapid switching par `/api/candles` `ERR_ABORTED (status 0)`; `▤ Strategies` tab me hardcoded `*sample backtest` metrics. | `AbortController` use karke previous pending request cleanly cancel karein (without error banner); market close (`>15:30 IST`) ke baad signal timestamp `15:30 IST` freeze karein; live strategy metrics real backtest store se bind karein. |
| **4. `☾ BTST Engine`** | Daily candle entry price vs live Watchlist LTP me bhari mismatch — e.g., **`TATAMOTORS` Entry `₹891.98` vs Watchlist LTP `₹262.85`** (3.39× mismatch) aur **`ADANIENT` `₹2,281.53` vs `₹2,610`**. | `/btst/ai/api/daily` me hardcoded/stale cached equity history ya wrong security ID mapping hatakar Dhan `/v2/charts/historical` se fresh corporate-action-adjusted daily candles fetch karein aur symbol lookup ko Scrip Master (`NSE_EQ`) ke current `SEM_SMST_SECURITY_ID` se verify karein. |
| **5. `↺ Backtest Lab`** | `▶ Run Backtest` `4 ms` me sirf **synthetic generated candles** par chalta hai (pre-split `RELIANCE ₹2,980–₹3,145` vs live `₹1,349.1`). | Backtest engine me data-source selector (`Dhan Historical Real Candles` vs `Synthetic Demo`) add karein aur default ko live Dhan `/v2/charts/historical` par switch karein. |
| **6. `◉ Paper & Live`** | `Paper` me pre-split holdings (`RELIANCE Avg 2,801 vs 1,349`, `HDFCBANK Avg 1,638 vs 858`). `Live` me `/api/funds` (`400`) & `/api/holdings` (`500`) fail; checklist jhoota `"✓ .env (never in browser)"` dikhata hai. | Server backend par Dhan `GET /v2/fundlimit` (exact Dhan endpoint — `POST` nahi!) aur `GET /v2/holdings` (`headers: { 'access-token': token }` — Client ID required nahi ya exact Dhan v2 auth header format) fix karein; sample holdings hata kar `Reset Paper Account` button dein. |
| **7. `✎ Journal & Analytics`** | Pre-seeded `109 SAMPLE` trades `localStorage` me bhare rehte hain. | Paper/Live real trades ko `SAMPLE` trades se filter/clear karne ka clean toggle dein. |
| **8. `⛨ Risk & System`** | Risk limits sirf UI-only hain (`"enforced on the backend in production"`). | Order placement endpoint (`/btst/ai/api/orders`) par server-side max daily loss, max trades/day, aur kill-switch validation enforce karein. |

---

## 3. Deep-Dive #2: `🪙 Commodities` & `⛏️ MCX Pro` — Issues & Exact Samadhan

### A. `🪙 Commodities` (`#commodities`) Issues & Fixes
1. **Rate-Limit `HTTP 429` (`Displayed Market Depth Unavailable`) & Missing Volume/OI (`6/7` rows `—`):**
   - **Kaaran:** 15-second snapshot polling aur har click par alag `/v2/marketfeed/ltp` + `/v2/marketfeed/quote` calls Dhan ki per-second rate limit tod dete hain.
   - **Samadhan:** Sabhi 7 active MCX Security IDs ko **ek single batched `POST /v2/marketfeed/quote` request** (`{"MCX_COMM": [id1, id2, ..., id7]}`) me har 15–30s par fetch karein aur server bridge par **3–5 second in-memory cache** lagayein. Isse ek hi call me sabhi 7 contracts ka LTP, Volume, OI, aur Selected Depth aa jayega aur `429` khatam hoga.
2. **All MCX Lot Sizes Hardcoded to `1.0`:**
   - **Kaaran:** Scrip master se `SEM_LOT_UNITS` read nahi ho raha ya `1` par fallback ho raha hai.
   - **Samadhan:** Commodity lot-multiplier map (`GOLD`: 100g/1kg variant wise, `SILVER`: 30kg, `CRUDEOIL`: 100 bbl, `NATURALGAS`: 1250 mmBtu, `COPPER`: 2500 kg, `ZINC`: 5000 kg, `ALUMINIUM`: 5000 kg — directly Dhan CSV ke `SEM_LOT_UNITS` column se) bind karein taaki `Risk-Amount Worksheet` aur notional value sahi nikle.
3. **Stale `Multi-Timeframe Condition Matrix` on Contract Switch:**
   - **Kaaran:** Contract dropdown change karne par Chart & Technical Context update hote hain par MTF matrix clear/re-scan nahi hota (`Silver` par `Gold 1,24,340` dikhta rehta hai).
   - **Samadhan:** `onContractChange()` handler me MTF matrix ko turant clear karke auto-trigger `runMtfScan(selectedContract)` call karein.
4. **`1m` RSI = `0.00` in MTF Matrix & `1D` Silver VWAP Distortion (`2,22,656` vs `1,49,495`):**
   - **Samadhan:** MTF scan me `1m` candles ka sufficient lookback (minimum 20–50 bars) fetch karein (direct `1m` chart `59.15` sahi nikalta hai, wahi helper reuse karein); `1D` chart par cumulative multi-month VWAP dikhane ke bajaye session-anchored VWAP ya `20 SMA / EMA` dikhayein.

### B. `⛏️ MCX Pro` (`#mcxpro`) All 5 Sub-Tabs Issues & Fixes
1. **`🧪 Backtest Lab`:** Equity-style `STT 0.01% (sell)` aur `Qty: 1` lagata hai; header `GOLD · 15 · 590 candles` me `m` missing hai. **Samadhan:** MCX CTT cost model (`0.01%` non-agri sell side + MCX exchange txn charges + stamp duty) aur contract lot-size multiplier use karein; label `${tf}` ko `15m` format karein.
2. **`📊 Volume Profile`:** Value Area (`₹1,21,981.20`–`₹1,31,037.20`) `11/15` bins (**~85.8% volume**) cover kar raha hai aur `VAH` top bin par touch karta hai. **Samadhan:** Standard Market Profile algorithm lagayein: `POC` bin se start karke upar aur neeche ke adjacent bins me se zyada volume wale bin ko tab tak add karein jab tak cumulative volume `>= 70%` of total volume na ho jaye.
3. **`🥇 Gold-Silver Ratio`:** Button `"📈 30-candle GSR trend"` likha hai par `60 din` fetch karta hai. **Samadhan:** Button text ya lookback parameter (`days = 30` vs `60`) ko sync karein.
4. **`⚖️ Import Parity`:** Hardcoded stale **`$2,685/oz` COMEX Gold** aur **`₹85.60` USD/INR** ki wajah se **`+53.38%` (`+₹43,283`)** ka fake arbitrage alert dikhata hai. **Samadhan:** COMEX Gold (`GC=F` / free metals/Yahoo bridge endpoint) aur live `USD/INR` rate server proxy (`/btst/api/fx/usdinr`, `/btst/api/comex/gold`) se auto-pull karein, aur jab tak manual input stale ho tab tak `⚠️ Stale Reference Rate` badge dikhayein.

---

## 4. Deep-Dive #3: `MCX Pro` me All-India Stocks List & Filters Kyun Nahi Hain — Aur Kaise Banayein (Step-by-Step Rasta)

### A. Asli Kaaran
- **MCX = Multi Commodity Exchange** (Gold, Silver, Crude, Gas, Metals). `⛏️ MCX Pro` aur `🪙 Commodities` ko sirf `MCX_COMM` segment ke 7 futures ke liye design kiya gaya tha.
- Poore dashboard me **`NSE_EQ` / `BSE_EQ` All-India Equity Stocks screener + multi-filter UI** abhi bana hi nahi hai (`#sector` me sirf NIFTY 50 gainers/losers/10 sectors aate hain, aur `#multi`/`#penny`/`#etf` LLM prompts par depend karte hain).
- **Good News:** Aapke backend par `#aiterm` ne pehle hi dikhaya hai ki **`Scrip master: csv · 10,137 equities`** loaded hai! Yaani All-India stocks ka master database server par pehle se maujood hai.

### B. All-India Equity Screener + Multi-Filters Banane Ka Exact Blueprint
*(Recommendation: `MCX Pro` ko commodities ke liye clean rakhein aur ek naya tab **`🇮🇳 Equity Screener (All NSE/BSE)`** banayein — ya `#mcxpro` me top toggle `⛏️ MCX Commodities | 📈 All-India Stocks` add karein.)*

```text
[1] Server Bridge (/btst/api/equities/master)
    └─ Dhan api-scrip-master.csv filter:
       EXCH_ID == 'NSE' && SEGMENT == 'E' && INSTRUMENT == 'EQUITY'
       + Tag Universe: NIFTY 50 / NIFTY 500 / F&O Eligible (Dhan F&O list se) / All Cash (~2,000+ active NSE EQ)

[2] Batched Live Quote Endpoint (/btst/api/equities/scan?universe=NIFTY500)
    └─ Security IDs ko 100-100 ke chunks me POST /v2/marketfeed/quote par bhejein (with 15s server cache taaki HTTP 429 na aaye)
    └─ Return JSON: symbol, name, sector, ltp, prevClose, changePct, volume, avgVol, rvol, dayHigh, dayLow, 52wHigh, 52wLow

[3] Frontend Search & Multi-Filter Engine (Client-Side Instant Filtering)
    ├─ Search Box: Symbol / Company Name instant search
    ├─ Universe Pill: [All NSE] [NIFTY 50] [NIFTY 500] [F&O Stocks]
    ├─ Sector Dropdown: Banking, IT, Auto, Pharma, Metal, Energy, FMCG, Realty, PSU...
    ├─ Price Filter: <₹100 | ₹100–₹500 | ₹500–₹2000 | >₹2000 | Custom Min–Max
    ├─ Momentum / Tech Filters: Change % (>+2% / <-2%), RVOL (>1.5x / >2x), Near 52W High (<3%), RSI(14) (<30 Oversold / >60 Bullish)
    └─ Click Row -> Chart Workspace / BTST Engine / Option Chain (if F&O) open karein
```

---

## 5. Complete 27-Tab Reference Summary (Quick Lookup)

| # | Tab | Primary Function | Current Live Status |
| :--- | :--- | :--- | :--- |
| 1 | `❓ Ask F&Q` (`#aiqa`) | AI Q&A, Anthropic/Gemini key tester, Screenshot Analyzer | Gemini routing active (`HTTP 400 invalid key`); `🔍 Ask AI` `#oyBtn` se occluded |
| 2 | `🩺 Data Health` (`#health`) | Live feed diagnostics (`56/100`) | Flags missing Change OI, `400` intraday >90d, `429` quotes |
| 3 | `📊 Dashboard` (`#dash`) | Broker setup, Global+India, AI Brain, Gap Predictor, 4 Indices | NIFTY/BNF/SENSEX live; FINNIFTY `₹0`, `+0.00%`, `25%` vs `75/100` mismatch |
| 4 | `🪙 Commodities` (`#commodities`) | 7 MCX Futures, MTF scan, Depth, Risk worksheet | Live LTPs/candles; Depth `429`, Vol/OI `—`, `Lot: 1.0`, stale MTF, `1m RSI 0.00` |
| 5 | `⛏️ MCX Pro` (`#mcxpro`) | Backtest, Paper, Volume Profile, GSR, Import Parity | Backtest/GSR work; stale `$2,685` Import Parity (`+53.38%`), no equity list/filters |
| 6 | `🧠 BTST AI Terminal` (`#aiterm`) | Embedded 8-page AI/Algo suite (`/btst/ai/?embed=1`) | Partial live sync; `/funds 400`, `/holdings 500`, simulated Options, pre-split prices |
| 7 | `🕒 3:15 BTST` (`#btst315`) | 3:15 PM plan, Strike selection, Checklist | Hardcoded `SL 146 / T 189,212,252` even on `AVOID` |
| 8 | `⚡ Multi-TF Signal` (`#signal`) | Multi-TF signals for 4 indices | NIFTY/BNF/SENSEX live; FINNIFTY empty |
| 9 | `🏦 Smart Money` (`#smart`) | NSE FII/DII (`/btst/api/nse/fii-dii -> 200`) | Live EOD works; missing L/S Ratio coerced to `0.00` triggering false `PE↑` |
| 10 | `🎯 Options Hub` (`#options`) | Option Chain, PCR, Max Pain | NIFTY/BNF live; SENSEX/FINNIFTY fallback `0.83`; **`SL 146` > `LTP ₹112` bug** |
| 11–13 | `🚀 Multi-Bagger`, `💎 Penny`, `📈 ETF` | AI screeners (`#multi`, `#penny`, `#etf`) | Properly gated by AI key; failed only on invalid Gemini key (`400`) |
| 14 | `🔄 Sector` (`#sector`) | Live NSE Sectors, Movers, Google News | **100% live without Dhan** (`200 OK`) |
| 15–16 | `🧪 Backtest`, `📋 Trade Log` | Strategy metrics & manual trade log | Clean empty states (`0%`) |
| 17 | `🧮 Calculator` (`#calc`) | P&L & Position Size Calculators | P&L **PASS**; Position Size **FAIL** (`Lot Size` unbound + wrong Risk % formula) |
| 18 | `🌙 BTST Engine` (`#btst`) | Overnight BTST bias, scenarios, pivots | `5/9` vs `4/9` score mismatch; hardcoded `SL 146 / 174`; missing SuperTrend/VIX |
| 19 | `🤖 Auto Advisor` (`#advisor`) | Auto-Advisor v2 (`8 ideas`) | Top card (`37%`, `SL -0.75%`) contradicts Row 1 (`5-star`, `SL -25%`) |
| 20 | `⏰ Pattern Lab` (`#plab`) | Intraday timing & anatomy (`📥 Aaj pull` works) | `Dhan backfill 90d` fails (`400 DH-905`); Expiry `"Mon"` hardcoded |
| 21 | `🕯️ Candlestick & Vol` (`#voltick`) | Pattern & volume watch | Synthetic `0.6%*Spot` options; 16 false post-close `95%` Dojis (`06:15 pm`) |
| 22 | `📐 Fibonacci` (`#fibo`) | 5-Factor Confluence & Smart Alerts | `30m` row missing; `pcr/oi: Not Checked`; inherits false `#voltick` Doji alerts |
| 23–27 | `🌀 Seasonality`, `📒 Journal`, `⚙ Risk`, `📖 Playbook`, `💰 Referral` | Gann Sq-of-9, Journal, Limits, Manual, Referral | Gann math **PASS**; `#ref` `200 OK`; minor right-side widget overlap |

---

## 6. Master Consolidated Bug & Samadhan Matrix (All Remaining Dashboard Fixes)

| Priority | Tab / Area | Issue / Bug | Exact Fix (Samadhan) |
| :--- | :--- | :--- | :--- |
| **P0 (Critical)** | `#options`, `#btst`, `#btst315` | Hardcoded `SL 146 / T1 189 / T2 212 / T3 252` (`SENSEX 83400 PE` par `Entry ₹112` se bada `SL 146`!), aur `AVOID` setup par bhi Entry/SL print hona. | Hardcoded constants delete karein. Live option `LTP` se SL (`optLtp * 0.85`) aur Targets (`1.2x / 1.4x / 1.7x`) compute karein; `AVOID` hone par trade numbers blank/hidden rakhein. |
| **P0 (Critical)** | `#voltick`, `#fibo`, `#oyBtn` | Post-close (`>15:30 IST`) par flat ticks se 16 false `95%` Dojis (`06:15 pm`), synthetic `Spot * 0.006` option prices, Neutral Doji par `PE` recommendation, aur **Yummy AI (`#oyBtn`)** ka inhi broken alerts ko recommend karna. | Market hours guard (`09:15–15:30 IST`) + non-zero candle range guard lagayein; candle close timestamps ko `15:30 IST` par cap karein; live option strike LTP fetch karein; Neutral Doji par trade direction `WAIT` rakhein. |
| **P0 (Critical)** | `#advisor` | Top card (`Conf 37%, SL ₹1135.05`) vs `FRESH IDEAS` Row 1 (`Conf ★★★★★, SL ₹857.75`) me ek hi strike par opposite values. | Ek hi `buildAdvisorIdea()` model se dono UI blocks render karein. |
| **P0 (Critical)** | `#calc` | Position Size `Lot Size` ka `id=""` & `oninput=null`; `dololot()` me `Risk %` ko SL risk ke bajaye full premium par lagana (`Max Lots: 0`). | Unique `id` + `oninput="dololot()"` lagayein aur `maxLots = Math.floor((capital * riskPct / 100) / (Math.abs(premium - stopLoss) * lotSize))` karein. |
| **P1 (High)** | `#plab` & `#dash` | `Dhan backfill 90d` malformed `GET /btst/v2/charts/intraday?...&exchangeSegment=I...` (`HTTP 400 DH-905`); `>90d` `HTTP 400`; `FINNIFTY ₹0` (`#dash`) jabki `#aiterm` me `28,635.3` live hai; index cards `+0.00%`. | `POST /btst/v2/charts/intraday` + `exchangeSegment: "IDX_I"` + 30-day chunk loop use karein; `#aiterm` wala FINNIFTY Security ID main app me copy karein; `ohlc.close` se `% change` calculate karein. |
| **P1 (High)** | `#dash`, `#smart`, `#btst`, `#fibo` | `MOCK DATA HEALTH: 25%` vs `75/100` contradiction; `AI Brain` Smart Money `N/A` vs `India` card `FII ₹604 Cr`; `Broker Connections` banner `"koi broker connected nahi"`; `Global` raw ETF prices (`DIA/QQQ/SPY`) as index names; `Smart Money` L/S `0.00` coercion; `BTST Score 5/9 vs 4/9`; `SENSEX/FINNIFTY` fallback `PCR 0.83`; `#fibo` missing `30m` row + `pcr/oi: Not Checked`. | Single unified `dataHealthScore` store use karein; `India` card FII/DII state ko `AI Brain` se share karein; Global cards par `(ETF)` badge dikhayein; missing L/S & PCR ko `N/A` rakhein; `#btst` header/card ko ek counter se bind karein; `#fibo` me `30m` row & loaded PCR/OI wire karein. |
| **P1 (High)** | Security | Keys plaintext `localStorage` me; browser-direct AI calls; Marketstack `🔒` HTML export me key bake hona; client-only risk limits. | Keys ko encrypted server session / `/btst/api/*` proxy ke peeche rakhein; HTML exports se keys strip karein; risk limits server-side order router par enforce karein. |
| **P2 (Medium)** | UI / Network | `#oyBtn` blocks `🔍 Ask AI`; `#vModeBtn` overlaps `#rfBtn`; sticky navbar covers tabs; `#aiterm` `"BTST AIAI TERMINAL"` typo & false `"slow/blocked"` banner; hero `"25 Tabs"` vs 27; empty Marketstack key par `401`; initial CORS XHR. | Floating widgets ko left-bottom + `padding-bottom: 84px` dein; `#vModeBtn` ko navbar flex me rakhein; iframe `onload` par banner hide karein; empty Marketstack key par pre-flight check lagayein; external XHR ko server proxy se route karein. |

---

## 7. Gemini Key Fix & Free Real-Time Data Alternatives

1. **Gemini `HTTP 400 (API key not valid)` Fix:** [Google AI Studio](https://aistudio.google.com/apikey) se `AIza...` wali valid key bina kisi leading/trailing space aur bina IP/HTTP-referrer block (ya `https://viralytics.co.in/*` whitelist karke) `#aiqa` ke `🆓 Gemini API key` box me daalein. Dashboard ko `saveGeminiKey(val.trim())` use karna chahiye.
2. **Free AI Keys (Anthropic ke Badle):**
   - **Built-in (No Code Change):** **Google Gemini API Key** (`#aiqa`) — Free tier me eligible Flash / Flash-Lite models par **Google Search Grounding** bhi free quota (RPM/RPD) ke andar milti hai (`429` par stop hota hai, bill nahi aata).
   - **Code Edit Option:** **Groq** / **OpenRouter (`:free` models)** for LLM reasoning.
3. **Free Real-Time Market Data (NSE/MCX/Global):**
   - **Already Free & Active (No Key):** `/btst/api/nse/indices`, `/btst/api/nse/fii-dii`, `/btst/api/nse/movers`, `/btst/api/nse/chart-history`, `/btst/api/news`.
   - **DhanHQ:** Trading API ₹0, basic WebSocket active accounts ke liye; Pro historical/Data APIs paid (~₹499–₹999+/month).
   - **100% Free Broker Data Adapters (Bridge me add karne ke liye):** **Shoonya (Finvasia)** (`₹0` brokerage + `₹0` API/live WebSocket), **Angel One SmartAPI** (free live/historical data, static IP required for orders), **Fyers Standard** (free WebSocket/historical), **Upstox** (free base real-time WebSocket).
   - **Global EOD:** **Marketstack Free Tier** (~1,000 req/month EOD).
