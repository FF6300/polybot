import { Router, type Request, type Response, type NextFunction } from "express";
import { z } from "zod";
import { BacktestEngine } from "../backtest/backtestEngine.js";
import { generateBacktestReport } from "../backtest/reportGenerator.js";
import { publicRuntimeConfig } from "../config/env.js";
import { isRealTradingArmed } from "../config/safety.js";
import { CopyBacktest } from "../copyTrading/copyBacktest.js";
import { CopyExecutor } from "../copyTrading/copyExecutor.js";
import { CopyTraderManager } from "../copyTrading/copyTraderManager.js";
import { TraderAnalyzer } from "../copyTrading/traderAnalyzer.js";
import {
  archiveSimulationSession,
  getActivity,
  getLogs,
  getMarket,
  getMarkets,
  getPositions,
  getSimulationInitialCapital,
  getSimulationSessions,
  getSettings,
  getTraderStats,
  resetSimulationState,
  setSetting
} from "../db/repositories.js";
import { diagnoseDatabaseFile, resetSimulationDatabaseFile } from "../db/database.js";
import { TraderDiscovery } from "../discovery/traderDiscovery.js";
import { buildTraderReport } from "../discovery/traderReport.js";
import { MarketScanner } from "../services/polymarket/marketScanner.js";
import { PolymarketProfileClient } from "../services/polymarket/profileClient.js";
import { StrategyManager } from "../strategies/strategyManager.js";
import type { DashboardPayload, FollowedTrader, Market, Position } from "../types.js";
import { TradingEngine } from "../trading/tradingEngine.js";
import { logger } from "../utils/logger.js";
import type { WebSocketHub } from "../websocket/hub.js";

const traderManager = new CopyTraderManager();
const traderAnalyzer = new TraderAnalyzer();
const copyExecutor = new CopyExecutor();
const discovery = new TraderDiscovery();
const backtestEngine = new BacktestEngine();
const copyBacktest = new CopyBacktest();
const scanner = new MarketScanner();
const tradingEngine = new TradingEngine();
const strategyManager = new StrategyManager();
const profileClient = new PolymarketProfileClient();

