export type TradingMode = "SIMULATION" | "REAL";
export type MarketSide = "YES" | "NO";
export type OrderAction = "BUY" | "SELL";
export type AllocationMode = "FIXED" | "PROPORTIONAL" | "AUTO";
export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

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
  updatedAt: string;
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

export interface FollowedTrader {
  wallet: string;
  label?: string | null;
  enabled: boolean;
  allocationMode: AllocationMode;
  allocationValue: number;
  score: number;
  riskScore: number;
  stats?: TraderStats;
  profile?: TraderProfile;
  profileUrl?: string;
  profileAvailable?: boolean;
  dataSource?: "POLYMARKET" | "MOCK" | "LOCAL";
  favorite?: boolean;
  watchlist?: boolean;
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
  recommendation: "excellent" | "interessant" | "a_surveiller" | "eviter";
  updatedAt: string;
}

export interface DiscoveredTrader {
  wallet: string;
  score: number;
  riskLevel: RiskLevel;
  recommendation: TraderStats["recommendation"];
  reason: string;
  stats: TraderStats;
  discoveredAt: string;
}

export interface BacktestResult {
  id: string;
  targetType: "strategy" | "trader";
  targetId: string;
  period: string;
  initialCapital: number;
  metrics: {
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
  };
  equityCurve: Array<{ time: string; equity: number }>;
  trades: Array<{
    id: string;
    marketId: string;
    entryPrice: number;
    exitPrice: number;
    size: number;
    pnl: number;
    openedAt: string;
    closedAt: string;
  }>;
  report?: string;
}
