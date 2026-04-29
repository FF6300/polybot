import type { BacktestMetrics, BacktestTrade } from "../types.js";
import { average } from "../utils/math.js";

export function calculateBacktestMetrics(
  trades: BacktestTrade[],
  equityCurve: Array<{ time: string; equity: number }>,
  initialCapital: number
): BacktestMetrics {
  const pnl = trades.reduce((sum, trade) => sum + trade.pnl, 0);
  const wins = trades.filter((trade) => trade.pnl > 0);
  const losses = trades.filter((trade) => trade.pnl < 0);
  const grossProfit = wins.reduce((sum, trade) => sum + trade.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((sum, trade) => sum + trade.pnl, 0));
  const returns = equityCurve.slice(1).map((point, index) => {
    const previous = equityCurve[index]?.equity ?? initialCapital;
    return previous === 0 ? 0 : (point.equity - previous) / previous;
  });
  return {
    pnl,
    roi: initialCapital === 0 ? 0 : (pnl / initialCapital) * 100,
    winrate: trades.length === 0 ? 0 : (wins.length / trades.length) * 100,
    maxDrawdown: calculateMaxDrawdown(equityCurve),
    profitFactor: grossLoss === 0 ? grossProfit : grossProfit / grossLoss,
    trades: trades.length,
    avgWin: average(wins.map((trade) => trade.pnl)),
    avgLoss: average(losses.map((trade) => trade.pnl)),
    sharpeApprox: approximateSharpe(returns),
    avgHoldDurationHours: average(trades.map((trade) => holdHours(trade.openedAt, trade.closedAt))),
    bestTrade: trades.length ? Math.max(...trades.map((trade) => trade.pnl)) : 0,
    worstTrade: trades.length ? Math.min(...trades.map((trade) => trade.pnl)) : 0
  };
}

export function calculateMaxDrawdown(equityCurve: Array<{ equity: number }>): number {
  let peak = equityCurve[0]?.equity ?? 0;
  let maxDrawdown = 0;
  for (const point of equityCurve) {
    peak = Math.max(peak, point.equity);
    if (peak > 0) {
      maxDrawdown = Math.max(maxDrawdown, ((peak - point.equity) / peak) * 100);
    }
  }
  return maxDrawdown;
}

function approximateSharpe(returns: number[]): number {
  if (returns.length < 2) return 0;
  const mean = average(returns);
  const variance = average(returns.map((item) => (item - mean) ** 2));
  const stdev = Math.sqrt(variance);
  if (stdev === 0) return 0;
  return (mean / stdev) * Math.sqrt(365);
}

function holdHours(openedAt: string, closedAt: string): number {
  return (new Date(closedAt).getTime() - new Date(openedAt).getTime()) / 3_600_000;
}
