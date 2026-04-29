import { useEffect, useState } from "react";
import { formatRemaining } from "../../lib/time";

export function CountdownBadge({ endDate }: { endDate?: string }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((current) => current + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const remaining = formatRemaining(endDate);
  const className =
    remaining.status === "active"
      ? "border-[#bfdbfe] bg-[#eef4ff] text-[#1652f0]"
      : remaining.status === "ended"
        ? "border-[#e5e7eb] bg-[#f2f4f7] text-[#667085]"
        : "border-[#fedf89] bg-[#fffaeb] text-[#b54708]";
  return <span className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-bold ${className}`}>{remaining.label}</span>;
}
