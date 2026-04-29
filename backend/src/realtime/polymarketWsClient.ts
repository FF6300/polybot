import { createHash } from "node:crypto";
import WebSocket from "ws";
import { logger } from "../utils/logger.js";
import type { NormalizedRealtimeEvent, RealtimeEventType } from "./eventBus.js";

type Channel = "market" | "user";

export interface PolymarketWsClientOptions {
  name: string;
  url: string;
  channel: Channel;
  reconnectMs?: number;
  heartbeatMs?: number;
}

interface RawPolymarketEvent {
  event_type?: string;
  type?: string;
  market?: string;
  market_id?: string;
  asset_id?: string;
  token_id?: string;
  price?: string | number;
  side?: string;
  size?: string | number;
  timestamp?: string | number;
  bids?: unknown[];
  asks?: unknown[];
  [key: string]: unknown;
}

export class PolymarketWsClient {
  private socket?: WebSocket;
  private reconnectTimer?: NodeJS.Timeout;
  private heartbeatTimer?: NodeJS.Timeout;
  private manuallyClosed = false;
  private readonly subscriptions = new Set<string>();
  private readonly seen = new Set<string>();
  private readonly listeners = new Set<(event: NormalizedRealtimeEvent) => void>();

  constructor(private readonly options: PolymarketWsClientOptions) {}

  connect(assetIds: string[] = []): void {
    for (const assetId of assetIds) this.subscriptions.add(assetId);
    this.manuallyClosed = false;
    this.open();
  }

  subscribe(assetIds: string[]): void {
    for (const assetId of assetIds) this.subscriptions.add(assetId);
    this.sendSubscription();
  }

  onEvent(listener: (event: NormalizedRealtimeEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  close(): void {
    this.manuallyClosed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.socket?.close();
    this.socket = undefined;
  }

  private open(): void {
    if (this.socket?.readyState === WebSocket.OPEN || this.socket?.readyState === WebSocket.CONNECTING) return;
    this.socket = new WebSocket(this.options.url);

    this.socket.on("open", () => {
      logger.info("realtime", `${this.options.name} websocket connected`, { channel: this.options.channel });
      this.emit("ws.status", { channel: this.options.channel, status: "LIVE" });
      this.sendSubscription();
      this.heartbeatTimer = setInterval(() => this.heartbeat(), this.options.heartbeatMs ?? 15_000);
    });

    this.socket.on("message", (data) => this.handleMessage(data.toString()));
    this.socket.on("error", (error) => {
      logger.warn("realtime", `${this.options.name} websocket error`, { error: error.message });
      this.emit("ws.status", { channel: this.options.channel, status: "FALLBACK" });
    });
    this.socket.on("close", () => {
      if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
      this.emit("ws.status", { channel: this.options.channel, status: "RECONNECTING" });
      if (!this.manuallyClosed) this.scheduleReconnect();
    });
  }

  private sendSubscription(): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    const assetIds = Array.from(this.subscriptions).filter((id) => id && !id.startsWith("mock_"));
    if (!assetIds.length) return;
    const payload =
      this.options.channel === "market"
        ? { type: "subscribe", channel: "market", assets_ids: assetIds }
        : { type: "subscribe", channel: "user" };
    this.socket.send(JSON.stringify(payload));
  }

  private heartbeat(): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    try {
      this.socket.ping();
    } catch {
      this.socket.close();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.open(), this.options.reconnectMs ?? 2_500);
  }

  private handleMessage(data: string): void {
    let parsed: unknown;
    try {
      parsed = JSON.parse(data);
    } catch {
      return;
    }
    const events = Array.isArray(parsed) ? parsed : [parsed];
    for (const raw of events) {
      const normalized = this.normalize(raw as RawPolymarketEvent);
      if (!normalized) continue;
      const id = normalized.id ?? stableHash(normalized);
      if (this.seen.has(id)) continue;
      this.seen.add(id);
      if (this.seen.size > 2_000) this.seen.clear();
      this.listeners.forEach((listener) => listener({ ...normalized, id }));
    }
  }

  private normalize(raw: RawPolymarketEvent): NormalizedRealtimeEvent | undefined {
    const eventName = String(raw.event_type ?? raw.type ?? "").toLowerCase();
    const receivedAt = new Date().toISOString();
    const marketId = String(raw.market ?? raw.market_id ?? "");
    const assetId = String(raw.asset_id ?? raw.token_id ?? "");
    const source = this.options.channel === "market" ? "polymarket.market" : "polymarket.user";

    if (eventName.includes("price")) {
      return {
        type: "market.price_update",
        source,
        receivedAt,
        payload: {
          marketId,
          assetId,
          price: Number(raw.price),
          side: raw.side,
          timestamp: raw.timestamp ?? Date.now(),
          raw
        }
      };
    }
    if (eventName.includes("trade")) {
      return {
        type: this.options.channel === "market" ? "market.trade" : "copy.trade_detected",
        source,
        receivedAt,
        payload: {
          marketId,
          assetId,
          price: Number(raw.price),
          size: Number(raw.size),
          side: raw.side,
          timestamp: raw.timestamp ?? Date.now(),
          raw
        }
      };
    }
    if (eventName.includes("book") || raw.bids || raw.asks) {
      return {
        type: "market.orderbook_update",
        source,
        receivedAt,
        payload: { marketId, assetId, bids: raw.bids ?? [], asks: raw.asks ?? [], raw }
      };
    }
    return undefined;
  }

  private emit<T>(type: RealtimeEventType, payload: T): void {
    this.listeners.forEach((listener) =>
      listener({
        type,
        payload,
        source: "polybot.local",
        receivedAt: new Date().toISOString()
      })
    );
  }
}

function stableHash(input: unknown): string {
  return createHash("sha1").update(JSON.stringify(input)).digest("hex");
}
