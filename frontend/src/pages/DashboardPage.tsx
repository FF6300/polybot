import { motion } from "framer-motion";
import { BarChart3, CircleDollarSign, Settings2, ShieldCheck, Target, TrendingUp, WalletCards } from "lucide-react";
import { useEffect, useState } from "react";
import { CopyTradingPanel } from "../components/CopyTradingPanel";
import { MarketCard } from "../components/MarketCard";
import { MarketHeatmap } from "../components/MarketHeatmap";
import { PortfolioChart } from "../components/PortfolioChart";
import { PositionsTable } from "../components/PositionsTable";
import { RecentActivityTable } from "../components/RecentActivityTable";
import { StatCard } from "../components/StatCard";
import { TopTradersTable } from "../components/TopTradersTable";
import { useAutoRefresh } from "../hooks/useAutoRefresh";
import { useRealtimePortfolio } from "../hooks/useRealtimePortfolio";
import { api } from "../lib/api";
import { emptyDashboard } from "../lib/mockData";
import { showActionToast } from "../lib/uiActions";
import type { DashboardPayload, DiscoveredTrader, FollowedTrader, Market } from "../types";

export function DashboardPage() {
  const [data, setData] = useState<DashboardPayload>(emptyDashboard);
  const [traders, setTraders] = useState<FollowedTrader[]>([]);
  const [discovered, setDiscovered] = useState<DiscoveredTrader[]>([]);
  const [markets, setMarkets] = useState<Market[]>([]);
  const [copyEnabled, setCopyEnabled] = useState(true);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  async function refreshDashboard() {
    const dashboardResult = await api.dashboardResult();
    setApiOnline(dashboardResult.ok);
    if (!dashboardResult.ok) return;
    const [dashboard, followed, discovery, marketList] = await Promise.all([
      Promise.resolve(dashboardResult.data),
      api.traders(),
      api.discovery(),
      api.markets()
    ]);
    setData(dashboard);
    setTraders(followed);
    setDiscovered(discovery);
    setMarkets(marketList);
  }

  useEffect(() => {
    void refreshDashboard();
  }, []);
  useAutoRefresh(refreshDashboard);

  const realtime = useRealtimePortfolio(data);
  const liveData = realtime.portfolio;
  const topMarket = liveData.topMarket ?? markets[0];
  const stats = liveData.summary;
  const initialCapital = stats.initialCapital || 50;
  const apiBadge = apiOnline === false ? "API OFF" : apiOnline === true ? "API LIVE" : "API CHECK";
  const wsBadge = realtime.status === "LIVE" ? "WS LIVE" : realtime.status === "RECONNECTING" ? "WS RECONNECTING" : "WS FALLBACK";

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#101828]">Dashboard</h1>
          <p className="mt-1 text-sm text-[#667085]">Real-time overview of your trading performance and market opportunities.</p>
        </div>
        <div className="flex items-center gap-4">
          <span className={apiOnline === false ? "inline-flex items-center gap-2 rounded-lg bg-[#fef3f2] px-3 py-2 text-sm font-bold text-[#b42318]" : "inline-flex items-center gap-2 rounded-lg bg-[#ecfdf3] px-3 py-2 text-sm font-bold text-[#027a48]"}>
            <span className={apiOnline === false ? "h-2 w-2 rounded-full bg-[#f04438]" : "h-2 w-2 rounded-full bg-[#12b76a]"} />
            {apiBadge}
          </span>
          <span className={realtime.status === "LIVE" ? "inline-flex items-center gap-2 rounded-lg bg-[#ecfdf3] px-3 py-2 text-sm font-bold text-[#027a48]" : "inline-flex items-center gap-2 rounded-lg bg-[#fffaeb] px-3 py-2 text-sm font-bold text-[#b54708]"}>
            <span className={realtime.status === "LIVE" ? "h-2 w-2 rounded-full bg-[#12b76a]" : "h-2 w-2 rounded-full bg-[#f79009]"} />
            {wsBadge}
          </span>
          <span className={realtime.feedSource === "MOCK_REALTIME" ? "inline-flex items-center gap-2 rounded-lg bg-[#eef4ff] px-3 py-2 text-sm font-bold text-[#1652f0]" : "inline-flex items-center gap-2 rounded-lg bg-[#ecfdf3] px-3 py-2 text-sm font-bold text-[#027a48]"}>
            {realtime.feedSource}
          </span>
          <span className="inline-flex items-center gap-2 text-sm font-medium text-[#667085]">
            <span className="h-2 w-2 rounded-full bg-[#12b76a]" />
            Last update {new Date(realtime.lastUpdatedAt).toLocaleTimeString()}
          </span>
          <select onChange={(event) => showActionToast("Refresh mode updated", event.target.value, "info")} className="h-10 rounded-xl border border-[#e5e7eb] bg-white px-3 text-sm font-semibold text-[#101828] outline-none">
            <option>5s</option>
            <option>1s</option>
            <option>realtime</option>
          </select>
          <button onClick={() => showActionToast("Customize panel", "Dashboard layout preferences are ready for configuration.", "info")} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e5e7eb] bg-white px-4 text-sm font-semibold text-[#101828] hover:bg-[#f7f8fa]">
            <Settings2 size={16} />
            Customize
          </button>
        </div>
      </div>

      <motion.div
        className="grid gap-4 md:grid-cols-2 xl:grid-cols-6"
        initial="hidden"
        animate="show"
        variants={{ show: { transition: { staggerChildren: 0.04 } } }}
      >
        <AnimatedStat label="Portfolio Value" value={`$${stats.portfolioValue.toFixed(2)}`} delta="+2.80% today" tone="good" icon={<WalletCards size={18} />} spark={[2, 3, 4, 3, 6, 7, 9]} />
        <AnimatedStat label="Total Profit" value={`$${stats.totalProfit.toFixed(2)}`} delta={`${stats.roi30d.toFixed(2)}% ROI 30D`} tone="neutral" icon={<TrendingUp size={18} />} spark={[4, 5, 4, 6, 7, 6, 8]} />
        <AnimatedStat label="Win Rate" value={`${stats.winrate.toFixed(2)}%`} delta={`${stats.predictions} predictions`} icon={<Target size={18} />} />
        <AnimatedStat label="Risk Score" value={`${Math.max(12, stats.riskScore).toFixed(0)} / 100`} delta="Low Risk" tone="good" icon={<ShieldCheck size={18} />} />
        <AnimatedStat label="Buying Power" value={`$${(stats.buyingPower ?? initialCapital).toFixed(2)}`} delta={`${(((stats.buyingPower ?? initialCapital) / initialCapital) * 100).toFixed(2)}% available`} tone="violet" icon={<CircleDollarSign size={18} />} />
        <AnimatedStat label="Open PnL" value={`$${stats.openPnl.toFixed(2)}`} delta={`${liveData.positions.length} positions`} icon={<BarChart3 size={18} />} />
      </motion.div>

      <div className="grid gap-4 xl:grid-cols-[1.05fr_1.1fr_300px]">
        {topMarket ? (
          <MarketCard market={topMarket} />
        ) : (
          <section className="app-card p-4">
            <h2 className="text-base font-semibold text-[#101828]">Top Market</h2>
            <div className="mt-4 rounded-2xl border border-[#e5e7eb] bg-[#f7f8fa] p-6 text-sm text-[#667085]">
              {"Donn\u00e9e indisponible: aucun march\u00e9 Polymarket r\u00e9el charg\u00e9 pour le moment."}
            </div>
          </section>
        )}
        <PortfolioChart
          value={stats.portfolioValue}
          change={stats.totalProfit}
          data={liveData.equityCurve}
          source={realtime.feedSource}
          lastUpdatedAt={realtime.lastUpdatedAt}
          apiOnline={apiOnline === true}
          wsStatus={realtime.status}
          openPnl={stats.openPnl}
          buyingPower={stats.buyingPower ?? initialCapital}
          volume24h={stats.volume24h}
          winrate={stats.winrate}
          sharpeRatio={stats.sharpeRatio}
          maxDrawdown={stats.maxDrawdown}
        />
        <CopyTradingPanel
          traders={traders}
          enabled={copyEnabled}
          onToggle={(checked) => {
            setCopyEnabled(checked);
            void (checked ? api.startCopy() : api.stopCopy());
          }}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.75fr_1.25fr]">
        <RecentActivityTable trades={liveData.activity} />
        <PositionsTable
          positions={liveData.positions}
          onClose={(position) => showActionToast("Position close simulated", position.market, "success")}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <TopTradersTable traders={discovered} />
        <MarketHeatmap markets={markets} />
      </div>
    </div>
  );
}

function AnimatedStat(props: Parameters<typeof StatCard>[0]) {
  return (
    <motion.div variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }} transition={{ duration: 0.18 }}>
      <StatCard {...props} />
    </motion.div>
  );
}
