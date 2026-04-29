import type { Position } from "../types";

export interface PositionPnl {
  invested: number;
  currentValue: number;
  pnl: number;
  pnlPct: number;
  tone: "profit" | "loss" | "neutral";
}

export function calculatePositionPnl(position: Position): PositionPnl {
  const invested = roundMoney(position.avgPrice * position.size);
  const currentValue = roundMoney(position.currentPrice * position.size);
  const pnl = roundMoney(currentValue - invested);
  const pnlPct = invested > 0 ? roundMoney((pnl / invested) * 100) : 0;
  return {
    invested,
    currentValue,
    pnl,
    pnlPct,
    tone: pnl > 0 ? "profit" : pnl < 0 ? "loss" : "neutral"
  };
}

export function pnlClass(tone: PositionPnl["tone"]) {
  if (tone === "profit") return "text-[#027a48]";
  if (tone === "loss") return "text-[#b42318]";
  return "text-[#667085]";
}

export function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
