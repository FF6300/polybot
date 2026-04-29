import { env } from "../config/env.js";
import { getPositions, getSettings, getSimulationInitialCapital } from "../db/repositories.js";
import type { FollowedTrader, OrderRequest, TraderStats } from "../types.js";
import { RiskManager } from "../trading/riskManager.js";

export class CopyRiskManager {
  constructor(private readonly riskManager = new RiskManager()) {}

  canCopyTrader(stats: TraderStats): { allowed: boolean; reason?: string } {
    const minScore = this.riskManager.getLimits().minCopyScore || env.MIN_COPY_SCORE;
    if (stats.globalScore < minScore) return { allowed: false, reason: `Trader score ${stats.globalScore.toFixed(0)} below minimum ${minScore}` };
    if (stats.riskScore > 80) return { allowed: false, reason: "Trader risk score is too high" };
    return { allowed: true };
  }

  allocationForTrade(trader: FollowedTrader, sourceTradeNotional: number, portfolioValue: number): number {
    if (trader.allocationMode === "AUTO") {
      return this.automaticAllocation(trader, sourceTradeNotional, portfolioValue);
    }
    if (trader.allocationMode === "PROPORTIONAL") {
      const pct = Math.min(100, Math.max(0, trader.allocationValue)) / 100;
      return Math.min(portfolioValue * pct, sourceTradeNotional * pct);
    }
    return trader.allocationValue;
  }

  automaticAllocation(trader: FollowedTrader, sourceTradeNotional: number, portfolioValue = getSimulationInitialCapital()): number {
    const settings = getSettings();
    const limits = this.riskManager.getLimits();
    const positions = getPositions().filter((position) => !position.marketId.startsWith("mock_"));
    const engaged = positions.reduce((sum, position) => sum + position.value, 0);
    const available = Math.max(0, portfolioValue - engaged);
    const reservePct = Number(settings.minCashReservePct ?? 15) / 100;
    const reserve = portfolioValue * reservePct;
    const usableCash = Math.max(0, available - reserve);
    const openPositions = Math.max(1, positions.length + 1);
    const activeTraders = Math.max(1, new Set(positions.map((position) => position.copiedFrom).filter(Boolean)).size || 1);
    const scoreBoost = Math.min(1.25, Math.max(0.35, trader.score / 80));
    const riskHaircut = Math.min(1, Math.max(0.25, 1 - trader.riskScore / 120));
    const crowdingHaircut = Math.min(1, 3 / openPositions);
    const maxPortfolioPctPerTrade = Number(settings.maxPortfolioPctPerTrade ?? 10);
    const portfolioCap =
      Number.isFinite(maxPortfolioPctPerTrade) && maxPortfolioPctPerTrade > 0
        ? portfolioValue * (maxPortfolioPctPerTrade / 100)
        : limits.maxTradeSize;
    const base = Math.min(
      limits.maxTradeSize,
      portfolioCap,
      usableCash / activeTraders,
      sourceTradeNotional
    );
    return Math.max(0, Math.round(base * scoreBoost * riskHaircut * crowdingHaircut * 100) / 100);
  }

  validateCopyOrder(order: OrderRequest) {
    return this.riskManager.validateOrder(order);
  }

  copiedTraderExposure(wallet: string): number {
    return getPositions()
      .filter((position) => !position.marketId.startsWith("mock_") && position.copiedFrom === wallet)
      .reduce((sum, position) => sum + position.value, 0);
  }
}
