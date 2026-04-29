import { useMemo, useState } from "react";
import { DataSourceBadge } from "../DataSourceBadge";
import { MiniLineChart } from "../LineChart";
import type { Trade } from "../../types";
import { ActivityTimeframeTabs, type ActivityTimeframe } from "./ActivityTimeframeTabs";

export function PortfolioActivityChart({
  trades,
  source,
  initialCapital = 50
}: {
  trades: Trade[];
  source: "POLYMARKET" | "MOCK" | "LOCAL" | "FALLBACK";
  initialCapital?: number;
}) {
  const [timeframe, setTimeframe] = useState<ActivityTimeframe>("1D");
  const data = useMemo(() => buildActivityCurve(trades, timeframe, initialCapital), [initialCapital, timeframe, trades]);
  const last = data[data.length - 1]?.value ?? 0;
  const first = data[0]?.value ?? last;
  const change = last - first;
  const syntheticHeartbeat = trades.length === 0;
  return (
    <section className="app-card p-4">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-[#101828]">Portfolio Activity</h2>
            <DataSourceBadge source={source} />
            {syntheticHeartbeat && (
              <span className="rounded-lg border border-[#bfdbfe] bg-[#eef4ff] px-2.5 py-1 text-xs font-bold text-[#1652f0]">
                SIMULATION HEARTBEAT
              </span>
            )}
          </div>
          <p className="mt-3 text-2xl font-bold text-[#101828]">${last.toFixed(2)}</p>
          <p className={change >= 0 ? "text-sm font-semibold text-[#027a48]" : "text-sm font-semibold text-[#b42318]"}>
            {change >= 0 ? "+" : ""}${change.toFixed(2)} over {timeframe}
          </p>
        </div>
        <ActivityTimeframeTabs value={timeframe} onChange={setTimeframe} />
      </div>
      <MiniLineChart data={data} height={300} color="#1652f0" showAxis interactive={false} />
      <p className="mt-3 text-xs text-[#667085]">
        Scroll and wheel zoom are disabled. Change timeframe to load a different window.
      </p>
    </section>
  );
}

function buildActivityCurve(trades: Trade[], timeframe: ActivityTimeframe, initialCapital: number) {
  const now = Date.now();
  const windowMs = {
    "5m": 5 * 60_000,
    "15m": 15 * 60_000,
    "1h": 60 * 60_000,
    "4h": 4 * 60 * 60_000,
    "1D": 24 * 60 * 60_000,
    "1W": 7 * 24 * 60 * 60_000,
    "1M": 30 * 24 * 60 * 60_000,
    ALL: Number.POSITIVE_INFINITY
  }[timeframe];
  const filtered = trades
    .filter((trade) => windowMs === Number.POSITIVE_INFINITY || Date.parse(trade.createdAt) >= now - windowMs)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  if (!filtered.length) {
    return Array.from({ length: 24 }, (_, index) => ({
      time: new Date(now - (23 - index) * Math.min(windowMs === Number.POSITIVE_INFINITY ? 3_600_000 : windowMs / 24, 3_600_000)).toISOString(),
      value: initialCapital
    }));
  }
  let value = initialCapital;
  return filtered.map((trade) => {
    value += trade.pnl;
    return { time: trade.createdAt, value };
  });
}