export function createApiRouter(hub?: WebSocketHub): Router {
  const router = Router();

  router.get("/dashboard", asyncHandler(async (_req, res) => {
    const markets = await ensureMarkets();
    res.json(buildDashboard(markets));
  }));

  router.get("/markets", asyncHandler(async (req, res) => {
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const enableOrderBook = req.query.enableOrderBook === "true" ? true : undefined;
    const markets = getMarkets({ category, enableOrderBook, limit: 100 });
    res.json(markets.length ? markets : await scanner.scanActiveMarkets({ category, enableOrderBook, limit: 80 }));
  }));

  router.get("/markets/:marketId/orderbook", asyncHandler(async (req, res) => {
    res.json(await scanner.getOrderBook(String(req.params.marketId)));
  }));

  router.get("/positions", (_req, res) => {
    res.json(enrichPositions(getPositions()));
  });

  router.post("/trade/simulate", asyncHandler(async (req, res) => {
    const body = z
      .object({
        marketId: z.string(),
        market: z.string(),
        side: z.enum(["YES", "NO"]),
        action: z.enum(["BUY", "SELL"]),
        price: z.number().positive(),
        size: z.number().positive()
      })
      .parse(req.body);
    const result = await tradingEngine.execute(body);
    hub?.broadcast("trades_simulated", result.trade);
    hub?.broadcast("positions", enrichPositions(getPositions()));
    res.json(result);
  }));

  router.post("/positions/:positionId/close", asyncHandler(async (req, res) => {
    const price = req.body?.price === undefined ? undefined : Number(req.body.price);
    const result = await tradingEngine.closePosition(String(req.params.positionId), price);
    hub?.broadcast("positions", enrichPositions(getPositions()));
    hub?.broadcast("trades_simulated", result.trade);
    res.json(result);
  }));

  router.get("/activity", (_req, res) => {
    res.json({ trades: getActivity(100), logs: getLogs(100) });
  });

  router.get("/simulation/sessions", (_req, res) => {
    res.json(getSimulationSessions(20));
  });

  router.post("/simulation/close", (_req, res) => {
    const session = archiveSimulationSession("manual_close");
    setSetting("lastSimulationClosedAt", session.closedAt);
    hub?.broadcast("bot_status", { simulationClosed: true, session });
    res.json({ ok: true, session, dashboard: buildDashboard(getMarkets({ limit: 40 })) });
  });

  router.post("/simulation/reset", asyncHandler(async (req, res) => {
    const body = z
      .object({
        initialCapital: z.number().positive().max(10_000_000),
        archiveBeforeReset: z.boolean().default(true)
      })
      .parse(req.body);
    const session = body.archiveBeforeReset ? archiveSimulationSession("reset_before_new_capital") : null;
    resetSimulationState();
    setSetting("simulationInitialCapital", String(body.initialCapital));
    setSetting("emergencyStop", "false");
    setSetting("lastSimulationResetAt", new Date().toISOString());
    const dashboard = buildDashboard(await ensureMarkets());
    hub?.broadcast("positions", []);
    hub?.broadcast("activity", []);
    hub?.broadcast("portfolio.update", {
      heartbeat: true,
      source: "SIMULATION_RESET",
      initialCapital: body.initialCapital,
      portfolioValue: body.initialCapital,
      openPnl: 0,
      buyingPower: body.initialCapital,
      totalProfit: 0,
      exposure: 0,
      positions: [],
      activity: [],
      equityPoint: { time: new Date().toISOString(), value: body.initialCapital },
      updatedAt: new Date().toISOString()
    });
    res.json({ ok: true, session, dashboard });
  }));

  router.get("/traders", (_req, res) => {
    res.json(traderManager.list());
  });

  router.post("/traders/add", asyncHandler(async (req, res) => {
    const body = z
      .object({
        wallet: z.string().min(6),
        label: z.string().optional(),
        allocationMode: z.enum(["FIXED", "PROPORTIONAL", "AUTO"]).optional(),
        allocationValue: z.number().positive().optional()
      })
      .parse(req.body);
    const resolved = await profileClient.resolve(body.wallet);
    if (!resolved.ok || !resolved.wallet) {
      res.status(resolved.status).json({ ok: false, error: resolved.error ?? "Trader introuvable sur Polymarket" });
      return;
    }
    const stats = await traderAnalyzer.analyze(resolved.wallet, { allowCached: false });
    const trader = traderManager.add({
      wallet: resolved.wallet,
      label: body.label ?? resolved.profile?.name ?? resolved.profile?.pseudonym,
      allocationMode: body.allocationMode,
      allocationValue: body.allocationValue,
      score: stats.globalScore,
      riskScore: stats.riskScore
    });
    hub?.broadcast("traders", traderManager.list());
    res.json({ trader, stats });
  }));

  router.get("/copy-trading/traders", asyncHandler(async (_req, res) => {
    try {
      const favoriteWallets = readWalletSet("favoriteTraders");
      const watchlistWallets = readWalletSet("watchlistTraders");
      const traders = await Promise.all(
        traderManager.list().map(async (trader) => enrichTrader(trader, favoriteWallets, watchlistWallets))
      );
      res.json({ source: traders.length ? "REALTIME_POLYMARKET" : "LOCAL_SIMULATION", traders, settings: safeSettings() });
    } catch (error) {
      logger.error("copyTrading.traders", "Local trader persistence failed", {
        error: error instanceof Error ? error.message : String(error),
        db: diagnoseDatabaseFile()
      });
      res.json({
        source: "LOCAL_SIMULATION",
        traders: [],
        settings: safeSettings(),
        degraded: true,
        warning: "Local trader database unavailable. Use /api/debug/db for diagnostics.",
        db: diagnoseDatabaseFile()
      });
    }
  }));

  router.post("/copy-trading/import", asyncHandler(async (req, res) => {
    const body = z
      .object({
        wallet: z.string().optional(),
        profileUrl: z.string().optional(),
        username: z.string().optional(),
        allocationMode: z.enum(["FIXED", "PROPORTIONAL", "AUTO"]).default("AUTO"),
        allocationValue: z.number().positive().default(5)
      })
      .parse(req.body);
    const rawInput = body.wallet ?? body.profileUrl ?? body.username ?? "";
    const resolved = await profileClient.resolve(rawInput);
    if (!resolved.ok || !resolved.wallet) {
      logger.warn("copyTrading.import", "Trader import rejected", {
        rawInput,
        status: resolved.status,
        error: resolved.error
      });
      res.status(resolved.status).json({ ok: false, error: resolved.error ?? "Trader introuvable sur Polymarket" });
      return;
    }
    const wallet = resolved.wallet;
    try {
      const stats = await traderAnalyzer.analyze(wallet, { allowCached: false });
      const trader = traderManager.add({
        wallet,
        label: resolved.profile?.name ?? resolved.profile?.pseudonym,
        allocationMode: body.allocationMode,
        allocationValue: body.allocationValue,
        score: stats.globalScore,
        riskScore: stats.riskScore
      });
      const enriched = await enrichTrader(trader, readWalletSet("favoriteTraders"), readWalletSet("watchlistTraders"));
      logger.info("copyTrading.import", "Trader import completed", {
        wallet,
        inputType: resolved.inputType,
        profileAvailable: resolved.profile?.available === true,
        score: stats.globalScore
      });
      hub?.broadcast("trader.analysis_complete", { wallet, stats, trader: enriched });
      res.json({ ok: true, trader: enriched, stats, profile: enriched.profile, recommendation: stats.recommendation });
    } catch (error) {
      const message =
        resolved.profile?.available === true
          ? "Donn\u00e9es insuffisantes pour une analyse fiable"
          : error instanceof Error
            ? error.message
            : "Trader introuvable sur Polymarket";
      logger.warn("copyTrading.import", "Trader import failed", {
        wallet,
        inputType: resolved.inputType,
        profileAvailable: resolved.profile?.available === true,
        error: error instanceof Error ? error.message : String(error)
      });
      res.status(message.includes("introuvable") ? 404 : 422).json({ ok: false, error: message });
    }
  }));

  router.get("/copy-trading/report/:wallet", (req, res) => {
    res.json(buildTraderReport(req.params.wallet));
  });

  router.post("/copy-trading/favorite", (req, res) => {
    const body = z.object({ wallet: z.string().min(6), enabled: z.boolean().default(true) }).parse(req.body);
    res.json({ ok: true, wallets: toggleWalletSet("favoriteTraders", body.wallet, body.enabled) });
  });

  router.post("/copy-trading/watchlist", (req, res) => {
    const body = z.object({ wallet: z.string().min(6), enabled: z.boolean().default(true) }).parse(req.body);
    res.json({ ok: true, wallets: toggleWalletSet("watchlistTraders", body.wallet, body.enabled) });
  });

  router.post("/copy-trading/start", (_req, res) => {
    traderManager.startGlobal();
    hub?.broadcast("bot_status", { copyTradingEnabled: true });
    res.json({ ok: true, copyTradingEnabled: true });
  });

  router.post("/copy-trading/stop", (_req, res) => {
    traderManager.stopGlobal();
    hub?.broadcast("bot_status", { copyTradingEnabled: false });
    res.json({ ok: true, copyTradingEnabled: false });
  });

  router.post("/copy-trading/start/:wallet", (req, res) => {
    traderManager.startTrader(req.params.wallet);
    hub?.broadcast("trader.update", { wallet: req.params.wallet, enabled: true });
    res.json({ ok: true, wallet: req.params.wallet, enabled: true });
  });

  router.post("/copy-trading/stop/:wallet", (req, res) => {
    traderManager.stopTrader(req.params.wallet);
    hub?.broadcast("trader.update", { wallet: req.params.wallet, enabled: false });
    res.json({ ok: true, wallet: req.params.wallet, enabled: false });
  });

  router.post("/traders/remove", (req, res) => {
    const body = z.object({ wallet: z.string().min(6) }).parse(req.body);
    traderManager.remove(body.wallet);
    hub?.broadcast("traders", traderManager.list());
    res.json({ ok: true });
  });

  router.post("/copy/start", (_req, res) => {
    traderManager.startGlobal();
    hub?.broadcast("bot_status", { copyTradingEnabled: true });
    res.json({ ok: true, copyTradingEnabled: true });
  });

  router.post("/copy/stop", (_req, res) => {
    traderManager.stopGlobal();
    hub?.broadcast("bot_status", { copyTradingEnabled: false });
    res.json({ ok: true, copyTradingEnabled: false });
  });

  router.post("/copy/start/:wallet", (req, res) => {
    traderManager.startTrader(req.params.wallet);
    hub?.broadcast("traders", traderManager.list());
    res.json({ ok: true, wallet: req.params.wallet, enabled: true });
  });

  router.post("/copy/stop/:wallet", (req, res) => {
    traderManager.stopTrader(req.params.wallet);
    hub?.broadcast("traders", traderManager.list());
    res.json({ ok: true, wallet: req.params.wallet, enabled: false });
  });

  router.post("/copy/simulate", asyncHandler(async (req, res) => {
    const result = await copyExecutor.copyTrade(
      z
        .object({
          wallet: z.string(),
          marketId: z.string(),
          market: z.string(),
          side: z.enum(["YES", "NO"]),
          action: z.enum(["BUY", "SELL"]),
          price: z.number().positive(),
          size: z.number().positive(),
          portfolioValue: z.number().positive().optional(),
          confirmRealTrading: z.boolean().optional()
        })
        .parse(req.body)
    );
    hub?.broadcast("trades_simulated", result.trade);
    hub?.broadcast("positions", enrichPositions(getPositions()));
    res.json(result);
  }));

  router.get("/discovery/suggestions", asyncHandler(async (req, res) => {
    const limit = req.query.limit ? Number(req.query.limit) : 20;
    const suggestions = await discovery.discover(limit);
    hub?.broadcast("discovered_traders", suggestions);
    res.json(suggestions);
  }));

  router.get("/discovery/report/:wallet", (req, res) => {
    res.json(buildTraderReport(req.params.wallet));
  });

  router.post("/backtest/run", (req, res) => {
    const body = z
      .object({
        targetType: z.enum(["strategy", "trader"]),
        targetId: z.string().min(1),
        period: z.enum(["7D", "30D", "90D", "CUSTOM"]).default("30D"),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        initialCapital: z.number().positive().default(1000),
        allocationMode: z.enum(["FIXED", "PROPORTIONAL"]).default("FIXED"),
        allocationValue: z.number().positive().default(5),
        slippageBps: z.number().min(0).default(100)
      })
      .parse(req.body);
    const result = backtestEngine.run(body);
    res.json({ ...result, report: generateBacktestReport(result) });
  });

  router.post("/backtest/preview", (req, res) => {
    const body = z
      .object({
        targetType: z.enum(["strategy", "trader"]),
        targetId: z.string().min(1),
        period: z.enum(["7D", "30D", "90D", "CUSTOM"]).default("30D"),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        initialCapital: z.number().positive().default(1000),
        allocationMode: z.enum(["FIXED", "PROPORTIONAL"]).default("FIXED"),
        allocationValue: z.number().positive().default(5),
        slippageBps: z.number().min(0).default(100)
      })
      .parse(req.body);
    const result = backtestEngine.run(body, { persist: false });
    res.json({ ...result, report: generateBacktestReport(result) });
  });

  router.post("/backtest/copy/:wallet", (req, res) => {
    const result = copyBacktest.runForTrader(req.params.wallet, {
      period: req.body?.period ?? "30D",
      initialCapital: Number(req.body?.initialCapital ?? 1000),
      allocationMode: req.body?.allocationMode ?? "FIXED",
      allocationValue: Number(req.body?.allocationValue ?? 5),
      slippageBps: Number(req.body?.slippageBps ?? 100)
    });
    res.json({ ...result, report: generateBacktestReport(result) });
  });

  router.post("/backtest/copy-trader", (req, res) => {
    const body = z
      .object({
        wallet: z.string().min(6),
        period: z.enum(["7D", "30D", "90D", "CUSTOM"]).default("30D"),
        initialCapital: z.number().positive().default(getSimulationInitialCapital()),
        allocationMode: z.enum(["FIXED", "PROPORTIONAL", "AUTO"]).default("AUTO"),
        allocationValue: z.number().positive().default(5),
        slippageBps: z.number().min(0).default(100)
      })
      .parse(req.body);
    const result = copyBacktest.runForTrader(body.wallet, body);
    res.json({ ...result, report: generateBacktestReport(result) });
  });

  router.post("/emergency-stop", (_req, res) => {
    setSetting("emergencyStop", "true");
    traderManager.stopGlobal();
    hub?.broadcast("risk_alerts", { level: "critical", message: "Emergency stop activated" });
    hub?.broadcast("bot_status", { emergencyStop: true, copyTradingEnabled: false });
    res.json({ ok: true, emergencyStop: true });
  });

  router.get("/settings", (_req, res) => {
    res.json({ runtime: publicRuntimeConfig(), settings: getSettings() });
  });

  router.get("/realtime/status", (_req, res) => {
    res.json({
      api: "CONNECTED",
      ws: "LIVE",
      mode: publicRuntimeConfig().mode,
      source: "POLYMARKET_OR_LOCAL_SIMULATION",
      updatedAt: new Date().toISOString()
    });
  });

  router.get("/debug/db", (_req, res) => {
    res.json(diagnoseDatabaseFile());
  });

  router.post("/debug/reset-simulation-db", asyncHandler(async (_req, res) => {
    if (publicRuntimeConfig().mode === "REAL") {
      res.status(403).json({ ok: false, error: "Reset DB is disabled in REAL mode." });
      return;
    }
    const result = await resetSimulationDatabaseFile();
    res.json({ ...result, mode: publicRuntimeConfig().mode });
  }));

  router.post("/settings", (req, res) => {
    const allowedKeys = new Set([
      "emergencyStop",
      "copyTradingEnabled",
      "simulationInitialCapital",
      "fixedAllocation",
      "proportionalAllocationPct",
      "dailyLossLimit",
      "maxTradeSize",
      "maxTraderExposure",
      "maxMarketExposure",
      "maxSlippageBps",
      "minCopyScore",
      "maxPortfolioPctPerTrade",
      "minCashReservePct",
      "scanIntervalMs",
      "excludedMarkets",
      "requestedMode",
      "notificationsEnabled",
      "logLevel"
    ]);
    for (const [key, value] of Object.entries(req.body ?? {})) {
      if (allowedKeys.has(key)) setSetting(key, typeof value === "string" ? value : JSON.stringify(value));
    }
    hub?.broadcast("bot_status", { settings: getSettings() });
    res.json({ runtime: publicRuntimeConfig(), settings: getSettings() });
  });

  router.get("/strategies", (_req, res) => {
    res.json(strategyManager.getConfigs());
  });

  router.post("/strategies/:strategy", (req, res) => {
    const strategy = req.params.strategy as "threshold" | "meanReversion" | "momentum";
    if (!["threshold", "meanReversion", "momentum"].includes(strategy)) {
      res.status(404).json({ error: "Unknown strategy" });
      return;
    }
    res.json(strategyManager.setStrategyConfig(strategy, req.body));
  });

  router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = error instanceof Error ? error.message : "Unexpected error";
    const status = error instanceof z.ZodError ? 400 : 500;
    res.status(status).json({ error: message });
  });

  return router;
}

