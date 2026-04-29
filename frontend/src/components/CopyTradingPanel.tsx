import { ChevronUp } from "lucide-react";
import { Link } from "react-router-dom";
import type { FollowedTrader } from "../types";
import { ActiveTraderCard } from "./ActiveTraderCard";
import { ToggleSwitch } from "./ToggleSwitch";

export function CopyTradingPanel({
  traders,
  enabled,
  onToggle
}: {
  traders: FollowedTrader[];
  enabled: boolean;
  onToggle: (checked: boolean) => void;
}) {
  return (
    <section className="app-card p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#101828]">Copy Trading</h2>
        <Link to="/copy-trading" className="text-sm font-semibold text-[#1652f0]">Manage</Link>
      </div>
      <div className="flex items-center justify-between border-b border-[#e5e7eb] pb-4">
        <span className="text-sm font-medium text-[#344054]">Copy Trading</span>
        <ToggleSwitch checked={enabled} onChange={onToggle} />
      </div>
      <div className="mt-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#101828]">Active Traders</h3>
        <ChevronUp size={16} className="text-[#667085]" />
      </div>
      <div className="mt-3 space-y-3">
        {traders.slice(0, 3).map((trader, index) => (
          <ActiveTraderCard key={trader.wallet} trader={trader} index={index} />
        ))}
      </div>
      <Link to="/discover" className="mt-4 block w-full rounded-xl border border-[#e5e7eb] bg-white px-3 py-2 text-center text-sm font-semibold text-[#1652f0] transition hover:bg-[#f7f8fa] active:scale-[0.98]">
        Discover more traders
      </Link>
    </section>
  );
}
