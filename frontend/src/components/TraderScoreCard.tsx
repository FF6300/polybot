import { Link } from "react-router-dom";
import type { DiscoveredTrader } from "../types";
import { RiskBadge } from "./RiskBadge";

export function TraderScoreCard({ trader }: { trader: DiscoveredTrader }) {
  return (
    <article className="app-card app-card-hover p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm font-bold text-[#101828]">{trader.wallet.slice(0, 6)}...{trader.wallet.slice(-4)}</p>
          <p className="mt-1 text-xs text-[#667085]">{trader.reason}</p>
        </div>
        <RiskBadge label={trader.riskLevel} />
      </div>
      <div className="mt-5 flex items-end justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[#667085]">Score</p>
          <p className="text-3xl font-bold text-[#101828]">{trader.score.toFixed(0)}</p>
        </div>
        <Link to={`/traders/${trader.wallet}`} className="rounded-lg border border-[#bfdbfe] bg-[#eef4ff] px-3 py-2 text-sm font-semibold text-[#1652f0] hover:bg-[#dbeafe]">
          Open report
        </Link>
      </div>
    </article>
  );
}
