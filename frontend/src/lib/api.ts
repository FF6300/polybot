import { emptyDashboard, mockBacktest } from "./mockData";
import type { DiscoveredTrader, FollowedTrader, Market, Position, Trade } from "../types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export async function apiHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/health`, { cache: "no-store" });
    return response.ok;
  } catch {
    return false;
  }
}

export async function apiGetResult<T>(path: string, fallback: T): Promise<{ data: T; ok: boolean }> {
  try {
    const response = await fetch(`${API_URL}${path}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`GET ${path} failed`);
    return { data: (await response.json()) as T, ok: true };
  } catch {
    return { data: fallback, ok: false };
  }
}

export async function apiGet<T>(path: string, fallback: T): Promise<T> {
  try {
    const response = await fetch(`${API_URL}${path}`);
    if (!response.ok) throw new Error(`GET ${path} failed`);
    return (await response.json()) as T;
  } catch {
    return fallback;
  }
}

export async function apiPost<T>(path: string, body: unknown, fallback: T): Promise<T> {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    if (!response.ok) {
      return (await response.json().catch(() => fallback)) as T;
    }
    return (await response.json()) as T;
  } catch {
    return fallback;
  }
}

export const api = {
  health: apiHealth,
  dashboard: () => apiGet("/api/dashboard", emptyDashboard),
  dashboardResult: () => apiGetResult("/api/dashboard", emptyDashboard),
  markets: () => apiGet("/api/markets", [] as Market[]),
  positions: () => apiGet("/api/positions", [] as Position[]),
  positionsResult: () => apiGetResult("/api/positions", [] as Position[]),
  closePosition: (positionId: string, price?: number) => apiPost(`/api/positions/${positionId}/close`, { price }, { ok: true }),
  activity: () => apiGet("/api/activity", { trades: [] as Trade[], logs: [] }),
  activityResult: () => apiGetResult("/api/activity", { trades: [] as Trade[], logs: [] }),
  traders: () => apiGet("/api/traders", [] as FollowedTrader[]),
  copyTradingTraders: () => apiGetResult("/api/copy-trading/traders", { traders: [], source: "LOCAL_SIMULATION" }),
  importCopyTrader: (input: { wallet?: string; profileUrl?: string; username?: string }) =>
    apiPost("/api/copy-trading/import", input, { ok: false, error: "API backend indisponible: impossible de verifier ce trader sur Polymarket." }),
  favoriteTrader: (wallet: string, enabled: boolean) => apiPost("/api/copy-trading/favorite", { wallet, enabled }, { ok: false }),
  watchlistTrader: (wallet: string, enabled: boolean) => apiPost("/api/copy-trading/watchlist", { wallet, enabled }, { ok: false }),
  addTrader: (wallet: string) => apiPost("/api/traders/add", { wallet }, { ok: false, error: "API indisponible" }),
  removeTrader: (wallet: string) => apiPost("/api/traders/remove", { wallet }, { ok: true }),
  startCopy: () => apiPost("/api/copy/start", {}, { ok: true }),
  stopCopy: () => apiPost("/api/copy/stop", {}, { ok: true }),
  startTrader: (wallet: string) => apiPost(`/api/copy-trading/start/${wallet}`, {}, { ok: true }),
  stopTrader: (wallet: string) => apiPost(`/api/copy-trading/stop/${wallet}`, {}, { ok: true }),
  discovery: () => apiGet("/api/discovery/suggestions", [] as DiscoveredTrader[]),
  discoveryResult: () => apiGetResult("/api/discovery/suggestions", [] as DiscoveredTrader[]),
  traderReport: (wallet: string) => apiGet(`/api/discovery/report/${wallet}`, null),
  runBacktest: (body: unknown) => apiPost("/api/backtest/run", body, mockBacktest),
  previewBacktest: (body: unknown) => apiPost("/api/backtest/preview", body, mockBacktest),
  emergencyStop: () => apiPost("/api/emergency-stop", {}, { ok: true, emergencyStop: true }),
  closeSimulation: () => apiPost("/api/simulation/close", {}, { ok: true, session: null, dashboard: emptyDashboard }),
  resetSimulation: (initialCapital: number) =>
    apiPost("/api/simulation/reset", { initialCapital, archiveBeforeReset: true }, { ok: true, session: null, dashboard: emptyDashboard }),
  simulationSessions: () => apiGet("/api/simulation/sessions", []),
  settings: () => apiGet("/api/settings", { runtime: emptyDashboard, settings: {} }),
  saveSettings: (body: unknown) => apiPost("/api/settings", body, { ok: true }),
  simulateTrade: (body: unknown) => apiPost("/api/trade/simulate", body, { ok: true })
};
