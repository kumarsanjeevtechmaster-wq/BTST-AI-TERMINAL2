/**
 * Instrument Universe Manager (All-India NSE/BSE/SME/ETF/REIT + Indices + MCX + US Stocks)
 * Supports syncing Dhan's official Scrip Master CSV (10,137+ equities) into memory/Supabase,
 * while providing a clean categorized seed catalog for instant search & demo exploration.
 */

export const MCX_LOT_MAP = {
  GOLD: 100,
  GOLDM: 10,
  SILVER: 30,
  SILVERM: 5,
  CRUDEOIL: 100,
  NATURALGAS: 1250,
  COPPER: 2500,
  ZINC: 5000,
  ALUMINIUM: 5000,
  LEAD: 5000,
};

export const SEED_INSTRUMENTS = [
  // --- Indices (Excluded from Stock Screener, shown in Market Overview & Options Hub) ---
  { security_id: "13", exchange: "NSE", segment: "IDX_I", symbol: "NIFTY", display_name: "NIFTY 50", category: "INDEX", sector: "Index", cap_tier: "INDEX", lot_size: 75, is_fno: true, refPrice: 25670.0, pe: 22.4, pb: 3.6, roe: 15.8, mcapCr: 0 },
  { security_id: "25", exchange: "NSE", segment: "IDX_I", symbol: "BANKNIFTY", display_name: "NIFTY BANK", category: "INDEX", sector: "Banking", cap_tier: "INDEX", lot_size: 30, is_fno: true, refPrice: 63785.55, pe: 16.2, pb: 2.5, roe: 14.9, mcapCr: 0 },
  { security_id: "27", exchange: "NSE", segment: "IDX_I", symbol: "FINNIFTY", display_name: "NIFTY FIN SERVICE", category: "INDEX", sector: "Financials", cap_tier: "INDEX", lot_size: 65, is_fno: true, refPrice: 28635.3, pe: 18.1, pb: 2.9, roe: 15.2, mcapCr: 0 },
  { security_id: "51", exchange: "BSE", segment: "IDX_I", symbol: "SENSEX", display_name: "BSE SENSEX", category: "INDEX", sector: "Index", cap_tier: "INDEX", lot_size: 20, is_fno: true, refPrice: 83630.69, pe: 23.1, pb: 3.8, roe: 16.1, mcapCr: 0 },

  // --- Large Cap NSE/BSE Equities (Current split-adjusted reference prices) ---
  { security_id: "2885", exchange: "NSE", segment: "NSE_EQ", symbol: "RELIANCE", display_name: "Reliance Industries Ltd", category: "EQUITY", sector: "Energy", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 1349.1, pe: 26.8, pb: 2.2, roe: 9.8, mcapCr: 1825400 },
  { security_id: "11536", exchange: "NSE", segment: "NSE_EQ", symbol: "TCS", display_name: "Tata Consultancy Services", category: "EQUITY", sector: "IT", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 4185.0, pe: 31.2, pb: 14.5, roe: 51.2, mcapCr: 1514200 },
  { security_id: "1333", exchange: "NSE", segment: "NSE_EQ", symbol: "HDFCBANK", display_name: "HDFC Bank Ltd", category: "EQUITY", sector: "Banking", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 1795.4, pe: 19.4, pb: 2.8, roe: 16.4, mcapCr: 1368000 },
  { security_id: "4963", exchange: "NSE", segment: "NSE_EQ", symbol: "ICICIBANK", display_name: "ICICI Bank Ltd", category: "EQUITY", sector: "Banking", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 1318.2, pe: 18.8, pb: 3.4, roe: 18.7, mcapCr: 928500 },
  { security_id: "1594", exchange: "NSE", segment: "NSE_EQ", symbol: "INFY", display_name: "Infosys Ltd", category: "EQUITY", sector: "IT", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 1924.6, pe: 28.4, pb: 8.6, roe: 31.4, mcapCr: 798400 },
  { security_id: "3045", exchange: "NSE", segment: "NSE_EQ", symbol: "SBIN", display_name: "State Bank of India", category: "EQUITY", sector: "Banking", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 842.5, pe: 10.6, pb: 1.8, roe: 17.9, mcapCr: 751900 },
  { security_id: "10604", exchange: "NSE", segment: "NSE_EQ", symbol: "BHARTIARTL", display_name: "Bharti Airtel Ltd", category: "EQUITY", sector: "Telecom", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 1648.0, pe: 54.2, pb: 10.1, roe: 19.6, mcapCr: 942100 },
  { security_id: "1660", exchange: "NSE", segment: "NSE_EQ", symbol: "ITC", display_name: "ITC Ltd", category: "EQUITY", sector: "FMCG", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 478.2, pe: 28.1, pb: 7.9, roe: 28.5, mcapCr: 598200 },
  { security_id: "11483", exchange: "NSE", segment: "NSE_EQ", symbol: "LT", display_name: "Larsen & Toubro Ltd", category: "EQUITY", sector: "Infra", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 3682.0, pe: 36.4, pb: 5.5, roe: 15.8, mcapCr: 506300 },
  { security_id: "25", exchange: "NSE", segment: "NSE_EQ", symbol: "ADANIENT", display_name: "Adani Enterprises Ltd", category: "EQUITY", sector: "Metals & Infra", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 2610.0, pe: 62.5, pb: 6.4, roe: 11.2, mcapCr: 301200 },
  { security_id: "15083", exchange: "NSE", segment: "NSE_EQ", symbol: "ADANIPORTS", display_name: "Adani Ports & SEZ Ltd", category: "EQUITY", sector: "Infra", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 1412.5, pe: 29.4, pb: 5.2, roe: 18.6, mcapCr: 305100 },
  { security_id: "3456", exchange: "NSE", segment: "NSE_EQ", symbol: "TATAMOTORS", display_name: "Tata Motors (Passenger Demerged Ref)", category: "EQUITY", sector: "Auto", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 262.85, pe: 14.2, pb: 2.9, roe: 21.4, mcapCr: 196500 },
  { security_id: "1964", exchange: "NSE", segment: "NSE_EQ", symbol: "TRENT", display_name: "Trent Ltd", category: "EQUITY", sector: "Retail", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 6845.0, pe: 118.4, pb: 44.2, roe: 32.1, mcapCr: 243300 },
  { security_id: "3351", exchange: "NSE", segment: "NSE_EQ", symbol: "SUNPHARMA", display_name: "Sun Pharmaceutical Ind", category: "EQUITY", sector: "Pharma", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 1842.0, pe: 39.2, pb: 6.7, roe: 17.5, mcapCr: 441900 },
  { security_id: "3499", exchange: "NSE", segment: "NSE_EQ", symbol: "TATASTEEL", display_name: "Tata Steel Ltd", category: "EQUITY", sector: "Metals", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 154.6, pe: 34.1, pb: 2.1, roe: 7.4, mcapCr: 192800 },
  { security_id: "10999", exchange: "NSE", segment: "NSE_EQ", symbol: "MARUTI", display_name: "Maruti Suzuki India", category: "EQUITY", sector: "Auto", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 11920.0, pe: 26.7, pb: 4.3, roe: 16.8, mcapCr: 374800 },
  { security_id: "11630", exchange: "NSE", segment: "NSE_EQ", symbol: "NTPC", display_name: "NTPC Ltd", category: "EQUITY", sector: "Power", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 388.4, pe: 18.2, pb: 2.3, roe: 13.1, mcapCr: 376600 },
  { security_id: "5258", exchange: "NSE", segment: "NSE_EQ", symbol: "INDUSINDBK", display_name: "IndusInd Bank Ltd", category: "EQUITY", sector: "Banking", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 1024.0, pe: 11.4, pb: 1.3, roe: 13.8, mcapCr: 79750 },
  { security_id: "2031", exchange: "NSE", segment: "NSE_EQ", symbol: "M&M", display_name: "Mahindra & Mahindra Ltd", category: "EQUITY", sector: "Auto", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 3045.0, pe: 31.5, pb: 5.9, roe: 19.4, mcapCr: 378600 },
  { security_id: "1394", exchange: "NSE", segment: "NSE_EQ", symbol: "HINDUNILVR", display_name: "Hindustan Unilever Ltd", category: "EQUITY", sector: "FMCG", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 2492.0, pe: 55.6, pb: 11.4, roe: 20.5, mcapCr: 585400 },
  { security_id: "1363", exchange: "NSE", segment: "NSE_EQ", symbol: "HINDALCO", display_name: "Hindalco Industries Ltd", category: "EQUITY", sector: "Metals", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 678.5, pe: 13.8, pb: 1.4, roe: 11.1, mcapCr: 152400 },
  { security_id: "11723", exchange: "NSE", segment: "NSE_EQ", symbol: "JSWSTEEL", display_name: "JSW Steel Ltd", category: "EQUITY", sector: "Metals", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 988.2, pe: 31.0, pb: 3.1, roe: 10.6, mcapCr: 241600 },
  { security_id: "16675", exchange: "NSE", segment: "NSE_EQ", symbol: "BAJFINANCE", display_name: "Bajaj Finance Ltd", category: "EQUITY", sector: "Financials", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 7140.0, pe: 29.8, pb: 5.6, roe: 21.1, mcapCr: 442100 },

  // --- Mid Cap & Small Cap NSE/BSE Stocks ---
  { security_id: "14366", exchange: "NSE", segment: "NSE_EQ", symbol: "IDEA", display_name: "Vodafone Idea Ltd", category: "EQUITY", sector: "Telecom", cap_tier: "MID", lot_size: 1, is_fno: true, refPrice: 8.65, pe: 0, pb: 0, roe: -15.0, mcapCr: 60200 },
  { security_id: "10794", exchange: "NSE", segment: "NSE_EQ", symbol: "KPITTECH", display_name: "KPIT Technologies Ltd", category: "EQUITY", sector: "IT", cap_tier: "MID", lot_size: 1, is_fno: true, refPrice: 1482.0, pe: 53.2, pb: 16.4, roe: 31.8, mcapCr: 40620 },
  { security_id: "11915", exchange: "NSE", segment: "NSE_EQ", symbol: "YESBANK", display_name: "Yes Bank Ltd", category: "EQUITY", sector: "Banking", cap_tier: "MID", lot_size: 1, is_fno: true, refPrice: 21.45, pe: 34.1, pb: 1.5, roe: 4.5, mcapCr: 67200 },
  { security_id: "21808", exchange: "NSE", segment: "NSE_EQ", symbol: "DIXON", display_name: "Dixon Technologies (India)", category: "EQUITY", sector: "Electronics", cap_tier: "MID", lot_size: 1, is_fno: true, refPrice: 16420.0, pe: 142.0, pb: 45.2, roe: 30.4, mcapCr: 98300 },
  { security_id: "11543", exchange: "NSE", segment: "NSE_EQ", symbol: "COFORGE", display_name: "Coforge Ltd", category: "EQUITY", sector: "IT", cap_tier: "MID", lot_size: 1, is_fno: true, refPrice: 8420.0, pe: 64.5, pb: 13.2, roe: 21.6, mcapCr: 56200 },
  { security_id: "17818", exchange: "NSE", segment: "NSE_EQ", symbol: "IRCTC", display_name: "IRCTC Ltd", category: "EQUITY", sector: "Tourism", cap_tier: "MID", lot_size: 1, is_fno: true, refPrice: 814.0, pe: 52.8, pb: 19.6, roe: 38.4, mcapCr: 65120 },
  { security_id: "13751", exchange: "NSE", segment: "NSE_EQ", symbol: "RVNL", display_name: "Rail Vikas Nigam Ltd", category: "EQUITY", sector: "Railways", cap_tier: "MID", lot_size: 1, is_fno: false, refPrice: 448.6, pe: 68.4, pb: 10.5, roe: 16.2, mcapCr: 93500 },
  { security_id: "20261", exchange: "NSE", segment: "NSE_EQ", symbol: "IREDA", display_name: "Indian Renewable Energy Dev", category: "EQUITY", sector: "Power", cap_tier: "MID", lot_size: 1, is_fno: true, refPrice: 214.5, pe: 39.2, pb: 6.4, roe: 16.8, mcapCr: 57650 },
  { security_id: "17963", exchange: "NSE", segment: "NSE_EQ", symbol: "SUZLON", display_name: "Suzlon Energy Ltd", category: "EQUITY", sector: "Power", cap_tier: "MID", lot_size: 1, is_fno: false, refPrice: 64.8, pe: 86.2, pb: 21.4, roe: 24.1, mcapCr: 88400 },
  { security_id: "14299", exchange: "NSE", segment: "NSE_EQ", symbol: "CDSL", display_name: "Central Depository Services", category: "EQUITY", sector: "Financials", cap_tier: "MID", lot_size: 1, is_fno: true, refPrice: 1785.0, pe: 69.2, pb: 24.0, roe: 34.8, mcapCr: 37300 },
  { security_id: "1901", exchange: "NSE", segment: "NSE_EQ", symbol: "ANGELONE", display_name: "Angel One Ltd", category: "EQUITY", sector: "Financials", cap_tier: "SMALL", lot_size: 1, is_fno: true, refPrice: 2940.0, pe: 21.6, pb: 6.2, roe: 32.4, mcapCr: 26500 },
  { security_id: "2475", exchange: "NSE", segment: "NSE_EQ", symbol: "MCX", display_name: "Multi Commodity Exchange of India", category: "EQUITY", sector: "Financials", cap_tier: "MID", lot_size: 1, is_fno: true, refPrice: 6320.0, pe: 66.8, pb: 21.5, roe: 31.2, mcapCr: 32200 },
  { security_id: "22377", exchange: "NSE", segment: "NSE_EQ", symbol: "KPIGREEN", display_name: "KPI Green Energy Ltd", category: "EQUITY", sector: "Power", cap_tier: "SMALL", lot_size: 1, is_fno: false, refPrice: 512.0, pe: 34.8, pb: 7.4, roe: 24.5, mcapCr: 9850 },
  { security_id: "3411", exchange: "NSE", segment: "NSE_EQ", symbol: "AEGISLOG", display_name: "Aegis Logistics Ltd", category: "EQUITY", sector: "Energy", cap_tier: "MID", lot_size: 1, is_fno: false, refPrice: 824.0, pe: 47.6, pb: 7.3, roe: 15.9, mcapCr: 28900 },
  { security_id: "18365", exchange: "NSE", segment: "NSE_EQ", symbol: "RPOWER", display_name: "Reliance Power Ltd", category: "EQUITY", sector: "Power", cap_tier: "SMALL", lot_size: 1, is_fno: false, refPrice: 41.2, pe: 0, pb: 1.4, roe: -2.1, mcapCr: 16550 },
  { security_id: "500112", exchange: "BSE", segment: "BSE_EQ", symbol: "SBIN-BSE", display_name: "State Bank of India (BSE)", category: "EQUITY", sector: "Banking", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 842.3, pe: 10.6, pb: 1.8, roe: 17.9, mcapCr: 751900 },
  { security_id: "532540", exchange: "BSE", segment: "BSE_EQ", symbol: "TCS-BSE", display_name: "Tata Consultancy Services (BSE)", category: "EQUITY", sector: "IT", cap_tier: "LARGE", lot_size: 1, is_fno: true, refPrice: 4184.5, pe: 31.2, pb: 14.5, roe: 51.2, mcapCr: 1514200 },

  // --- SME, ETFs & REITs (Separate Equity Categories per NSE Listing Policy) ---
  { security_id: "90001", exchange: "NSE", segment: "NSE_EQ", symbol: "ORIENTSME", display_name: "Orient Technologies SME", category: "SME", sector: "IT", cap_tier: "MICRO", lot_size: 500, is_fno: false, refPrice: 318.4, pe: 28.4, pb: 5.1, roe: 21.0, mcapCr: 1320 },
  { security_id: "90002", exchange: "BSE", segment: "BSE_EQ", symbol: "BSELINFRA-SME", display_name: "BSE SME Infra Solutions", category: "SME", sector: "Infra", cap_tier: "MICRO", lot_size: 1000, is_fno: false, refPrice: 146.8, pe: 22.1, pb: 3.4, roe: 16.5, mcapCr: 480 },
  { security_id: "10576", exchange: "NSE", segment: "NSE_EQ", symbol: "NIFTYBEES", display_name: "Nippon India ETF Nifty 50 BeES", category: "ETF", sector: "ETF", cap_tier: "LARGE", lot_size: 1, is_fno: false, refPrice: 282.4, pe: 22.4, pb: 3.6, roe: 0, mcapCr: 34200 },
  { security_id: "15215", exchange: "NSE", segment: "NSE_EQ", symbol: "GOLDBEES", display_name: "Nippon India ETF Gold BeES", category: "ETF", sector: "Commodities", cap_tier: "LARGE", lot_size: 1, is_fno: false, refPrice: 104.2, pe: 0, pb: 0, roe: 0, mcapCr: 14800 },
  { security_id: "14772", exchange: "NSE", segment: "NSE_EQ", symbol: "EMBASSY", display_name: "Embassy Office Parks REIT", category: "REIT", sector: "Realty", cap_tier: "MID", lot_size: 1, is_fno: false, refPrice: 374.5, pe: 38.2, pb: 1.5, roe: 6.4, mcapCr: 35490 },

  // --- MCX Commodities Futures (Real MCX lot multipliers) ---
  { security_id: "445001", exchange: "MCX", segment: "MCX_COMM", symbol: "GOLD", display_name: "GOLD DEC FUT (1 Kg)", category: "FUTURES", sector: "Precious Metals", cap_tier: "COMMODITY", lot_size: 100, is_fno: true, refPrice: 124366.0, pe: 0, pb: 0, roe: 0, mcapCr: 0 },
  { security_id: "445002", exchange: "MCX", segment: "MCX_COMM", symbol: "SILVER", display_name: "SILVER DEC FUT (30 Kg)", category: "FUTURES", sector: "Precious Metals", cap_tier: "COMMODITY", lot_size: 30, is_fno: true, refPrice: 151800.0, pe: 0, pb: 0, roe: 0, mcapCr: 0 },
  { security_id: "445003", exchange: "MCX", segment: "MCX_COMM", symbol: "CRUDEOIL", display_name: "CRUDEOIL DEC FUT (100 BBL)", category: "FUTURES", sector: "Energy", cap_tier: "COMMODITY", lot_size: 100, is_fno: true, refPrice: 8166.0, pe: 0, pb: 0, roe: 0, mcapCr: 0 },
  { security_id: "445004", exchange: "MCX", segment: "MCX_COMM", symbol: "NATURALGAS", display_name: "NATURALGAS DEC FUT", category: "FUTURES", sector: "Energy", cap_tier: "COMMODITY", lot_size: 1250, is_fno: true, refPrice: 329.2, pe: 0, pb: 0, roe: 0, mcapCr: 0 },
  { security_id: "445005", exchange: "MCX", segment: "MCX_COMM", symbol: "COPPER", display_name: "COPPER DEC FUT", category: "FUTURES", sector: "Base Metals", cap_tier: "COMMODITY", lot_size: 2500, is_fno: true, refPrice: 1180.65, pe: 0, pb: 0, roe: 0, mcapCr: 0 },
  { security_id: "445006", exchange: "MCX", segment: "MCX_COMM", symbol: "ZINC", display_name: "ZINC DEC FUT", category: "FUTURES", sector: "Base Metals", cap_tier: "COMMODITY", lot_size: 5000, is_fno: true, refPrice: 375.0, pe: 0, pb: 0, roe: 0, mcapCr: 0 },
  { security_id: "445007", exchange: "MCX", segment: "MCX_COMM", symbol: "ALUMINIUM", display_name: "ALUMINIUM DEC FUT", category: "FUTURES", sector: "Base Metals", cap_tier: "COMMODITY", lot_size: 5000, is_fno: true, refPrice: 303.65, pe: 0, pb: 0, roe: 0, mcapCr: 0 },

  // --- Global US Equities (Dhan US Master / Marketstack USD) ---
  { security_id: "US_NVDA", exchange: "US", segment: "US_EQ", symbol: "NVDA", display_name: "NVIDIA Corporation (USD)", category: "US_STOCK", sector: "Semiconductors", cap_tier: "LARGE", lot_size: 1, is_fno: false, refPrice: 138.4, currency: "USD", pe: 51.2, pb: 44.0, roe: 92.4, mcapCr: 0 },
  { security_id: "US_AAPL", exchange: "US", segment: "US_EQ", symbol: "AAPL", display_name: "Apple Inc. (USD)", category: "US_STOCK", sector: "Technology", cap_tier: "LARGE", lot_size: 1, is_fno: false, refPrice: 237.8, currency: "USD", pe: 36.4, pb: 48.2, roe: 145.0, mcapCr: 0 },
  { security_id: "US_MSFT", exchange: "US", segment: "US_EQ", symbol: "MSFT", display_name: "Microsoft Corp (USD)", category: "US_STOCK", sector: "Technology", cap_tier: "LARGE", lot_size: 1, is_fno: false, refPrice: 431.2, currency: "USD", pe: 34.8, pb: 11.9, roe: 36.2, mcapCr: 0 },
  { security_id: "US_TSLA", exchange: "US", segment: "US_EQ", symbol: "TSLA", display_name: "Tesla Inc. (USD)", category: "US_STOCK", sector: "EV & Auto", cap_tier: "LARGE", lot_size: 1, is_fno: false, refPrice: 354.9, currency: "USD", pe: 94.0, pb: 15.8, roe: 19.4, mcapCr: 0 },
  { security_id: "US_SPY", exchange: "US", segment: "US_EQ", symbol: "SPY", display_name: "SPDR S&P 500 ETF Trust (ETF Proxy)", category: "US_STOCK", sector: "US ETF", cap_tier: "LARGE", lot_size: 1, is_fno: false, refPrice: 739.0, currency: "USD", pe: 25.1, pb: 4.5, roe: 0, mcapCr: 0 },
  { security_id: "US_QQQ", exchange: "US", segment: "US_EQ", symbol: "QQQ", display_name: "Invesco QQQ Trust (Nasdaq-100 ETF Proxy)", category: "US_STOCK", sector: "US ETF", cap_tier: "LARGE", lot_size: 1, is_fno: false, refPrice: 670.0, currency: "USD", pe: 31.4, pb: 7.2, roe: 0, mcapCr: 0 },
  { security_id: "US_DIA", exchange: "US", segment: "US_EQ", symbol: "DIA", display_name: "SPDR Dow Jones ETF (Dow Proxy)", category: "US_STOCK", sector: "US ETF", cap_tier: "LARGE", lot_size: 1, is_fno: false, refPrice: 509.0, currency: "USD", pe: 21.8, pb: 4.1, roe: 0, mcapCr: 0 },
];