function readWalletSet(key: string): Set<string> {
  try {
    const parsed = JSON.parse(getSettings()[key] ?? "[]") as unknown;
    return new Set(Array.isArray(parsed) ? parsed.map((item) => String(item).toLowerCase()) : []);
  } catch {
    return new Set();
  }
}

function safeSettings(): Record<string, string> {
  try {
    return getSettings();
  } catch (error) {
    logger.warn("settings", "Falling back to empty settings after database error", {
      error: error instanceof Error ? error.message : String(error)
    });
    return {};
  }
}

function toggleWalletSet(key: string, wallet: string, enabled: boolean): string[] {
  const set = readWalletSet(key);
  const normalized = wallet.toLowerCase();
  if (enabled) set.add(normalized);
  else set.delete(normalized);
  const wallets = Array.from(set);
  setSetting(key, JSON.stringify(wallets));
  return wallets;
}

async function enrichTrader(trader: FollowedTrader, favoriteWallets: Set<string>, watchlistWallets: Set<string>): Promise<FollowedTrader> {
  const normalizedWallet = trader.wallet.toLowerCase();
  const profile = await profileClient.getProfileByWallet(normalizedWallet);
  const stats = getTraderStats(normalizedWallet);
  return {
    ...trader,
    wallet: normalizedWallet,
    label: trader.label ?? profile.name ?? profile.pseudonym ?? null,
    stats,
    profile,
    profileUrl: profile.profileUrl,
    profileAvailable: profile.available,
    dataSource: profile.available || stats ? "POLYMARKET" : "LOCAL",
    favorite: favoriteWallets.has(normalizedWallet),
    watchlist: watchlistWallets.has(normalizedWallet)
  };
}

