export type TradingMode = "SIMULATION" | "REAL";
export type MarketSide = "YES" | "NO";
export type OrderAction = "BUY" | "SELL";
export type AllocationMode = "FIXED" | "PROPORTIONAL" | "AUTO";
export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";
export type Recommendation = "excellent" | "interessant" | "a_surveiller" | "eviter";

export interface Market {
  id: string;
  question: string;
  slug?: string;
  category: string;
  active: boolean;
  enableOrderBook: boolean;
  yesPrice: number;
  noPrice: number;
  volume: number;
  endDate?: string;
  outcomes?: string[];
  raw?: Record<string, unknown>;
  updatedAt: string;
}

export interface PriceSnapshot {
  id: string;
  marketId: string;
  yesPrice: number;
  noPrice: number;
  volume: number;
  capturedAt: string;
}

export interface Position {
  id: string;
  marketId: string;
  market: string;
  marketSlug?: string;
  marketUrl?: string;
  marketImage?: string;
  category?: string;
  endDate?: string;
  dataSource?: "POLYMARKET" | "MOCK" | "LOCAL";
  side: MarketSide;
  avgPrice: number;
  currentPrice: number;
  size: number;
  realizedPnl: number;
  openPnl: number;
  value: number;
  copiedFrom?: string | null;
  openedAt: string;
  updatedAt: string;
  status: "OPEN" | "CLOSED";
}

export interface Trade {
  id: string;
  mode: TradingMode;
  marketId: string;
  market: string;
  side: MarketSide;
  action: OrderAction;
  price: number;
  size: number;
  value: number;
  pnl: number;
  traderWallet?: string | null;
  createdAt: string;
  raw?: Record<string, unknown>;
}

export interface FollowedTrader {
  wallet: string;
  label?: string | null;
  enabled: boolean;
  allocationMode: AllocationMode;
  allocationValue: number;
  score: number;
  riskScore: number;
  profile?: TraderProfile;
  profileUrl?: string;
  profileAvailable?: boolean;
  favorite?: boolean;
  watchlist?: boolean;
  stats?: TraderStats;
  dataSource?: "POLYMARKET" | "MOCK" | "LOCAL";
  createdAt: string;
  updatedAt: string;
}

export interface TraderProfile {
  wallet: string;
  available: boolean;
  profileUrl: string;
  name?: string;
  pseudonym?: string;
  profileImage?: string;
  verifiedBadge?: boolean;
  source: "GAMMA" | "PROFILE_PAGE" | "WALLET_ONLY";
}

export interface TraderStats {
  wallet: string;
  estimatedPnl: number;
  totalRoi: number;
  roi7d: number;
  roi30d: number;
  roi90d: number;
  winrate: number;
  maxDrawdown: number;
  totalVolume: number;
  trades: number;
  tradingFrequency: number;
  avgPositionSize: number;
  medianPositionSize: number;
  marketDiversification: number;
  maxMarketExposure: number;
  avgHoldDurationHours: number;
  profitFactor: number;
  consistency: number;
  volatility: number;
  riskScore: number;
  performanceScore: number;
  consistencyScore: number;
  globalScore: number;
  recommendation: Recommendation;
  updatedAt: string;
}

export interface DiscoveredTrader {
  wallet: string;
  score: number;
  riskLevel: RiskLevel;
  recommendation: Recommendation;
  reason: string;
  stats: TraderStats;
  discoveredAt: string;
}

export interface RiskLimits {
  dailyLossLimit: number;
  maxTradeSize: number;
  maxTraderExposure: number;
  maxMarketExposure: number;
  maxSlippageBps: number;
  minCopyScore: number;
}

export interface OrderRequest {
  marketId: string;
  market: string;
  side: MarketSide;
  action: OrderAction;
  price: number;
  size: number;
  traderWallet?: string;
  copiedFrom?: string;
  confirmRealTrading?: boolean;
}

export interface StrategySignal {
  strategy: string;
  marketId: string;
  market: string;
  side: MarketSide;
  action: OrderAction;
  price: number;
  size: number;
  confidence: number;
  reason: string;
  createdAt: string;
}

export interface BacktestTrade {
  id: string;
  marketId: string;
  side: MarketSide;
  action: OrderAction;
  entryPrice: number;
  exitPrice: number;
  size: number;
  pnl: number;
  openedAt: string;
  closedAt: string;
}

export interface BacktestMetrics {
  pnl: number;
  roi: number;
  winrate: number;
  maxDrawdown: number;
  profitFactor: number;
  trades: number;
  avgWin: number;
  avgLoss: number;
  sharpeApprox: number;
  avgHoldDurationHours: number;
  bestTrade: number;
  worstTrade: number;
}

export interface BacktestResult {
  id: string;
  targetType: "strategy" | "trader";
  targetId: string;
  period: string;
  initialCapital: number;
  metrics: BacktestMetrics;
  equityCurve: Array<{ time: string; equity: number }>;
  trades: BacktestTrade[];
  createdAt: string;
}

export interface DashboardPayload {
  mode: TradingMode;
  emergencyStop: boolean;
  safety: {
    realTradingArmed: boolean;
    copyTradingRealEnabled: boolean;
  };
  summary: {
    initialCapital: number;
    portfolioValue: number;
    totalProfit: number;
    openPnl: number;
    buyingPower: number;
    winrate: number;
    roi30d: number;
    sharpeRatio: number;
    maxDrawdown: number;
    volume24h: number;
    predictions: number;
    riskScore: number;
  };
  positions: Position[];
  activity: Trade[];
  topMarket?: Market;
  equityCurve: Array<{ time: string; value: number }>;
}

export interface SimulationSession {
  id: string;
  initialCapital: number;
  portfolioValue: number;
  totalProfit: number;
  openPnl: number;
  buyingPower: number;
  exposure: number;
  tradesCount: number;
  positionsCount: number;
  reason: string;
  snapshot: Record<string, unknown>;
  closedAt: string;
}
