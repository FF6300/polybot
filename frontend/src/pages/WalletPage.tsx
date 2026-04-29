import { CheckCircle2, Copy, KeyRound, Lock, ShieldAlert, ShieldCheck, WalletCards } from "lucide-react";
import { useEffect, useState } from "react";
import { Card } from "../components/Card";
import { DataSourceBadge } from "../components/DataSourceBadge";
import { StatCard } from "../components/StatCard";
import { api } from "../lib/api";
import { copyText } from "../lib/uiActions";

interface RuntimeConfig {
  mode: "SIMULATION" | "REAL";
  walletAddress?: string;
  hasPrivateKey?: boolean;
  confirmRealTrading?: boolean;
  copyTradingRealEnabled?: boolean;
  gammaApi?: string;
  clobApi?: string;
  marketWs?: string;
  userWs?: string;
  scanIntervalMs?: number;
  traderDiscoveryIntervalMs?: number;
}

export function WalletPage() {
  const [runtime, setRuntime] = useState<RuntimeConfig>({ mode: "SIMULATION" });
  const wallet = runtime.walletAddress || "0xSIM...0000";
  const walletConfigured = Boolean(runtime.walletAddress);
  const realArmed =
    runtime.mode === "REAL" &&
    runtime.hasPrivateKey === true &&
    runtime.confirmRealTrading === true &&
    runtime.copyTradingRealEnabled === true;

  useEffect(() => {
    let mounted = true;
    function load() {
      api.settings().then((payload) => {
        if (!mounted) return;
        const next = (payload as { runtime?: RuntimeConfig }).runtime;
        if (next) setRuntime(next);
      });
    }
    load();
    const timer = window.setInterval(load, 5_000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-[#101828]">Wallet</h1>
          <p className="mt-1 text-sm text-[#667085]">Connect a real Polymarket wallet through .env. Secrets are never shown in the dashboard.</p>
        </div>
        <DataSourceBadge source={walletConfigured ? "REAL" : "LOCAL"} label={walletConfigured ? "WALLET CONFIGURED" : "SIMULATION WALLET"} />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Configured Wallet" value={wallet} icon={<WalletCards size={18} />} delta={walletConfigured ? "from .env" : "simulation account"} />
        <StatCard label="Private Key" value={runtime.hasPrivateKey ? "Present" : "Not set"} icon={<Lock size={18} />} tone={runtime.hasPrivateKey ? "good" : "neutral"} delta=".env only, never rendered" />
        <StatCard label="Real Trading" value={realArmed ? "ARMED" : "LOCKED"} icon={realArmed ? <ShieldAlert size={18} /> : <ShieldCheck size={18} />} tone={realArmed ? "bad" : "good"} delta="simulation stays default" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card title="Wallet Profile">
          <div className="flex items-center gap-4">
            <div className="grid h-16 w-16 place-items-center rounded-full bg-[#eef4ff] text-lg font-bold text-[#1652f0]">
              {walletConfigured ? "W" : "S"}
            </div>
            <div className="min-w-0">
              <p className="break-all font-mono text-lg font-semibold text-[#101828]">{wallet}</p>
              <p className="mt-1 text-sm text-[#667085]">{walletConfigured ? "Real wallet address loaded from environment." : "No real wallet configured; simulation portfolio is active."}</p>
            </div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Mini label="Mode" value={runtime.mode} />
            <Mini label="Market WS" value={runtime.marketWs ? "Configured" : "Default"} />
            <Mini label="User WS" value={walletConfigured && runtime.hasPrivateKey ? "Ready after auth" : "Needs wallet + key"} />
            <Mini label="Real Orders" value={realArmed ? "Armed" : "Blocked"} tone={realArmed ? "red" : "green"} />
          </div>
          {walletConfigured && (
            <button
              onClick={() => void copyText(wallet, "Wallet copied")}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-3 py-2 text-sm font-semibold text-[#101828] transition hover:bg-[#f7f8fa]"
            >
              <Copy size={15} />
              Copy wallet
            </button>
          )}
        </Card>

        <Card title="Add A Real Polymarket Wallet">
          <div className="space-y-4 text-sm leading-6 text-[#344054]">
            <Step title="1. Stop PolyBot" text="Close npm run dev or stop PM2 before editing .env." />
            <Step title="2. Open .env" text="Edit C:\\Users\\flori\\Desktop\\Polybot\\.env. If it does not exist, copy .env.example to .env." />
            <Step title="3. Add public wallet" text="Set WALLET_ADDRESS=0xYourPolygonWallet. This can be shown masked in the UI." />
            <Step title="4. Add private key only if needed" text="Set PRIVATE_KEY=... only on a trusted VPS/local machine. It is never displayed, but it is still sensitive." />
            <Step title="5. Keep simulation first" text="Leave MODE=SIMULATION, CONFIRM_REAL_TRADING=false and COPY_TRADING_REAL_ENABLED=false until you have tested everything." />
            <Step title="6. Restart" text="Run npm.cmd run dev locally, or npm run build then npm run pm2:start on the VPS." />
          </div>
          <div className="mt-4 rounded-2xl border border-[#fedf89] bg-[#fffaeb] p-4 text-sm leading-6 text-[#b54708]">
            Real trading remains blocked unless MODE=REAL, CONFIRM_REAL_TRADING=true, COPY_TRADING_REAL_ENABLED=true and the action itself is confirmed. Do not enable those flags until the simulation is stable.
          </div>
        </Card>
      </div>

      <Card title="Continuous Runtime Checks">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Mini label="Gamma API" value={runtime.gammaApi ? "Configured" : "Default"} />
          <Mini label="CLOB API" value={runtime.clobApi ? "Configured" : "Default"} />
          <Mini label="Market refresh" value={`${runtime.scanIntervalMs ?? 5000} ms`} />
          <Mini label="Discovery refresh" value={`${runtime.traderDiscoveryIntervalMs ?? 300000} ms`} />
        </div>
      </Card>

      <Card title="Security Checklist">
        <div className="grid gap-3 md:grid-cols-2">
          {[
            "MODE=SIMULATION by default",
            "PRIVATE_KEY only in .env",
            "Wallet address is masked before being sent to the UI",
            "Real orders require all safety flags",
            "Copy trading real mode is separately locked",
            "Emergency stop blocks new orders",
            "Risk limits are checked before execution",
            "User WebSocket is skipped when no wallet/key exists"
          ].map((item) => (
            <div key={item} className="flex items-center gap-3 rounded-xl border border-[#e5e7eb] bg-white p-3 text-sm text-[#344054] transition hover:bg-[#f7f8fa]">
              <CheckCircle2 size={16} className="text-[#12b76a]" />
              {item}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function Step({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] p-3">
      <div className="flex items-center gap-2 font-semibold text-[#101828]">
        <KeyRound size={15} className="text-[#1652f0]" />
        {title}
      </div>
      <p className="mt-1 text-[#667085]">{text}</p>
    </div>
  );
}

function Mini({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "red" | "green" }) {
  const color = tone === "red" ? "text-[#b42318]" : tone === "green" ? "text-[#027a48]" : "text-[#101828]";
  return (
    <div className="rounded-xl border border-[#e5e7eb] bg-[#f7f8fa] p-3">
      <p className="text-xs font-medium text-[#667085]">{label}</p>
      <p className={`mt-1 break-words text-lg font-semibold ${color}`}>{value}</p>
    </div>
  );
}