async function ensureMarkets(): Promise<Market[]> {
  const stored = getMarkets({ limit: 40 });
  return stored.length ? stored : scanner.scanActiveMarkets({ limit: 40 });
}

function buildDashboard(markets: Market[]): DashboardPayload {
  const positions = enrichPositions(getPositions());
  const activity = getActivity(50);
  const settings = getSettings();
  const initialCapital = getSimulationInitialCapital();
  const realizedPnl = activity.reduce((sum, trade) => sum + trade.pnl, 0);
  const openPnl = positions.reduce((sum, position) => sum + position.openPnl, 0);
  const exposure = positions.reduce((sum, position) => sum + position.value, 0);
  const totalProfit = realizedPnl + openPnl;
  const portfolioValue = initialCapital + totalProfit;
  const buyingPower = Math.max(0, initialCapital + realizedPnl - exposure);
  const closedTrades = activity.filter((trade) => trade.action === "SELL");
  const wins = closedTrades.filter((trade) => trade.pnl > 0);
  return {
    mode: publicRuntimeConfig().mode,
    emergencyStop: settings.emergencyStop === "true",
    safety: {
      realTradingArmed: isRealTradingArmed(),
      copyTradingRealEnabled: publicRuntimeConfig().copyTradingRealEnabled
    },
    summary: {
      initialCapital,
      portfolioValue,
      totalProfit,
      openPnl,
      buyingPower,
      winrate: closedTrades.length ? (wins.length / closedTrades.length) * 100 : 0,
      roi30d: initialCapital > 0 ? (totalProfit / initialCapital) * 100 : 0,
      sharpeRatio: 0,
      maxDrawdown: 0,
      volume24h: activity.slice(0, 20).reduce((sum, trade) => sum + trade.value, 0),
      predictions: activity.length,
      riskScore: Math.min(100, positions.reduce((sum, position) => sum + position.value, 0) / 10)
    },
    positions,
    activity,
    topMarket: markets[0],
    equityCurve: buildEquityCurve(activity, initialCapital)
  };
}

