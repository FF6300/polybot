import { getPriceSnapshots } from "../db/repositories.js";
import type { Market, StrategySignal } from "../types.js";

export interface MomentumConfig {
  enabled: boolean;
  lookback: number;
  minMove: number;
  tradeSize: number;
}

export const defaultMomentumConfig: MomentumConfig = {
  enabled: false,
  lookback: 12,
  minMove: 0.04,
  tradeSize: 5
};

export class MomentumStrategy {
  readonly name = "momentum";

  generate(markets: Market[], config: MomentumConfig): StrategySignal[] {
    if (!config.enabled) return [];
    return markets.flatMap((market): StrategySignal[] => {
      const snapshots = getPriceSnapshots(market.id, config.lookback);
      if (snapshots.length < Math.min(config.lookback, 4)) return [];
      const first = snapshots[0];
      const last = snapshots[snapshots.length - 1];
      const move = last.yesPrice - first.yesPrice;
      if (Math.abs(move) < config.minMove) return [];
      const action = move > 0 ? "BUY" : "SELL";
      return [
        {
          strategy: this.name,
          marketId: market.id,
          market: market.question,
          side: "YES",
          action,
          price: market.yesPrice,
          size: config.tradeSize / Math.max(market.yesPrice, 0.01),
          confidence: Math.min(0.9, 0.5 + Math.abs(move)),
          reason: `${action} momentum detected over ${snapshots.length} snapshots`,
          createdAt: new Date().toISOString()
        }
      ];
    });
  }
}
