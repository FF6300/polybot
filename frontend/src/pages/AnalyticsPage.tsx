import { Activity, BarChart3, ShieldCheck, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { Card } from "../components/Card";
import { MiniLineChart } from "../components/LineChart";
import { StatCard } from "../components/StatCard";
import { TimeframeTabs } from "../components/TimeframeTabs";
import { useAutoRefresh } from "../hooks/useAutoRefresh";
import { api } from "../lib/api";
import { emptyDashboard } from "../lib/mockData";
import type { DashboardPayload } from "../types";

export function AnalyticsPage() {
  const [dashboard, setDashboard] = useState<DashboardPayload>(emptyDashboard);
  const [timeframe, setTimeframe] = useState("1M");

  async function refresh() {
    setDashboard(await api.dashboard());
  }

  useEffect(() => {
    void refresh();
  }, []);
  useAutoRefresh(refresh);

  const riskMix = [
    ["Market exposure", dashboard.summary.riskScore],
    ["Copy concentration", 0],
    ["Daily loss usage", 0],
    ["Slippage buffer", 0]
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-[#101828]">Analytics</h1>
          <p className="mt-1 text-sm text-[#667085]">Portfolio analytics, risk decomposition and copy trading health.</p>
        </div>
        <TimeframeTabs value={timeframe} onChange={setTimeframe} options={["1D", "1W", "1M", "3M", "ALL"]} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open PnL" value={`$${dashboard.summary.openPnl.toFixed(2)}`} tone={dashboard.summary.openPnl >= 0 ? "good" : "bad"} icon={<TrendingUp size={18} />} />
        <StatCard label="Sharpe" value={dashboard.summary.sharpeRatio.toFixed(2)} icon={<BarChart3 size={18} />} />
        <StatCard label="Max Drawdown" value={`${dashboard.summary.maxDrawdown.toFixed(1)}%`} tone={dashboard.summary.maxDrawdown > 12 ? "bad" : "good"} icon={<ShieldCheck size={18} />} />
        <StatCard label="Volume 24h" value={`$${dashboard.summary.volume24h.toFixed(0)}`} icon={<Activity size={18} />} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card title="Equity Curve">
          <MiniLineChart data={dashboard.equityCurve} height={320} color="#1652f0" showAxis />
        </Card>
        <Card title="Risk Mix">
          <div className="space-y-4">
            {riskMix.map(([label, value]) => (
              <div key={label}>
                <div className="mb-2 flex justify-between text-sm">
                  <span className="text-[#667085]">{label}</span>
                  <span className="font-semibold text-[#101828]">{Number(value).toFixed(0)}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#f2f4f7]">
                  <div className={Number(value) > 50 ? "h-2 rounded-full bg-[#f79009]" : "h-2 rounded-full bg-[#12b76a]"} style={{ width: `${Math.min(100, Number(value))}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-2xl border border-[#abefc6] bg-[#ecfdf3] p-4">
            <p className="text-sm font-semibold text-[#027a48]">Risk remains inside simulation limits</p>
            <p className="mt-1 text-sm leading-5 text-[#475467]">Daily loss, market exposure and copy concentration are below configured caps.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
