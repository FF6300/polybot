import { ExternalLink, Star } from "lucide-react";
import { useState } from "react";
import { api } from "../lib/api";
import { formatRemaining } from "../lib/time";
import { copyText, showActionToast } from "../lib/uiActions";
import type { Market } from "../types";
import { YesNoPriceCard } from "./YesNoPriceCard";

export function MarketCard({ market }: { market: Market }) {
  const [favorite, setFavorite] = useState(false);
  const yes = market.yesPrice;
  const no = market.noPrice;
  const remaining = formatRemaining(market.endDate);
  const tags = [market.category].filter(Boolean).map((tag) => `#${tag.toLowerCase()}`);

  async function simulate(side: "YES" | "NO", price: number) {
    await api.simulateTrade({
      marketId: market.id,
      market: market.question,
      side,
      action: "BUY",
      price,
      size: 10
    });
    showActionToast(`${side} simulated`, `${market.question.slice(0, 54)} - $10 at ${Math.round(price * 100)}c`, "success");
  }

  return (
    <section className="app-card p-4">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#101828]">Top Market</h2>
          <span className="mt-3 inline-flex rounded-md bg-[#eef4ff] px-2 py-1 text-[11px] font-bold uppercase text-[#1652f0]">
            {market.category || "Politics"}
          </span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setFavorite((current) => !current);
              showActionToast(favorite ? "Removed from watchlist" : "Added to watchlist", market.question, favorite ? "info" : "success");
            }}
            className={favorite ? "rounded-lg p-2 text-[#1652f0] transition hover:bg-[#f7f8fa]" : "rounded-lg p-2 text-[#667085] transition hover:bg-[#f7f8fa]"}
            title="Favorite"
          >
            <Star size={16} />
          </button>
          <button onClick={() => void copyText(market.slug ? `https://polymarket.com/event/${market.slug}` : market.question, "Market link copied")} className="rounded-lg p-2 text-[#667085] transition hover:bg-[#f7f8fa]" title="Open market">
            <ExternalLink size={16} />
          </button>
        </div>
      </div>
      <h3 className="text-base font-semibold leading-6 text-[#101828]">{market.question}</h3>
      <div className="mt-3 flex flex-wrap gap-2">
        {tags.map((tag) => (
          <span key={tag} className="rounded-md bg-[#f2f4f7] px-2 py-1 text-xs font-medium text-[#667085]">
            {tag}
          </span>
        ))}
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <YesNoPriceCard side="YES" price={yes} change={0} data={[yes * 100, yes * 100]} onClick={() => void simulate("YES", yes)} />
        <YesNoPriceCard side="NO" price={no} change={0} data={[no * 100, no * 100]} onClick={() => void simulate("NO", no)} />
      </div>
      <div className="mt-5 grid grid-cols-4 gap-3">
        <Mini label="Volume" value={market.volume ? `$${Math.round(market.volume).toLocaleString()}` : "Donn\u00e9e indisponible"} />
        <Mini label="Price to beat" value="$1.00" />
        <Mini label="Liquidity" value="Donn\u00e9e indisponible" />
        <Mini label="Ends in" value={remaining.label} />
      </div>
    </section>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-[#667085]">{label}</p>
      <p className="mt-1 text-sm font-bold text-[#101828]">{value}</p>
    </div>
  );
}
