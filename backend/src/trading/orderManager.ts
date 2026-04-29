import { currentMode, isSimulationMode } from "../config/env.js";
import { assertRealTradingAllowed } from "../config/safety.js";
import {
  getPositionByMarketSide,
  insertLog,
  insertSimulatedTrade,
  insertTrade
} from "../db/repositories.js";
import { ClobClient } from "../services/polymarket/clobClient.js";
import type { OrderRequest, Trade } from "../types.js";
import { createId } from "../utils/id.js";
import { RiskManager } from "./riskManager.js";

export class OrderManager {
  constructor(
    private readonly riskManager = new RiskManager(),
    private readonly clobClient = new ClobClient()
  ) {}

  async placeOrder(request: OrderRequest): Promise<Trade> {
    const risk = this.riskManager.validateOrder(request);
    if (!risk.allowed) {
      throw new Error(risk.reason ?? "Order rejected by risk manager");
    }
    if (isSimulationMode()) {
      return this.placeSimulatedOrder(request);
    }
    assertRealTradingAllowed(request);
    const realOrder = await this.clobClient.placeRealOrder(request);
    const trade = this.createTrade(request, 0, { realOrder });
    insertTrade(trade);
    insertLog("info", "orderManager", "Placed real order", { orderId: realOrder.orderId, marketId: request.marketId });
    return trade;
  }

  placeSimulatedOrder(request: OrderRequest): Trade {
    const existing = getPositionByMarketSide(request.marketId, request.side);
    const estimatedPnl =
      request.action === "SELL" && existing
        ? (request.price - existing.avgPrice) * Math.min(existing.size, request.size)
        : 0;
    const trade = this.createTrade(request, estimatedPnl, { simulation: true });
    insertTrade(trade);
    insertSimulatedTrade(trade);
    insertLog("info", "orderManager", "Placed simulated order", {
      marketId: request.marketId,
      action: request.action,
      side: request.side,
      price: request.price,
      size: request.size
    });
    return trade;
  }

  private createTrade(request: OrderRequest, pnl: number, raw: Record<string, unknown>): Trade {
    return {
      id: createId("trade"),
      mode: currentMode(),
      marketId: request.marketId,
      market: request.market,
      side: request.side,
      action: request.action,
      price: request.price,
      size: request.size,
      value: request.price * request.size,
      pnl,
      traderWallet: request.traderWallet ?? request.copiedFrom ?? null,
      createdAt: new Date().toISOString(),
      raw
    };
  }
}
