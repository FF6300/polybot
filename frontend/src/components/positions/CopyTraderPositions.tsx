import { Link } from "react-router-dom";
import { calculatePositionPnl, pnlClass } from "../../lib/pnl";
import type { FollowedTrader, Position } from "../../types";
import { RiskBadge } from "../RiskBadge";
import { CountdownBadge } from "./CountdownBadge";

export function CopyTraderPositions({ positions, traders }: { positions: Position[]; traders: FollowedTrader[] }) {
  const copied = positions.filter((position) => position.copiedFrom);
  const groups = copied.reduce<Record<string, Position[]>>((acc, position) => {
    const wallet = position.copiedFrom ?? "unknown";
    acc[wallet] = [...(acc[wallet] ?? []), position];
    return acc;
  }, {});

  if (copied.length === 0) {
    return (
      <div className="rounded-2xl border border-[#e5e7eb] bg-[#f7f8fa] p-6 text-sm text-[#667085]">
        Donnée indisponible: aucune position copiée active pour le moment.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {Object.entries(groups).map(([wallet, items]) => {
        const trader = traders.find((item) => item.wallet.toLowerCase() === wallet.toLowerCase());
        const invested = items.reduce((sum, item) => sum + calculatePositionPnl(item).invested, 0);
        const currentValue = items.reduce((sum, item) => sum + calculatePositionPnl(item).currentValue, 0);
        const pnl = currentValue - invested;
        const roi = invested > 0 ? (pnl / invested) * 100 : 0;
        return (
          <section key={wallet} className="rounded-2xl border border-[#e5e7eb] bg-white p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-mono text-sm font-bold text-[#101828]">{shortWallet(wallet)}</h3>
                  <RiskBadge score={trader?.riskScore ?? 50} />
                  <span className={trader?.enabled ? "rounded-md bg-[#ecfdf3] px-2 py-1 text-xs font-bold text-[#027a48]" : "rounded-md bg-[#f2f4f7] px-2 py-1 text-xs font-bold text-[#667085]"}>
                    {trader?.enabled ? "COPY ON" : "PAUSED"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#667085]">
                  Score {trader?.score?.toFixed(0) ?? "Donnée indisponible"} - Polymarket profile if available
                </p>
              </div>
              <div className="grid grid-cols-4 gap-3 text-right text-sm">
                <Mini label="Invested" value={`$${invested.toFixed(2)}`} />
                <Mini label="Value" value={`$${currentValue.toFixed(2)}`} />
                <Mini label="PnL" value={`${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)}`} tone={pnl >= 0 ? "profit" : "loss"} />
                <Mini label="ROI" value={`${roi >= 0 ? "+" : ""}${roi.toFixed(2)}%`} tone={roi >= 0 ? "profit" : "loss"} />
              </div>
            </div>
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
                  {items.map((position) => {
                    const row = calculatePositionPnl(position);
                    return (
                      <tr key={position.id} className="border-b border-[#f2f4f7] last:border-0">
                        <td className="max-w-[320px] px-3 py-3"><p className="truncate font-semibold">{position.market}</p></td>
                        <td className="px-3 py-3 font-bold">{position.side}</td>
                        <td className="px-3 py-3">{Math.round(position.avgPrice * 100)}c</td>
                        <td className="px-3 py-3">{Math.round(position.currentPrice * 100)}c</td>
                        <td className="px-3 py-3">${row.invested.toFixed(2)}</td>
                        <td className="px-3 py-3">${row.currentValue.toFixed(2)}</td>
                        <td className={`px-3 py-3 font-bold ${pnlClass(row.tone)}`}>{row.pnl >= 0 ? "+" : ""}${row.pnl.toFixed(2)}</td>
                        <td className={`px-3 py-3 font-bold ${pnlClass(row.tone)}`}>{row.pnlPct >= 0 ? "+" : ""}{row.pnlPct.toFixed(2)}%</td>
                        <td className="px-3 py-3"><CountdownBadge endDate={position.endDate} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Link to={`/traders/${wallet}`} className="mt-3 inline-flex text-sm font-semibold text-[#1652f0]">Voir rapport trader</Link>
          </section>
        );
      })}
    </div>
  );
}

function Mini({ label, value, tone = "neutral" }: { label: string; value: string; tone?: "profit" | "loss" | "neutral" }) {
  return (
    <div>
      <p className="text-xs text-[#667085]">{label}</p>
      <p className={`font-bold ${pnlClass(tone)}`}>{value}</p>
    </div>
  );
}

function shortWallet(wallet: string) {
  return wallet.length > 14 ? `${wallet.slice(0, 6)}...${wallet.slice(-4)}` : wallet;
}
