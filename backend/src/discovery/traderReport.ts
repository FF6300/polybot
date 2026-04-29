import { getTraderStats } from "../db/repositories.js";
import type { TraderStats } from "../types.js";
import { recommendationLabel } from "./traderRanking.js";

export interface TraderReport {
  wallet: string;
  summary: TraderStats;
  strengths: string[];
  weaknesses: string[];
  risks: string[];
  finalRecommendation: string;
  charts: {
    pnl: Array<{ time: string; value: number }>;
    drawdown: Array<{ time: string; value: number }>;
    distribution: Array<{ bucket: string; value: number }>;
    categoryAllocation: Array<{ category: string; value: number }>;
    marketPerformance: Array<{ market: string; roi: number }>;
  };
}

export function buildTraderReport(wallet: string): TraderReport {
  const summary = getTraderStats(wallet) ?? unavailableStats(wallet);
  return {
    wallet,
    summary,
    strengths: strengths(summary),
    weaknesses: weaknesses(summary),
    risks: risks(summary),
    finalRecommendation: summary.trades ? `${recommendationLabel(summary.recommendation)} avec allocation initiale prudente.` : "Donn\u00e9es insuffisantes pour une analyse fiable",
    charts: { pnl: [], drawdown: [], distribution: [], categoryAllocation: [], marketPerformance: [] }
  };
}

function unavailableStats(wallet: string): TraderStats {
  return {
    wallet,
    estimatedPnl: 0,
    totalRoi: 0,
    roi7d: 0,
    roi30d: 0,
    roi90d: 0,
    winrate: 0,
    maxDrawdown: 0,
    totalVolume: 0,
    trades: 0,
    tradingFrequency: 0,
    avgPositionSize: 0,
    medianPositionSize: 0,
    marketDiversification: 0,
    maxMarketExposure: 0,
    avgHoldDurationHours: 0,
    profitFactor: 0,
    consistency: 0,
    volatility: 0,
    riskScore: 100,
    performanceScore: 0,
    consistencyScore: 0,
    globalScore: 0,
    recommendation: "eviter",
    updatedAt: new Date().toISOString()
  };
}

function strengths(stats: TraderStats): string[] {
  const items = [];
  if (stats.globalScore >= 70) items.push("Score global solide et eligible au copy trading en simulation.");
  if (stats.winrate >= 58) items.push("Winrate au-dessus de la moyenne.");
  if (stats.profitFactor >= 1.5) items.push("Profit factor favorable.");
  if (stats.marketDiversification >= 8) items.push("Bonne diversification des marches.");
  return items.length ? items : ["Aucun avantage durable evident pour le moment."];
}

function weaknesses(stats: TraderStats): string[] {
  const items = [];
  if (stats.maxDrawdown > 22) items.push("Drawdown eleve.");
  if (stats.totalVolume < 2_500) items.push("Volume historique trop faible.");
  if (stats.trades < 30) items.push("Historique de trades court.");
  if (stats.volatility > 1.25) items.push("Resultats irreguliers.");
  return items.length ? items : ["Faiblesses limitees dans les donnees disponibles."];
}

function risks(stats: TraderStats): string[] {
  const items = [];
  if (stats.maxMarketExposure > 45) items.push("Concentration excessive sur certains marches.");
  if (stats.roi7d < 0) items.push("Pertes recentes detectees.");
  if (stats.riskScore > 65) items.push("Score risque eleve.");
  return items.length ? items : ["Risque contenu sous les seuils actuels."];
}
