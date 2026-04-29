import { calculatePositionPnl, pnlClass } from "../../lib/pnl";
import type { Position } from "../../types";
import { CountdownBadge } from "../positions/CountdownBadge";

export function ActivityPositionsSummary({ positions }: { positions: Position[] }) {
  return (
    <section className="app-card p-4">
      <h2 className="mb-3 text-base font-semibold text-[#101828]">Current Positions Summary</h2>
      {positions.length === 0 ? (
        <div className="rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] p-6 text-sm text-[#667085]">Donnée indisponible: no current position.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-compact w-full min-w-[820px] text-left">
            <thead>
              <tr className="border-b border-[#e5e7eb] bg-[#f7f8fa]">
                {["Market", "Outcome", "Avg", "Current", "Invested", "Value", "PnL", "PnL %", "Time"].map((header) => (
                  <th key={header} className="px-3 py-2">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {positions.map((position) => {
                const pnl = calculatePositionPnl(position);
                return (
                  <tr key={position.id} className="border-b border-[#f2f4f7] last:border-0">
                    <td className="max-w-[320px] px-3 py-3"><p className="truncate font-semibold">{position.market}</p></td>
                    <td className="px-3 py-3 font-bold">{position.side}</td>
                    <td className="px-3 py-3">{Math.round(position.avgPrice * 100)}c</td>
                    <td className="px-3 py-3">{Math.round(position.currentPrice * 100)}c</td>
                    <td className="px-3 py-3">${pnl.invested.toFixed(2)}</td>
                    <td className="px-3 py-3">${pnl.currentValue.toFixed(2)}</td>
                    <td className={`px-3 py-3 font-bold ${pnlClass(pnl.tone)}`}>{pnl.pnl >= 0 ? "+" : ""}${pnl.pnl.toFixed(2)}</td>
                    <td className={`px-3 py-3 font-bold ${pnlClass(pnl.tone)}`}>{pnl.pnlPct >= 0 ? "+" : ""}{pnl.pnlPct.toFixed(2)}%</td>
                    <td className="px-3 py-3"><CountdownBadge endDate={position.endDate} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
