import clsx from "clsx";
import type { TradingMode } from "../types";

export function ModeBadge({ mode }: { mode: TradingMode }) {
  return (
    <span
      className={clsx("inline-flex items-center rounded-lg border px-3 py-1.5 text-xs font-bold", {
        "border-[#bfdbfe] bg-[#eef4ff] text-[#1652f0]": mode === "SIMULATION",
        "border-[#fecaca] bg-[#fef3f2] text-[#b42318]": mode === "REAL"
      })}
    >
      {mode}
    </span>
  );
}
