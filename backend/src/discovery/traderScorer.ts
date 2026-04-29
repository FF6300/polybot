import type { Recommendation, TraderStats } from "../types.js";
import { clamp, deterministicNumber } from "../utils/math.js";
import type { PolymarketActivity } from "../services/polymarket/dataClient.js";

export interface TraderRawMetrics {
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
  regularity: number;
  volatility: number;
  singleWinnerConcentration: number;
  recentLossPenalty: number;
}

export function scoreTrader(raw: TraderRawMetrics): TraderStats {
  const performanceScore = clamp(raw.roi30d * 1.1 + raw.roi90d * 0.4 + raw.profitFactor * 12, 0, 100);
  const consistencyScore = clamp(raw.regularity * 100 - raw.volatility * 25 - raw.recentLossPenalty, 0, 100);
  const drawdownScore = clamp(100 - raw.maxDrawdown * 2.2, 0, 100);
  const volumeScore = clamp(Math.log10(Math.max(raw.totalVolume, 1)) * 18, 0, 100);
  const diversificationScore = clamp(raw.marketDiversification * 12 - raw.maxMarketExposure * 0.7, 0, 100);
  const historyScore = clamp(raw.trades / 2, 0, 100);
  const penalties =
    penalty(raw.singleWinnerConcentration, 0.35, 18) +
    penalty(30 - raw.trades, 0, 14) +
    penalty(raw.maxDrawdown, 22, 16) +
    penalty(raw.recentLossPenalty, 8, 12) +
    penalty(raw.maxMarketExposure, 45, 12) +
    penalty(2_500 - raw.totalVolume, 0, 10) +
    penalty(raw.volatility, 1.25, 10);

  const globalScore = clamp(
    performanceScore * 0.3 +
      consistencyScore * 0.25 +
      drawdownScore * 0.2 +
      volumeScore * 0.1 +
      diversificationScore * 0.1 +
      historyScore * 0.05 -
      penalties,
    0,
    100
  );

  return {
    wallet: raw.wallet,
    estimatedPnl: raw.estimatedPnl,
    totalRoi: raw.totalRoi,
    roi7d: raw.roi7d,
    roi30d: raw.roi30d,
    roi90d: raw.roi90d,
    winrate: raw.winrate,
    maxDrawdown: raw.maxDrawdown,
    totalVolume: raw.totalVolume,
    trades: raw.trades,
    tradingFrequency: raw.tradingFrequency,
    avgPositionSize: raw.avgPositionSize,
    medianPositionSize: raw.medianPositionSize,
    marketDiversification: raw.marketDiversification,
    maxMarketExposure: raw.maxMarketExposure,
    avgHoldDurationHours: raw.avgHoldDurationHours,
    profitFactor: raw.profitFactor,
    consistency: raw.regularity,
    volatility: raw.volatility,
    riskScore: clamp(raw.maxDrawdown * 1.6 + raw.maxMarketExposure * 0.6 + raw.volatility * 12, 0, 100),
    performanceScore,
    consistencyScore,
    globalScore,
    recommendation: recommendationForScore(globalScore),
    updatedAt: new Date().toISOString()
  };
}

export function recommendationForScore(score: number): Recommendation {
  if (score >= 85) return "excellent";
  if (score >= 70) return "interessant";
  if (score >= 55) return "a_surveiller";
  return "eviter";
}

export function deterministicRawMetrics(wallet: string): TraderRawMetrics {
  const lower = wallet.toLowerCase();
  const baseQuality = deterministicNumber(`${wallet}-quality`, 0.25, 0.85);
  const quality = lower.includes("9a4c")
    ? 0.96
    : lower.includes("f2a88")
      ? 0.86
      : lower.includes("7455")
        ? 0.78
        : baseQuality;
  return {
    wallet,
    estimatedPnl: -250 + quality * 4_100,
    totalRoi: -10 + quality * 138,
    roi7d: -4 + quality * 30,
    roi30d: -6 + quality * 66,
    roi90d: -8 + quality * 116,
    winrate: 44 + quality * 34,
    maxDrawdown: 38 - quality * 31,
    totalVolume: 1_000 + quality * 240_000,
    trades: Math.round(12 + quality * 330),
    tradingFrequency: 0.5 + quality * 15,
    avgPositionSize: 12 + quality * 220,
    medianPositionSize: 8 + quality * 140,
    marketDiversification: 3 + quality * 15,
    maxMarketExposure: 68 - quality * 46,
    avgHoldDurationHours: 4 + (1 - quality) * 120,
    profitFactor: 0.75 + quality * 2.6,
    regularity: 0.38 + quality * 0.58,
    volatility: 2.1 - quality * 1.65,
    singleWinnerConcentration: 0.58 - quality * 0.48,
    recentLossPenalty: 18 - quality * 17
  };
}

