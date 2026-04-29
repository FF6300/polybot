import { ExternalLink, Filter, RefreshCcw, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Card } from "../components/Card";
import { MarketHeatmap } from "../components/MarketHeatmap";
import { YesNoPriceCard } from "../components/YesNoPriceCard";
import { useAutoRefresh } from "../hooks/useAutoRefresh";
import { api } from "../lib/api";
import { copyText, showActionToast } from "../lib/uiActions";
import type { Market } from "../types";

export function MarketsPage() {
  const [searchParams] = useSearchParams();
  const [markets, setMarkets] = useState<Market[]>([]);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState(searchParams.get("search") ?? "");

  async function refresh() {
    setMarkets(await api.markets());
  }

  useEffect(() => {
    void refresh();
  }, []);
  useEffect(() => {
    setQuery(searchParams.get("search") ?? "");
  }, [searchParams]);
  useAutoRefresh(refresh);

  const categories = useMemo(() => ["All", ...Array.from(new Set(markets.map((market) => market.category)))], [markets]);
  const filtered = markets.filter((market) => {
    const matchesCategory = category === "All" || market.category === category;
    const matchesQuery = market.question.toLowerCase().includes(query.toLowerCase());
    return matchesCategory && matchesQuery;
  });
  const topMarkets = filtered.slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-[#101828]">Markets</h1>
          <p className="mt-1 text-sm text-[#667085]">Active Polymarket markets, prices, orderbook availability and liquidity.</p>
        </div>
        <button onClick={() => {
          void refresh();
          showActionToast("Markets refreshed", "Latest REST snapshot loaded.", "success");
        }} className="inline-flex items-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-4 py-2 text-sm font-semibold text-[#101828] transition hover:bg-[#f7f8fa] active:scale-[0.98]">
          <RefreshCcw size={16} />
          Refresh
        </button>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {topMarkets.length === 0 && (
          <Card className="xl:col-span-3">
            <div className="rounded-2xl border border-[#e5e7eb] bg-[#f7f8fa] p-6 text-sm text-[#667085]">
              {"Donn\u00e9e indisponible: aucun march\u00e9 Polymarket r\u00e9el charg\u00e9 pour le moment."}
            </div>
          </Card>
        )}
        {topMarkets.map((market) => (
          <Card key={market.id} className="min-h-[220px]">
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="rounded-md bg-[#eef4ff] px-2 py-1 text-[11px] font-bold uppercase text-[#1652f0]">{market.category}</span>
              <span className="text-xs text-[#667085]">${market.volume.toLocaleString()} volume</span>
            </div>
            <h2 className="min-h-[44px] text-sm font-semibold leading-5 text-[#101828]">{market.question}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <YesNoPriceCard side="YES" price={market.yesPrice} change={0} data={spark(market.yesPrice)} onClick={() => void simulateMarket(market, "YES", market.yesPrice)} />
              <YesNoPriceCard side="NO" price={market.noPrice} change={0} data={spark(market.noPrice)} onClick={() => void simulateMarket(market, "NO", market.noPrice)} />
            </div>
          </Card>
        ))}
      </div>

      <Card title="Market Browser">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Filter size={16} className="text-[#667085]" />
            {categories.map((item) => (
              <button
                key={item}
                onClick={() => setCategory(item)}
                className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition active:scale-[0.98] ${category === item ? "border-[#bfdbfe] bg-[#eef4ff] text-[#1652f0]" : "border-[#e5e7eb] bg-white text-[#667085] hover:bg-[#f7f8fa]"}`}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="flex h-10 min-w-[280px] items-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-3">
            <Search size={16} className="text-[#667085]" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search markets..." className="w-full bg-transparent text-sm text-[#101828] outline-none placeholder:text-[#98a2b3]" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="table-compact w-full min-w-[860px] text-left">
            <thead>
              <tr className="border-b border-[#e5e7eb] bg-[#f7f8fa]">
                {["Market", "Category", "YES", "NO", "Volume", "Orderbook", "Ends", "Actions"].map((header) => (
                  <th key={header} className="px-3 py-3">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((market) => (
                <tr key={market.id} className="border-b border-[#e5e7eb] transition hover:bg-[#f7f8fa]">
                  <td className="max-w-[420px] px-3 py-3">
                    <p className="truncate font-semibold text-[#101828]">{market.question}</p>
                    <p className="mt-0.5 text-xs text-[#667085]">Updated {new Date(market.updatedAt).toLocaleTimeString()}</p>
                  </td>
                  <td className="px-3 py-3">
                    <span className="rounded-md bg-[#f2f4f7] px-2 py-1 text-[11px] font-bold uppercase text-[#475467]">{market.category}</span>
                  </td>
                  <td className="px-3 py-3 font-semibold text-[#027a48]">{Math.round(market.yesPrice * 100)}c</td>
                  <td className="px-3 py-3 font-semibold text-[#b42318]">{Math.round(market.noPrice * 100)}c</td>
                  <td className="px-3 py-3">${market.volume.toLocaleString()}</td>
                  <td className="px-3 py-3">
                    <span className={market.enableOrderBook ? "rounded-md bg-[#ecfdf3] px-2 py-1 text-[11px] font-bold text-[#027a48]" : "rounded-md bg-[#f2f4f7] px-2 py-1 text-[11px] font-bold text-[#667085]"}>
                      {market.enableOrderBook ? "Enabled" : "No"}
                    </span>
                  </td>
                  <td className="px-3 py-3">{market.endDate ? new Date(market.endDate).toLocaleDateString() : "Open"}</td>
                  <td className="px-3 py-3">
                    <button title="Open market" onClick={() => void copyText(market.slug ? `https://polymarket.com/event/${market.slug}` : market.question, "Market link copied")} className="rounded-lg border border-[#e5e7eb] p-2 text-[#667085] transition hover:border-[#bfdbfe] hover:text-[#1652f0] active:scale-[0.98]">
                      <ExternalLink size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <MarketHeatmap />
    </div>
  );
}

function spark(price: number) {
  return [price, price].map((value) => value * 100);
}

async function simulateMarket(market: Market, side: "YES" | "NO", price: number) {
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
