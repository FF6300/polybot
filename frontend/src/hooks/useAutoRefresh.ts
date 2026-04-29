import { useEffect, useRef } from "react";

export const AUTO_REFRESH_MS = 5_000;

export function useAutoRefresh(callback: () => void | Promise<void>, intervalMs = AUTO_REFRESH_MS) {
  const callbackRef = useRef(callback);
  const runningRef = useRef(false);
  callbackRef.current = callback;

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (runningRef.current) return;
      runningRef.current = true;
      void Promise.resolve(callbackRef.current()).finally(() => {
        runningRef.current = false;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
}
