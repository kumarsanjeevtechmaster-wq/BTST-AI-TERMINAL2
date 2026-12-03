-- BTST AI Terminal PRO — Additive Historical Market Database Migration
-- SAFETY: Strictly additive (CREATE TABLE IF NOT EXISTS). Never modifies or drops existing
-- auth, user profiles, Razorpay subscription, or referral tables in the BTST Supabase project.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Searchable All-India + US + MCX Instrument Universe
CREATE TABLE IF NOT EXISTS public.instruments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  security_id TEXT NOT NULL,
  exchange TEXT NOT NULL,              -- NSE, BSE, MCX, US
  segment TEXT NOT NULL,               -- NSE_EQ, BSE_EQ, NSE_FNO, BSE_FNO, MCX_COMM, US_EQ, IDX_I
  symbol TEXT NOT NULL,
  display_name TEXT NOT NULL,
  isin TEXT,
  category TEXT NOT NULL DEFAULT 'EQUITY', -- EQUITY, SME, ETF, REIT, INVIT, INDEX, FUTURES, US_STOCK
  sector TEXT,
  industry TEXT,
  market_cap_cr NUMERIC(18,2),
  cap_tier TEXT,                       -- LARGE, MID, SMALL, MICRO
  lot_size INTEGER NOT NULL DEFAULT 1,
  tick_size NUMERIC(10,4) NOT NULL DEFAULT 0.05,
  is_fno BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, SUSPENDED, DELISTED
  previous_symbols JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_instruments_segment_secid UNIQUE (segment, security_id)
);

CREATE INDEX IF NOT EXISTS idx_instruments_symbol ON public.instruments (symbol);
CREATE INDEX IF NOT EXISTS idx_instruments_category_exch ON public.instruments (exchange, category, status);
CREATE INDEX IF NOT EXISTS idx_instruments_sector ON public.instruments (sector);