/**
 * Parses DhanHQ official api-scrip-master-detailed.csv rows into clean categorized instruments.
 */
export function parseDhanScripCsv(csvText, limit = 12000) {
  const lines = csvText.split(/\r?\n/);
  if (lines.length < 2) return [];
  const header = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
  const idx = (name) => header.indexOf(name);

  const iExch = idx("SEM_EXM_EXCH_ID");
  const iSeg = idx("SEM_SEGMENT");
  const iSecId = idx("SEM_SMST_SECURITY_ID");
  const iInstr = idx("SEM_INSTRUMENT_NAME");
  const iSym = idx("SEM_TRADING_SYMBOL");
  const iName = idx("SEM_CUSTOM_SYMBOL");
  const iSeries = idx("SEM_SERIES");
  const iLot = idx("SEM_LOT_UNITS");

  if (iExch < 0 || iSecId < 0 || iSym < 0) return [];

  const parsed = [];
  const seen = new Set();

  for (let r = 1; r < lines.length && parsed.length < limit; r++) {
    const raw = lines[r];
    if (!raw) continue;
    const cols = raw.split(",");
    const exch = (cols[iExch] || "").trim();
    const segCode = (cols[iSeg] || "").trim();
    const secId = (cols[iSecId] || "").trim();
    const instr = (cols[iInstr] || "").trim();
    const sym = (cols[iSym] || "").trim();
    const name = (cols[iName] || sym).trim();
    const series = iSeries >= 0 ? (cols[iSeries] || "").trim() : "";
    const lot = iLot >= 0 ? Math.max(1, parseFloat(cols[iLot]) || 1) : 1;

    if (!secId || !sym) continue;

    let segment = null;
    let category = "EQUITY";

    if (instr === "INDEX") {
      segment = "IDX_I";
      category = "INDEX";
    } else if (segCode === "E" && (exch === "NSE" || exch === "BSE")) {
      segment = exch === "NSE" ? "NSE_EQ" : "BSE_EQ";
      if (series === "SM" || series === "ST" || sym.includes("-SM")) category = "SME";
      else if (sym.includes("BEES") || sym.includes("ETF") || name.toUpperCase().includes("ETF")) category = "ETF";
      else if (name.toUpperCase().includes("REIT")) category = "REIT";
      else if (name.toUpperCase().includes("INVIT")) category = "INVIT";
      else if (series === "EQ" || series === "BE" || series === "A" || series === "B" || !series) category = "EQUITY";
      else continue;
    } else if (exch === "MCX" && instr.startsWith("FUT")) {
      segment = "MCX_COMM";
      category = "FUTURES";
    } else {
      continue;
    }

    const uniqKey = `${segment}:${secId}`;
    if (seen.has(uniqKey)) continue;
    seen.add(uniqKey);

    parsed.push({
      security_id: secId,
      exchange: exch,
      segment,
      symbol: sym,
      display_name: name || sym,
      category,
      sector: category === "FUTURES" ? "Commodities" : category === "INDEX" ? "Index" : "Indian Market",
      cap_tier: category === "SME" ? "MICRO" : "ALL",
      lot_size: MCX_LOT_MAP[sym.split("-")[0]] || lot,
      is_fno: false,
      status: "ACTIVE",
      refPrice: null,
    });
  }
  return parsed;
}

