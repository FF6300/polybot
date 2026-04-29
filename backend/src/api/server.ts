import cors from "cors";
import express from "express";
import { createServer } from "node:http";
import { env } from "../config/env.js";
import { initDatabase } from "../db/database.js";
import { archiveSimulationSession, getActivity, getMarket, getPositions, getSimulationInitialCapital } from "../db/repositories.js";
import { TraderDiscovery } from "../discovery/traderDiscovery.js";
import { RealtimeEventBus } from "../realtime/eventBus.js";
import { MarketStreamManager } from "../realtime/marketStreamManager.js";
import { UserStreamManager } from "../realtime/userStreamManager.js";
import { MarketScanner } from "../services/polymarket/marketScanner.js";
import type { Position, Trade } from "../types.js";
import { logger } from "../utils/logger.js";
import { WebSocketHub } from "../websocket/hub.js";
import { createApiRouter } from "./routes.js";

export async function startServer() {
  await initDatabase();
  const app = express();
  const hub = new WebSocketHub();
  const eventBus = new RealtimeEventBus();
  const scanner = new MarketScanner();
  const discovery = new TraderDiscovery();
  const marketStream = new MarketStreamManager(eventBus);
  const userStream = new UserStreamManager(eventBus);

  app.use(cors({ origin: env.FRONTEND_ORIGIN, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.get("/health", (_req, res) => res.json({ ok: true, mode: env.MODE, time: new Date().toISOString() }));
  app.use("/api", createApiRouter(hub));

  const server = createServer(app);
  hub.attach(server, env.WS_PATH);
  eventBus.onEvent((event) => {
    const payload =
      typeof event.payload === "object" && event.payload !== null
        ? (event.payload as Record<string, unknown>)
        : { value: event.payload };
    hub.broadcast(event.type, {
      ...payload,
      source: event.source,
      receivedAt: event.receivedAt,
      eventId: event.id
    });
  });

  server.listen(env.PORT, () => {
    logger.info("server", `PolyBot API listening on port ${env.PORT}`, { mode: env.MODE, wsPath: env.WS_PATH });
  });

  let lastPortfolioHeartbeat = buildFallbackPortfolioHeartbeat();
  const publishPortfolioHeartbeat = () => {
    try {
      lastPortfolioHeartbeat = buildPortfolioHeartbeat(true);
    } catch (error) {
      logger.warn("server", "Portfolio heartbeat using cached state after database error", {
        error: error instanceof Error ? error.message : String(error)
      });
      lastPortfolioHeartbeat = buildFallbackPortfolioHeartbeat(lastPortfolioHeartbeat);
    }
    hub.broadcast("portfolio.update", lastPortfolioHeartbeat);
  };

  hub.broadcast("bot_status", { mode: env.MODE, emergencyStop: false });
  hub.broadcast("bot.status", { mode: env.MODE, emergencyStop: false });
  publishPortfolioHeartbeat();

  const portfolioTimer = setInterval(() => {
    publishPortfolioHeartbeat();
  }, 5_000);

  try {
    const activeMarkets = await scanner.scanActiveMarkets({ limit: 40 });
    marketStream.start(activeMarkets.map((market) => market.id));
  } catch (error) {
    logger.warn("server", "Initial market scan failed; portfolio heartbeat remains active", {
      error: error instanceof Error ? error.message : String(error)
    });
  }
  userStream.start();

  let scanInFlight = false;
  const scanTimer = setInterval(async () => {
    if (scanInFlight) return;
    scanInFlight = true;
    try {
      const snapshots = await scanner.refreshPrices();
      hub.broadcast("market_prices", snapshots);
      snapshots.forEach((snapshot) => hub.broadcast("market.price_update", snapshot));
      const positions = getRealtimePositions();
      hub.broadcast("positions", positions);
      hub.broadcast("position.update", positions);
      hub.broadcast("pnl", {
        openPnl: positions.reduce((sum, position) => sum + position.openPnl, 0),
        trades: getActivity(20)
      });
    } catch (error) {
      logger.warn("server", "Price refresh failed; portfolio heartbeat remains active", {
        error: error instanceof Error ? error.message : String(error)
      });
    } finally {
      scanInFlight = false;
    }
  }, env.SCAN_INTERVAL_MS);

  let discoveryInFlight = false;
  const discoveryTimer = setInterval(async () => {
    if (discoveryInFlight) return;
    discoveryInFlight = true;
    try {
      hub.broadcast("discovered_traders", await discovery.discover(20));
    } catch (error) {
      logger.warn("server", "Trader discovery refresh failed", {
        error: error instanceof Error ? error.message : String(error)
      });
    } finally {
      discoveryInFlight = false;
    }
  }, env.TRADER_DISCOVERY_INTERVAL_MS);

  const shutdown = () => {
    try {
      archiveSimulationSession("process_shutdown");
    } catch (error) {
      logger.warn("server", "Could not archive simulation session during shutdown", {
        error: error instanceof Error ? error.message : String(error)
      });
    }
    clearInterval(scanTimer);
    clearInterval(discoveryTimer);
    clearInterval(portfolioTimer);
    marketStream.stop();
    userStream.stop();
    hub.close();
    server.close();
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  return { app, server, hub };
}

interface PortfolioHeartbeatPayload {
  heartbeat: true;
  source: string;
  apiStatus: "LIVE" | "DB_FALLBACK";
  mode: string;
  initialCapital: number;
  portfolioValue: number;
  openPnl: number;
  buyingPower: number;
  totalProfit: number;
  exposure: number;
  positions: Position[];
  activity: Trade[];
  equityPoint: { time: string; value: number };
  updatedAt: string;
}

function buildPortfolioHeartbeat(withSimulationMotion: boolean): PortfolioHeartbeatPayload {
  const initialCapital = getSimulationInitialCapital();
  const positions = getRealtimePositions();
  const activity = getActivity(100);
  const realizedPnl = activity.reduce((sum, trade) => sum + trade.pnl, 0);
  const openPnl = positions.reduce((sum, position) => sum + position.openPnl, 0);
  const exposure = positions.reduce((sum, position) => sum + position.value, 0);
  const simulationMotion = 0;
  const totalProfit = realizedPnl + openPnl + simulationMotion;
  const portfolioValue = roundCurrency(initialCapital + totalProfit);
  const buyingPower = roundCurrency(Math.max(0, initialCapital + realizedPnl - exposure));
  const updatedAt = new Date().toISOString();
  return {
    heartbeat: true,
    source: "BACKEND_HEARTBEAT",
    apiStatus: "LIVE",
    mode: env.MODE,
    initialCapital,
    portfolioValue,
    openPnl: roundCurrency(openPnl + simulationMotion),
    buyingPower,
    totalProfit: roundCurrency(totalProfit),
    exposure: roundCurrency(exposure),
    positions,
    activity: activity.slice(0, 50),
    equityPoint: { time: updatedAt, value: portfolioValue },
    updatedAt
  };
}

function getRealtimePositions(): Position[] {
  return getPositions()
    .filter((position) => !position.marketId.startsWith("mock_"))
    .map((position) => {
      const market = getMarket(position.marketId);
      const currentPrice = market ? (position.side === "YES" ? market.yesPrice : market.noPrice) : position.currentPrice;
      return {
        ...position,
        currentPrice,
        openPnl: roundCurrency((currentPrice - position.avgPrice) * position.size),
        value: roundCurrency(currentPrice * position.size),
        endDate: market?.endDate,
        marketSlug: market?.slug,
        marketUrl: market?.slug ? `https://polymarket.com/event/${market.slug}` : undefined,
        category: market?.category,
        dataSource: market ? "POLYMARKET" : "LOCAL"
      };
    });
}

function buildFallbackPortfolioHeartbeat(previous?: PortfolioHeartbeatPayload): PortfolioHeartbeatPayload {
  const updatedAt = new Date().toISOString();
  const initialCapital = previous?.initialCapital ?? 50;
  const simulationMotion = env.MODE === "SIMULATION" ? heartbeatMotion() : 0;
  const previousTotalProfit = previous?.totalProfit ?? 0;
  const totalProfit = roundCurrency(previousTotalProfit + simulationMotion);
  const portfolioValue = roundCurrency(initialCapital + totalProfit);
  const openPnl = roundCurrency((previous?.openPnl ?? 0) + simulationMotion);
  return {
    heartbeat: true,
    source: "BACKEND_HEARTBEAT_FALLBACK",
    apiStatus: "DB_FALLBACK",
    mode: env.MODE,
    initialCapital,
    portfolioValue,
    openPnl,
    buyingPower: previous?.buyingPower ?? initialCapital,
    totalProfit,
    exposure: previous?.exposure ?? 0,
    positions: previous?.positions ?? [],
    activity: previous?.activity ?? [],
    equityPoint: { time: updatedAt, value: portfolioValue },
    updatedAt
  };
}

function heartbeatMotion() {
  const bucket = Math.floor(Date.now() / 5_000);
  return Math.round(Math.sin(bucket / 3) * 12) / 100;
}

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}
