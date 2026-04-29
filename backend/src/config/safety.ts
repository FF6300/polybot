import { env } from "./env.js";
import type { OrderRequest } from "../types.js";

export function isRealTradingArmed(): boolean {
  return env.MODE === "REAL" && env.CONFIRM_REAL_TRADING === true;
}

export function canPlaceRealOrder(request?: Pick<OrderRequest, "confirmRealTrading">): boolean {
  return (
    env.MODE === "REAL" &&
    env.CONFIRM_REAL_TRADING === true &&
    env.COPY_TRADING_REAL_ENABLED === true &&
    request?.confirmRealTrading === true
  );
}

export function assertRealTradingAllowed(request?: Pick<OrderRequest, "confirmRealTrading">): void {
  if (!canPlaceRealOrder(request)) {
    throw new Error(
      "Real trading blocked: MODE=REAL, CONFIRM_REAL_TRADING=true, COPY_TRADING_REAL_ENABLED=true and per-order confirmation are all required."
    );
  }
}

export function redactSecrets<T extends Record<string, unknown>>(value: T): T {
  const clone: Record<string, unknown> = { ...value };
  for (const key of Object.keys(clone)) {
    if (/private|secret|token|key/i.test(key)) {
      clone[key] = clone[key] ? "[REDACTED]" : "";
    }
  }
  return clone as T;
}
