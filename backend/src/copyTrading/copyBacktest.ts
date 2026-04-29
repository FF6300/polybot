import { BacktestEngine, type BacktestRequest } from "../backtest/backtestEngine.js";
import type { BacktestResult } from "../types.js";

export class CopyBacktest {
  constructor(private readonly backtestEngine = new BacktestEngine()) {}

  runForTrader(wallet: string, request: Omit<BacktestRequest, "targetType" | "targetId">): BacktestResult {
    return this.backtestEngine.run({
      ...request,
      targetType: "trader",
      targetId: wallet
    });
  }
}
