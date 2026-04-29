import { env } from "../config/env.js";
import { maskWallet } from "../config/env.js";
import { logger } from "../utils/logger.js";
import type { RealtimeEventBus } from "./eventBus.js";
import { PolymarketWsClient } from "./polymarketWsClient.js";

export class UserStreamManager {
  private readonly client: PolymarketWsClient;

  constructor(private readonly bus: RealtimeEventBus) {
    this.client = new PolymarketWsClient({
      name: "user",
      url: env.POLYMARKET_USER_WS,
      channel: "user"
    });
    this.client.onEvent((event) => this.bus.publish(event));
  }

  start(): void {
    if (!env.WALLET_ADDRESS || !env.PRIVATE_KEY) {
      logger.info("realtime", "User websocket skipped in simulation/no-wallet mode");
      this.bus.publish({
        type: "ws.status",
        source: "polybot.local",
        receivedAt: new Date().toISOString(),
        payload: { channel: "user", status: "SIMULATION_LOCAL" }
      });
      return;
    }
    logger.info("realtime", "User stream manager started", { wallet: maskWallet(env.WALLET_ADDRESS) });
    this.client.connect();
  }

  stop(): void {
    this.client.close();
  }
}
