import { insertBacktestResult } from "../db/repositories.js";
import type { AllocationMode, BacktestResult, BacktestTrade } from "../types.js";
import { createId } from "../utils/id.js";
import { deterministicNumber } from "../utils/math.js";
import { calculateBacktestMetrics } from "./metrics.js";

export interface BacktestRequest {
  targetType: "strategy" | "trader";
  targetId: string;
  period: "7D" | "30D" | "90D" | "CUSTOM";
  startDate?: string;
  endDate?: string;
  initialCapital: number;
  allocationMode: AllocationMode;
  allocationValue: number;
  slippageBps: number;
}

export class BacktestEngine {
  run(request: BacktestRequest, options: { persist?: boolean } = { persist: true }): BacktestResult {
    const trades = generateTrades(request);
    const equityCurve = buildEquityCurve(trades, request.initialCapital);
    const metrics = calculateBacktestMetrics(trades, equityCurve, request.initialCapital);
    const result: BacktestResult = {
      id: createId("bt"),
      targetType: request.targetType,
      targetId: request.targetId,
      period: request.period,
      initialCapital: request.initialCapital,
      metrics,
      equityCurve,
      trades,
      createdAt: new Date().toISOString()
    };
    if (options.persist !== false) {
      insertBacktestResult(result);
    }
    return result;
  }
}

function generateTrades(request: BacktestRequest): BacktestTrade[] {
  const days = request.period === "7D" ? 7 : request.period === "30D" ? 30 : request.period === "90D" ? 90 : 21;
  const count = Math.max(6, Math.round(days * deterministicNumber(`${request.targetId}-freq`, 0.35, 1.2)));
  const end = request.endDate ? new Date(request.endDate).getTime() : Date.now();
  const start = request.startDate ? new Date(request.startDate).getTime() : end - days * 86_400_000;
  const interval = (end - start) / count;
  return Array.from({ length: count }, (_, index) => {
    const seed = `${request.targetType}-${request.targetId}-${request.period}-${index}`;
    const entryPrice = deterministicNumber(`${seed}-entry`, 0.2, 0.78);
    const edge = deterministicNumber(`${seed}-edge`, -0.11, 0.15);
    const slippage = request.slippageBps / 10_000;
    const exitPrice = Math.min(0.99, Math.max(0.01, entryPrice + edge - slippage));
    const notional =
      request.allocationMode === "FIXED"
        ? request.allocationValue
        : request.allocationMode === "AUTO"
          ? Math.min(request.allocationValue, request.initialCapital * 0.05)
          : request.initialCapital * (request.allocationValue / 100);
    const size = notional / Math.max(entryPrice, 0.01);
    const openedAt = new Date(start + index * interval).toISOString();
    const closedAt = new Date(start + (index + 0.65) * interval).toISOString();
    return {
      id: createId("bt_trade"),
      marketId: `bt_market_${(index % 8) + 1}`,
      side: "YES",
      action: "BUY",
      entryPrice,
      exitPrice,
      size,
      pnl: (exitPrice - entryPrice) * size,
      openedAt,
      closedAt
    };
  });
}

function buildEquityCurve(trades: BacktestTrade[], initialCapital: number): Array<{ time: string; equity: number }> {
  let equity = initialCapital;
  const points = [{ time: trades[0]?.openedAt ?? new Date().toISOString(), equity }];
  for (const trade of trades) {
    equity += trade.pnl;
    points.push({ time: trade.closedAt, equity });
  }
  return points;
}
