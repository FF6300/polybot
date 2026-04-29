import { useMemo, useRef, useState } from "react";
import type { Market } from "../types";
import { useWebSocket, type LiveMessage } from "./useWebSocket";

interface MarketPricePayload {
  marketId?: string;
  assetId?: string;
  yesPrice?: number;
  noPrice?: number;
  price?: number;
  volume?: number;
  capturedAt?: string;
  receivedAt?: string;
}

export function useRealtimeMarket(initialMarkets: Market[] = []) {
  const [markets, setMarkets] = useState(initialMarkets);
  const buffer = useRef<MarketPricePayload[]>([]);
  const frame = useRef<number | undefined>(undefined);

  const ws = useWebSocket((message: LiveMessage) => {
    if (message.type !== "market.price_update" && message.type !== "market_prices") return;
    const items = Array.isArray(message.payload) ? message.payload as MarketPricePayload[] : [message.payload as MarketPricePayload];
    buffer.current.push(...items);
    if (!frame.current) {
      frame.current = window.setTimeout(() => {
        applyBufferedUpdates();
        frame.current = undefined;
      }, 100);
    }
  });

  function applyBufferedUpdates() {
    const updates = buffer.current.splice(0);
    if (!updates.length) return;
    setMarkets((current) =>
      current.map((market) => {
        const update = updates.find((item) => item.marketId === market.id || item.assetId === market.id);
        if (!update) return market;
        const yesPrice = normalizePrice(update.yesPrice ?? update.price ?? market.yesPrice);
        return {
          ...market,
          yesPrice,
          noPrice: normalizePrice(update.noPrice ?? 1 - yesPrice),
          volume: update.volume ?? market.volume,
          updatedAt: update.capturedAt ?? update.receivedAt ?? new Date().toISOString()
        };
      })
    );
  }

  return useMemo(() => ({ markets, ...ws, lastUpdatedAt: Math.max(...markets.map((market) => Date.parse(market.updatedAt) || 0)) }), [markets, ws]);
}

function normalizePrice(value: number) {
  if (!Number.isFinite(value)) return 0.5;
  return Math.max(0.01, Math.min(0.99, value));
}
