import { AlertTriangle, ArrowUpRight, CheckCircle2, Gauge, Target, XCircle } from "lucide-react";
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Card } from "../components/Card";
import { MiniLineChart } from "../components/LineChart";
import { RiskBadge } from "../components/RiskBadge";
import { StatCard } from "../components/StatCard";
import { TimeframeTabs } from "../components/TimeframeTabs";
import { useAutoRefresh } from "../hooks/useAutoRefresh";
import { api } from "../lib/api";
import { copyText, showActionToast } from "../lib/uiActions";
import type { TraderStats } from "../types";

interface TraderReport {
  wallet: string;
  summary: TraderStats;
  strengths: string[];
  weaknesses: string[];
  risks: string[];
  finalRecommendation: string;
  charts: {
    pnl: Array<{ time: string; value: number }>;
    drawdown: Array<{ time: string; value: number }>;
    distribution: Array<{ bucket: string; value: number }>;
    categoryAllocation: Array<{ category: string; value: number }>;
    marketPerformance: Array<{ market: string; roi: number }>;
  };
}

type SettingsMap = Record<string, string>;

const fallbackDistribution: Array<{ bucket: string; value: number }> = [];

export function TraderReportPage() {
  const { wallet = "" } = useParams();
  const [report, setReport] = useState<TraderReport>(() => fallbackReport(wallet));
  const [timeframe, setTimeframe] = useState("30D");
  const [settings, setSettings] = useState<SettingsMap>({ maxTradeSize: "5", maxPortfolioPctPerTrade: "10" });

  async function refresh() {
    const payload = await api.traderReport(wallet);
    if (payload) setReport(payload as TraderReport);
  }

  useEffect(() => {
    void refresh();
    api.settings().then((payload) => {
      const next = (payload as { settings?: SettingsMap }).settings;
      if (next) setSettings((current) => ({ ...current, ...next }));
    });
  }, [wallet]);
  useAutoRefresh(refresh);

  const stats = report.summary;
  const maxTradeSize = Number(settings.maxTradeSize ?? 5) || 5;
  const maxPortfolioPct = Number(settings.maxPortfolioPctPerTrade ?? 10) || 10;
  const allocation = Math.min(maxTradeSize, suggestedAllocation(stats));
  const allocationPct = Math.min(maxPortfolioPct, Math.max(1, stats.globalScore / 12));
  const categoryAllocation = report.charts.categoryAllocation;
  const distribution = report.charts.distribution.length ? report.charts.distribution : fallbackDistribution;
  const recommendationTone = useMemo(() => decisionLabel(stats.globalScore), [stats.globalScore]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-[#101828]">Trader Report</h1>
          <p className="mt-1 font-mono text-sm text-[#667085]">{report.wallet}</p>
        </div>
        <div className="flex items-center gap-2">
          <RiskBadge score={stats.riskScore} />
          <button onClick={() => void copyText(report.wallet, "Wallet copied")} className="inline-flex items-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-3 py-2 text-sm font-semibold text-[#101828] transition hover:bg-[#f7f8fa] active:scale-[0.98]">
            <ArrowUpRight size={16} />
            Open Wallet
          </button>
          <button onClick={async () => {
            await api.addTrader(report.wallet);
            showActionToast("Copy simulation enabled", `${report.wallet.slice(0, 6)}...${report.wallet.slice(-4)} added to followed traders.`, "success");
          }} className="rounded-lg bg-[#1652f0] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0f46d9] active:scale-[0.98]">
            Copy in simulation
          </button>
        </div>
      </div>

      <motion.div
        className="grid gap-4 xl:grid-cols-[1fr_1fr_1fr_1.2fr]"
        initial="hidden"
        animate="show"
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.04 } } }}
      >
        <DecisionBox icon={<CheckCircle2 size={18} />} label="Decision" value={recommendationTone} detail={report.finalRecommendation} tone="green" />
        <DecisionBox icon={<Target size={18} />} label="Allocation" value={`$${allocation.toFixed(0)} / trade`} detail={`${allocationPct.toFixed(1)}% max portfolio`} tone="blue" />
        <DecisionBox icon={<Gauge size={18} />} label="Backtest Proxy" value={`${(stats.roi90d / 3).toFixed(1)}% ROI`} detail={`${stats.trades} trades, PF ${stats.profitFactor.toFixed(2)}`} tone="blue" />
        <DecisionBox icon={<AlertTriangle size={18} />} label="Risk Call" value={`${stats.riskScore.toFixed(0)}/100`} detail={`Drawdown ${stats.maxDrawdown.toFixed(1)}%, concentration ${stats.maxMarketExposure.toFixed(0)}%`} tone={stats.riskScore > 65 ? "red" : "orange"} />
      </motion.div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Score" value={`${stats.globalScore.toFixed(0)}/100`} delta={stats.globalScore >= 70 ? "copy candidate" : "watchlist"} />
        <StatCard label="ROI 30D" value={`${stats.roi30d.toFixed(1)}%`} tone={stats.roi30d >= 0 ? "good" : "bad"} delta={`${stats.roi7d.toFixed(1)}% 7D`} />
        <StatCard label="Win Rate" value={`${stats.winrate.toFixed(1)}%`} delta={`${stats.trades} trades`} />
        <StatCard label="Drawdown" value={`${stats.maxDrawdown.toFixed(1)}%`} tone={stats.maxDrawdown > 20 ? "bad" : "good"} delta="max historical" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <Card title="PnL History" action={<TimeframeTabs value={timeframe} onChange={setTimeframe} options={["7D", "30D", "90D", "ALL"]} />}>
          <MiniLineChart data={report.charts.pnl} height={285} color="#1652f0" />
          <div className="mt-4 grid gap-3 md:grid-cols-4">
            <MiniStat label="Total ROI" value={`${stats.totalRoi.toFixed(1)}%`} />
            <MiniStat label="Profit Factor" value={stats.profitFactor.toFixed(2)} />
            <MiniStat label="Avg Hold" value={`${stats.avgHoldDurationHours.toFixed(0)}h`} />
            <MiniStat label="Volume" value={`$${compact(stats.totalVolume)}`} />
          </div>
        </Card>
        <Card title="Final Recommendation">
          <div className="rounded-2xl border border-[#bfdbfe] bg-[#eef4ff] p-4">
            <p className="text-sm font-semibold text-[#1652f0]">{recommendationTone}</p>
            <p className="mt-2 text-sm leading-6 text-[#344054]">{report.finalRecommendation}</p>
          </div>
          <div className="mt-4 space-y-3">
            <SignalRow label="Why copy?" value={`${stats.performanceScore.toFixed(0)}/100 performance`} good />
            <SignalRow label="Risk" value={`${stats.riskScore.toFixed(0)}/100 score`} good={stats.riskScore < 55} />
            <SignalRow label="Allocation" value={`$${allocation.toFixed(0)} fixed first`} good />
            <SignalRow label="Backtest" value={`${(stats.roi90d / 3).toFixed(1)}% proxy ROI`} good={stats.roi90d > 0} />
          </div>
        </Card>
      </div>

      <Card title="Score Breakdown">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <ScoreBar label="Performance" value={stats.performanceScore} color="#1652f0" />
          <ScoreBar label="Consistency" value={stats.consistencyScore} color="#12b76a" />
          <ScoreBar label="Low Drawdown" value={Math.max(0, 100 - stats.maxDrawdown * 2.2)} color="#12b76a" />
          <ScoreBar label="Volume" value={Math.min(100, Math.log10(Math.max(stats.totalVolume, 1)) * 18)} color="#1652f0" />
          <ScoreBar label="Diversification" value={Math.min(100, stats.marketDiversification * 12)} color="#f79009" />
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <ListCard title="Strengths" items={report.strengths} tone="green" />
        <ListCard title="Weaknesses" items={report.weaknesses} tone="orange" />
        <ListCard title="Risks" items={report.risks} tone="red" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Drawdown">
          <MiniLineChart data={report.charts.drawdown} height={220} color="#f04438" />
        </Card>
        <Card title="Allocation By Category">
          <div className="space-y-3">
            {categoryAllocation.map((item) => (
              <AllocationRow key={item.category} label={item.category} value={item.value} />
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card title="Gain/Loss Distribution">
          <div className="grid min-h-[220px] grid-cols-4 items-end gap-3 pt-6">
            {distribution.map((item) => (
              <div key={item.bucket} className="flex flex-col items-center gap-2">
                <div className="w-full rounded-t-lg bg-[#1652f0]" style={{ height: `${Math.max(24, item.value * 7)}px`, opacity: 0.32 + item.value / 40 }} />
                <span className="text-xs text-[#667085]">{item.bucket}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Performance By Market">
          <div className="space-y-3">
            {report.charts.marketPerformance.map((item) => (
              <div key={item.market} className="flex items-center justify-between rounded-xl border border-[#e5e7eb] bg-white p-3 transition hover:bg-[#f7f8fa]">
                <span className="font-medium text-[#344054]">{item.market}</span>
                <span className={item.roi >= 0 ? "font-semibold text-[#027a48]" : "font-semibold text-[#b42318]"}>{item.roi.toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function DecisionBox({ icon, label, value, detail, tone }: { icon: ReactNode; label: string; value: string; detail: string; tone: "blue" | "green" | "orange" | "red" }) {
  const toneClass = {
    blue: "border-[#bfdbfe] bg-[#eef4ff] text-[#1652f0]",
    green: "border-[#abefc6] bg-[#ecfdf3] text-[#027a48]",
    orange: "border-[#fedf89] bg-[#fffaeb] text-[#b54708]",
    red: "border-[#fecaca] bg-[#fef3f2] text-[#b42318]"
  }[tone];
  return (
    <motion.div variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }} className={`rounded-2xl border p-4 ${toneClass}`}>
      <div className="mb-3 flex items-center gap-2">
        {icon}
        <p className="text-[11px] font-bold uppercase tracking-[0.04em]">{label}</p>
      </div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="mt-1 text-sm text-[#475467]">{detail}</p>
    </motion.div>
  );
}

function ScoreBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-xl border border-[#e5e7eb] bg-white p-3">
      <div className="mb-2 flex justify-between text-sm">
        <span className="text-[#667085]">{label}</span>
        <span className="font-semibold text-[#101828]">{value.toFixed(0)}</span>
      </div>
      <div className="h-2 rounded-full bg-[#f2f4f7]">
        <div className="h-2 rounded-full" style={{ width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

function AllocationRow({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-2 flex justify-between text-sm">
        <span className="font-medium text-[#344054]">{label}</span>
        <span className="font-semibold text-[#101828]">{value}%</span>
      </div>
      <div className="h-2 rounded-full bg-[#f2f4f7]">
        <div className="h-2 rounded-full bg-[#1652f0]" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function SignalRow({ label, value, good }: { label: string; value: string; good: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#e5e7eb] bg-white p-3 text-sm">
      <span className="text-[#667085]">{label}</span>
      <span className={`inline-flex items-center gap-1.5 font-semibold ${good ? "text-[#027a48]" : "text-[#b42318]"}`}>
        {good ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
        {value}
      </span>
    </div>
  );
}

function decisionLabel(score: number) {
  if (score >= 85) return "Copy";
  if (score >= 70) return "Copy small";
  if (score >= 55) return "Watch";
  return "Avoid";
}

function suggestedAllocation(stats: TraderStats) {
  const riskDiscount = stats.riskScore < 35 ? 1 : stats.riskScore < 65 ? 0.72 : 0.35;
  return Math.max(5, stats.globalScore * 0.42 * riskDiscount);
}

function ListCard({ title, items, tone }: { title: string; items: string[]; tone: "green" | "orange" | "red" }) {
  const toneClass = {
    green: "border-[#abefc6] bg-[#ecfdf3] text-[#027a48]",
    orange: "border-[#fedf89] bg-[#fffaeb] text-[#b54708]",
    red: "border-[#fecaca] bg-[#fef3f2] text-[#b42318]"
  }[tone];
  return (
    <Card title={title}>
      <ul className="space-y-3 text-sm leading-6 text-[#344054]">
        {items.map((item) => <li key={item} className={`rounded-xl border p-3 ${toneClass}`}>{item}</li>)}
      </ul>
    </Card>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] p-3">
      <p className="text-xs text-[#667085]">{label}</p>
      <p className="mt-1 text-lg font-semibold text-[#101828]">{value}</p>
    </div>
  );
}

function compact(value: number) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function fallbackReport(wallet: string): TraderReport {
  const stats = unavailableStats(wallet);
  return {
    wallet,
    summary: stats,
    strengths: ["Donn\u00e9e indisponible: importez ou analysez ce trader depuis Polymarket."],
    weaknesses: ["Donn\u00e9es publiques insuffisantes ou rapport non charg\u00e9."],
    risks: ["Aucune allocation recommand\u00e9e tant que le rapport Polymarket n'est pas disponible."],
    finalRecommendation: "Donn\u00e9es insuffisantes pour une analyse fiable.",
    charts: {
      pnl: [],
      drawdown: [],
      distribution: [],
      categoryAllocation: [],
      marketPerformance: []
    }
  };
}

function unavailableStats(wallet: string): TraderStats {
  return {
    wallet,
    estimatedPnl: 0,
    totalRoi: 0,
    roi7d: 0,
    roi30d: 0,
    roi90d: 0,
    winrate: 0,
    maxDrawdown: 0,
    totalVolume: 0,
    trades: 0,
    tradingFrequency: 0,
    avgPositionSize: 0,
    medianPositionSize: 0,
    marketDiversification: 0,
    maxMarketExposure: 0,
    avgHoldDurationHours: 0,
    profitFactor: 0,
    consistency: 0,
    volatility: 0,
    riskScore: 100,
    performanceScore: 0,
    consistencyScore: 0,
    globalScore: 0,
    recommendation: "eviter",
    updatedAt: new Date().toISOString()
  };
}
