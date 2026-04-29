import { BarChart3, CheckCircle2, PlayCircle, ShieldAlert, Target } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Card } from "../components/Card";
import { MiniLineChart } from "../components/LineChart";
import { StatCard } from "../components/StatCard";
import { useAutoRefresh } from "../hooks/useAutoRefresh";
import { api } from "../lib/api";
import { mockBacktest } from "../lib/mockData";
import { showActionToast } from "../lib/uiActions";
import type { BacktestResult } from "../types";

export function BacktestingPage() {
  const [targetType, setTargetType] = useState<"strategy" | "trader">("strategy");
  const [targetId, setTargetId] = useState("threshold");
  const [period, setPeriod] = useState("30D");
  const [initialCapital, setInitialCapital] = useState(50);
  const [allocationValue, setAllocationValue] = useState(5);
  const [result, setResult] = useState<BacktestResult>(mockBacktest);

  useEffect(() => {
    api.settings().then((payload) => {
      const settings = (payload as { settings?: Record<string, string> }).settings;
      const capital = Number(settings?.simulationInitialCapital ?? 50);
      const allocation = Number(settings?.fixedAllocation ?? 5);
      if (Number.isFinite(capital) && capital > 0) setInitialCapital(capital);
      if (Number.isFinite(allocation) && allocation > 0) setAllocationValue(allocation);
    });
  }, []);

  function requestBody() {
    return { targetType, targetId, period, initialCapital, allocationMode: "FIXED", allocationValue, slippageBps: 100 };
  }

  async function run() {
    setResult(await api.runBacktest(requestBody()) as BacktestResult);
    showActionToast("Backtest completed", `${targetType} ${targetId} over ${period}`, "success");
  }

  async function preview() {
    setResult(await api.previewBacktest(requestBody()) as BacktestResult);
  }

  useAutoRefresh(preview, 5_000);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-[#101828]">Backtesting</h1>
        <p className="mt-1 text-sm text-[#667085]">Compare allocation, risk and historical result before enabling copy trading.</p>
      </div>

      <Card title="Run Backtest">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
          <Select label="Target" value={targetType} onChange={(value) => setTargetType(value as "strategy" | "trader")} options={["strategy", "trader"]} />
          <Input label="Strategy or Wallet" value={targetId} onChange={setTargetId} />
          <Select label="Period" value={period} onChange={setPeriod} options={["7D", "30D", "90D", "CUSTOM"]} />
          <NumberInput label="Capital" value={initialCapital} onChange={setInitialCapital} />
          <NumberInput label="Allocation" value={allocationValue} onChange={setAllocationValue} />
          <button onClick={run} className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1652f0] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0f46d9] active:scale-[0.98]">
            <PlayCircle size={16} />
            Run Backtest
          </button>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="PnL" value={`$${result.metrics.pnl.toFixed(2)}`} tone={result.metrics.pnl >= 0 ? "good" : "bad"} />
        <StatCard label="ROI" value={`${result.metrics.roi.toFixed(2)}%`} />
        <StatCard label="Winrate" value={`${result.metrics.winrate.toFixed(1)}%`} />
        <StatCard label="Drawdown" value={`${result.metrics.maxDrawdown.toFixed(1)}%`} />
      </div>

      <Card title="Backtest Decision" action={<span className={`rounded-lg px-3 py-1.5 text-xs font-bold ${result.metrics.roi > 0 && result.metrics.maxDrawdown < 20 ? "bg-[#ecfdf3] text-[#027a48]" : "bg-[#fffaeb] text-[#b54708]"}`}>{verdict(result)}</span>}>
        <div className="grid gap-4 xl:grid-cols-4">
          <DecisionMetric icon={<CheckCircle2 size={18} />} label="Expected Result" value={`${result.metrics.roi.toFixed(2)}% ROI`} detail={`$${result.metrics.pnl.toFixed(2)} on $${result.initialCapital}`} />
          <DecisionMetric icon={<ShieldAlert size={18} />} label="Risk" value={`${result.metrics.maxDrawdown.toFixed(1)}% DD`} detail={`worst trade $${result.metrics.worstTrade.toFixed(2)}`} />
          <DecisionMetric icon={<Target size={18} />} label="Allocation" value={`$${allocationValue}/trade`} detail={`${period}, ${targetType} ${targetId}`} />
          <DecisionMetric icon={<BarChart3 size={18} />} label="Quality" value={`${result.metrics.profitFactor.toFixed(2)} PF`} detail={`${result.metrics.trades} trades, Sharpe ${result.metrics.sharpeApprox.toFixed(2)}`} />
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Card title="Equity Curve">
          <MiniLineChart data={result.equityCurve} xKey="time" yKey="equity" height={280} color="#1652f0" showAxis />
        </Card>
        <Card title="Metrics">
          <Metric label="Profit Factor" value={result.metrics.profitFactor.toFixed(2)} />
          <Metric label="Trades" value={String(result.metrics.trades)} />
          <Metric label="Average Win" value={`$${result.metrics.avgWin.toFixed(2)}`} />
          <Metric label="Average Loss" value={`$${result.metrics.avgLoss.toFixed(2)}`} />
          <Metric label="Sharpe Approx" value={result.metrics.sharpeApprox.toFixed(2)} />
          <Metric label="Best Trade" value={`$${result.metrics.bestTrade.toFixed(2)}`} />
          <Metric label="Worst Trade" value={`$${result.metrics.worstTrade.toFixed(2)}`} />
        </Card>
      </div>

      <Card title="Scenario Matrix">
        <div className="grid gap-3 md:grid-cols-3">
          <Scenario label="Conservative" allocation={Math.max(5, allocationValue * 0.5)} roi={result.metrics.roi * 0.55} drawdown={result.metrics.maxDrawdown * 0.55} />
          <Scenario label="Base" allocation={allocationValue} roi={result.metrics.roi} drawdown={result.metrics.maxDrawdown} />
          <Scenario label="Aggressive" allocation={allocationValue * 1.8} roi={result.metrics.roi * 1.55} drawdown={result.metrics.maxDrawdown * 1.85} />
        </div>
      </Card>

      <Card title="Trades">
        <div className="overflow-x-auto">
          <table className="table-compact w-full min-w-[720px] text-left">
            <thead>
              <tr className="border-b border-[#e5e7eb]">
                {["Market", "Entry", "Exit", "Size", "PnL", "Opened", "Closed"].map((header) => <th key={header} className="px-3 py-2">{header}</th>)}
              </tr>
            </thead>
            <tbody>
              {result.trades.map((trade) => (
                <tr key={trade.id} className="border-b border-[#f2f4f7] last:border-0">
                  <td className="px-3 py-3">{trade.marketId}</td>
                  <td className="px-3 py-3">{trade.entryPrice.toFixed(3)}</td>
                  <td className="px-3 py-3">{trade.exitPrice.toFixed(3)}</td>
                  <td className="px-3 py-3">{trade.size.toFixed(2)}</td>
                  <td className={trade.pnl >= 0 ? "px-3 py-3 font-bold text-[#12b76a]" : "px-3 py-3 font-bold text-[#f04438]"}>{trade.pnl.toFixed(2)}</td>
                  <td className="px-3 py-3">{new Date(trade.openedAt).toLocaleDateString()}</td>
                  <td className="px-3 py-3">{new Date(trade.closedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function DecisionMetric({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] p-4">
      <div className="mb-3 flex items-center gap-2 text-[#1652f0]">
        {icon}
        <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[#667085]">{label}</p>
      </div>
      <p className="text-xl font-bold text-[#101828]">{value}</p>
      <p className="mt-1 text-sm text-[#667085]">{detail}</p>
    </div>
  );
}

function Scenario({ label, allocation, roi, drawdown }: { label: string; allocation: number; roi: number; drawdown: number }) {
  return (
    <div className="rounded-xl border border-[#e5e7eb] bg-white p-4">
      <div className="flex items-center justify-between">
        <p className="font-semibold text-[#101828]">{label}</p>
        <span className={roi >= 0 ? "font-bold text-[#12b76a]" : "font-bold text-[#f04438]"}>{roi.toFixed(1)}%</span>
      </div>
      <p className="mt-2 text-sm text-[#667085]">${allocation.toFixed(0)} per trade</p>
      <div className="mt-4">
        <div className="mb-2 flex justify-between text-xs text-[#667085]">
          <span>Drawdown</span>
          <span>{drawdown.toFixed(1)}%</span>
        </div>
        <div className="h-2 rounded-full bg-[#f2f4f7]">
          <div className="h-2 rounded-full bg-[#f79009]" style={{ width: `${Math.min(100, drawdown * 3)}%` }} />
        </div>
      </div>
    </div>
  );
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm text-[#101828]">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.04em] text-[#667085]">{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} className="w-full rounded-xl border border-[#e5e7eb] bg-white px-3 py-2 text-[#101828] outline-none focus:border-[#1652f0]" />
    </label>
  );
}

function NumberInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <Input label={label} value={String(value)} onChange={(next) => onChange(Number(next))} />;
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: string[] }) {
  return (
    <label className="block text-sm text-[#101828]">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.04em] text-[#667085]">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className="w-full rounded-xl border border-[#e5e7eb] bg-white px-3 py-2 text-[#101828] outline-none focus:border-[#1652f0]">
        {options.map((option) => <option key={option}>{option}</option>)}
      </select>
    </label>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b border-[#e5e7eb] py-3 text-sm last:border-0">
      <span className="text-[#667085]">{label}</span>
      <span className="font-semibold text-[#101828]">{value}</span>
    </div>
  );
}

function verdict(result: BacktestResult) {
  if (result.metrics.roi > 10 && result.metrics.maxDrawdown < 15) return "APPROVE SIM";
  if (result.metrics.roi > 0 && result.metrics.maxDrawdown < 25) return "SMALL SIZE";
  return "WATCH ONLY";
}
