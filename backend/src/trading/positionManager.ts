import {
  getPositionByMarketSide,
  getPositions,
  upsertPosition
} from "../db/repositories.js";
import type { OrderRequest, Position, Trade } from "../types.js";
import { createId } from "../utils/id.js";

export class PositionManager {
  listOpenPositions(): Position[] {
    return getPositions("OPEN");
  }

  listClosedPositions(): Position[] {
    return getPositions("CLOSED");
  }

  exposureTotal(): number {
    return this.listOpenPositions().reduce((sum, position) => sum + position.value, 0);
  }

  openPnl(): number {
    return this.listOpenPositions().reduce((sum, position) => sum + position.openPnl, 0);
  }

  updateAfterTrade(request: OrderRequest, trade: Trade): Position {
    const existing = getPositionByMarketSide(request.marketId, request.side);
    const now = new Date().toISOString();
    if (!existing) {
      const size = request.action === "BUY" ? request.size : 0;
      const position: Position = {
        id: createId("pos"),
        marketId: request.marketId,
        market: request.market,
        side: request.side,
        avgPrice: request.price,
        currentPrice: request.price,
        size,
        realizedPnl: trade.pnl,
        openPnl: 0,
        value: request.price * size,
        copiedFrom: request.copiedFrom ?? null,
        openedAt: now,
        updatedAt: now,
        status: size > 0 ? "OPEN" : "CLOSED"
      };
      upsertPosition(position);
      return position;
    }

    const nextSize = request.action === "BUY" ? existing.size + request.size : Math.max(0, existing.size - request.size);
    const avgPrice =
      request.action === "BUY" && nextSize > 0
        ? (existing.avgPrice * existing.size + request.price * request.size) / nextSize
        : existing.avgPrice;
    const realizedPnl =
      request.action === "SELL"
        ? existing.realizedPnl + (request.price - existing.avgPrice) * Math.min(existing.size, request.size)
        : existing.realizedPnl;
    const position: Position = {
      ...existing,
      avgPrice,
      currentPrice: request.price,
      size: nextSize,
      realizedPnl,
      openPnl: (request.price - avgPrice) * nextSize,
      value: request.price * nextSize,
      copiedFrom: request.copiedFrom ?? existing.copiedFrom,
      updatedAt: now,
      status: nextSize > 0 ? "OPEN" : "CLOSED"
    };
    upsertPosition(position);
    return position;
  }

  closePosition(position: Position, price = position.currentPrice): OrderRequest {
    return {
      marketId: position.marketId,
      market: position.market,
      side: position.side,
      action: "SELL",
      price,
      size: position.size,
      copiedFrom: position.copiedFrom ?? undefined
    };
  }
}
