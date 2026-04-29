import { getSettings, insertLog, setSetting } from "../db/repositories.js";
import type { Market, StrategySignal } from "../types.js";
import { TradingEngine, orderRequestFromSignal } from "../trading/tradingEngine.js";
import { MeanReversionStrategy, defaultMeanReversionConfig, type MeanReversionConfig } from "./meanReversionStrategy.js";
import { MomentumStrategy, defaultMomentumConfig, type MomentumConfig } from "./momentumStrategy.js";
import { ThresholdStrategy, defaultThresholdConfig, type ThresholdConfig } from "./thresholdStrategy.js";

export interface StrategyConfigs {
  threshold: ThresholdConfig;
  meanReversion: MeanReversionConfig;
  momentum: MomentumConfig;
}

export class StrategyManager {
  private readonly threshold = new ThresholdStrategy();
  private readonly meanReversion = new MeanReversionStrategy();
  private readonly momentum = new MomentumStrategy();

  constructor(private readonly tradingEngine = new TradingEngine()) {}

  getConfigs(): StrategyConfigs {
    const settings = getSettings();
    return {
      threshold: readJson(settings.thresholdStrategyConfig, {
        ...defaultThresholdConfig,
        enabled: settings.thresholdStrategyEnabled !== "false"
      }),
      meanReversion: readJson(settings.meanReversionStrategyConfig, {
        ...defaultMeanReversionConfig,
        enabled: settings.meanReversionStrategyEnabled === "true"
      }),
      momentum: readJson(settings.momentumStrategyConfig, {
        ...defaultMomentumConfig,
        enabled: settings.momentumStrategyEnabled === "true"
      })
    };
  }

  setStrategyConfig<K extends keyof StrategyConfigs>(strategy: K, config: StrategyConfigs[K]): StrategyConfigs {
    setSetting(`${strategy}StrategyConfig`, JSON.stringify(config));
    setSetting(`${strategy}StrategyEnabled`, String(config.enabled));
    insertLog("info", "strategyManager", `Updated ${strategy} strategy config`, { config });
    return this.getConfigs();
  }

  run(markets: Market[]): StrategySignal[] {
    const configs = this.getConfigs();
    const signals = [
      ...this.threshold.generate(markets, configs.threshold),
      ...this.meanReversion.generate(markets, configs.meanReversion),
      ...this.momentum.generate(markets, configs.momentum)
    ];
    for (const signal of signals) {
      insertLog("info", "strategySignal", signal.reason, { ...signal });
    }
    return signals;
  }

  async executeSignals(signals: StrategySignal[], maxSignals = 3) {
    const executed = [];
    for (const signal of signals.slice(0, maxSignals)) {
      executed.push(await this.tradingEngine.execute(orderRequestFromSignal(signal)));
    }
    return executed;
  }

  async backtestStrategy(strategy: keyof StrategyConfigs, markets: Market[]) {
    const signals = this.run(markets).filter((signal) => signal.strategy === strategy);
    return {
      strategy,
      signals,
      estimatedTrades: signals.length,
      estimatedNotional: signals.reduce((sum, signal) => sum + signal.price * signal.size, 0)
    };
  }
}

function readJson<T>(value: string | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(value) as Partial<T>) };
  } catch {
    return fallback;
  }
}
