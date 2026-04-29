import { getTraderStats, upsertDiscoveredTrader, upsertTraderStats } from "../db/repositories.js";
import type { DiscoveredTrader } from "../types.js";
import { PolymarketDataClient } from "../services/polymarket/dataClient.js";
import { rawMetricsFromActivity, scoreTrader } from "./traderScorer.js";
import { rankTraders, recommendationLabel, riskLevel } from "./traderRanking.js";

export class TraderDiscovery {
  constructor(private readonly dataClient = new PolymarketDataClient()) {}

  async discover(limit = 20): Promise<DiscoveredTrader[]> {
    const result = await this.dataClient.getActivity({ limit: 1_000 });
    if (!result.activity.length) return [];
    const grouped = result.activity.reduce<Record<string, typeof result.activity>>((acc, item) => {
      acc[item.wallet] = [...(acc[item.wallet] ?? []), item];
      return acc;
    }, {});
    const generated = Object.entries(grouped).map(([wallet, activity]) => {
      const sampledStats = scoreTrader(rawMetricsFromActivity(wallet, activity));
      const existingStats = getTraderStats(wallet);
      const stats = existingStats && existingStats.trades > sampledStats.trades ? existingStats : sampledStats;
      const trader: DiscoveredTrader = {
        wallet,
        score: stats.globalScore,
        riskLevel: riskLevel(stats.riskScore),
        recommendation: stats.recommendation,
        reason: buildReason(stats.globalScore, stats.recommendation, stats.riskScore, stats.roi30d),
        stats,
        discoveredAt: new Date().toISOString()
      };
      return trader;
    });
    const ranked = rankTraders(generated).slice(0, limit);
    for (const trader of ranked) {
      try {
        const existingStats = getTraderStats(trader.wallet);
        if (!existingStats || trader.stats.trades >= existingStats.trades) {
          upsertTraderStats(trader.stats);
        }
        upsertDiscoveredTrader(trader);
      } catch {
        // Discovery should keep serving live analysis even if the local sql.js file is temporarily busy.
      }
    }
    return ranked;
  }
}

function buildReason(score: number, recommendation: DiscoveredTrader["recommendation"], riskScore: number, roi30d: number): string {
  const action = recommendationLabel(recommendation);
  return `${action}: score ${score.toFixed(0)}/100, ROI 30D ${roi30d.toFixed(1)}%, risque ${riskScore.toFixed(0)}/100.`;
}
