import { Archive, RotateCcw, Save, ShieldCheck, WalletCards } from "lucide-react";
import { useEffect, useState } from "react";
import { Card } from "../components/Card";
import { EmergencyStopButton } from "../components/EmergencyStopButton";
import { ModeBadge } from "../components/ModeBadge";
import { ToggleSwitch } from "../components/ToggleSwitch";
import { api } from "../lib/api";
import { showActionToast } from "../lib/uiActions";

type SettingsMap = Record<string, string>;

export function SettingsPage() {
  const [settings, setSettings] = useState<SettingsMap>({
    emergencyStop: "false",
    copyTradingEnabled: "false",
    simulationInitialCapital: "50",
    dailyLossLimit: "50",
    maxTradeSize: "25",
    maxTraderExposure: "100",
    maxMarketExposure: "75",
    maxSlippageBps: "150",
    minCopyScore: "70",
    scanIntervalMs: "5000"
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.settings().then((payload) => {
      const next = (payload as { settings?: SettingsMap }).settings;
      if (next) setSettings((current) => ({ ...current, ...next }));
    });
  }, []);

  function update(key: string, value: string) {
    setSaved(false);
    setSettings((current) => ({ ...current, [key]: value }));
  }

  async function save() {
    await api.saveSettings(settings);
    setSaved(true);
    showActionToast("Settings saved", "Risk and runtime settings persisted locally.", "success");
  }

  async function resetSimulation() {
    const initialCapital = Number(settings.simulationInitialCapital || 50);
    if (!Number.isFinite(initialCapital) || initialCapital <= 0) {
      showActionToast("Invalid capital", "Enter a positive starting portfolio amount.", "danger");
      return;
    }
    const confirmed = window.confirm(
      `Reset simulation counters to zero and start again with $${initialCapital.toFixed(2)}? Current positions, trades and risk events will be cleared after saving a closure snapshot.`
    );
    if (!confirmed) return;
    await api.resetSimulation(initialCapital);
    setSettings((current) => ({ ...current, simulationInitialCapital: String(initialCapital), emergencyStop: "false" }));
    showActionToast("Simulation reset", `Portfolio restarted at $${initialCapital.toFixed(2)}. Previous state was archived.`, "success");
  }

  async function closeSimulation() {
    await api.closeSimulation();
    showActionToast("Simulation archived", "Current portfolio values were saved in simulation_sessions.", "success");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-[#101828]">Settings</h1>
          <p className="mt-1 text-sm text-[#667085]">Risk limits, scan frequency, notifications and VPS/PM2 deployment settings.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-40">
            <EmergencyStopButton />
          </div>
          <button onClick={save} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1652f0] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0f46d9] active:scale-[0.98]">
            <Save size={16} />
            {saved ? "Saved" : "Save"}
          </button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Simulation Portfolio">
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-[#bfdbfe] bg-[#eef4ff] p-4">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-white text-[#1652f0]">
                <WalletCards size={18} />
              </div>
              <div>
                <p className="font-semibold text-[#101828]">Starting capital</p>
                <p className="mt-1 text-sm leading-5 text-[#667085]">Used by portfolio value, buying power, ROI, heartbeat and MOCK_REALTIME fallback.</p>
              </div>
            </div>
            <Input label="Simulation starting portfolio $" value={settings.simulationInitialCapital ?? "50"} onChange={(value) => update("simulationInitialCapital", value)} />
            <div className="grid gap-2 sm:grid-cols-2">
              <button onClick={resetSimulation} className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#fecaca] bg-[#fef3f2] px-4 py-2 text-sm font-semibold text-[#b42318] transition hover:bg-[#fee4e2] active:scale-[0.98]">
                <RotateCcw size={16} />
                Reset counters
              </button>
              <button onClick={closeSimulation} className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-4 py-2 text-sm font-semibold text-[#101828] transition hover:bg-[#f7f8fa] active:scale-[0.98]">
                <Archive size={16} />
                Archive closure
              </button>
            </div>
            <p className="text-xs leading-5 text-[#667085]">
              Reset clears simulated positions/trades/copy trades/risk events, then saves the old portfolio closure before applying the new starting amount.
            </p>
          </div>
        </Card>

        <Card title="Trading Mode">
          <div className="flex items-center justify-between rounded-2xl border border-[#e5e7eb] bg-white p-4">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#eef4ff] text-[#1652f0]">
                <ShieldCheck size={18} />
              </div>
              <div>
                <p className="font-semibold text-[#101828]">Active mode</p>
                <p className="mt-1 text-sm leading-5 text-[#667085]">Runtime mode comes from .env. REAL stays blocked until every confirmation flag is set.</p>
              </div>
            </div>
            <ModeBadge mode="SIMULATION" />
          </div>
          <div className="mt-4 rounded-2xl border border-[#fecaca] bg-[#fef3f2] p-4 text-sm leading-6 text-[#b42318]">
            REAL requires MODE=REAL, CONFIRM_REAL_TRADING=true, COPY_TRADING_REAL_ENABLED=true and per-action confirmation.
          </div>
        </Card>

        <Card title="Runtime">
          <div className="space-y-4">
            <ToggleSwitch checked={settings.copyTradingEnabled === "true"} onChange={(checked) => update("copyTradingEnabled", String(checked))} label="Copy trading enabled" />
            <ToggleSwitch checked={settings.emergencyStop === "true"} onChange={(checked) => update("emergencyStop", String(checked))} label="Emergency stop" />
            <Input label="Scan interval ms" value={settings.scanIntervalMs} onChange={(value) => update("scanIntervalMs", value)} />
            <Input label="Log level" value={settings.logLevel ?? "info"} onChange={(value) => update("logLevel", value)} />
          </div>
        </Card>
      </div>

      <Card title="Risk Limits">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Input label="Daily loss limit" value={settings.dailyLossLimit} onChange={(value) => update("dailyLossLimit", value)} />
          <Input label="Max per trade" value={settings.maxTradeSize} onChange={(value) => update("maxTradeSize", value)} />
          <Input label="Max per copied trader" value={settings.maxTraderExposure} onChange={(value) => update("maxTraderExposure", value)} />
          <Input label="Max per market" value={settings.maxMarketExposure} onChange={(value) => update("maxMarketExposure", value)} />
          <Input label="Max slippage bps" value={settings.maxSlippageBps} onChange={(value) => update("maxSlippageBps", value)} />
          <Input label="Minimum copy score" value={settings.minCopyScore} onChange={(value) => update("minCopyScore", value)} />
        </div>
      </Card>

      <Card title="VPS / PM2">
        <div className="grid gap-3 text-sm md:grid-cols-3">
          <Code value="npm run build" />
          <Code value="npm run pm2:start" />
          <Code value="npm run pm2:logs" />
        </div>
      </Card>
    </div>
  );
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm text-[#344054]">
      <span className="mb-1 block text-xs font-bold uppercase tracking-[0.04em] text-[#667085]">{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} className="w-full rounded-lg border border-[#e5e7eb] bg-white px-3 py-2 text-[#101828] outline-none transition focus:border-[#1652f0] focus:ring-4 focus:ring-[#eef4ff]" />
    </label>
  );
}

function Code({ value }: { value: string }) {
  return <code className="rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] px-3 py-3 text-[#1652f0]">{value}</code>;
}
