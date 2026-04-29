import { Link } from "react-router-dom";
import type { Trade } from "../types";

export function RecentActivityTable({ trades }: { trades: Trade[] }) {
  return (
    <section className="app-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#101828]">Recent Activity</h2>
        <Link to="/activity" className="text-xs font-semibold text-[#1652f0]">View all</Link>
      </div>
      <div className="divide-y divide-[#e5e7eb]">
        {trades.slice(0, 4).map((trade, index) => (
          <div
            key={trade.id}
            className={index === 0 ? "price-flash-up grid grid-cols-[56px_40px_1fr_54px_54px_58px] items-center gap-2 py-2" : "grid grid-cols-[56px_40px_1fr_54px_54px_58px] items-center gap-2 py-2"}
          >
            <span className={`rounded-md px-2 py-1 text-[11px] font-bold ${trade.action === "BUY" ? "bg-[#ecfdf3] text-[#027a48]" : "bg-[#fef3f2] text-[#b42318]"}`}>
              {trade.action}
            </span>
            <span className="text-xs font-semibold text-[#344054]">{trade.side === "YES" ? "Yes" : "No"}</span>
            <span className="truncate text-xs font-medium text-[#101828]">{trade.market}</span>
            <span className="text-xs font-semibold text-[#101828]">{Math.round(trade.price * 100)}c</span>
            <span className="text-xs text-[#344054]">${trade.value.toFixed(2)}</span>
            <span className="text-xs text-[#667085]">{index * 5 + 2}m ago</span>
          </div>
        ))}
      </div>
    </section>
  );
}