function buildEquityCurve(activity: ReturnType<typeof getActivity>, initialCapital: number): Array<{ time: string; value: number }> {
  let value = initialCapital;
  const points = activity
    .slice()
    .reverse()
    .map((trade) => {
      value += trade.pnl;
      return { time: trade.createdAt, value };
    });
  if (points.length === 0) {
    return Array.from({ length: 18 }, (_, index) => ({
      time: new Date(Date.now() - (17 - index) * 3_600_000).toISOString(),
      value: initialCapital
    }));
  }
  return points;
}

function enrichPositions(positions: Position[]): Position[] {
  return positions.filter((position) => !position.marketId.startsWith("mock_")).map((position) => {
    const market = getMarket(position.marketId);
    const raw = market?.raw ?? {};
    const image = typeof raw.image === "string" ? raw.image : typeof raw.icon === "string" ? raw.icon : undefined;
    const currentPrice = market ? (position.side === "YES" ? market.yesPrice : market.noPrice) : position.currentPrice;
    return {
      ...position,
      currentPrice,
      openPnl: (currentPrice - position.avgPrice) * position.size,
      value: currentPrice * position.size,
      marketSlug: market?.slug,
      marketUrl: market?.slug ? `https://polymarket.com/event/${market.slug}` : undefined,
      marketImage: image,
      category: market?.category,
      endDate: market?.endDate,
      dataSource: position.marketId.startsWith("mock_") ? "MOCK" : market ? "POLYMARKET" : "LOCAL"
    };
  });
}

function asyncHandler(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, next).catch(next);
  };
}
