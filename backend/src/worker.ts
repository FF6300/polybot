import { env } from "./config/env.js";
import { initDatabase } from "./db/database.js";
import { TraderDiscovery } from "./discovery/traderDiscovery.js";
import { MarketScanner } from "./services/polymarket/marketScanner.js";
import { logger } from "./utils/logger.js";

await initDatabase();

const scanner = new MarketScanner();
const discovery = new TraderDiscovery();

async function tick() {
  const markets = await scanner.scanActiveMarkets({ limit: 80 });
  const traders = await discovery.discover(20);
  logger.info("worker", "Worker tick completed", { markets: markets.length, traders: traders.length, mode: env.MODE });
}

await tick();
setInterval(() => {
  tick().catch((error) => logger.error("worker", "Worker tick failed", { error: error instanceof Error ? error.message : String(error) }));
}, env.TRADER_DISCOVERY_INTERVAL_MS);
