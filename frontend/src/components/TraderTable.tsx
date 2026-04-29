import { BarChart3, Play, Settings, Square, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { showActionToast } from "../lib/uiActions";
import type { FollowedTrader } from "../types";
import { RiskBadge } from "./RiskBadge";

export function TraderTable({
  traders,
  onStart,
  onStop,
  onRemove
}: {
  traders: FollowedTrader[];
  onStart?: (wallet: string) => void;
  onStop?: (wallet: string) => void;
  onRemove?: (wallet: string) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="table-compact w-full min-w-[960px] text-left">
        <thead>
          <tr className="border-b border-[#e5e7eb] bg-[#f7f8fa]">
            {["Wallet", "Score", "Risk", "PnL", "ROI", "Winrate", "Drawdown", "Volume", "Copy", "Allocation", "Actions"].map((header) => (
              <th key={header} className="px-3 py-3">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {traders.map((trader) => (
            <tr key={trader.wallet} className="border-b border-[#e5e7eb] transition hover:bg-[#f7f8fa]">
              <td className="px-3 py-3 font-mono text-[12px] font-semibold text-[#101828]">{shortWallet(trader.wallet)}</td>
              <td className="px-3 py-3">
                <span className={trader.score >= 80 ? "text-[#027a48]" : "text-[#b54708]"}>{trader.score.toFixed(0)}</span>
              </td>
              <td className="px-3 py-3"><RiskBadge score={trader.riskScore} /></td>
              <td className="px-3 py-3 font-semibold text-[#027a48]">${(trader.score * 18).toFixed(0)}</td>
              <td className="px-3 py-3">{(trader.score / 3).toFixed(1)}%</td>
              <td className="px-3 py-3">{(52 + trader.score / 8).toFixed(1)}%</td>
              <td className="px-3 py-3">{(trader.riskScore / 2).toFixed(1)}%</td>
              <td className="px-3 py-3">${(trader.score * 1400).toLocaleString()}</td>
              <td className="px-3 py-3">
                <span className={trader.enabled ? "inline-flex items-center gap-1.5 rounded-md bg-[#ecfdf3] px-2 py-1 text-[11px] font-bold text-[#027a48]" : "inline-flex items-center gap-1.5 rounded-md bg-[#f2f4f7] px-2 py-1 text-[11px] font-bold text-[#667085]"}>
                  <span className={trader.enabled ? "h-1.5 w-1.5 rounded-full bg-[#12b76a]" : "h-1.5 w-1.5 rounded-full bg-[#98a2b3]"} />
                  {trader.enabled ? "ON" : "OFF"}
                </span>
              </td>
              <td className="px-3 py-3 font-semibold text-[#101828]">
                {trader.allocationMode === "FIXED" ? `$${trader.allocationValue}` : `${trader.allocationValue}%`}
              </td>
              <td className="px-3 py-3">
                <div className="flex gap-1.5">
                  <IconButton title="Start copy" onClick={() => onStart?.(trader.wallet)} tone="green"><Play size={14} /></IconButton>
                  <IconButton title="Stop copy" onClick={() => onStop?.(trader.wallet)} tone="orange"><Square size={14} /></IconButton>
                  <Link title="Report" to={`/traders/${trader.wallet}`} className="rounded-lg border border-[#e5e7eb] p-1.5 text-[#667085] transition hover:border-[#bfdbfe] hover:text-[#1652f0]">
                    <BarChart3 size={14} />
                  </Link>
                  <IconButton title="Edit allocation" onClick={() => showActionToast("Allocation editor", `${shortWallet(trader.wallet)} selected.`, "info")} tone="blue"><Settings size={14} /></IconButton>
                  <IconButton title="Remove" onClick={() => onRemove?.(trader.wallet)} tone="red"><Trash2 size={14} /></IconButton>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function IconButton({
  title,
  onClick,
  tone,
  children
}: {
  title: string;
  onClick?: () => void;
  tone: "blue" | "green" | "orange" | "red";
  children: ReactNode;
}) {
  const toneClass = {
    blue: "hover:border-[#bfdbfe] hover:text-[#1652f0]",
    green: "hover:border-[#abefc6] hover:text-[#027a48]",
    orange: "hover:border-[#fedf89] hover:text-[#b54708]",
    red: "hover:border-[#fecaca] hover:text-[#b42318]"
  }[tone];
  return (
    <button
      title={title}
      onClick={onClick ?? (() => showActionToast(title, "Action is available in simulation mode.", "info"))}
      className={`rounded-lg border border-[#e5e7eb] p-1.5 text-[#667085] transition active:scale-[0.98] ${toneClass}`}
    >
      {children}
    </button>
  );
}

function shortWallet(wallet: string) {
  return wallet.length > 14 ? `${wallet.slice(0, 6)}...${wallet.slice(-4)}` : wallet;
}
