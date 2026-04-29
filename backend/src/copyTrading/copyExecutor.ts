import { env } from "../config/env.js";
import {
  getSettings,
  getSimulationInitialCapital,
  insertCopyTrade,
  insertLog
} from "../db/repositories.js";
import type { OrderRequest, Trade } from "../types.js";
import { TradingEngine } from "../trading/tradingEngine.js";
import { CopyRiskManager } from "./copyRiskManager.js";
import { CopyTraderManager } from "./copyTraderManager.js";
import { TraderAnalyzer } from "./traderAnalyzer.js";

export interface SourceTrade {
  wallet: string;
  marketId: string;
  market: string;
  side: "YES" | "NO";
  action: "BUY" | "SELL";
  price: number;
  size: number;
  portfolioValue?: number;
  confirmRealTrading?: boolean;
}

export class CopyExecutor {
  constructor(
    private readonly copyTraderManager = new CopyTraderManager(),
    private readonly analyzer = new TraderAnalyzer(),
    private readonly copyRiskManager = new CopyRiskManager(),
    private readonly tradingEngine = new TradingEngine()
  ) {}

  async copyTrade(source: SourceTrade): Promise<{ trade: Trade; copiedSize: number }> {
    if (getSettings().copyTradingEnabled !== "true") {
      throw new Error("Copy trading is disabled globally.");
    }
    const trader = this.copyTraderManager.list().find((item) => item.wallet.toLowerCase() === source.wallet.toLowerCase());
    if (!trader || !trader.enabled) throw new Error("Trader is not followed or copy is stopped.");
    const stats = await this.analyzer.analyze(source.wallet);
    const allowedTrader = this.copyRiskManager.canCopyTrader(stats);
    if (!allowedTrader.allowed) throw new Error(allowedTrader.reason);
    const sourceNotional = source.price * source.size;
    const portfolioValue = source.portfolioValue ?? getSimulationInitialCapital();
    const allocation = this.copyRiskManager.allocationForTrade(trader, sourceNotional, portfolioValue);
    const copiedSize = allocation / Math.max(source.price, 0.01);
    const order: OrderRequest = {
      marketId: source.marketId,
      market: source.market,
      side: source.side,
      action: source.action,
      price: source.price,
      size: copiedSize,
      copiedFrom: source.wallet,
      traderWallet: source.wallet,
      confirmRealTrading: env.MODE === "REAL" ? source.confirmRealTrading === true : undefined
    };
    const risk = this.copyRiskManager.validateCopyOrder(order);
    if (!risk.allowed) throw new Error(risk.reason);
    const result = await this.tradingEngine.execute(order);
    insertCopyTrade({
      sourceWallet: source.wallet,
      marketId: source.marketId,
      action: source.action,
      status: "SIMULATED",
      simulatedTradeId: result.trade.id,
      allocation
    });
    insertLog("info", "copyExecutor", "Copied trader order in simulation", {
      wallet: source.wallet,
      marketId: source.marketId,
      allocation
    });
    return { trade: result.trade, copiedSize };
  }
}
