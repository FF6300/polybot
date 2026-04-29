import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";
import type { RealtimeEventBus } from "./eventBus.js";
import { PolymarketWsClient } from "./polymarketWsClient.js";

export class MarketStreamManager {
  private readonly client: PolymarketWsClient;
  private subscribed = new Set<string>();

  constructor(private readonly bus: RealtimeEventBus) {
    this.client = new PolymarketWsClient({
      name: "market",
      url: env.POLYMARKET_MARKET_WS,
      channel: "market"
    });
    this.client.onEvent((event) => this.bus.publish(event));
  }

  start(assetIds: string[]): void {
    this.subscribed = new Set(assetIds);
    this.client.connect(Array.from(this.subscribed));
    logger.info("realtime", "Market stream manager started", { subscriptions: this.subscribed.size });
  }

  subscribe(assetIds: string[]): void {
    for (const assetId of assetIds) this.subscribed.add(assetId);
    this.client.subscribe(assetIds);
  }

  stop(): void {
    this.client.close();
  }
}
