import type { BacktestResult, DashboardPayload, DiscoveredTrader, FollowedTrader, Market, Position, Trade } from "../types";

const now = Date.now();

export const mockMarkets: Market[] = [
  {
    id: "mock_market_1",
    question: "Bitcoin above $100k by month end?",
    category: "Crypto",
    active: true,
    enableOrderBook: true,
    yesPrice: 0.57,
    noPrice: 0.43,
    volume: 78240,
    endDate: new Date(now + 4 * 86_400_000).toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: "mock_market_2",
    question: "Fed cuts rates at next meeting?",
    category: "Macro",
    active: true,
    enableOrderBook: true,
    yesPrice: 0.36,
    noPrice: 0.64,
    volume: 62310,
    endDate: new Date(now + 12 * 86_400_000).toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: "mock_market_3",
    question: "Top AI model release this quarter?",
    category: "Culture",
    active: true,
    enableOrderBook: true,
    yesPrice: 0.44,
    noPrice: 0.56,
    volume: 39120,
    endDate: new Date(now + 22 * 86_400_000).toISOString(),
    updatedAt: new Date().toISOString()
  }
];

export const mockPositions: Position[] = [
  {
    id: "pos_mock_1",
    marketId: "mock_market_1",
    market: "Bitcoin above $100k by month end?",
    side: "YES",
    avgPrice: 0.49,
    currentPrice: 0.57,
    size: 24,
    realizedPnl: 0,
    openPnl: 1.92,
    value: 13.68,
    copiedFrom: "0x9a4c...9B50",
    openedAt: new Date(now - 8 * 3_600_000).toISOString(),
    updatedAt: new Date().toISOString(),
    status: "OPEN"
  },
  {
    id: "pos_mock_2",
    marketId: "mock_market_2",
    market: "Fed cuts rates at next meeting?",
    side: "NO",
    avgPrice: 0.58,
    currentPrice: 0.64,
    size: 18,
    realizedPnl: 0,
    openPnl: 1.08,
    value: 11.52,
    copiedFrom: null,
    openedAt: new Date(now - 14 * 3_600_000).toISOString(),
    updatedAt: new Date().toISOString(),
    status: "OPEN"
  }
];

export const mockTrades: Trade[] = Array.from({ length: 10 }, (_, index) => ({
  id: `trade_mock_${index}`,
  mode: "SIMULATION",
  marketId: mockMarkets[index % mockMarkets.length].id,
  market: mockMarkets[index % mockMarkets.length].question,
  side: index % 2 ? "NO" : "YES",
  action: index % 3 === 0 ? "SELL" : "BUY",
  price: 0.31 + index * 0.035,
  size: 8 + index,
  value: (0.31 + index * 0.035) * (8 + index),
  pnl: index % 3 === 0 ? 1.2 - index * 0.11 : 0,
  createdAt: new Date(now - index * 3_600_000).toISOString()
}));

export const mockDashboard: DashboardPayload = {
  mode: "SIMULATION",
  emergencyStop: false,
  safety: {
    realTradingArmed: false,
    copyTradingRealEnabled: false
  },
  summary: {
    initialCapital: 50,
    portfolioValue: 52.78,
    totalProfit: 2.78,
    openPnl: 0.3,
    buyingPower: 47.18,
    winrate: 64,
    roi30d: 7.8,
    sharpeRatio: 1.22,
    maxDrawdown: 8.4,
    volume24h: 413,
    predictions: 38,
    riskScore: 32
  },
  positions: mockPositions,
  activity: mockTrades,
  topMarket: mockMarkets[0],
  equityCurve: Array.from({ length: 28 }, (_, index) => ({
    time: new Date(now - (27 - index) * 3_600_000).toISOString(),
    value: 50 + index * 0.19 + Math.sin(index / 2) * 0.9
  }))
};

export const emptyDashboard: DashboardPayload = {
  ...mockDashboard,
  summary: {
    ...mockDashboard.summary,
    portfolioValue: mockDashboard.summary.initialCapital,
    totalProfit: 0,
    openPnl: 0,
    buyingPower: mockDashboard.summary.initialCapital,
    winrate: 0,
    roi30d: 0,
    sharpeRatio: 0,
    maxDrawdown: 0,
    volume24h: 0,
    predictions: 0,
    riskScore: 0
  },
  positions: [],
  activity: [],
  topMarket: undefined,
  equityCurve: [
    {
      time: new Date().toISOString(),
      value: mockDashboard.summary.initialCapital
    }
  ]
};

export const mockFollowedTraders: FollowedTrader[] = [
  {
    wallet: "0x9a4cB9139F109c7fA72d24E8E91f985a49f89B50",
    label: "Crypto sniper",
    enabled: true,
    allocationMode: "FIXED",
    allocationValue: 10,
    score: 86,
    riskScore: 38,
    createdAt: new Date(now - 7 * 86_400_000).toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    wallet: "0xf2A88c2D7C1c81B6982AE5e4035A6D63dCfE7839",
    label: "Macro watcher",
    enabled: false,
    allocationMode: "PROPORTIONAL",
    allocationValue: 4,
    score: 74,
    riskScore: 51,
    createdAt: new Date(now - 12 * 86_400_000).toISOString(),
    updatedAt: new Date().toISOString()
  }
];

export const mockDiscoveredTraders: DiscoveredTrader[] = mockFollowedTraders.map((trader, index) => ({
  wallet: trader.wallet,
  score: trader.score,
  riskLevel: trader.riskScore > 65 ? "HIGH" : trader.riskScore > 35 ? "MEDIUM" : "LOW",
  recommendation: index === 0 ? "excellent" : "interessant",
  reason: "copier en simulation: score solide, drawdown contenu, volume suffisant.",
  discoveredAt: new Date().toISOString(),
  stats: {
    wallet: trader.wallet,
    estimatedPnl: 1280 - index * 330,
    totalRoi: 72 - index * 11,
    roi7d: 8.2 - index,
    roi30d: 24.5 - index * 4,
    roi90d: 66 - index * 10,
    winrate: 63 - index * 2,
    maxDrawdown: 11 + index * 5,
    totalVolume: 120000 - index * 32000,
    trades: 180 - index * 40,
    tradingFrequency: 8.2,
    avgPositionSize: 72,
    medianPositionSize: 44,
    marketDiversification: 12,
    maxMarketExposure: 28,
    avgHoldDurationHours: 18,
    profitFactor: 2.1 - index * 0.3,
    consistency: 0.82 - index * 0.08,
    volatility: 0.62 + index * 0.2,
    riskScore: trader.riskScore,
    performanceScore: 84 - index * 7,
    consistencyScore: 78 - index * 5,
    globalScore: trader.score,
    recommendation: index === 0 ? "excellent" : "interessant",
    updatedAt: new Date().toISOString()
  }
}));

export const mockBacktest: BacktestResult = {
  id: "bt_mock",
  targetType: "strategy",
  targetId: "threshold",
  period: "30D",
  initialCapital: 1000,
  metrics: {
    pnl: 118.4,
    roi: 11.84,
    winrate: 61,
    maxDrawdown: 9.2,
    profitFactor: 1.72,
    trades: 44,
    avgWin: 7.2,
    avgLoss: -4.1,
    sharpeApprox: 1.34,
    avgHoldDurationHours: 16,
    bestTrade: 31.4,
    worstTrade: -18.6
  },
  equityCurve: Array.from({ length: 24 }, (_, index) => ({
    time: new Date(now - (23 - index) * 86_400_000).toISOString(),
    equity: 1000 + index * 5.2 + Math.sin(index) * 13
  })),
  trades: []
};
