import dotenv from "dotenv";
import { z } from "zod";
import type { RiskLimits, TradingMode } from "../types.js";

dotenv.config();

const boolFromString = z
  .union([z.boolean(), z.string(), z.undefined()])
  .transform((value) => value === true || value === "true" || value === "1");

const numberFromString = (fallback: number) =>
  z
    .union([z.number(), z.string(), z.undefined()])
    .transform((value) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : fallback;
    });

const envSchema = z.object({
  NODE_ENV: z.string().default("development"),
  PORT: numberFromString(4000),
  FRONTEND_ORIGIN: z.string().default("http://localhost:5173"),
  WS_PATH: z.string().default("/ws"),
  MODE: z.enum(["SIMULATION", "REAL"]).default("SIMULATION"),
  CONFIRM_REAL_TRADING: boolFromString.default(false),
  COPY_TRADING_REAL_ENABLED: boolFromString.default(false),
  POLYMARKET_GAMMA_API: z.string().url().default("https://gamma-api.polymarket.com"),
  POLYMARKET_CLOB_API: z.string().url().default("https://clob.polymarket.com"),
  POLYMARKET_MARKET_WS: z.string().url().default("wss://ws-subscriptions-clob.polymarket.com/ws/market"),
  POLYMARKET_USER_WS: z.string().url().default("wss://ws-subscriptions-clob.polymarket.com/ws/user"),
  POLYMARKET_CHAIN_ID: numberFromString(137),
  PRIVATE_KEY: z.string().optional(),
  WALLET_ADDRESS: z.string().optional(),
  DATABASE_URL: z.string().default("file:./data/polybot.sqlite"),
  SCAN_INTERVAL_MS: numberFromString(5_000),
  TRADER_DISCOVERY_INTERVAL_MS: numberFromString(300_000),
  DAILY_LOSS_LIMIT: numberFromString(50),
  MAX_TRADE_SIZE: numberFromString(25),
  MAX_TRADER_EXPOSURE: numberFromString(100),
  MAX_MARKET_EXPOSURE: numberFromString(75),
  MAX_SLIPPAGE_BPS: numberFromString(150),
  MIN_COPY_SCORE: numberFromString(70)
});

export const env = envSchema.parse(process.env);

export const isSimulationMode = () => env.MODE !== "REAL";

export const currentMode = (): TradingMode => env.MODE;

export const riskLimitsFromEnv = (): RiskLimits => ({
  dailyLossLimit: env.DAILY_LOSS_LIMIT,
  maxTradeSize: env.MAX_TRADE_SIZE,
  maxTraderExposure: env.MAX_TRADER_EXPOSURE,
  maxMarketExposure: env.MAX_MARKET_EXPOSURE,
  maxSlippageBps: env.MAX_SLIPPAGE_BPS,
  minCopyScore: env.MIN_COPY_SCORE
});

export const publicRuntimeConfig = () => ({
  nodeEnv: env.NODE_ENV,
  port: env.PORT,
  frontendOrigin: env.FRONTEND_ORIGIN,
  mode: env.MODE,
  gammaApi: env.POLYMARKET_GAMMA_API,
  clobApi: env.POLYMARKET_CLOB_API,
  marketWs: env.POLYMARKET_MARKET_WS,
  userWs: env.POLYMARKET_USER_WS,
  chainId: env.POLYMARKET_CHAIN_ID,
  walletAddress: env.WALLET_ADDRESS ? maskWallet(env.WALLET_ADDRESS) : "",
  hasPrivateKey: Boolean(env.PRIVATE_KEY),
  scanIntervalMs: env.SCAN_INTERVAL_MS,
  traderDiscoveryIntervalMs: env.TRADER_DISCOVERY_INTERVAL_MS,
  riskLimits: riskLimitsFromEnv(),
  confirmRealTrading: env.CONFIRM_REAL_TRADING,
  copyTradingRealEnabled: env.COPY_TRADING_REAL_ENABLED
});

export function maskWallet(wallet: string): string {
  if (wallet.length <= 12) return wallet;
  return `${wallet.slice(0, 6)}...${wallet.slice(-4)}`;
}
