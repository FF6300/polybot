import { env } from "./config/env.js";
import { initDatabase } from "./db/database.js";
import { MarketScanner } from "./services/polymarket/marketScanner.js";
import { StrategyManager } from "./strategies/strategyManager.js";
import { logger } from "./utils/logger.js";

await initDatabase();

const scanner = new MarketScanner();
const strategyManager = new StrategyManager();

async function tick() {
  const markets = await scanner.scanActiveMarkets({ enableOrderBook: true, limit: 50 });
  const signals = strategyManager.run(markets);
  await strategyManager.executeSignals(signals, 2);
  logger.info("bot", "Strategy tick completed", { markets: markets.length, signals: signals.length, mode: env.MODE });
}

await tick();
setInterval(() => {
  tick().catch((error) => logger.error("bot", "Strategy tick failed", { error: error instanceof Error ? error.message : String(error) }));
}, env.SCAN_INTERVAL_MS);
