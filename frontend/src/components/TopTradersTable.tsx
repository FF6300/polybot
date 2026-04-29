import { Link, useNavigate } from "react-router-dom";
import { Copy, ExternalLink } from "lucide-react";
import { api } from "../lib/api";
import { polymarketProfileUrl } from "../lib/traderInput";
import { copyText, showActionToast } from "../lib/uiActions";
import type { DiscoveredTrader } from "../types";
import { RiskBadge } from "./RiskBadge";

export function TopTradersTable({ traders }: { traders: DiscoveredTrader[] }) {
  const navigate = useNavigate();
  return (
    <section className="app-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#101828]">Top Traders This Week</h2>
        <Link to="/discover" className="text-xs font-semibold text-[#1652f0]">View all</Link>
      </div>
      <div className="overflow-x-auto">
        <table className="table-compact w-full min-w-[760px] text-left">
          <thead>
            <tr className="border-b border-[#e5e7eb]">
              {["#", "Trader", "Score", "ROI 30D", "Win Rate", "Drawdown", "Volume", "Trades", "Action"].map((head) => (
                <th key={head} className="px-3 py-2">{head}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {traders.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-6 text-center text-sm text-[#667085]">
                  {"Donn\u00e9e indisponible: aucun trader r\u00e9el analysable pour le moment."}
                </td>
              </tr>
            )}
            {traders.slice(0, 5).map((trader, index) => (
              <tr key={trader.wallet} className="border-b border-[#f2f4f7] last:border-0">
                <td className="px-3 py-2 font-semibold">{index + 1}</td>
                <td className="px-3 py-2 font-mono font-semibold">{trader.wallet.slice(0, 6)}...{trader.wallet.slice(-4)}</td>
                <td className="px-3 py-2"><RiskBadge label={trader.riskLevel} /></td>
                <td className="px-3 py-2 font-semibold text-[#12b76a]">{trader.stats.roi30d.toFixed(1)}%</td>
                <td className="px-3 py-2">{trader.stats.winrate.toFixed(1)}%</td>
                <td className="px-3 py-2 text-[#f04438]">{trader.stats.maxDrawdown.toFixed(1)}%</td>
                <td className="px-3 py-2">${Math.round(trader.stats.totalVolume).toLocaleString()}</td>
                <td className="px-3 py-2">{trader.stats.trades}</td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={async () => {
                        if (trader.score >= 85) {
                          await api.addTrader(trader.wallet);
                          showActionToast("Trader added", `${trader.wallet.slice(0, 6)}...${trader.wallet.slice(-4)} copied in simulation.`, "success");
                        } else {
                          navigate(`/traders/${trader.wallet}`);
                        }
                      }}
                      className="rounded-lg border border-[#e5e7eb] px-3 py-1.5 text-xs font-semibold text-[#1652f0] hover:bg-[#eef4ff]"
                    >
                      {trader.score >= 85 ? "Copy" : "Analyze"}
                    </button>
                    <button
                      title="Open on Polymarket"
                      onClick={() => window.open(polymarketProfileUrl(trader.wallet), "_blank", "noopener,noreferrer")}
                      className="rounded-lg border border-[#e5e7eb] p-1.5 text-[#667085] hover:bg-[#f7f8fa]"
                    >
                      <ExternalLink size={14} />
                    </button>
                    <button
                      title="Copy profile link"
                      onClick={() => void copyText(polymarketProfileUrl(trader.wallet), "Profile link copied")}
                      className="rounded-lg border border-[#e5e7eb] p-1.5 text-[#667085] hover:bg-[#f7f8fa]"
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
