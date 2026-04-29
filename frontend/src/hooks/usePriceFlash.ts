import { useEffect, useRef, useState } from "react";

export type PriceFlashDirection = "up" | "down" | null;

export function usePriceFlash(value: number, durationMs = 400) {
  const previous = useRef(value);
  const [direction, setDirection] = useState<PriceFlashDirection>(null);

  useEffect(() => {
    if (value === previous.current) return;
    setDirection(value > previous.current ? "up" : "down");
    previous.current = value;
    const timer = window.setTimeout(() => setDirection(null), durationMs);
    return () => window.clearTimeout(timer);
  }, [durationMs, value]);

  return {
    direction,
    className: direction === "up" ? "price-flash-up" : direction === "down" ? "price-flash-down" : ""
  };
}
