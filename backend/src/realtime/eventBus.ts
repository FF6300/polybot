import { EventEmitter } from "node:events";

export type RealtimeEventType =
  | "market.price_update"
  | "market.trade"
  | "market.orderbook_update"
  | "portfolio.update"
  | "position.update"
  | "activity.new"
  | "activity.update"
  | "risk.alert"
  | "trader.update"
  | "trader.analysis_complete"
  | "copy.signal_detected"
  | "copy.trade_detected"
  | "copy.trade_executed"
  | "copy.trade_simulated"
  | "bot.status"
  | "ws.status";

export interface NormalizedRealtimeEvent<T = unknown> {
  type: RealtimeEventType;
  payload: T;
  source: "polymarket.market" | "polymarket.user" | "polybot.local";
  id?: string;
  receivedAt: string;
}

export class RealtimeEventBus {
  private readonly emitter = new EventEmitter();

  publish<T>(event: NormalizedRealtimeEvent<T>): void {
    this.emitter.emit("event", event);
    this.emitter.emit(event.type, event);
  }

  onEvent(listener: (event: NormalizedRealtimeEvent) => void): () => void {
    this.emitter.on("event", listener);
    return () => this.emitter.off("event", listener);
  }

  onType<T>(type: RealtimeEventType, listener: (event: NormalizedRealtimeEvent<T>) => void): () => void {
    this.emitter.on(type, listener as (event: NormalizedRealtimeEvent) => void);
    return () => this.emitter.off(type, listener as (event: NormalizedRealtimeEvent) => void);
  }
}