export function rawMetricsFromActivity(wallet: string, activity: PolymarketActivity[]): TraderRawMetrics {
  const values = activity.map((item) => Math.max(item.value, item.price * item.size)).filter(Number.isFinite);
  const pnlValues = activity.map((item) => item.pnl).filter(Number.isFinite);
  const wins = pnlValues.filter((value) => value > 0);
  const losses = pnlValues.filter((value) => value < 0);
  const totalVolume = values.reduce((sum, value) => sum + value, 0);
  const estimatedPnl = pnlValues.reduce((sum, value) => sum + value, 0);
  const first = activity.map((item) => Date.parse(item.timestamp)).filter(Number.isFinite).sort((a, b) => a - b)[0] ?? Date.now();
  const ageDays = Math.max(1, (Date.now() - first) / 86_400_000);
  const markets = new Set(activity.map((item) => item.marketId).filter(Boolean));
  const exposureByMarket = new Map<string, number>();
  for (const item of activity) exposureByMarket.set(item.marketId, (exposureByMarket.get(item.marketId) ?? 0) + Math.max(item.value, item.price * item.size));
  const maxMarketExposure = totalVolume > 0 ? (Math.max(0, ...exposureByMarket.values()) / totalVolume) * 100 : 100;
  const cumulative = pnlValues.reduce<Array<number>>((acc, pnl) => [...acc, (acc.at(-1) ?? 0) + pnl], []);
  let peak = 0;
  let maxDrawdown = 0;
  for (const point of cumulative) {
    peak = Math.max(peak, point);
    maxDrawdown = Math.max(maxDrawdown, peak - point);
  }
  const avg = pnlValues.length ? estimatedPnl / pnlValues.length : 0;
  const variance = pnlValues.length ? pnlValues.reduce((sum, value) => sum + (value - avg) ** 2, 0) / pnlValues.length : 0;
  const volatility = Math.sqrt(variance);
  const roi = totalVolume > 0 ? (estimatedPnl / totalVolume) * 100 : 0;
  const grossProfit = wins.reduce((sum, value) => sum + value, 0);
  const grossLoss = Math.abs(losses.reduce((sum, value) => sum + value, 0));
  const sortedValues = [...values].sort((a, b) => a - b);
  const median = sortedValues.length ? sortedValues[Math.floor(sortedValues.length / 2)] : 0;
  const biggestWin = Math.max(0, ...wins);
  const singleWinnerConcentration = grossProfit > 0 ? biggestWin / grossProfit : 1;
  const recent = activity.slice(-Math.max(1, Math.floor(activity.length * 0.2)));
  const recentPnl = recent.reduce((sum, item) => sum + item.pnl, 0);

  return {
    wallet,
    estimatedPnl,
    totalRoi: roi,
    roi7d: roi * Math.min(1, 7 / ageDays),
    roi30d: roi * Math.min(1, 30 / ageDays),
    roi90d: roi * Math.min(1, 90 / ageDays),
    winrate: pnlValues.length ? (wins.length / pnlValues.length) * 100 : 0,
    maxDrawdown: totalVolume > 0 ? (maxDrawdown / totalVolume) * 100 : 100,
    totalVolume,
    trades: activity.length,
    tradingFrequency: activity.length / ageDays,
    avgPositionSize: values.length ? totalVolume / values.length : 0,
    medianPositionSize: median,
    marketDiversification: markets.size,
    maxMarketExposure,
    avgHoldDurationHours: 0,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 3 : 0,
    regularity: clamp(1 - volatility / Math.max(1, Math.abs(avg) + 1), 0, 1),
    volatility,
    singleWinnerConcentration,
    recentLossPenalty: recentPnl < 0 ? Math.min(25, Math.abs(recentPnl)) : 0
  };
}

function penalty(value: number, threshold: number, maxPenalty: number): number {
  if (value <= threshold) return 0;
  return clamp((value - threshold) * maxPenalty, 0, maxPenalty);
}
