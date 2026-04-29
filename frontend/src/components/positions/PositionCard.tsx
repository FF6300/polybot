import { BarChart3, Copy, ExternalLink, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { DataSourceBadge } from "../DataSourceBadge";
import { calculatePositionPnl, pnlClass } from "../../lib/pnl";
import { copyText } from "../../lib/uiActions";
import type { Position } from "../../types";
import { CountdownBadge } from "./CountdownBadge";

export function PositionCard({ position, onClose }: { position: Position; onClose?: (position: Position) => void }) {
  const pnl = calculatePositionPnl(position);
  const marketUrl = position.marketUrl ?? polymarketUrl(position);
  const source = position.dataSource ?? (position.marketId.startsWith("mock_") ? "MOCK" : "LOCAL");
  return (
    <article className="rounded-2xl border border-[#e5e7eb] bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(16,24,40,0.08)]">
      <div className="flex items-start gap-3">
        <div className="h-12 w-12 overflow-hidden rounded-xl border border-[#e5e7eb] bg-[#f7f8fa]">
          {position.marketImage ? (
            <img src={position.marketImage} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full w-full place-items-center text-sm font-bold text-[#1652f0]">{position.market.slice(0, 1)}</div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className={position.side === "YES" ? "rounded-md bg-[#ecfdf3] px-2 py-1 text-xs font-bold text-[#027a48]" : "rounded-md bg-[#fef3f2] px-2 py-1 text-xs font-bold text-[#b42318]"}>
              {position.side}
            </span>
            <DataSourceBadge source={source} />
            <CountdownBadge endDate={position.endDate} />
          </div>
          <h3 className="truncate text-base font-semibold text-[#101828]">{position.market}</h3>
          <p className="mt-1 text-xs text-[#667085]">{position.category ?? "Donnée indisponible"}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Metric label="Avg" value={`${Math.round(position.avgPrice * 100)}c`} />
        <Metric label="Current" value={`${Math.round(position.currentPrice * 100)}c`} flash={position.currentPrice >= position.avgPrice ? "up" : "down"} />
        <Metric label="Invested" value={`$${pnl.invested.toFixed(2)}`} />
        <Metric label="Value" value={`$${pnl.currentValue.toFixed(2)}`} />
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] p-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[#667085]">PnL</p>
          <p className={`mt-1 text-lg font-bold ${pnlClass(pnl.tone)}`}>{pnl.pnl >= 0 ? "+" : ""}${pnl.pnl.toFixed(2)}</p>
        </div>
        <p className={`text-lg font-bold ${pnlClass(pnl.tone)}`}>{pnl.pnlPct >= 0 ? "+" : ""}{pnl.pnlPct.toFixed(2)}%</p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Action title="Details"><BarChart3 size={15} /></Action>
        <a href={marketUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5e7eb] px-3 py-2 text-xs font-semibold text-[#101828] transition hover:bg-[#f7f8fa]">
          <ExternalLink size={15} />
          Polymarket
        </a>
        <Action title="Copy link" onClick={() => void copyText(marketUrl, "Market link copied")}><Copy size={15} /></Action>
        <Action title="Close" onClick={() => onClose?.(position)} tone="red"><XCircle size={15} /></Action>
      </div>
    </article>
  );
}

function Metric({ label, value, flash }: { label: string; value: string; flash?: "up" | "down" }) {
  return (
    <div className={`rounded-xl border border-[#e5e7eb] bg-white p-3 ${flash === "up" ? "price-flash-up" : flash === "down" ? "price-flash-down" : ""}`}>
      <p className="text-xs font-medium text-[#667085]">{label}</p>
      <p className="mt-1 text-sm font-bold text-[#101828]">{value}</p>
    </div>
  );
}

function Action({ children, title, onClick, tone = "default" }: { children: ReactNode; title: string; onClick?: () => void; tone?: "default" | "red" }) {
  return (
    <button
      onClick={onClick}
      className={tone === "red" ? "inline-flex items-center gap-1.5 rounded-lg border border-[#fecaca] bg-[#fef3f2] px-3 py-2 text-xs font-semibold text-[#b42318]" : "inline-flex items-center gap-1.5 rounded-lg border border-[#e5e7eb] px-3 py-2 text-xs font-semibold text-[#101828] transition hover:bg-[#f7f8fa]"}
      title={title}
    >
      {children}
      {title}
    </button>
  );
}

function polymarketUrl(position: Position) {
  if (position.marketSlug) return `https://polymarket.com/event/${position.marketSlug}`;
  return "https://polymarket.com";
}
