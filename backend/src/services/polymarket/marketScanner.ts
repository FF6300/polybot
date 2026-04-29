import {
  getMarkets as getStoredMarkets,
  insertLog,
  insertPriceSnapshot,
  upsertMarket
} from "../../db/repositories.js";
import type { Market, PriceSnapshot } from "../../types.js";
import { createId } from "../../utils/id.js";
import { logger } from "../../utils/logger.js";
import { ClobClient } from "./clobClient.js";
import { GammaClient } from "./gammaClient.js";

export class MarketScanner {
  constructor(
    private readonly gammaClient = new GammaClient(),
    private readonly clobClient = new ClobClient()
  ) {}

  async scanActiveMarkets(options: { category?: string; enableOrderBook?: boolean; limit?: number } = {}): Promise<Market[]> {
    const limit = options.limit ?? 80;
    const liveMarkets = await this.gammaClient.getActiveMarkets(limit);
    const filteredByCategory = this.gammaClient.filterByCategory(liveMarkets, options.category);
    const filtered = options.enableOrderBook ? this.gammaClient.filterWithOrderBook(filteredByCategory) : filteredByCategory;
    for (const market of filtered) {
      upsertMarket(market);
      this.storeSnapshot(market);
    }
    insertLog("info", "marketScanner", `Stored ${filtered.length} active market snapshots`, { limit, ...options });
    return filtered;
  }

  async refreshPrices(markets = getStoredMarkets({ limit: 80 })): Promise<PriceSnapshot[]> {
    const snapshots: PriceSnapshot[] = [];
    for (const market of markets) {
      const yesPrice = market.enableOrderBook ? await this.safeMidpoint(market.id, market.yesPrice) : market.yesPrice;
      const nextMarket = {
        ...market,
        yesPrice,
        noPrice: Math.round((1 - yesPrice) * 1000) / 1000,
        updatedAt: new Date().toISOString()
      };
      upsertMarket(nextMarket);
      snapshots.push(this.storeSnapshot(nextMarket));
    }
    return snapshots;
  }

  getMarkets(filters: { category?: string; enableOrderBook?: boolean; limit?: number } = {}): Market[] {
    return getStoredMarkets(filters);
  }

  async getOrderBook(marketId: string) {
    return this.clobClient.getOrderBook(marketId);
  }

  private storeSnapshot(market: Market): PriceSnapshot {
    const snapshot: PriceSnapshot = {
      id: createId("snap"),
      marketId: market.id,
      yesPrice: market.yesPrice,
      noPrice: market.noPrice,
      volume: market.volume,
      capturedAt: new Date().toISOString()
    };
    insertPriceSnapshot(snapshot);
    return snapshot;
  }

  private async safeMidpoint(marketId: string, fallback: number): Promise<number> {
    try {
      return await this.clobClient.getMidpoint(marketId);
    } catch (error) {
      logger.warn("marketScanner", "Failed to fetch midpoint, keeping previous price", {
        marketId,
        error: error instanceof Error ? error.message : String(error)
      });
      return fallback;
    }
  }
}
