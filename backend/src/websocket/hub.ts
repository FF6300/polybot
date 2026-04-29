import type { Server as HttpServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";

export interface WsMessage<T = unknown> {
  type: string;
  payload: T;
  sentAt: string;
}

export class WebSocketHub {
  private server?: WebSocketServer;
  private clients = new Set<WebSocket>();

  attach(httpServer: HttpServer, path: string): void {
    this.server = new WebSocketServer({ server: httpServer, path });
    this.server.on("connection", (client) => {
      this.clients.add(client);
      client.send(JSON.stringify({ type: "bot_status", payload: { connected: true }, sentAt: new Date().toISOString() }));
      client.send(JSON.stringify({ type: "bot.status", payload: { connected: true }, sentAt: new Date().toISOString() }));
      client.on("message", (data) => {
        try {
          const message = JSON.parse(data.toString()) as { type?: string };
          if (message.type === "client.ping") {
            client.send(JSON.stringify({ type: "server.pong", payload: { ok: true }, sentAt: new Date().toISOString() }));
          }
        } catch {
          // Ignore malformed client telemetry. It should not affect the realtime feed.
        }
      });
      client.on("close", () => this.clients.delete(client));
      client.on("error", () => this.clients.delete(client));
    });
  }

  broadcast<T>(type: string, payload: T): void {
    const message: WsMessage<T> = { type, payload, sentAt: new Date().toISOString() };
    const encoded = JSON.stringify(message);
    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(encoded);
      }
    }
  }

  close(): void {
    this.server?.close();
    this.clients.clear();
  }
}