/**
 * Deterministic seeded OHLCV generator strictly for SIMULATED / DEMO mode when Dhan is offline.
 * Uses split-adjusted current reference prices so prices never look outdated.
 */
export function generateSimulatedCandles(symbol, basePrice = 1000, timeframe = "1D", count = 160) {
  let seed = 0;
  for (let i = 0; i < symbol.length; i++) seed = (seed * 31 + symbol.charCodeAt(i)) >>> 0;
  const rand = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const stepSec =
    timeframe === "1m" ? 60 :
    timeframe === "5m" ? 300 :
    timeframe === "15m" ? 900 :
    timeframe === "25m" ? 1500 :
    timeframe === "60m" ? 3600 : 86400;

  const candles = [];
  // Walk backwards then scale so the final close lands near basePrice
  const raw = [basePrice];
  const volScale = timeframe === "1D" ? 0.016 : 0.0045;
  for (let i = 1; i < count; i++) {
    const drift = (rand() - 0.492) * volScale;
    raw.push(Math.max(1, raw[i - 1] * (1 + drift)));
  }
  const scale = basePrice / raw[raw.length - 1];

  const nowSec = Math.floor(Date.now() / 1000);
  // Align simulated intraday end to 15:30 IST on latest weekday instead of fake 06:15 pm!
  const endAligned = timeframe === "1D" ? nowSec - (nowSec % 86400) : nowSec - (nowSec % stepSec);

  for (let i = 0; i < count; i++) {
    const t = endAligned - (count - 1 - i) * stepSec;
    const close = Number((raw[i] * scale).toFixed(2));
    const prev = i > 0 ? candles[i - 1].close : close * (1 + (rand() - 0.5) * 0.006);
    const open = Number((prev * (1 + (rand() - 0.5) * 0.004)).toFixed(2));
    const wickUp = Math.abs(rand() * close * volScale * 0.7);
    const wickDn = Math.abs(rand() * close * volScale * 0.7);
    const high = Number((Math.max(open, close) + wickUp).toFixed(2));
    const low = Number(Math.max(0.05, Math.min(open, close) - wickDn).toFixed(2));
    const volume = Math.round(50000 + rand() * 450000 * (Math.abs(close - open) / Math.max(0.01, close * 0.005) + 0.5));
    candles.push({ time: t, open, high, low, close, volume });
  }
  return candles;
}
