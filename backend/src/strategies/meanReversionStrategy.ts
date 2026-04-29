import { getPriceSnapshots } from "../db/repositories.js";
import type { Market, StrategySignal } from "../types.js";

export interface MeanReversionConfig {
  enabled: boolean;
  lookback: number;
  deviation: number;
  tradeSize: number;
}

export const defaultMeanReversionConfig: MeanReversionConfig = {
  enabled: false,
  lookback: 20,
  deviation: 0.07,
  tradeSize: 5
};

export class MeanReversionStrategy {
  readonly name = "meanReversion";

  generate(markets: Market[], config: MeanReversionConfig): StrategySignal[] {
    if (!config.enabled) return [];
    return markets.flatMap((market): StrategySignal[] => {
      const snapshots = getPriceSnapshots(market.id, config.lookback);
      if (snapshots.length < Math.min(config.lookback, 5)) return [];
      const average = snapshots.reduce((sum, snapshot) => sum + snapshot.yesPrice, 0) / snapshots.length;
      const deviation = market.yesPrice - average;
      if (deviation <= -config.deviation) {
        return [
          {
            strategy: this.name,
            marketId: market.id,
            market: market.question,
            side: "YES",
            action: "BUY",
            price: market.yesPrice,
            size: config.tradeSize / Math.max(market.yesPrice, 0.01),
            confidence: Math.min(0.9, Math.abs(deviation) + 0.45),
            reason: `Price is ${Math.abs(deviation).toFixed(2)} under rolling mean`,
            createdAt: new Date().toISOString()
          }
        ];
      }
      if (deviation >= config.deviation) {
        return [
          {
            strategy: this.name,
            marketId: market.id,
            market: market.question,
            side: "YES",
            action: "SELL",
            price: market.yesPrice,
            size: config.tradeSize / Math.max(market.yesPrice, 0.01),
            confidence: Math.min(0.9, Math.abs(deviation) + 0.45),
            reason: `Price is ${deviation.toFixed(2)} above rolling mean`,
            createdAt: new Date().toISOString()
          }
        ];
      }
      return [];
    });
  }
}
