import type { Market } from "../types";

export function MarketHeatmap({ markets = [] }: { markets?: Market[] }) {
  return (
    <section className="app-card p-4">
      <h2 className="mb-3 text-base font-semibold text-[#101828]">Market Heatmap</h2>
      <div className="grid grid-cols-5 gap-2">
        {markets.slice(0, 15).map((market, index) => {
          const positive = index % 4 !== 3;
          const span = market.volume > 70_000 ? "col-span-2" : "";
          return (
            <div
              key={market.id}
              title={`${market.question} - $${Math.round(market.volume).toLocaleString()}`}
              className={`${span} min-h-16 rounded-xl border p-3 transition hover:-translate-y-0.5 ${
                positive ? "border-[#abefc6] bg-[#ecfdf3]" : "border-[#fecdca] bg-[#fef3f2]"
              }`}
            >
              <p className="truncate text-xs font-bold text-[#101828]">{market.category}</p>
              <p className={`mt-2 text-lg font-bold ${positive ? "text-[#027a48]" : "text-[#b42318]"}`}>
                {Math.round((positive ? market.yesPrice : market.noPrice) * 100)}c
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
