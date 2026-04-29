import { Copy, ExternalLink, Plus, Scale, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "../components/Card";
import { RiskBadge } from "../components/RiskBadge";
import { TopTradersTable } from "../components/TopTradersTable";
import { TraderScoreCard } from "../components/TraderScoreCard";
import { useAutoRefresh } from "../hooks/useAutoRefresh";
import { api } from "../lib/api";
import { polymarketProfileUrl } from "../lib/traderInput";
import { copyText, showActionToast } from "../lib/uiActions";
import type { DiscoveredTrader } from "../types";

type SettingsMap = Record<string, string>;

export function DiscoverTradersPage() {
  const [traders, setTraders] = useState<DiscoveredTrader[]>([]);
  const [maxTradeSize, setMaxTradeSize] = useState(5);

  async function refresh() {
    const next = await api.discovery();
    setTraders(next);
  }

  useEffect(() => {
    void refresh();
    api.settings().then((payload) => {
      const settings = (payload as { settings?: SettingsMap }).settings;
      const parsed = Number(settings?.maxTradeSize ?? 5);
      if (Number.isFinite(parsed) && parsed > 0) setMaxTradeSize(parsed);
    });
  }, []);
  useAutoRefresh(refresh, 30_000);

  const best = traders[0];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-[#101828]">Discover Traders</h1>
        <p className="mt-1 text-sm text-[#667085]">Find the best traders to copy with score, risk, allocation and backtest context.</p>
      </div>

      <Card title="Ranking Snapshot" action={<span className="rounded-lg bg-[#eef4ff] px-3 py-1.5 text-xs font-bold text-[#1652f0]">LIVE SCORING</span>}>
        <div className="grid gap-4 md:grid-cols-4">
          <Metric
            label="Best candidate"
            value={best ? `${best.wallet.slice(0, 6)}...${best.wallet.slice(-4)}` : "Donn\u00e9e indisponible"}
            detail={best ? `${best.score.toFixed(0)}/100 score` : "No verified trader yet"}
          />
          <Metric label="Copy now" value={String(traders.filter((trader) => trader.score >= 85).length)} detail="excellent profiles" />
          <Metric label="Watchlist" value={String(traders.filter((trader) => trader.score >= 55 && trader.score < 85).length)} detail="monitor candidates" />
          <Metric label="Avoid" value={String(traders.filter((trader) => trader.score < 55).length)} detail="blocked by risk" />
        </div>
      </Card>

      {traders.length === 0 ? (
        <Card title="Recommended Traders">
          <div className="rounded-2xl border border-[#e5e7eb] bg-[#f7f8fa] p-6 text-sm text-[#667085]">
            {"Donn\u00e9e indisponible: aucun trader r\u00e9el charg\u00e9 depuis Polymarket pour le moment."}
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-3">
          {traders.slice(0, 3).map((trader) => <TraderScoreCard key={trader.wallet} trader={trader} />)}
        </div>
      )}

      <Card title="Recommended Traders">
        <div className="overflow-x-auto">
          <table className="table-compact w-full min-w-[1120px] text-left">
            <thead>
              <tr className="border-b border-[#e5e7eb]">
                {["Rank", "Wallet", "Score", "Risk", "ROI 30D", "Backtest", "Allocation", "Why", "Volume", "Trades", "Consistency", "Recommendation", "Actions"].map((header) => (
                  <th key={header} className="px-3 py-2">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {traders.map((trader, index) => (
                <tr key={trader.wallet} className="border-b border-[#f2f4f7] last:border-0">
                  <td className="px-3 py-3 font-bold">{index + 1}</td>
                  <td className="px-3 py-3 font-mono font-bold">{trader.wallet.slice(0, 6)}...{trader.wallet.slice(-4)}</td>
                  <td className="px-3 py-3 font-bold">{trader.score.toFixed(0)}</td>
                  <td className="px-3 py-3"><RiskBadge label={trader.riskLevel} /></td>
                  <td className="px-3 py-3 font-bold text-[#12b76a]">{trader.stats.roi30d.toFixed(1)}%</td>
                  <td className="px-3 py-3 font-bold text-[#12b76a]">{(trader.stats.roi90d / 3).toFixed(1)}%</td>
                  <td className="px-3 py-3 font-bold">${suggestedAllocation(trader, maxTradeSize).toFixed(0)}</td>
                  <td className="max-w-[280px] px-3 py-3 text-[#667085]">
                    <p className="truncate">{trader.reason}</p>
                    <p className="mt-1 text-xs">Win {trader.stats.winrate.toFixed(1)}% - DD {trader.stats.maxDrawdown.toFixed(1)}%</p>
                  </td>
                  <td className="px-3 py-3">${Math.round(trader.stats.totalVolume).toLocaleString()}</td>
                  <td className="px-3 py-3">{trader.stats.trades}</td>
                  <td className="px-3 py-3">{(trader.stats.consistency * 100).toFixed(0)}%</td>
                  <td className="px-3 py-3">{labelForRecommendation(trader.recommendation)}</td>
                  <td className="px-3 py-3">
                    <div className="flex gap-2">
                      <button title="Add to watchlist" onClick={async () => {
                        await api.addTrader(trader.wallet);
                        showActionToast("Added to watchlist", `${trader.wallet.slice(0, 6)}...${trader.wallet.slice(-4)}`, "success");
                      }} className="rounded-lg border border-[#e5e7eb] p-2 text-[#667085] hover:bg-[#f7f8fa]">
                        <Plus size={16} />
                      </button>
                      <button title="Copy in simulation" onClick={async () => {
                        await api.addTrader(trader.wallet);
                        showActionToast("Copy simulation enabled", `Allocation suggestion: $${suggestedAllocation(trader, maxTradeSize).toFixed(0)}/trade`, "success");
                      }} className="rounded-lg border border-[#e5e7eb] p-2 text-[#12b76a] hover:bg-[#ecfdf3]">
                        <ShieldCheck size={16} />
                      </button>
                      <button title="Compare" onClick={() => showActionToast("Compare ready", "Selected trader is pinned for comparison against the top profile.", "info")} className="rounded-lg border border-[#e5e7eb] p-2 text-[#667085] hover:bg-[#f7f8fa]">
                        <Scale size={16} />
                      </button>
                      <button title="Open on Polymarket" onClick={() => window.open(polymarketProfileUrl(trader.wallet), "_blank", "noopener,noreferrer")} className="rounded-lg border border-[#e5e7eb] p-2 text-[#667085] hover:bg-[#f7f8fa]">
                        <ExternalLink size={16} />
                      </button>
                      <button title="Copy profile link" onClick={() => void copyText(polymarketProfileUrl(trader.wallet), "Profile link copied")} className="rounded-lg border border-[#e5e7eb] p-2 text-[#667085] hover:bg-[#f7f8fa]">
                        <Copy size={16} />
                      </button>
                      <Link to={`/traders/${trader.wallet}`} className="rounded-lg border border-[#bfdbfe] bg-[#eef4ff] px-3 py-2 text-xs font-bold text-[#1652f0]">
                        Report
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <TopTradersTable traders={traders} />
    </div>
  );
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[#667085]">{label}</p>
      <p className="mt-2 text-xl font-bold text-[#101828]">{value}</p>
      <p className="mt-1 text-sm text-[#667085]">{detail}</p>
    </div>
  );
}

function suggestedAllocation(trader: DiscoveredTrader, maxTradeSize = 5) {
  const riskDiscount = trader.riskLevel === "LOW" ? 1 : trader.riskLevel === "MEDIUM" ? 0.72 : 0.35;
  return Math.min(maxTradeSize, Math.max(1, trader.score * 0.42 * riskDiscount));
}

function labelForRecommendation(value: DiscoveredTrader["recommendation"]) {
  return {
    excellent: "copy",
    interessant: "watch/copy sim",
    a_surveiller: "watch",
    eviter: "avoid"
  }[value];
}
