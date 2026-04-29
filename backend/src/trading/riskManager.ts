import { env, riskLimitsFromEnv } from "../config/env.js";
import { canPlaceRealOrder } from "../config/safety.js";
import {
  dailyRealizedPnl,
  getPositions,
  getSettings,
  insertRiskEvent
} from "../db/repositories.js";
import type { OrderRequest, RiskLimits } from "../types.js";

export interface RiskCheck {
  allowed: boolean;
  reason?: string;
  limits: RiskLimits;
}

export class RiskManager {
  getLimits(): RiskLimits {
    const settings = getSettings();
    return {
      dailyLossLimit: Number(settings.dailyLossLimit ?? env.DAILY_LOSS_LIMIT) || riskLimitsFromEnv().dailyLossLimit,
      maxTradeSize: Number(settings.maxTradeSize ?? env.MAX_TRADE_SIZE) || riskLimitsFromEnv().maxTradeSize,
      maxTraderExposure: Number(settings.maxTraderExposure ?? env.MAX_TRADER_EXPOSURE) || riskLimitsFromEnv().maxTraderExposure,
      maxMarketExposure: Number(settings.maxMarketExposure ?? env.MAX_MARKET_EXPOSURE) || riskLimitsFromEnv().maxMarketExposure,
      maxSlippageBps: Number(settings.maxSlippageBps ?? env.MAX_SLIPPAGE_BPS) || riskLimitsFromEnv().maxSlippageBps,
      minCopyScore: Number(settings.minCopyScore ?? env.MIN_COPY_SCORE) || riskLimitsFromEnv().minCopyScore
    };
  }

  isEmergencyStopped(): boolean {
    return getSettings().emergencyStop === "true";
  }

  validateOrder(request: OrderRequest): RiskCheck {
    const limits = this.getLimits();
    const notional = request.price * request.size;
    if (this.isEmergencyStopped()) {
      return this.block("Emergency stop is active", limits, request);
    }
    if (notional > limits.maxTradeSize) {
      return this.block(`Trade notional ${notional.toFixed(2)} exceeds max trade size ${limits.maxTradeSize}`, limits, request);
    }
    if (dailyRealizedPnl() <= -Math.abs(limits.dailyLossLimit)) {
      return this.block(`Daily loss limit ${limits.dailyLossLimit} reached`, limits, request);
    }
    const positions = getPositions().filter((position) => !position.marketId.startsWith("mock_"));
    const marketExposure = positions
      .filter((position) => position.marketId === request.marketId)
      .reduce((sum, position) => sum + position.value, 0);
    if (marketExposure + notional > limits.maxMarketExposure) {
      return this.block(`Market exposure exceeds ${limits.maxMarketExposure}`, limits, request);
    }
    if (request.copiedFrom) {
      const traderExposure = positions
        .filter((position) => position.copiedFrom === request.copiedFrom)
        .reduce((sum, position) => sum + position.value, 0);
      if (traderExposure + notional > limits.maxTraderExposure) {
        return this.block(`Copied trader exposure exceeds ${limits.maxTraderExposure}`, limits, request);
      }
    }
    if (env.MODE === "REAL" && !canPlaceRealOrder(request)) {
      return this.block("Real trading safety flags or per-order confirmation are missing", limits, request);
    }
    return { allowed: true, limits };
  }

  private block(reason: string, limits: RiskLimits, request: OrderRequest): RiskCheck {
    insertRiskEvent("warning", reason, {
      marketId: request.marketId,
      action: request.action,
      side: request.side,
      price: request.price,
      size: request.size
    });
    return { allowed: false, reason, limits };
  }
}
