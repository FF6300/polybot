import { AlertCircle, Bell, CheckCircle2, Clock3 } from "lucide-react";
import { useEffect, useState } from "react";
import { ActivityPositionsSummary } from "../components/activity/ActivityPositionsSummary";
import { PortfolioActivityChart } from "../components/activity/PortfolioActivityChart";
import { Card } from "../components/Card";
import { DataSourceBadge } from "../components/DataSourceBadge";
import { RecentActivityTable } from "../components/RecentActivityTable";
import { StatCard } from "../components/StatCard";
import { useAutoRefresh } from "../hooks/useAutoRefresh";
import { api } from "../lib/api";
import type { Position, Trade } from "../types";

export function ActivityPage() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [logs, setLogs] = useState<Array<{ id: string; level: string; scope: string; message: string; createdAt: string }>>([]);
  const [source, setSource] = useState<"LOCAL" | "MOCK" | "POLYMARKET" | "FALLBACK">("MOCK");
  const [initialCapital, setInitialCapital] = useState(50);

  async function refresh() {
    const [activityResult, positionsResult, dashboardResult] = await Promise.all([api.activityResult(), api.positionsResult(), api.dashboardResult()]);
    setTrades(activityResult.data.trades);
    setLogs(activityResult.data.logs);
    setPositions(positionsResult.data);
    if (dashboardResult.ok) setInitialCapital(dashboardResult.data.summary.initialCapital);
    setSource(activityResult.ok ? "LOCAL" : "MOCK");
  }

  useEffect(() => {
    void refresh();
  }, []);
  useAutoRefresh(refresh);

  const buyCount = trades.filter((trade) => trade.action === "BUY").length;
  const sellCount = trades.length - buyCount;
  const warnings = logs.filter((log) => log.level === "warn" || log.level === "error").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-[#101828]">Activity</h1>
          <p className="mt-1 text-sm text-[#667085]">Portfolio activity, live PnL curve, bot logs, strategy signals and risk alerts.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DataSourceBadge source={source} />
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#abefc6] bg-[#ecfdf3] px-3 py-2 text-sm font-semibold text-[#027a48]">
            <span className="live-dot h-2 w-2 rounded-full bg-[#12b76a]" />
            Live activity stream
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label="Trades" value={String(trades.length)} delta="last feed" icon={<Clock3 size={18} />} />
        <StatCard label="Buy Signals" value={String(buyCount)} tone="good" icon={<CheckCircle2 size={18} />} />
        <StatCard label="Sell Signals" value={String(sellCount)} tone="bad" icon={<Bell size={18} />} />
        <StatCard label="Risk Alerts" value={String(warnings)} tone={warnings ? "bad" : "good"} icon={<AlertCircle size={18} />} />
      </div>

      <PortfolioActivityChart trades={trades} source={source} initialCapital={initialCapital} />
      <ActivityPositionsSummary positions={positions} />

      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <RecentActivityTable trades={trades.slice(0, 8)} />
        <Card title="Bot Logs">
          <div className="space-y-3">
            {(logs.length
              ? logs
              : [
                  {
                    id: "activity-empty",
                    level: "info",
                    scope: "activity",
                    message: source === "MOCK" ? "MOCK DATA active until API responds." : "Donnée indisponible: no bot log yet.",
                    createdAt: new Date().toISOString()
                  }
                ]).map((log) => (
              <div key={log.id} className="rounded-xl border border-[#e5e7eb] bg-white p-3 text-sm transition hover:bg-[#f7f8fa]">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-[#101828]">{log.scope}</span>
                  <span className={levelClass(log.level)}>{log.level}</span>
                </div>
                <p className="mt-1 leading-5 text-[#667085]">{log.message}</p>
                <p className="mt-2 text-xs text-[#98a2b3]">{new Date(log.createdAt).toLocaleTimeString()}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card title="Full Trade Feed">
        <div className="overflow-x-auto">
          <table className="table-compact w-full min-w-[860px] text-left">
            <thead>
              <tr className="border-b border-[#e5e7eb] bg-[#f7f8fa]">
                {["Action", "Side", "Market", "Price", "Size", "Value", "PnL", "Time"].map((header) => (
                  <th key={header} className="px-3 py-3">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {trades.map((trade) => (
                <tr key={trade.id} className="border-b border-[#e5e7eb] transition hover:bg-[#f7f8fa]">
                  <td className="px-3 py-3">
                    <span className={trade.action === "BUY" ? "rounded-md bg-[#ecfdf3] px-2 py-1 text-[11px] font-bold text-[#027a48]" : "rounded-md bg-[#fef3f2] px-2 py-1 text-[11px] font-bold text-[#b42318]"}>
                      {trade.action}
                    </span>
                  </td>
                  <td className="px-3 py-3 font-semibold text-[#101828]">{trade.side}</td>
                  <td className="max-w-[360px] px-3 py-3"><p className="truncate font-medium text-[#101828]">{trade.market}</p></td>
                  <td className="px-3 py-3">{Math.round(trade.price * 100)}c</td>
                  <td className="px-3 py-3">${trade.size.toFixed(2)}</td>
                  <td className="px-3 py-3">${trade.value.toFixed(2)}</td>
                  <td className={trade.pnl >= 0 ? "px-3 py-3 font-semibold text-[#027a48]" : "px-3 py-3 font-semibold text-[#b42318]"}>${trade.pnl.toFixed(2)}</td>
                  <td className="px-3 py-3 text-[#667085]">{new Date(trade.createdAt).toLocaleTimeString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function levelClass(level: string) {
  if (level === "error") return "rounded-md bg-[#fef3f2] px-2 py-1 text-[11px] font-bold uppercase text-[#b42318]";
  if (level === "warn") return "rounded-md bg-[#fffaeb] px-2 py-1 text-[11px] font-bold uppercase text-[#b54708]";
  return "rounded-md bg-[#eef4ff] px-2 py-1 text-[11px] font-bold uppercase text-[#1652f0]";
}
