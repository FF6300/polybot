import { useState } from "react";
import type { WsStatus } from "./LiveStatusBadge";
import { showActionToast } from "../lib/uiActions";
import { MiniLineChart } from "./LineChart";
import { TimeframeTabs } from "./TimeframeTabs";

export function PortfolioChart({
  value,
  change,
  data,
  source,
  lastUpdatedAt,
  apiOnline,
  wsStatus,
  openPnl,
  buyingPower,
  volume24h,
  winrate,
  sharpeRatio,
  maxDrawdown
}: {
  value: number;
  change: number;
  data: Array<{ time: string; value: number }>;
  source: "WS_REALTIME" | "MOCK_REALTIME";
  lastUpdatedAt: number;
  apiOnline: boolean;
  wsStatus: WsStatus;
  openPnl: number;
  buyingPower: number;
  volume24h: number;
  winrate: number;
  sharpeRatio: number;
  maxDrawdown: number;
}) {
  const [timeframe, setTimeframe] = useState("1D");
  const positive = change >= 0;
  return (
    <section className="app-card p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-[#101828]">Portfolio Performance</h2>
            <StatusPill label={apiOnline ? "API LIVE" : "API OFF"} tone={apiOnline ? "green" : "red"} />
            <StatusPill label={wsStatus === "LIVE" ? "WS LIVE" : "WS FALLBACK"} tone={wsStatus === "LIVE" ? "green" : "orange"} />
            <StatusPill label={source} tone={source === "MOCK_REALTIME" ? "blue" : "green"} />
          </div>
          <p className="mt-4 text-2xl font-bold text-[#101828]">${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          <p className={positive ? "mt-1 text-sm font-semibold text-[#12b76a]" : "mt-1 text-sm font-semibold text-[#f04438]"}>
            {positive ? "+" : ""}${change.toFixed(2)} total PnL
          </p>
          <p className="mt-1 text-xs text-[#667085]">Last update {new Date(lastUpdatedAt).toLocaleTimeString()} - {data.length} realtime points</p>
        </div>
        <TimeframeTabs value={timeframe} onChange={(next) => {
          setTimeframe(next);
          showActionToast("Timeframe updated", `Portfolio chart: ${next}`, "info");
        }} />
      </div>
      <MiniLineChart data={data} height={235} color={source === "MOCK_REALTIME" ? "#1652f0" : "#12b76a"} showAxis />
      <div className="mt-3 grid grid-cols-5 gap-3 border-t border-[#e5e7eb] pt-3">
        <Mini label="24H Volume" value={`$${volume24h.toFixed(2)}`} />
        <Mini label="Win Rate" value={`${winrate.toFixed(2)}%`} />
        <Mini label="Sharpe Ratio" value={sharpeRatio.toFixed(2)} />
        <Mini label="Max Drawdown" value={`${maxDrawdown.toFixed(2)}%`} />
        <Mini label="Open PnL" value={`$${openPnl.toFixed(2)}`} green={openPnl >= 0} />
      </div>
      <div className="mt-3 rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] px-3 py-2 text-xs text-[#667085]">
        Buying power: <span className="font-semibold text-[#101828]">${buyingPower.toFixed(2)}</span>. The chart appends a point every 5 seconds from WebSocket, or from MOCK_REALTIME when the backend is unavailable.
      </div>
    </section>
  );
}

function StatusPill({ label, tone }: { label: string; tone: "green" | "orange" | "red" | "blue" }) {
  const classes = {
    green: "bg-[#ecfdf3] text-[#027a48]",
    orange: "bg-[#fffaeb] text-[#b54708]",
    red: "bg-[#fef3f2] text-[#b42318]",
    blue: "bg-[#eef4ff] text-[#1652f0]"
  }[tone];
  return <span className={`rounded-md px-2 py-1 text-[11px] font-bold ${classes}`}>{label}</span>;
}

function Mini({ label, value, green }: { label: string; value: string; green?: boolean }) {
  return (
    <div>
      <p className="text-xs font-medium text-[#667085]">{label}</p>
      <p className={`mt-1 text-sm font-bold ${green ? "text-[#12b76a]" : "text-[#101828]"}`}>{value}</p>
    </div>
  );
}
