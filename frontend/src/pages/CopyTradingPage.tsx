import { motion } from "framer-motion";
import { Archive, Loader2, Plus, RotateCcw, Save, ShieldAlert, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ActiveTraderCard } from "../components/ActiveTraderCard";
import { Card } from "../components/Card";
import { CopyTradingPanel } from "../components/CopyTradingPanel";
import { DataSourceBadge } from "../components/DataSourceBadge";
import { RiskBadge } from "../components/RiskBadge";
import { StatCard } from "../components/StatCard";
import { TopTradersTable } from "../components/TopTradersTable";
import { useAutoRefresh } from "../hooks/useAutoRefresh";
import { useWebSocket } from "../hooks/useWebSocket";
import { api } from "../lib/api";
import { normalizeTraderImportInput } from "../lib/traderInput";
import { showActionToast } from "../lib/uiActions";
import type { DiscoveredTrader, FollowedTrader } from "../types";

type SettingsMap = Record<string, string>;
type DataSource = "POLYMARKET" | "REAL" | "API" | "MOCK" | "LOCAL" | "OFF" | "FALLBACK";
type ApiState = "UNKNOWN" | "CONNECTED" | "OFF";

const MOCK_REALTIME_ENABLED = import.meta.env.VITE_MOCK_REALTIME === "true";

interface CopyTradingPayload {
  source?: DataSource;
  traders?: FollowedTrader[];
  settings?: SettingsMap;
}

interface ImportResult {
  ok?: boolean;
  error?: string;
  trader?: FollowedTrader;
  stats?: { globalScore: number; recommendation: string };
}

