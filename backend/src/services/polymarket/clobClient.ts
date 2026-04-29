import { env } from "../../config/env.js";
import { assertRealTradingAllowed } from "../../config/safety.js";
import type { OrderRequest } from "../../types.js";

export interface OrderBookLevel {
  price: number;
  size: number;
}

export interface OrderBook {
  tokenId: string;
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  updatedAt: string;
}

export class ClobClient {
  private sdkClient: unknown;

  constructor(private readonly baseUrl = env.POLYMARKET_CLOB_API) {}

  async loadSdk(): Promise<unknown> {
    if (this.sdkClient) return this.sdkClient;
    const packageName = "@polymarket/clob-client-v2";
    const sdk = await import(packageName);
    this.sdkClient = sdk;
    return sdk;
  }

  async getOrderBook(tokenId: string): Promise<OrderBook> {
    try {
      const url = new URL("/book", this.baseUrl);
      url.searchParams.set("token_id", tokenId);
      const response = await fetch(url.toString());
      if (!response.ok) throw new Error(`CLOB returned ${response.status}`);
      const payload = (await response.json()) as {
        bids?: Array<{ price: string | number; size: string | number }>;
        asks?: Array<{ price: string | number; size: string | number }>;
      };
      return {
        tokenId,
        bids: normalizeLevels(payload.bids ?? []),
        asks: normalizeLevels(payload.asks ?? []),
        updatedAt: new Date().toISOString()
      };
    } catch {
      return mockOrderBook(tokenId);
    }
  }

  async getMidpoint(tokenId: string): Promise<number> {
    const orderBook = await this.getOrderBook(tokenId);
    const bestBid = orderBook.bids[0]?.price ?? 0.49;
    const bestAsk = orderBook.asks[0]?.price ?? 0.51;
    return Math.round(((bestBid + bestAsk) / 2) * 1000) / 1000;
  }

  async placeRealOrder(request: OrderRequest): Promise<{ orderId: string; status: string }> {
    assertRealTradingAllowed(request);
    if (!env.PRIVATE_KEY) {
      throw new Error("Real trading blocked: PRIVATE_KEY is missing from .env.");
    }
    await this.loadSdk();
    throw new Error("Real order adapter is intentionally not implemented until credentials and confirmation UX are reviewed.");
  }
}

function normalizeLevels(levels: Array<{ price: string | number; size: string | number }>): OrderBookLevel[] {
  return levels
    .map((level) => ({ price: Number(level.price), size: Number(level.size) }))
    .filter((level) => Number.isFinite(level.price) && Number.isFinite(level.size))
    .sort((a, b) => b.price - a.price);
}

function mockOrderBook(tokenId: string): OrderBook {
  const base = tokenId.length % 7;
  const midpoint = 0.35 + base * 0.055;
  return {
    tokenId,
    bids: Array.from({ length: 5 }, (_, index) => ({
      price: Math.round((midpoint - 0.01 - index * 0.01) * 1000) / 1000,
      size: 100 + index * 35
    })),
    asks: Array.from({ length: 5 }, (_, index) => ({
      price: Math.round((midpoint + 0.01 + index * 0.01) * 1000) / 1000,
      size: 90 + index * 40
    })),
    updatedAt: new Date().toISOString()
  };
}
