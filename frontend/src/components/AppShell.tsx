import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  ChartCandlestick,
  ChevronDown,
  Compass,
  Gauge,
  History,
  PauseCircle,
  Search,
  Settings,
  Shield,
  Wallet
} from "lucide-react";
import { motion } from "framer-motion";
import { NavLink, useNavigate } from "react-router-dom";
import type { PropsWithChildren } from "react";
import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { showActionToast } from "../lib/uiActions";
import { ActionToastHost } from "./ActionToastHost";
import { EmergencyStopButton } from "./EmergencyStopButton";
import { LiveStatusBadge, type WsStatus } from "./LiveStatusBadge";
import { ModeBadge } from "./ModeBadge";

const navItems = [
  { label: "Dashboard", path: "/", icon: Gauge },
  { label: "Markets", path: "/markets", icon: ChartCandlestick },
  { label: "Positions", path: "/positions", icon: Briefcase },
  { label: "Activity", path: "/activity", icon: Activity },
  { label: "Copy Trading", path: "/copy-trading", icon: Bot },
  { label: "Discover Traders", path: "/discover", icon: Compass },
  { label: "Backtesting", path: "/backtesting", icon: History },
  { label: "Analytics", path: "/analytics", icon: BarChart3 },
  { label: "Wallet", path: "/wallet", icon: Wallet },
  { label: "Settings", path: "/settings", icon: Settings }
];

export function AppShell({
  children,
  wsStatus,
  latencyMs
}: PropsWithChildren<{ wsStatus: WsStatus; latencyMs?: number }>) {
  const navigate = useNavigate();
  const searchRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [paused, setPaused] = useState(false);
  const [walletLabel, setWalletLabel] = useState("0xSIM...0000");

  useEffect(() => {
    let mounted = true;
    api.settings().then((payload) => {
      if (!mounted) return;
      const runtime = (payload as { runtime?: { walletAddress?: string } }).runtime;
      setWalletLabel(runtime?.walletAddress || "0xSIM...0000");
    });
    return () => {
      mounted = false;
    };
  }, []);

  function runSearch() {
    const value = query.trim();
    if (!value) {
      searchRef.current?.focus();
      showActionToast("Search ready", "Type a market, trader or position.", "info");
      return;
    }
    navigate(`/markets?search=${encodeURIComponent(value)}`);
    showActionToast("Search applied", value, "info");
  }

  function togglePause() {
    setPaused((current) => {
      const next = !current;
      showActionToast(next ? "Bot paused" : "Bot resumed", "Simulation worker state updated in the UI.", next ? "warning" : "success");
      return next;
    });
  }

  return (
    <div className="min-h-screen bg-white text-[#101828]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[220px] flex-col border-r border-[#e5e7eb] bg-white p-3 md:flex">
        <div className="flex items-center gap-3 px-1 py-1">
          <div className="grid h-9 w-9 place-items-center rounded-xl border border-[#bfdbfe] bg-[#eef4ff] text-[#1652f0]">
            <Bot size={20} />
          </div>
          <div>
            <p className="text-base font-semibold leading-5 text-[#101828]">PolyBot</p>
            <p className="text-xs leading-4 text-[#667085]">Trading Terminal</p>
          </div>
        </div>

        <nav className="mt-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-[10px] px-3 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-[#eef4ff] text-[#1652f0]"
                      : "text-[#667085] hover:bg-[#f5f7fb] hover:text-[#101828]"
                  }`
                }
              >
                <Icon size={17} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3">
          <div className="rounded-2xl border border-[#e5e7eb] bg-white p-2.5">
            <StatusLine label="Bot Status" value={paused ? "Paused" : "Running"} tone={paused ? "orange" : "green"} dot={!paused} />
            <StatusLine label="Mode" value="SIMULATION" tone="blue" />
            <StatusLine label="Copy Trading" value="ON" tone="green" />
            <StatusLine label="Risk Status" value="LOW" tone="green" />
            <StatusLine label="WS Status" value={wsStatus} tone={wsStatus === "LIVE" ? "green" : "orange"} />
            <div className="mt-3 space-y-2">
              <EmergencyStopButton />
              <button
                onClick={togglePause}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-3 py-1.5 text-xs font-semibold text-[#101828] transition hover:bg-[#f7f8fa] active:scale-[0.98]"
              >
                <PauseCircle size={15} />
                {paused ? "Resume Bot" : "Pause Bot"}
              </button>
            </div>
          </div>
        </div>
      </aside>

      <div className="md:pl-[220px]">
        <header className="fixed left-0 right-0 top-0 z-20 border-b border-[#e5e7eb] bg-white/95 backdrop-blur md:left-[220px]">
          <div className="flex h-16 items-center justify-between gap-4 px-6">
            <div className="flex h-10 w-full max-w-[320px] items-center gap-3 rounded-xl border border-[#e5e7eb] bg-white px-3 shadow-[0_1px_2px_rgba(16,24,40,0.03)] xl:max-w-[520px]">
              <Search size={18} className="text-[#667085]" />
              <input
                ref={searchRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") runSearch();
                }}
                placeholder="Search markets, traders, positions..."
                className="min-w-0 flex-1 border-0 bg-transparent text-sm text-[#101828] outline-none placeholder:text-[#667085]"
              />
              <button onClick={runSearch} className="rounded-md bg-[#f2f4f7] px-2 py-1 text-xs font-semibold text-[#98a2b3] transition hover:bg-[#e5e7eb]">
                Ctrl K
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="md:hidden">
                <EmergencyStopButton compact />
              </div>
              <ModeBadge mode="SIMULATION" />
              <LiveStatusBadge status={wsStatus} latencyMs={latencyMs} />
              <span className="h-7 w-px bg-[#e5e7eb]" />
              <button onClick={() => navigate("/activity")} className="relative rounded-lg p-2 text-[#101828] transition hover:bg-[#f5f7fb] active:scale-[0.98]" title="Notifications">
                <Bell size={18} />
                <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-[#f04438] text-[10px] font-bold text-white">3</span>
              </button>
              <button onClick={() => navigate("/wallet")} className="hidden rounded-lg p-2 text-[#101828] transition hover:bg-[#f5f7fb] active:scale-[0.98] lg:block" title="Security">
                <Shield size={18} />
              </button>
              <span className="hidden h-7 w-px bg-[#e5e7eb] lg:block" />
              <button onClick={() => navigate("/wallet")} className="hidden items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-[#101828] transition hover:bg-[#f5f7fb] lg:flex">
                {walletLabel}
                <ChevronDown size={15} className="text-[#667085]" />
              </button>
            </div>
          </div>
        </header>

        <motion.main
          className="mx-auto max-w-[1720px] px-6 pb-8 pt-[88px]"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
        >
          {children}
        </motion.main>
      </div>
      <ActionToastHost />
    </div>
  );
}

function StatusLine({
  label,
  value,
  tone,
  dot
}: {
  label: string;
  value: string;
  tone: "green" | "blue" | "orange";
  dot?: boolean;
}) {
  const toneClass = {
    green: "bg-[#ecfdf3] text-[#027a48]",
    blue: "bg-[#eef4ff] text-[#1652f0]",
    orange: "bg-[#fffaeb] text-[#b54708]"
  }[tone];
  return (
    <div className="mb-1 flex items-center justify-between gap-2">
      <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#667085]">{label}</span>
      <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-bold ${toneClass}`}>
        {dot && <span className="h-2 w-2 rounded-full bg-[#12b76a]" />}
        {value}
      </span>
    </div>
  );
}