export function CopyTradingPage() {
  const [enabled, setEnabled] = useState(true);
  const [wallet, setWallet] = useState("");
  const [traders, setTraders] = useState<FollowedTrader[]>([]);
  const [suggestions, setSuggestions] = useState<DiscoveredTrader[]>([]);
  const [apiState, setApiState] = useState<ApiState>("UNKNOWN");
  const [importValue, setImportValue] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [lastImport, setLastImport] = useState<FollowedTrader | null>(null);
  const discoveryInFlightRef = useRef(false);
  const realtime = useWebSocket();
  const [settings, setSettings] = useState<SettingsMap>({
    simulationInitialCapital: "50",
    fixedAllocation: "5",
    proportionalAllocationPct: "5",
    dailyLossLimit: "10",
    maxTradeSize: "5",
    maxTraderExposure: "20",
    maxMarketExposure: "15",
    maxPortfolioPctPerTrade: "10",
    minCashReservePct: "15",
    maxSlippageBps: "150",
    minCopyScore: "70"
  });

  async function refresh() {
    const traderResult = await api.copyTradingTraders();
    const traderPayload = traderResult.data as CopyTradingPayload;

    if (!traderResult.ok) {
      setApiState((await api.health()) ? "CONNECTED" : "OFF");
      return;
    }

    setApiState("CONNECTED");
    const nextTraders = traderResult.ok ? traderPayload.traders ?? [] : [];
    setTraders(nextTraders);
    if (traderPayload.settings) {
      setSettings((current) => ({ ...current, ...traderPayload.settings }));
      setEnabled(traderPayload.settings.copyTradingEnabled === "true");
    }

    if (!discoveryInFlightRef.current) {
      discoveryInFlightRef.current = true;
      void api.discoveryResult()
        .then((discoveryResult) => {
          if (!discoveryResult.ok) return;
          const nextSuggestions = discoveryResult.data;
          setSuggestions(nextSuggestions);
        })
        .finally(() => {
          discoveryInFlightRef.current = false;
        });
    }
  }

  useEffect(() => {
    void refresh();
    api.settings().then((payload) => {
      const next = (payload as { settings?: SettingsMap }).settings;
      if (next) {
        setSettings((current) => ({ ...current, ...next }));
        setEnabled(next.copyTradingEnabled === "true");
      }
    });
  }, []);
  useAutoRefresh(refresh);

  const best = suggestions[0];
  const activeTraders = traders.filter((trader) => trader.enabled).length;
  const hasRealFollowedTraders = traders.some((trader) => trader.dataSource === "POLYMARKET" || trader.profileAvailable);
  const backendOff = apiState === "OFF";
  const pageSource: DataSource = backendOff
    ? MOCK_REALTIME_ENABLED
      ? "MOCK"
      : "OFF"
    : hasRealFollowedTraders || suggestions.length > 0
      ? realtime.status === "LIVE"
        ? "POLYMARKET"
        : "API"
      : "API";
  const discoverySource: DataSource = backendOff ? (MOCK_REALTIME_ENABLED ? "MOCK" : "OFF") : suggestions.length > 0 ? "POLYMARKET" : "API";
  const importSource: DataSource = backendOff ? (MOCK_REALTIME_ENABLED ? "MOCK" : "OFF") : "POLYMARKET";
  const followedSource: DataSource = backendOff ? (MOCK_REALTIME_ENABLED ? "MOCK" : "OFF") : hasRealFollowedTraders ? "REAL" : "API";
  const allocation = best
    ? Number(settings.fixedAllocation ?? 5) || Math.max(5, Math.round(best.score * 0.12))
    : Number(settings.fixedAllocation ?? 5) || 5;
  const smallReliableTraders = useMemo(
    () =>
      suggestions.filter(
        (trader) =>
          trader.stats.totalVolume > 0 &&
          trader.stats.totalVolume < 50_000 &&
          trader.stats.maxDrawdown <= 18 &&
          trader.stats.consistency >= 55 &&
          trader.stats.trades >= 5
      ),
    [suggestions]
  );

  function updateSetting(key: string, value: string) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  async function addTrader() {
    const normalized = normalizeTraderImportInput(wallet);
    if (!normalized.ok) {
      showActionToast("Format invalide", normalized.error, "warning");
      return;
    }
    const result = (await api.importCopyTrader(normalized.payload)) as ImportResult;
    if (!result.ok) {
      showActionToast("Trader import failed", result.error ?? "Trader introuvable sur Polymarket", "warning");
      return;
    }
    setLastImport(result.trader ?? null);
    showActionToast("Trader added", normalized.label, "success");
    setWallet("");
    await refresh();
  }

  async function analyzeImportedTrader() {
    const normalized = normalizeTraderImportInput(importValue);
    if (!normalized.ok) {
      setImportError(normalized.error);
      showActionToast("Format invalide", normalized.error, "warning");
      return;
    }
    setImporting(true);
    setImportError("");
    try {
      const result = (await api.importCopyTrader(normalized.payload)) as ImportResult;
      if (!result.ok) {
        const message = result.error ?? "Trader introuvable sur Polymarket";
        setImportError(message);
        showActionToast("Trader import failed", message, "warning");
        return;
      }
      setLastImport(result.trader ?? null);
      showActionToast("Trader analyzed", "Report generated and trader added to simulation watch.", "success");
      setImportValue("");
      await refresh();
    } finally {
      setImporting(false);
    }
  }

  async function saveRiskSettings() {
    await api.saveSettings(settings);
    showActionToast("Risk limits saved", "Simulation portfolio and copy limits are now persisted.", "success");
  }

  async function resetSimulationFromCopyPage() {
    const initialCapital = Number(settings.simulationInitialCapital || 50);
    if (!Number.isFinite(initialCapital) || initialCapital <= 0) {
      showActionToast("Invalid capital", "Enter a positive starting portfolio amount.", "danger");
      return;
    }
    const confirmed = window.confirm(
      `Reset the simulation to $${initialCapital.toFixed(2)} and clear positions/trades/counters? The current portfolio closure will be archived first.`
    );
    if (!confirmed) return;
    await api.resetSimulation(initialCapital);
    showActionToast("Simulation reset", `New starting portfolio: $${initialCapital.toFixed(2)}.`, "success");
    await refresh();
  }

  async function closeSimulationFromCopyPage() {
    await api.closeSimulation();
    showActionToast("Simulation archived", "Current portfolio closure was saved.", "success");
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#101828]">Copy Trading</h1>
          <p className="mt-1 text-sm text-[#667085]">Analyze Polymarket traders, copy only in simulation, and keep allocation risk bounded.</p>
        </div>
        <div className="flex items-center gap-2">
          <DataSourceBadge source={MOCK_REALTIME_ENABLED ? "MOCK" : pageSource} />
          <button
            onClick={async () => {
              await api.startCopy();
              setEnabled(true);
              showActionToast("Copy trading started", "Simulation copy trading is now ON.", "success");
            }}
            className="rounded-xl bg-[#1652f0] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0f46d9] active:scale-[0.98]"
          >
            Start Copy Trading
          </button>
          <button
            onClick={async () => {
              await api.stopCopy();
              setEnabled(false);
              showActionToast("Copy trading stopped", "Simulation copy trading is now OFF.", "warning");
            }}
            className="rounded-xl border border-[#e5e7eb] bg-white px-4 py-2 text-sm font-semibold text-[#101828] hover:bg-[#f7f8fa] active:scale-[0.98]"
          >
            Stop Copy Trading
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Copy Status" value={enabled ? "ON" : "OFF"} delta={`LOCAL SIMULATION · ${activeTraders}/${traders.length} active traders`} tone={enabled ? "good" : "bad"} />
        <StatCard label="Best Candidate" value={best ? `${best.score.toFixed(0)} / 100` : "Donn\u00e9e indisponible"} delta={best ? `${best.wallet.slice(0, 6)}...${best.wallet.slice(-4)}` : "No verified trader"} tone="violet" />
        <StatCard label="Suggested Allocation" value={best ? `$${allocation}/trade` : "Donn\u00e9e indisponible"} delta={best ? `${Math.min(8, best.score / 12).toFixed(1)}% portfolio cap` : "Import or wait for discovery"} />
        <StatCard label="Real Trading" value="LOCKED" delta="simulation-only until confirmed" tone="bad" icon={<ShieldAlert size={18} />} />
      </div>

      <Card title="Trader Discovery" action={best ? <RiskBadge label={best.riskLevel} /> : <DataSourceBadge source={discoverySource} />}>
        {!best ? (
          <div className="rounded-2xl border border-[#e5e7eb] bg-[#f7f8fa] p-6 text-sm text-[#667085]">
            {"Aucun trader r\u00e9el analysable pour le moment. Importez un wallet Polymarket officiel ci-dessous."}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-4">
            <Decision label="Who to copy?" value={`${best.wallet.slice(0, 6)}...${best.wallet.slice(-4)}`} detail={`Rank #1, score ${best.score.toFixed(0)}`} />
            <Decision label="Why copy?" value={`ROI ${best.stats.roi30d.toFixed(1)}%`} detail={`${best.stats.winrate.toFixed(1)}% win rate, PF ${best.stats.profitFactor.toFixed(2)}`} />
            <Decision label="Risk" value={`${best.stats.riskScore.toFixed(0)} / 100`} detail={`DD ${best.stats.maxDrawdown.toFixed(1)}%, exposure ${best.stats.maxMarketExposure.toFixed(0)}%`} />
            <Decision label="Backtest proxy" value={`${(best.stats.roi90d / 3).toFixed(1)}%`} detail={`Suggested $${allocation}/trade`} />
          </div>
        )}
      </Card>

      <Card title="Import Manual Trader" action={<DataSourceBadge source={importSource} />}>
        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <input
            value={importValue}
            onChange={(event) => {
              setImportValue(event.target.value);
              setImportError("");
            }}
            placeholder="Wallet 0x... or official Polymarket profile URL"
            className={`h-11 rounded-xl border px-3 text-sm outline-none focus:border-[#1652f0] focus:ring-4 focus:ring-[#eef4ff] ${importError ? "border-[#f04438]" : "border-[#e5e7eb]"}`}
          />
          <button
            onClick={analyzeImportedTrader}
            disabled={importing}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1652f0] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0f46d9] active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
          >
            {importing && <Loader2 size={16} className="animate-spin" />}
            {importing ? "Analyse..." : "Analyser le trader"}
          </button>
        </div>
        {importError && <p className="mt-2 text-sm font-semibold text-[#b42318]">{importError}</p>}
        {lastImport && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#abefc6] bg-[#ecfdf3] p-3 text-sm">
            <span className="font-semibold text-[#027a48]">
              Trader trouve: {lastImport.wallet.slice(0, 6)}...{lastImport.wallet.slice(-4)} - score {(lastImport.stats?.globalScore ?? lastImport.score).toFixed(0)}/100
            </span>
            <Link to={`/traders/${lastImport.wallet}`} className="font-semibold text-[#1652f0] hover:underline">
              Voir le rapport
            </Link>
          </div>
        )}
        <p className="mt-2 text-xs text-[#667085]">{"If the wallet has insufficient public activity, PolyBot will show \"Donn\u00e9es insuffisantes pour une analyse fiable\"."}</p>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <section className="app-card p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-[#101828]">Followed Traders</h2>
              <DataSourceBadge source={followedSource} />
            </div>
            <div className="flex gap-2">
              <div className="flex h-10 items-center rounded-xl border border-[#e5e7eb] px-3">
                <input
                  value={wallet}
                  onChange={(event) => setWallet(event.target.value)}
                  placeholder="Wallet or profile"
                  className="w-64 border-0 text-sm outline-none"
                />
              </div>
              <button onClick={addTrader} className="inline-flex items-center gap-2 rounded-xl border border-[#bfdbfe] bg-[#eef4ff] px-4 py-2 text-sm font-semibold text-[#1652f0]">
                <Plus size={16} />
                Add Trader
              </button>
              <button onClick={() => showActionToast("Filters applied", "Showing all followed traders in simulation.", "info")} className="inline-flex items-center gap-2 rounded-xl border border-[#e5e7eb] px-4 py-2 text-sm font-semibold text-[#101828]">
                <SlidersHorizontal size={16} />
                Filters
              </button>
            </div>
          </div>
          <motion.div className="grid gap-3 lg:grid-cols-2" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.04 } } }}>
            {traders.length === 0 && (
              <div className="rounded-2xl border border-[#e5e7eb] bg-[#f7f8fa] p-6 text-sm text-[#667085]">
                {"Aucun trader suivi pour le moment. Importez un wallet r\u00e9el Polymarket."}
              </div>
            )}
            {traders.map((trader, index) => (
              <motion.div key={trader.wallet} variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}>
                <ActiveTraderCard trader={trader} index={index} onChanged={refresh} />
              </motion.div>
            ))}
          </motion.div>
        </section>

        <CopyTradingPanel traders={traders} enabled={enabled} onToggle={setEnabled} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <TopTradersTable traders={suggestions} />
        <Card title="Risk Limits">
          <div className="space-y-3">
            <RiskInput label="Starting portfolio" value={settings.simulationInitialCapital ?? "50"} onChange={(value) => updateSetting("simulationInitialCapital", value)} prefix="$" />
            <RiskInput label="Fixed allocation" value={settings.fixedAllocation ?? "5"} onChange={(value) => updateSetting("fixedAllocation", value)} prefix="$" />
            <RiskInput label="Portfolio %" value={settings.proportionalAllocationPct ?? "5"} onChange={(value) => updateSetting("proportionalAllocationPct", value)} suffix="%" />
            <RiskInput label="Auto max %/trade" value={settings.maxPortfolioPctPerTrade ?? "10"} onChange={(value) => updateSetting("maxPortfolioPctPerTrade", value)} suffix="%" />
            <RiskInput label="Cash reserve" value={settings.minCashReservePct ?? "15"} onChange={(value) => updateSetting("minCashReservePct", value)} suffix="%" />
            <RiskInput label="Max per trade" value={settings.maxTradeSize ?? "5"} onChange={(value) => updateSetting("maxTradeSize", value)} prefix="$" />
            <RiskInput label="Max per trader" value={settings.maxTraderExposure ?? "20"} onChange={(value) => updateSetting("maxTraderExposure", value)} prefix="$" />
            <RiskInput label="Max per market" value={settings.maxMarketExposure ?? "15"} onChange={(value) => updateSetting("maxMarketExposure", value)} prefix="$" />
            <RiskInput label="Daily loss" value={settings.dailyLossLimit ?? "10"} onChange={(value) => updateSetting("dailyLossLimit", value)} prefix="$" />
            <RiskInput label="Slippage max" value={settings.maxSlippageBps ?? "150"} onChange={(value) => updateSetting("maxSlippageBps", value)} suffix="bps" />
            <RiskInput label="Min score" value={settings.minCopyScore ?? "70"} onChange={(value) => updateSetting("minCopyScore", value)} />
            <div className="grid gap-2 pt-2">
              <button onClick={saveRiskSettings} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1652f0] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#0f46d9] active:scale-[0.98]">
                <Save size={15} />
                Save limits
              </button>
              <button onClick={resetSimulationFromCopyPage} className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#fecaca] bg-[#fef3f2] px-3 py-2 text-sm font-semibold text-[#b42318] transition hover:bg-[#fee4e2] active:scale-[0.98]">
                <RotateCcw size={15} />
                Reset simulation
              </button>
              <button onClick={closeSimulationFromCopyPage} className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-3 py-2 text-sm font-semibold text-[#101828] transition hover:bg-[#f7f8fa] active:scale-[0.98]">
                <Archive size={15} />
                Archive closure
              </button>
            </div>
          </div>
        </Card>
      </div>

      <Card title="Petits traders fiables" action={<DataSourceBadge source={discoverySource} />}>
        {smallReliableTraders.length === 0 ? (
          <div className="rounded-2xl border border-[#e5e7eb] bg-[#f7f8fa] p-6 text-sm text-[#667085]">
            {"Donn\u00e9e indisponible: aucun petit trader fiable ne passe les filtres actuels."}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {smallReliableTraders.slice(0, 4).map((trader) => (
              <Decision
                key={trader.wallet}
                label={`${trader.wallet.slice(0, 6)}...${trader.wallet.slice(-4)}`}
                value={`${trader.score.toFixed(0)} / 100`}
                detail={`ROI ${trader.stats.roi30d.toFixed(1)}%, DD ${trader.stats.maxDrawdown.toFixed(1)}%, ${trader.stats.trades} trades`}
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function Decision({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[#667085]">{label}</p>
      <p className="mt-2 truncate text-lg font-bold text-[#101828]">{value}</p>
      <p className="mt-1 text-xs leading-5 text-[#667085]">{detail}</p>
    </div>
  );
}

function RiskInput({
  label,
  value,
  onChange,
  prefix = "",
  suffix = ""
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  prefix?: string;
  suffix?: string;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-[#667085]">{label}</span>
        <span className="font-bold text-[#101828]">{prefix}{value}{suffix}</span>
      </div>
      <div className="flex items-center rounded-lg border border-[#e5e7eb] bg-white px-2 py-1.5">
        {prefix && <span className="mr-1 text-xs font-semibold text-[#667085]">{prefix}</span>}
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="min-w-0 flex-1 border-0 bg-transparent text-sm font-semibold text-[#101828] outline-none"
        />
        {suffix && <span className="ml-1 text-xs font-semibold text-[#667085]">{suffix}</span>}
      </div>
    </label>
  );
}