-- 2. Daily Historical OHLCV Candles (Deduplicated by instrument_id + trading_date)
CREATE TABLE IF NOT EXISTS public.daily_ohlcv (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  instrument_id UUID NOT NULL REFERENCES public.instruments(id) ON DELETE CASCADE,
  trading_date DATE NOT NULL,
  open NUMERIC(16,4) NOT NULL,
  high NUMERIC(16,4) NOT NULL,
  low NUMERIC(16,4) NOT NULL,
  close NUMERIC(16,4) NOT NULL,
  volume BIGINT NOT NULL DEFAULT 0,
  oi BIGINT NOT NULL DEFAULT 0,
  is_adjusted BOOLEAN NOT NULL DEFAULT TRUE,
  source TEXT NOT NULL DEFAULT 'DHAN',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_daily_ohlcv_inst_date UNIQUE (instrument_id, trading_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_ohlcv_lookup ON public.daily_ohlcv (instrument_id, trading_date DESC);

-- 3. Intraday Historical OHLCV Candles (1m, 5m, 15m, 25m, 60m)
CREATE TABLE IF NOT EXISTS public.intraday_ohlcv (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  instrument_id UUID NOT NULL REFERENCES public.instruments(id) ON DELETE CASCADE,
  timeframe TEXT NOT NULL,             -- 1m, 5m, 15m, 25m, 60m
  candle_timestamp TIMESTAMPTZ NOT NULL,
  open NUMERIC(16,4) NOT NULL,
  high NUMERIC(16,4) NOT NULL,
  low NUMERIC(16,4) NOT NULL,
  close NUMERIC(16,4) NOT NULL,
  volume BIGINT NOT NULL DEFAULT 0,
  oi BIGINT NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'DHAN',
  CONSTRAINT uq_intraday_ohlcv_inst_tf_ts UNIQUE (instrument_id, timeframe, candle_timestamp)
);

CREATE INDEX IF NOT EXISTS idx_intraday_ohlcv_lookup ON public.intraday_ohlcv (instrument_id, timeframe, candle_timestamp DESC);

-- 4. Latest Live Quote Snapshots
CREATE TABLE IF NOT EXISTS public.live_quotes (
  instrument_id UUID PRIMARY KEY REFERENCES public.instruments(id) ON DELETE CASCADE,
  ltp NUMERIC(16,4) NOT NULL,
  prev_close NUMERIC(16,4),
  change_abs NUMERIC(16,4),
  change_pct NUMERIC(8,4),
  day_open NUMERIC(16,4),
  day_high NUMERIC(16,4),
  day_low NUMERIC(16,4),
  volume BIGINT DEFAULT 0,
  oi BIGINT DEFAULT 0,
  week_52_high NUMERIC(16,4),
  week_52_low NUMERIC(16,4),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Computed Indicator Snapshots (Synced after candles update)
CREATE TABLE IF NOT EXISTS public.indicator_snapshots (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  instrument_id UUID NOT NULL REFERENCES public.instruments(id) ON DELETE CASCADE,
  timeframe TEXT NOT NULL,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  rsi_14 NUMERIC(8,3),
  macd_line NUMERIC(12,4),
  macd_signal NUMERIC(12,4),
  macd_hist NUMERIC(12,4),
  ema_20 NUMERIC(16,4),
  ema_50 NUMERIC(16,4),
  ema_200 NUMERIC(16,4),
  vwap NUMERIC(16,4),
  supertrend_dir TEXT,
  supertrend_val NUMERIC(16,4),
  adx_14 NUMERIC(8,3),
  atr_14 NUMERIC(16,4),
  bb_upper NUMERIC(16,4),
  bb_lower NUMERIC(16,4),
  rvol NUMERIC(8,3),
  trend_score INTEGER,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT uq_indicator_snap_inst_tf UNIQUE (instrument_id, timeframe)
);

-- 6. Fundamentals Snapshot
CREATE TABLE IF NOT EXISTS public.stock_fundamentals (
  instrument_id UUID PRIMARY KEY REFERENCES public.instruments(id) ON DELETE CASCADE,
  pe_ratio NUMERIC(10,2),
  pb_ratio NUMERIC(10,2),
  roe_pct NUMERIC(10,2),
  debt_to_equity NUMERIC(10,2),
  dividend_yield NUMERIC(8,2),
  market_cap_cr NUMERIC(18,2),
  source TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Corporate Actions (Fixes pre-split / demerger price mismatches)
CREATE TABLE IF NOT EXISTS public.corporate_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instrument_id UUID NOT NULL REFERENCES public.instruments(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,           -- SPLIT, BONUS, DIVIDEND, DEMERGER, SYMBOL_CHANGE
  ex_date DATE NOT NULL,
  ratio_text TEXT,
  adjustment_factor NUMERIC(12,6) NOT NULL DEFAULT 1.0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. AI Stock Analysis Reports (Grounded in stored OHLCV & indicator snapshots)
CREATE TABLE IF NOT EXISTS public.ai_stock_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instrument_id UUID NOT NULL REFERENCES public.instruments(id) ON DELETE CASCADE,
  user_id UUID,
  provider TEXT NOT NULL,              -- GEMINI, ANTHROPIC
  data_timestamp TIMESTAMPTZ NOT NULL,
  trend TEXT,
  setup_quality TEXT,
  bullish_scenario TEXT,
  bearish_scenario TEXT,
  invalidation_conditions TEXT,
  report_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Historical Backfill & Incremental Sync Job Tracker
CREATE TABLE IF NOT EXISTS public.data_sync_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type TEXT NOT NULL,              -- SCRIP_MASTER, DAILY_BACKFILL, INTRADAY_BACKFILL, GAP_REPAIR
  segment TEXT,
  timeframe TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING', -- PENDING, RUNNING, COMPLETED, FAILED
  total_items INTEGER NOT NULL DEFAULT 0,
  processed_items INTEGER NOT NULL DEFAULT 0,
  failed_items INTEGER NOT NULL DEFAULT 0,
  error_log JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. User Watchlists
CREATE TABLE IF NOT EXISTS public.watchlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL DEFAULT 'Default Watchlist',
  instrument_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Saved Screener Presets
CREATE TABLE IF NOT EXISTS public.saved_screeners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  filters JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Viralytics Signal Audit Trail & Paper Positions
CREATE TABLE IF NOT EXISTS public.terminal_signals_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  instrument_id UUID REFERENCES public.instruments(id) ON DELETE SET NULL,
  symbol TEXT NOT NULL,
  strategy_id TEXT NOT NULL,
  direction TEXT NOT NULL,             -- BUY, SELL, CE, PE
  entry_price NUMERIC(16,4) NOT NULL,
  stop_loss NUMERIC(16,4) NOT NULL,
  target_price NUMERIC(16,4) NOT NULL,
  confidence INTEGER,
  action_taken TEXT NOT NULL DEFAULT 'GENERATED', -- GENERATED, EXECUTED, SKIPPED, EXITED
  outcome_pnl NUMERIC(16,2),
  signal_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);
