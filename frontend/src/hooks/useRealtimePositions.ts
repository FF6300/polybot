import { useMemo, useState } from "react";
import type { Position } from "../types";
import { useWebSocket, type LiveMessage } from "./useWebSocket";

export function useRealtimePositions(initialPositions: Position[] = []) {
  const [positions, setPositions] = useState(initialPositions);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(Date.now());

  const ws = useWebSocket((message: LiveMessage) => {
    if (message.type !== "position.update" && message.type !== "positions") return;
    const next = Array.isArray(message.payload) ? message.payload as Position[] : (message.payload as { positions?: Position[] }).positions;
    if (!next) return;
    window.setTimeout(() => {
      setPositions(next);
      setLastUpdatedAt(Date.now());
    }, 100);
  });

  const totals = useMemo(
    () => ({
      openPnl: positions.reduce((sum, position) => sum + position.openPnl, 0),
      exposure: positions.reduce((sum, position) => sum + position.value, 0),
      count: positions.length
    }),
    [positions]
  );

  return useMemo(() => ({ positions, totals, lastUpdatedAt, ...ws }), [lastUpdatedAt, positions, totals, ws]);
}
