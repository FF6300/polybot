import {
  getFollowedTraders,
  removeFollowedTrader,
  setFollowedTraderEnabled,
  setSetting,
  upsertFollowedTrader
} from "../db/repositories.js";
import type { AllocationMode, FollowedTrader } from "../types.js";

export class CopyTraderManager {
  list(): FollowedTrader[] {
    return getFollowedTraders();
  }

  add(input: {
    wallet: string;
    label?: string;
    allocationMode?: AllocationMode;
    allocationValue?: number;
    score?: number;
    riskScore?: number;
  }): FollowedTrader {
    return upsertFollowedTrader({
      wallet: input.wallet,
      label: input.label,
      allocationMode: input.allocationMode ?? "FIXED",
      allocationValue: input.allocationValue ?? 5,
      score: input.score ?? 0,
      riskScore: input.riskScore ?? 50,
      enabled: true
    });
  }

  remove(wallet: string): void {
    removeFollowedTrader(wallet);
  }

  startGlobal(): void {
    setSetting("copyTradingEnabled", "true");
  }

  stopGlobal(): void {
    setSetting("copyTradingEnabled", "false");
  }

  startTrader(wallet: string): void {
    setFollowedTraderEnabled(wallet, true);
  }

  stopTrader(wallet: string): void {
    setFollowedTraderEnabled(wallet, false);
  }

  updateAllocation(wallet: string, allocationMode: AllocationMode, allocationValue: number): FollowedTrader {
    return upsertFollowedTrader({ wallet, allocationMode, allocationValue });
  }
}
