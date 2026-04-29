export const schemaSql = `
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS markets (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  slug TEXT,
  category TEXT NOT NULL DEFAULT 'General',
  active INTEGER NOT NULL DEFAULT 1,
  enable_order_book INTEGER NOT NULL DEFAULT 0,
  yes_price REAL NOT NULL DEFAULT 0,
  no_price REAL NOT NULL DEFAULT 0,
  volume REAL NOT NULL DEFAULT 0,
  end_date TEXT,
  raw_json TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS price_snapshots (
  id TEXT PRIMARY KEY,
  market_id TEXT NOT NULL,
  yes_price REAL NOT NULL,
  no_price REAL NOT NULL,
  volume REAL NOT NULL,
  captured_at TEXT NOT NULL,
  FOREIGN KEY (market_id) REFERENCES markets(id)
);

CREATE INDEX IF NOT EXISTS idx_price_snapshots_market_time ON price_snapshots (market_id, captured_at);

CREATE TABLE IF NOT EXISTS positions (
  id TEXT PRIMARY KEY,
  market_id TEXT NOT NULL,
  market TEXT NOT NULL,
  side TEXT NOT NULL,
  avg_price REAL NOT NULL,
  current_price REAL NOT NULL,
  size REAL NOT NULL,
  realized_pnl REAL NOT NULL DEFAULT 0,
  copied_from TEXT,
  opened_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN'
);

CREATE INDEX IF NOT EXISTS idx_positions_status ON positions (status);
CREATE INDEX IF NOT EXISTS idx_positions_market_side ON positions (market_id, side);

CREATE TABLE IF NOT EXISTS trades (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL,
  market_id TEXT NOT NULL,
  market TEXT NOT NULL,
  side TEXT NOT NULL,
  action TEXT NOT NULL,
  price REAL NOT NULL,
  size REAL NOT NULL,
  value REAL NOT NULL,
  pnl REAL NOT NULL DEFAULT 0,
  trader_wallet TEXT,
  raw_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS simulated_trades (
  id TEXT PRIMARY KEY,
  trade_id TEXT NOT NULL,
  market_id TEXT NOT NULL,
  side TEXT NOT NULL,
  action TEXT NOT NULL,
  price REAL NOT NULL,
  size REAL NOT NULL,
  value REAL NOT NULL,
  pnl REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS followed_traders (
  wallet TEXT PRIMARY KEY,
  label TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  allocation_mode TEXT NOT NULL DEFAULT 'FIXED',
  allocation_value REAL NOT NULL DEFAULT 5,
  score REAL NOT NULL DEFAULT 0,
  risk_score REAL NOT NULL DEFAULT 50,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS discovered_traders (
  wallet TEXT PRIMARY KEY,
  score REAL NOT NULL,
  risk_level TEXT NOT NULL,
  recommendation TEXT NOT NULL,
  reason TEXT NOT NULL,
  stats_json TEXT NOT NULL,
  discovered_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trader_stats (
  wallet TEXT PRIMARY KEY,
  estimated_pnl REAL NOT NULL,
  total_roi REAL NOT NULL,
  roi_7d REAL NOT NULL,
  roi_30d REAL NOT NULL,
  roi_90d REAL NOT NULL,
  winrate REAL NOT NULL,
  max_drawdown REAL NOT NULL,
  total_volume REAL NOT NULL,
  trades INTEGER NOT NULL,
  trading_frequency REAL NOT NULL,
  avg_position_size REAL NOT NULL,
  median_position_size REAL NOT NULL,
  market_diversification REAL NOT NULL,
  max_market_exposure REAL NOT NULL,
  avg_hold_duration_hours REAL NOT NULL,
  profit_factor REAL NOT NULL,
  consistency REAL NOT NULL,
  volatility REAL NOT NULL,
  risk_score REAL NOT NULL,
  performance_score REAL NOT NULL,
  consistency_score REAL NOT NULL,
  global_score REAL NOT NULL,
  recommendation TEXT NOT NULL,
  stats_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS copy_trades (
  id TEXT PRIMARY KEY,
  source_wallet TEXT NOT NULL,
  market_id TEXT NOT NULL,
  action TEXT NOT NULL,
  status TEXT NOT NULL,
  simulated_trade_id TEXT,
  allocation REAL NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS backtest_results (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  period TEXT NOT NULL,
  initial_capital REAL NOT NULL,
  metrics_json TEXT NOT NULL,
  equity_curve_json TEXT NOT NULL,
  trades_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bot_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS risk_events (
  id TEXT PRIMARY KEY,
  level TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS logs (
  id TEXT PRIMARY KEY,
  level TEXT NOT NULL,
  scope TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS simulation_sessions (
  id TEXT PRIMARY KEY,
  initial_capital REAL NOT NULL,
  portfolio_value REAL NOT NULL,
  total_profit REAL NOT NULL,
  open_pnl REAL NOT NULL,
  buying_power REAL NOT NULL,
  exposure REAL NOT NULL,
  trades_count INTEGER NOT NULL,
  positions_count INTEGER NOT NULL,
  reason TEXT NOT NULL,
  snapshot_json TEXT NOT NULL,
  closed_at TEXT NOT NULL
);
`;

export const defaultSettings: Record<string, string> = {
  emergencyStop: "false",
  copyTradingEnabled: "false",
  simulationInitialCapital: "50",
  dailyLossLimit: "10",
  maxTradeSize: "5",
  maxTraderExposure: "20",
  maxMarketExposure: "15",
  maxSlippageBps: "150",
  minCopyScore: "70",
  maxPortfolioPctPerTrade: "10",
  minCashReservePct: "15",
  fixedAllocation: "5",
  proportionalAllocationPct: "5",
  scanIntervalMs: "5000",
  excludedMarkets: "[]",
  thresholdStrategyEnabled: "true",
  meanReversionStrategyEnabled: "false",
  momentumStrategyEnabled: "false"
};
