import type { DiscoveredTrader } from "../types.js";

export function rankTraders(traders: DiscoveredTrader[]): DiscoveredTrader[] {
  return [...traders].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.stats.riskScore - b.stats.riskScore;
  });
}

export function riskLevel(score: number): DiscoveredTrader["riskLevel"] {
  if (score < 35) return "LOW";
  if (score < 68) return "MEDIUM";
  return "HIGH";
}

export function recommendationLabel(recommendation: DiscoveredTrader["recommendation"]): string {
  return {
    excellent: "copier",
    interessant: "copier en simulation",
    a_surveiller: "surveiller",
    eviter: "eviter"
  }[recommendation];
}
