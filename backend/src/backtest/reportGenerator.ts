import type { BacktestResult } from "../types.js";

export function generateBacktestReport(result: BacktestResult): string {
  const metrics = result.metrics;
  const verdict =
    metrics.roi > 15 && metrics.maxDrawdown < 20
      ? "Robuste en simulation"
      : metrics.roi > 0
        ? "Prometteur mais a verifier"
        : "A eviter pour le moment";
  return [
    `Backtest ${result.targetType} ${result.targetId}`,
    `Periode: ${result.period}`,
    `Verdict: ${verdict}`,
    `PnL: ${metrics.pnl.toFixed(2)} USD`,
    `ROI: ${metrics.roi.toFixed(2)}%`,
    `Winrate: ${metrics.winrate.toFixed(1)}%`,
    `Max drawdown: ${metrics.maxDrawdown.toFixed(1)}%`,
    `Profit factor: ${metrics.profitFactor.toFixed(2)}`,
    `Trades: ${metrics.trades}`
  ].join("\n");
}
