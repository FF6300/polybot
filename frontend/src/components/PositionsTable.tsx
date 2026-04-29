import { BarChart3, MoreHorizontal, Search, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { showActionToast } from "../lib/uiActions";
import type { Position } from "../types";

export function PositionsTable({ positions, onClose }: { positions: Position[]; onClose?: (position: Position) => void }) {
  const [tab, setTab] = useState<"positions" | "orders">("positions");
  const [query, setQuery] = useState("");
  const [profitOnly, setProfitOnly] = useState(false);
  const filteredPositions = useMemo(
    () =>
      positions.filter((position) => {
        const matchesSearch = position.market.toLowerCase().includes(query.toLowerCase()) || position.side.toLowerCase().includes(query.toLowerCase());
        const matchesProfit = !profitOnly || position.openPnl >= 0;
        return matchesSearch && matchesProfit;
      }),
    [positions, profitOnly, query]
  );

  function closePosition(position: Position) {
    if (onClose) {
      onClose(position);
      return;
    }
    showActionToast("Close position queued", `${position.market.slice(0, 64)} - ${position.side}`, "warning");
  }

  return (
    <section className="app-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 border-b border-[#e5e7eb]">
          <button
            onClick={() => setTab("positions")}
            className={tab === "positions" ? "border-b-2 border-[#1652f0] px-3 py-2 text-sm font-semibold text-[#1652f0]" : "px-3 py-2 text-sm font-semibold text-[#667085]"}
          >
            Positions
          </button>
          <button
            onClick={() => setTab("orders")}
            className={tab === "orders" ? "border-b-2 border-[#1652f0] px-3 py-2 text-sm font-semibold text-[#1652f0]" : "px-3 py-2 text-sm font-semibold text-[#667085]"}
          >
            Orders
          </button>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex h-9 items-center gap-2 rounded-lg border border-[#e5e7eb] px-3">
            <Search size={15} className="text-[#667085]" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} className="w-52 border-0 text-sm outline-none" placeholder="Search positions..." />
          </div>
          <button onClick={() => setProfitOnly((current) => !current)} className={profitOnly ? "inline-flex h-9 items-center gap-2 rounded-lg border border-[#bfdbfe] bg-[#eef4ff] px-3 text-sm font-semibold text-[#1652f0]" : "inline-flex h-9 items-center gap-2 rounded-lg border border-[#e5e7eb] px-3 text-sm font-semibold text-[#101828] hover:bg-[#f7f8fa]"}>
            <SlidersHorizontal size={15} />
            {profitOnly ? "Profitable" : "Filters"}
          </button>
        </div>
      </div>

      {tab === "orders" ? (
        <div className="rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] p-8 text-center text-sm text-[#667085]">
          No pending orders in simulation. Live order sync will appear here when a wallet is connected.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="table-compact w-full min-w-[860px] text-left">
              <thead>
                <tr className="border-b border-[#e5e7eb]">
                  {["Market", "Side", "Avg", "Current", "Size", "P/L", "P/L %", "Value", "Actions"].map((header) => (
                    <th key={header} className="px-3 py-2">{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredPositions.map((position) => {
                  const pnlPct = position.avgPrice ? ((position.currentPrice - position.avgPrice) / position.avgPrice) * 100 : 0;
                  return (
                    <tr key={position.id} className="border-b border-[#f2f4f7] last:border-0">
                      <td className="max-w-[310px] px-3 py-3">
                        <div className="flex items-center gap-3">
                          <div className="grid h-8 w-8 place-items-center rounded-full bg-[#eef4ff] text-xs font-bold text-[#1652f0]">
                            {position.market.slice(0, 1)}
                          </div>
                          <div>
                            <p className="truncate font-semibold text-[#101828]">{position.market}</p>
                            <p className="text-xs text-[#667085]">{position.side} {Math.round(position.currentPrice * 100)}%</p>
                          </div>
                        </div>
                      </td>
                      <td className={`px-3 py-3 font-bold ${position.side === "YES" ? "text-[#12b76a]" : "text-[#f04438]"}`}>{position.side}</td>
                      <td className="px-3 py-3">{position.avgPrice.toFixed(2)}</td>
                      <td className="px-3 py-3">{position.currentPrice.toFixed(2)}</td>
                      <td className="px-3 py-3">${position.size.toFixed(2)}</td>
                      <td className={`px-3 py-3 font-bold ${position.openPnl >= 0 ? "text-[#12b76a]" : "text-[#f04438]"}`}>{position.openPnl >= 0 ? "+" : ""}${position.openPnl.toFixed(2)}</td>
                      <td className={`px-3 py-3 font-bold ${pnlPct >= 0 ? "text-[#12b76a]" : "text-[#f04438]"}`}>{pnlPct >= 0 ? "+" : ""}{pnlPct.toFixed(2)}%</td>
                      <td className="px-3 py-3 font-semibold">${position.value.toFixed(2)}</td>
                      <td className="px-3 py-3">
                        <div className="flex gap-2">
                          <button title="Chart" onClick={() => showActionToast("Chart opened", position.market, "info")} className="rounded-lg border border-[#e5e7eb] p-1.5 text-[#667085] hover:bg-[#f7f8fa]">
                            <BarChart3 size={15} />
                          </button>
                          <button title="Close position" onClick={() => closePosition(position)} className="rounded-lg border border-[#e5e7eb] p-1.5 text-[#667085] hover:bg-[#f7f8fa]">
                            <MoreHorizontal size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredPositions.length > 0 && (
                  <tr className="font-bold">
                    <td className="px-3 py-3">Total</td>
                    <td />
                    <td />
                    <td />
                    <td className="px-3 py-3">${filteredPositions.reduce((sum, position) => sum + position.size, 0).toFixed(2)}</td>
                    <td className="px-3 py-3 text-[#12b76a]">+${filteredPositions.reduce((sum, position) => sum + position.openPnl, 0).toFixed(2)}</td>
                    <td className="px-3 py-3 text-[#12b76a]">+2.67%</td>
                    <td className="px-3 py-3">${filteredPositions.reduce((sum, position) => sum + position.value, 0).toFixed(2)}</td>
                    <td />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {filteredPositions.length === 0 && <div className="p-6 text-center text-sm text-[#667085]">No position matches the current filters.</div>}
        </>
      )}
    </section>
  );
}
