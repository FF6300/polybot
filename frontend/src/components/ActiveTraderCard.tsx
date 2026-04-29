import { Copy, ExternalLink, Eye, MoreHorizontal, Pause, Play, Star } from "lucide-react";
import { Link } from "react-router-dom";
import type { FollowedTrader } from "../types";
import { api } from "../lib/api";
import { polymarketProfileUrl } from "../lib/traderInput";
import { copyText, showActionToast } from "../lib/uiActions";

export function ActiveTraderCard({ trader, index, onChanged }: { trader: FollowedTrader; index: number; onChanged?: () => void | Promise<void> }) {
  const allocation =
    trader.allocationMode === "AUTO"
      ? `AUTO up to $${trader.allocationValue}`
      : trader.allocationMode === "FIXED"
        ? `$${trader.allocationValue}`
        : `${trader.allocationValue}%`;
  const stats = trader.stats;
  const roi30d = stats ? `${stats.roi30d >= 0 ? "+" : ""}${stats.roi30d.toFixed(1)}%` : "Donn\u00e9e indisponible";
  const winrate = stats ? `${stats.winrate.toFixed(1)}%` : "Donn\u00e9e indisponible";
  const score = stats?.globalScore ?? trader.score;
  const profileUrl = trader.profileUrl ?? polymarketProfileUrl(trader.wallet);
  const displayName = trader.profile?.name ?? trader.profile?.pseudonym ?? trader.label;
  const profileAvailable = trader.profileAvailable === true || trader.profile?.available === true;
  return (
    <div className="rounded-xl border border-[#e5e7eb] bg-white p-3 transition hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(16,24,40,0.08)]">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-[#eef4ff] text-xs font-bold text-[#1652f0]">
            {index + 1}
          </div>
          <div>
            <p className="font-mono text-sm font-bold text-[#101828]">{shortWallet(trader.wallet)}</p>
            <p className="mt-1 text-xs text-[#667085]">
              {profileAvailable ? displayName ?? "REALTIME POLYMARKET" : "Profil Polymarket indisponible"}
            </p>
          </div>
        </div>
        <span className={`rounded-lg px-2 py-1 text-xs font-bold ${score >= 85 ? "bg-[#ecfdf3] text-[#027a48]" : "bg-[#fffaeb] text-[#b54708]"}`}>
          {score.toFixed(0)}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
        <div>
          <p className="text-[#667085]">ROI 30D</p>
          <p className={stats && stats.roi30d < 0 ? "font-bold text-[#f04438]" : "font-bold text-[#12b76a]"}>{roi30d}</p>
        </div>
        <div>
          <p className="text-[#667085]">Win Rate</p>
          <p className="font-bold text-[#101828]">{winrate}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-2 text-[#101828]">
          <span className={trader.enabled ? "h-2 w-2 rounded-full bg-[#12b76a]" : "h-2 w-2 rounded-full bg-[#98a2b3]"} />
          {trader.enabled ? "Copying" : "Paused"} - {allocation}/trade
        </span>
        <button
          title="Trader actions"
          onClick={() => showActionToast("Trader menu", `${shortWallet(trader.wallet)} actions: allocation, stop copy, report.`, "info")}
          className="rounded-md p-1 text-[#667085] hover:bg-[#f7f8fa]"
        >
          <MoreHorizontal size={16} />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        {profileAvailable ? (
          <>
            <button
              onClick={() => window.open(profileUrl, "_blank", "noopener,noreferrer")}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#bfdbfe] bg-[#eef4ff] px-2 py-1.5 font-semibold text-[#1652f0] hover:bg-[#dbeafe]"
            >
              <ExternalLink size={14} />
              Open
            </button>
            <button
              onClick={() => void copyText(profileUrl, "Profile link copied")}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#e5e7eb] px-2 py-1.5 font-semibold text-[#101828] hover:bg-[#f7f8fa]"
            >
              <Copy size={14} />
              Copy link
            </button>
          </>
        ) : (
          <div className="col-span-2 rounded-lg border border-[#e5e7eb] bg-[#f7f8fa] px-2 py-1.5 text-center font-semibold text-[#667085]">
            Profil Polymarket indisponible
          </div>
        )}
        <button
          onClick={async () => {
            await api.favoriteTrader(trader.wallet, !trader.favorite);
            showActionToast(trader.favorite ? "Favorite removed" : "Favorite added", shortWallet(trader.wallet), "success");
            await onChanged?.();
          }}
          className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#e5e7eb] px-2 py-1.5 font-semibold text-[#101828] hover:bg-[#f7f8fa]"
        >
          <Star size={14} />
          {trader.favorite ? "Unfavorite" : "Favorite"}
        </button>
        <button
          onClick={async () => {
            await api.watchlistTrader(trader.wallet, !trader.watchlist);
            showActionToast(trader.watchlist ? "Watchlist removed" : "Watchlist added", shortWallet(trader.wallet), "success");
            await onChanged?.();
          }}
          className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#e5e7eb] px-2 py-1.5 font-semibold text-[#101828] hover:bg-[#f7f8fa]"
        >
          <Eye size={14} />
          {trader.watchlist ? "Unwatch" : "Watchlist"}
        </button>
        <button
          onClick={async () => {
            await (trader.enabled ? api.stopTrader(trader.wallet) : api.startTrader(trader.wallet));
            showActionToast(trader.enabled ? "Copy paused" : "Copy started", shortWallet(trader.wallet), trader.enabled ? "warning" : "success");
            await onChanged?.();
          }}
          className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#1652f0] px-2 py-1.5 font-semibold text-white hover:bg-[#0f46d9]"
        >
          {trader.enabled ? <Pause size={14} /> : <Play size={14} />}
          {trader.enabled ? "Stop copy" : "Start copy"}
        </button>
        <Link
          to={`/traders/${trader.wallet}`}
          className="inline-flex items-center justify-center rounded-lg border border-[#bfdbfe] bg-[#eef4ff] px-2 py-1.5 font-semibold text-[#1652f0] hover:bg-[#dbeafe]"
        >
          Report
        </Link>
      </div>
    </div>
  );
}

function shortWallet(wallet: string) {
  return wallet.length > 14 ? `${wallet.slice(0, 5)}...${wallet.slice(-4)}` : wallet;
}
