import type { Market, StrategySignal } from "../types.js";

export interface ThresholdConfig {
  enabled: boolean;
  buyBelow: number;
  sellAbove: number;
  tradeSize: number;
}

export const defaultThresholdConfig: ThresholdConfig = {
  enabled: true,
  buyBelow: 0.38,
  sellAbove: 0.68,
  tradeSize: 5
};

export class ThresholdStrategy {
  readonly name = "threshold";

  generate(markets: Market[], config: ThresholdConfig): StrategySignal[] {
    if (!config.enabled) return [];
    return markets.flatMap((market): StrategySignal[] => {
      if (market.yesPrice <= config.buyBelow) {
        return [
          {
            strategy: this.name,
            marketId: market.id,
            market: market.question,
            side: "YES",
            action: "BUY",
            price: market.yesPrice,
            size: config.tradeSize / Math.max(market.yesPrice, 0.01),
            confidence: Math.min(0.95, 0.55 + (config.buyBelow - market.yesPrice)),
            reason: `YES price below threshold ${config.buyBelow}`,
            createdAt: new Date().toISOString()
          }
        ];
      }
      if (market.yesPrice >= config.sellAbove) {
        return [
          {
            strategy: this.name,
            marketId: market.id,
            market: market.question,
            side: "YES",
            action: "SELL",
            price: market.yesPrice,
            size: config.tradeSize / Math.max(market.yesPrice, 0.01),
            confidence: Math.min(0.95, 0.55 + (market.yesPrice - config.sellAbove)),
            reason: `YES price above threshold ${config.sellAbove}`,
            createdAt: new Date().toISOString()
          }
        ];
      }
      return [];
    });
  }
}
