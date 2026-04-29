import { useEffect, useRef, useState } from "react";
import type { WsStatus } from "../components/LiveStatusBadge";

const WS_URL = import.meta.env.VITE_WS_URL ?? "ws://localhost:4000/ws";

export interface LiveMessage<T = unknown> {
  type: string;
  payload: T;
  sentAt: string;
}

export function useWebSocket(onMessage?: (message: LiveMessage) => void) {
  const [status, setStatus] = useState<WsStatus>("RECONNECTING");
  const [latencyMs, setLatencyMs] = useState<number | undefined>();
  const handlerRef = useRef(onMessage);
  const pingRef = useRef(Date.now());
  handlerRef.current = onMessage;

  useEffect(() => {
    let shouldReconnect = true;
    let socket: WebSocket | undefined;
    let reconnectTimer: number | undefined;
    let fallbackTimer: number | undefined;
    let heartbeatTimer: number | undefined;

    const connect = () => {
      setStatus("RECONNECTING");
      socket = new WebSocket(WS_URL);
      socket.onopen = () => {
        if (fallbackTimer) window.clearTimeout(fallbackTimer);
        if (reconnectTimer) window.clearTimeout(reconnectTimer);
        setStatus("LIVE");
        pingRef.current = Date.now();
        socket?.send(JSON.stringify({ type: "client.ping", sentAt: new Date().toISOString() }));
        heartbeatTimer = window.setInterval(() => {
          pingRef.current = Date.now();
          socket?.send(JSON.stringify({ type: "client.ping", sentAt: new Date().toISOString() }));
        }, 5_000);
      };
      socket.onclose = () => {
        if (heartbeatTimer) window.clearInterval(heartbeatTimer);
        if (!shouldReconnect) return;
        setStatus("RECONNECTING");
        fallbackTimer = window.setTimeout(() => setStatus("FALLBACK"), 2_500);
        reconnectTimer = window.setTimeout(connect, 2_500);
      };
      socket.onerror = () => {
        if (!shouldReconnect) return;
        if (socket?.readyState !== WebSocket.OPEN) setStatus("FALLBACK");
      };
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as LiveMessage;
          if (message.type === "server.pong" || message.type === "bot_status") {
            setLatencyMs(Math.max(1, Date.now() - pingRef.current));
          }
          handlerRef.current?.(message);
        } catch {
          setStatus("FALLBACK");
        }
      };
    };

    connect();
    return () => {
      shouldReconnect = false;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
      if (heartbeatTimer) window.clearInterval(heartbeatTimer);
      socket?.close();
    };
  }, []);

  return { connected: status === "LIVE", status, latencyMs };
}
