import { getTraderStats, upsertTraderStats } from "../db/repositories.js";
import type { TraderStats } from "../types.js";
import { rawMetricsFromActivity, scoreTrader } from "../discovery/traderScorer.js";
import { PolymarketDataClient } from "../services/polymarket/dataClient.js";

export class TraderAnalyzer {
  constructor(private readonly dataClient = new PolymarketDataClient()) {}

  async analyze(wallet: string, options: { allowCached?: boolean } = { allowCached: true }): Promise<TraderStats> {
    const existing = getTraderStats(wallet);
    const result = await this.dataClient.getActivity({ wallet, limit: 500 });
    if (!result.activity.length) {
      if (existing && options.allowCached !== false) return existing;
      throw new Error(
        result.reason === "Donn\u00e9e indisponible"
          ? "Donn\u00e9es insuffisantes pour une analyse fiable"
          : "Trader introuvable sur Polymarket"
      );
    }
    const stats = scoreTrader(rawMetricsFromActivity(wallet, result.activity));
    upsertTraderStats(stats);
    return stats;
  }
}
