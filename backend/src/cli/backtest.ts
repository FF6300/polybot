import { BacktestEngine } from "../backtest/backtestEngine.js";
import { generateBacktestReport } from "../backtest/reportGenerator.js";
import { initDatabase } from "../db/database.js";

await initDatabase();

const [, , targetType = "strategy", targetId = "threshold", period = "30D"] = process.argv;
const engine = new BacktestEngine();
const result = engine.run({
  targetType: targetType === "trader" ? "trader" : "strategy",
  targetId,
  period: period === "7D" || period === "30D" || period === "90D" || period === "CUSTOM" ? period : "30D",
  initialCapital: 1000,
  allocationMode: "FIXED",
  allocationValue: 5,
  slippageBps: 100
});

console.log(generateBacktestReport(result));
