# BTST·VIRALYTICS AI Terminal PRO (Viralytics Overlay + DhanHQ v2 + All-India Screener)

Reconstructed, standalone & embeddable (`?embed=1`) stock-market research and execution terminal built to replace the broken `/btst/ai/` iframe inside `https://viralytics.co.in/btst/app.html#aiterm` without touching existing login, Supabase user profiles, Razorpay subscriptions, or referral tables.

## Key Capabilities Included
- **Viralytics Overlay & One-Tap Workflows:**
  - All 8 Curated Viralytics Intraday Strategies (`Scalping Pulse`, `Prime Scalper EMA`, `Inside Candle`, `Mean Reversion Bollinger`, `EMA Cross 9/21`, `SwingKing Sniper`, `Traffic Light OCO`, `Booming Bulls Supertrend`) + 4 BTST Overnight Engines.
  - Chart Overlay Bar with multi-strategy `Apply` toggles, TP/SL price lines drawn directly on the candlestick chart, floating `Suggested Setup | One-Tap Ticket` pill, pre-filled manual-confirmation order ticket, `Your Positions` (`Active` / `Completed` + `Exit`), and `Signal Log / Audit Trail`.
- **All-India + Global + MCX Universe:**
  - Categorized Equity (`NSE_EQ`, `BSE_EQ`), `SME`, `ETF`, `REIT`, `MCX_COMM` (with real MCX lot multipliers), and `US_EQ` (USD) registry + `POST /api/scripmaster/sync` to pull Dhan's official `10,137+` equity Scrip Master CSV.
  - Excludes `INDEX` instruments from the Stock Screener while keeping NIFTY, BANKNIFTY, FINNIFTY, and SENSEX in Market Overview & Options Hub.
- **25+ Reusable Technical Indicators (`lib/indicators.js`):**
  - `SMA`, `EMA`, `WMA`, session-anchored `VWAP`, `Supertrend`, `ADX (+DI/-DI)`, `Ichimoku`, `Parabolic SAR`, `RSI`, `MACD`, `Stochastic`, `StochRSI`, `CCI`, `ROC`, `Williams %R`, `Bollinger Bands`, `ATR`, `Keltner`, `Donchian`, `OBV`, `MFI`, `CMF`, `RVOL`, `70% Market Profile Volume Profile`, `Pivot Points`, `Fibonacci`, and **fixed SL-based Position Size Calculator**.
- **Audited Bug Fixes Built-In:**
  - Dhan `GET /v2/fundlimit` (fixed from `POST`), `GET /v2/holdings`, batched `POST /v2/marketfeed/quote` with 4s cache (prevents `HTTP 429`), 60-day chunked `/v2/charts/intraday` (prevents `>90d DH-905`), dynamic Option Chain SL/TP (fixes `SL 146 > Entry ₹112`), zero-range flat-candle guard (prevents post-close fake `95%` Dojis), live FX USD/INR Import Parity, and clean Paper Wallet (`0` pre-seeded `109 SAMPLE` trades).

## Quick Start
```bash
cp .env.example .env
# Add DHAN_CLIENT_ID, DHAN_ACCESS_TOKEN, GEMINI_API_KEY (optional for demo mode)
npm start
# Open http://127.0.0.1:3099 (or http://127.0.0.1:3099/?embed=1)
```

## Run Automated Tests
```bash
npm test
```

## Merge Into Existing BTST Dashboard (`viralytics.co.in/btst/app.html`)
1. Run `supabase/migrations/001_btst_ai_terminal_schema.sql` in your existing Supabase SQL Editor (strictly additive `CREATE TABLE IF NOT EXISTS` — safe for existing auth/Razorpay/referral tables).
2. Mount this server behind `/btst/ai/` (or run its routes on your existing Node/Render service) and point `#aiterm` iframe to `/btst/ai/?embed=1`.
3. Remove the parent wrapper's false `"⚠️ terminal slow/blocked"` banner once the iframe fires `onload`.
