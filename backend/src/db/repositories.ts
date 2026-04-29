import type {
  BacktestResult,
  DiscoveredTrader,
  FollowedTrader,
  Market,
  Position,
  PriceSnapshot,
  SimulationSession,
  Trade,
  TraderStats
} from "../types.js";
import { createId } from "../utils/id.js";
import { getDb } from "./database.js";

const bool = (value: unknown) => value === 1 || value === true;
const json = <T>(value: string | null | undefined, fallback: T): T => {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

export function upsertMarket(market: Market): void {
  getDb()
    .prepare(
      `INSERT INTO markets (
        id, question, slug, category, active, enable_order_book, yes_price, no_price, volume, end_date, raw_json, updated_at
      ) VALUES (
        @id, @question, @slug, @category, @active, @enableOrderBook, @yesPrice, @noPrice, @volume, @endDate, @rawJson, @updatedAt
      )
      ON CONFLICT(id) DO UPDATE SET
        question=excluded.question,
        slug=excluded.slug,
        category=excluded.category,
        active=excluded.active,
        enable_order_book=excluded.enable_order_book,
        yes_price=excluded.yes_price,
        no_price=excluded.no_price,
        volume=excluded.volume,
        end_date=excluded.end_date,
        raw_json=excluded.raw_json,
        updated_at=excluded.updated_at`
    )
    .run({
      ...market,
      active: market.active ? 1 : 0,
      enableOrderBook: market.enableOrderBook ? 1 : 0,
      rawJson: JSON.stringify(market.raw ?? {}),
      endDate: market.endDate ?? null
    });
}

export function insertPriceSnapshot(snapshot: PriceSnapshot): void {
  getDb()
    .prepare(
      `INSERT INTO price_snapshots (id, market_id, yes_price, no_price, volume, captured_at)
       VALUES (@id, @marketId, @yesPrice, @noPrice, @volume, @capturedAt)`
    )
    .run(snapshot);
}

export function getMarkets(filters: { category?: string; enableOrderBook?: boolean; limit?: number } = {}): Market[] {
  const clauses = ["active = 1"];
  const params: Record<string, unknown> = {};
  if (filters.category) {
    clauses.push("category = @category");
    params.category = filters.category;
  }
  if (filters.enableOrderBook !== undefined) {
    clauses.push("enable_order_book = @enableOrderBook");
    params.enableOrderBook = filters.enableOrderBook ? 1 : 0;
  }
  params.limit = filters.limit ?? 100;
  const rows = getDb()
    .prepare(`SELECT * FROM markets WHERE ${clauses.join(" AND ")} ORDER BY volume DESC LIMIT @limit`)
    .all(params) as Array<Record<string, unknown>>;
  return rows.map(rowToMarket);
}

export function getMarket(marketId: string): Market | undefined {
  const row = getDb().prepare("SELECT * FROM markets WHERE id = ?").get(marketId) as Record<string, unknown> | undefined;
  return row ? rowToMarket(row) : undefined;
}

export function getPriceSnapshots(marketId: string, limit = 200): PriceSnapshot[] {
  const rows = getDb()
    .prepare("SELECT * FROM price_snapshots WHERE market_id = ? ORDER BY captured_at DESC LIMIT ?")
    .all(marketId, limit) as Array<Record<string, unknown>>;
  return rows.reverse().map((row) => ({
    id: String(row.id),
    marketId: String(row.market_id),
    yesPrice: Number(row.yes_price),
    noPrice: Number(row.no_price),
    volume: Number(row.volume),
    capturedAt: String(row.captured_at)
  }));
}

export function getPositions(status = "OPEN"): Position[] {
  const rows = getDb()
    .prepare("SELECT * FROM positions WHERE status = ? AND market_id NOT LIKE 'mock_%' ORDER BY updated_at DESC")
    .all(status) as Array<Record<string, unknown>>;
  return rows.map(rowToPosition);
}

export function getPositionByMarketSide(marketId: string, side: string): Position | undefined {
  const row = getDb()
    .prepare("SELECT * FROM positions WHERE market_id = ? AND side = ? AND status = 'OPEN'")
    .get(marketId, side) as Record<string, unknown> | undefined;
  return row ? rowToPosition(row) : undefined;
}

export function upsertPosition(position: Position): void {
  getDb()
    .prepare(
      `INSERT INTO positions (
        id, market_id, market, side, avg_price, current_price, size, realized_pnl, copied_from, opened_at, updated_at, status
      ) VALUES (
        @id, @marketId, @market, @side, @avgPrice, @currentPrice, @size, @realizedPnl, @copiedFrom, @openedAt, @updatedAt, @status
      )
      ON CONFLICT(id) DO UPDATE SET
        avg_price=excluded.avg_price,
        current_price=excluded.current_price,
        size=excluded.size,
        realized_pnl=excluded.realized_pnl,
        copied_from=excluded.copied_from,
        updated_at=excluded.updated_at,
        status=excluded.status`
    )
    .run(position);
}

export function insertTrade(trade: Trade): void {
  getDb()
    .prepare(
      `INSERT INTO trades (
        id, mode, market_id, market, side, action, price, size, value, pnl, trader_wallet, raw_json, created_at
      ) VALUES (
        @id, @mode, @marketId, @market, @side, @action, @price, @size, @value, @pnl, @traderWallet, @rawJson, @createdAt
      )`
    )
    .run({ ...trade, traderWallet: trade.traderWallet ?? null, rawJson: JSON.stringify(trade.raw ?? {}) });
}

export function insertSimulatedTrade(trade: Trade): void {
  getDb()
    .prepare(
      `INSERT INTO simulated_trades (id, trade_id, market_id, side, action, price, size, value, pnl, created_at)
       VALUES (@id, @tradeId, @marketId, @side, @action, @price, @size, @value, @pnl, @createdAt)`
    )
    .run({
      id: createId("sim"),
      tradeId: trade.id,
      marketId: trade.marketId,
      side: trade.side,
      action: trade.action,
      price: trade.price,
      size: trade.size,
      value: trade.value,
      pnl: trade.pnl,
      createdAt: trade.createdAt
    });
}

export function getActivity(limit = 50): Trade[] {
  const rows = getDb()
    .prepare("SELECT * FROM trades WHERE market_id NOT LIKE 'mock_%' ORDER BY created_at DESC LIMIT ?")
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map(rowToTrade);
}

export function dailyRealizedPnl(): number {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const row = getDb()
    .prepare("SELECT COALESCE(SUM(pnl), 0) AS pnl FROM trades WHERE created_at >= ?")
    .get(since.toISOString()) as { pnl: number };
  return Number(row.pnl ?? 0);
}

export function getFollowedTraders(): FollowedTrader[] {
  const rows = getDb().prepare("SELECT * FROM followed_traders ORDER BY score DESC, created_at DESC").all() as Array<
    Record<string, unknown>
  >;
  return rows.map(rowToFollowedTrader);
}

export function upsertFollowedTrader(input: Partial<FollowedTrader> & { wallet: string }): FollowedTrader {
  const now = new Date().toISOString();
  const existing = getDb().prepare("SELECT * FROM followed_traders WHERE wallet = ?").get(input.wallet) as
    | Record<string, unknown>
    | undefined;
  const trader: FollowedTrader = {
    wallet: input.wallet,
    label: input.label ?? (existing?.label as string | null | undefined) ?? null,
    enabled: input.enabled ?? (existing ? bool(existing.enabled) : true),
    allocationMode: input.allocationMode ?? ((existing?.allocation_mode as FollowedTrader["allocationMode"]) || "FIXED"),
    allocationValue: input.allocationValue ?? Number(existing?.allocation_value ?? 5),
    score: input.score ?? Number(existing?.score ?? 0),
    riskScore: input.riskScore ?? Number(existing?.risk_score ?? 50),
    createdAt: existing ? String(existing.created_at) : now,
    updatedAt: now
  };
  getDb()
    .prepare(
      `INSERT INTO followed_traders (
        wallet, label, enabled, allocation_mode, allocation_value, score, risk_score, created_at, updated_at
      ) VALUES (
        @wallet, @label, @enabled, @allocationMode, @allocationValue, @score, @riskScore, @createdAt, @updatedAt
      )
      ON CONFLICT(wallet) DO UPDATE SET
        label=excluded.label,
        enabled=excluded.enabled,
        allocation_mode=excluded.allocation_mode,
        allocation_value=excluded.allocation_value,
        score=excluded.score,
        risk_score=excluded.risk_score,
        updated_at=excluded.updated_at`
    )
    .run({ ...trader, enabled: trader.enabled ? 1 : 0 });
  return trader;
}

export function removeFollowedTrader(wallet: string): void {
  getDb().prepare("DELETE FROM followed_traders WHERE wallet = ?").run(wallet);
}

export function setFollowedTraderEnabled(wallet: string, enabled: boolean): void {
  getDb()
    .prepare("UPDATE followed_traders SET enabled = ?, updated_at = ? WHERE wallet = ?")
    .run(enabled ? 1 : 0, new Date().toISOString(), wallet);
}

export function getTraderStats(wallet: string): TraderStats | undefined {
  const row = getDb().prepare("SELECT * FROM trader_stats WHERE wallet = ?").get(wallet) as Record<string, unknown> | undefined;
  return row ? rowToTraderStats(row) : undefined;
}

export function upsertTraderStats(stats: TraderStats): void {
  getDb()
    .prepare(
      `INSERT INTO trader_stats (
        wallet, estimated_pnl, total_roi, roi_7d, roi_30d, roi_90d, winrate, max_drawdown, total_volume, trades,
        trading_frequency, avg_position_size, median_position_size, market_diversification, max_market_exposure,
        avg_hold_duration_hours, profit_factor, consistency, volatility, risk_score, performance_score,
        consistency_score, global_score, recommendation, stats_json, updated_at
      ) VALUES (
        @wallet, @estimatedPnl, @totalRoi, @roi7d, @roi30d, @roi90d, @winrate, @maxDrawdown, @totalVolume, @trades,
        @tradingFrequency, @avgPositionSize, @medianPositionSize, @marketDiversification, @maxMarketExposure,
        @avgHoldDurationHours, @profitFactor, @consistency, @volatility, @riskScore, @performanceScore,
        @consistencyScore, @globalScore, @recommendation, @statsJson, @updatedAt
      )
      ON CONFLICT(wallet) DO UPDATE SET
        estimated_pnl=excluded.estimated_pnl,
        total_roi=excluded.total_roi,
        roi_7d=excluded.roi_7d,
        roi_30d=excluded.roi_30d,
        roi_90d=excluded.roi_90d,
        winrate=excluded.winrate,
        max_drawdown=excluded.max_drawdown,
        total_volume=excluded.total_volume,
        trades=excluded.trades,
        trading_frequency=excluded.trading_frequency,
        avg_position_size=excluded.avg_position_size,
        median_position_size=excluded.median_position_size,
        market_diversification=excluded.market_diversification,
        max_market_exposure=excluded.max_market_exposure,
        avg_hold_duration_hours=excluded.avg_hold_duration_hours,
        profit_factor=excluded.profit_factor,
        consistency=excluded.consistency,
        volatility=excluded.volatility,
        risk_score=excluded.risk_score,
        performance_score=excluded.performance_score,
        consistency_score=excluded.consistency_score,
        global_score=excluded.global_score,
        recommendation=excluded.recommendation,
        stats_json=excluded.stats_json,
        updated_at=excluded.updated_at`
    )
    .run({ ...stats, statsJson: JSON.stringify(stats) });
}

export function upsertDiscoveredTrader(trader: DiscoveredTrader): void {
  getDb()
    .prepare(
      `INSERT INTO discovered_traders (wallet, score, risk_level, recommendation, reason, stats_json, discovered_at)
       VALUES (@wallet, @score, @riskLevel, @recommendation, @reason, @statsJson, @discoveredAt)
       ON CONFLICT(wallet) DO UPDATE SET
        score=excluded.score,
        risk_level=excluded.risk_level,
        recommendation=excluded.recommendation,
        reason=excluded.reason,
        stats_json=excluded.stats_json,
        discovered_at=excluded.discovered_at`
    )
    .run({ ...trader, statsJson: JSON.stringify(trader.stats) });
}

export function getDiscoveredTraders(limit = 25): DiscoveredTrader[] {
  const rows = getDb()
    .prepare("SELECT * FROM discovered_traders ORDER BY score DESC LIMIT ?")
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    wallet: String(row.wallet),
    score: Number(row.score),
    riskLevel: row.risk_level as DiscoveredTrader["riskLevel"],
    recommendation: row.recommendation as DiscoveredTrader["recommendation"],
    reason: String(row.reason),
    stats: json<TraderStats>(String(row.stats_json), fallbackTraderStats(String(row.wallet))),
    discoveredAt: String(row.discovered_at)
  }));
}

export function insertCopyTrade(input: {
  sourceWallet: string;
  marketId: string;
  action: string;
  status: string;
  simulatedTradeId?: string;
  allocation: number;
}): void {
  getDb()
    .prepare(
      `INSERT INTO copy_trades (id, source_wallet, market_id, action, status, simulated_trade_id, allocation, created_at)
       VALUES (@id, @sourceWallet, @marketId, @action, @status, @simulatedTradeId, @allocation, @createdAt)`
    )
    .run({ id: createId("copy"), createdAt: new Date().toISOString(), simulatedTradeId: input.simulatedTradeId ?? null, ...input });
}

export function insertBacktestResult(result: BacktestResult): void {
  getDb()
    .prepare(
      `INSERT INTO backtest_results (
        id, target_type, target_id, period, initial_capital, metrics_json, equity_curve_json, trades_json, created_at
      ) VALUES (
        @id, @targetType, @targetId, @period, @initialCapital, @metricsJson, @equityCurveJson, @tradesJson, @createdAt
      )`
    )
    .run({
      id: result.id,
      targetType: result.targetType,
      targetId: result.targetId,
      period: result.period,
      initialCapital: result.initialCapital,
      metricsJson: JSON.stringify(result.metrics),
      equityCurveJson: JSON.stringify(result.equityCurve),
      tradesJson: JSON.stringify(result.trades),
      createdAt: result.createdAt
    });
}

export function getSettings(): Record<string, string> {
  const rows = getDb().prepare("SELECT key, value FROM bot_settings").all() as Array<{ key: string; value: string }>;
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare("INSERT INTO bot_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at")
    .run(key, value, new Date().toISOString());
}

export function getSimulationInitialCapital(fallback = 50): number {
  const settings = getSettings();
  const parsed = Number(settings.simulationInitialCapital ?? fallback);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function resetSimulationState(): void {
  getDb().exec(`
    DELETE FROM positions;
    DELETE FROM trades;
    DELETE FROM simulated_trades;
    DELETE FROM copy_trades;
    DELETE FROM risk_events;
  `);
}

export function archiveSimulationSession(reason: string): SimulationSession {
  const initialCapital = getSimulationInitialCapital();
  const positions = getPositions();
  const activity = getActivity(500);
  const realizedPnl = activity.reduce((sum, trade) => sum + trade.pnl, 0);
  const openPnl = positions.reduce((sum, position) => sum + position.openPnl, 0);
  const exposure = positions.reduce((sum, position) => sum + position.value, 0);
  const totalProfit = realizedPnl + openPnl;
  const portfolioValue = initialCapital + totalProfit;
  const buyingPower = Math.max(0, initialCapital + realizedPnl - exposure);
  const session: SimulationSession = {
    id: createId("sim_session"),
    initialCapital,
    portfolioValue,
    totalProfit,
    openPnl,
    buyingPower,
    exposure,
    tradesCount: activity.length,
    positionsCount: positions.length,
    reason,
    snapshot: {
      positions,
      trades: activity,
      realizedPnl,
      closedAt: new Date().toISOString()
    },
    closedAt: new Date().toISOString()
  };
  getDb()
    .prepare(
      `INSERT INTO simulation_sessions (
        id, initial_capital, portfolio_value, total_profit, open_pnl, buying_power, exposure,
        trades_count, positions_count, reason, snapshot_json, closed_at
      ) VALUES (
        @id, @initialCapital, @portfolioValue, @totalProfit, @openPnl, @buyingPower, @exposure,
        @tradesCount, @positionsCount, @reason, @snapshotJson, @closedAt
      )`
    )
    .run({ ...session, snapshotJson: JSON.stringify(session.snapshot) });
  return session;
}

export function getSimulationSessions(limit = 20): SimulationSession[] {
  const rows = getDb()
    .prepare("SELECT * FROM simulation_sessions ORDER BY closed_at DESC LIMIT ?")
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: String(row.id),
    initialCapital: Number(row.initial_capital),
    portfolioValue: Number(row.portfolio_value),
    totalProfit: Number(row.total_profit),
    openPnl: Number(row.open_pnl),
    buyingPower: Number(row.buying_power),
    exposure: Number(row.exposure),
    tradesCount: Number(row.trades_count),
    positionsCount: Number(row.positions_count),
    reason: String(row.reason),
    snapshot: json<Record<string, unknown>>(row.snapshot_json as string | undefined, {}),
    closedAt: String(row.closed_at)
  }));
}

export function insertRiskEvent(level: string, message: string, metadata: Record<string, unknown> = {}): void {
  getDb()
    .prepare("INSERT INTO risk_events (id, level, message, metadata_json, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(createId("risk"), level, message, JSON.stringify(metadata), new Date().toISOString());
}

export function insertLog(level: string, scope: string, message: string, metadata: Record<string, unknown> = {}): void {
  getDb()
    .prepare("INSERT INTO logs (id, level, scope, message, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(createId("log"), level, scope, message, JSON.stringify(metadata), new Date().toISOString());
}

export function getLogs(limit = 100): Array<{ id: string; level: string; scope: string; message: string; createdAt: string }> {
  const rows = getDb()
    .prepare("SELECT id, level, scope, message, created_at FROM logs ORDER BY created_at DESC LIMIT ?")
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: String(row.id),
    level: String(row.level),
    scope: String(row.scope),
    message: String(row.message),
    createdAt: String(row.created_at)
  }));
}

function rowToMarket(row: Record<string, unknown>): Market {
  return {
    id: String(row.id),
    question: String(row.question),
    slug: row.slug ? String(row.slug) : undefined,
    category: String(row.category),
    active: bool(row.active),
    enableOrderBook: bool(row.enable_order_book),
    yesPrice: Number(row.yes_price),
    noPrice: Number(row.no_price),
    volume: Number(row.volume),
    endDate: row.end_date ? String(row.end_date) : undefined,
    raw: json<Record<string, unknown>>(row.raw_json as string | undefined, {}),
    updatedAt: String(row.updated_at)
  };
}

function rowToPosition(row: Record<string, unknown>): Position {
  const currentPrice = Number(row.current_price);
  const avgPrice = Number(row.avg_price);
  const size = Number(row.size);
  const realizedPnl = Number(row.realized_pnl);
  return {
    id: String(row.id),
    marketId: String(row.market_id),
    market: String(row.market),
    side: row.side as Position["side"],
    avgPrice,
    currentPrice,
    size,
    realizedPnl,
    openPnl: (currentPrice - avgPrice) * size,
    value: currentPrice * size,
    copiedFrom: row.copied_from ? String(row.copied_from) : null,
    openedAt: String(row.opened_at),
    updatedAt: String(row.updated_at),
    status: row.status as Position["status"]
  };
}

function rowToTrade(row: Record<string, unknown>): Trade {
  return {
    id: String(row.id),
    mode: row.mode as Trade["mode"],
    marketId: String(row.market_id),
    market: String(row.market),
    side: row.side as Trade["side"],
    action: row.action as Trade["action"],
    price: Number(row.price),
    size: Number(row.size),
    value: Number(row.value),
    pnl: Number(row.pnl),
    traderWallet: row.trader_wallet ? String(row.trader_wallet) : null,
    raw: json<Record<string, unknown>>(row.raw_json as string | undefined, {}),
    createdAt: String(row.created_at)
  };
}

function rowToFollowedTrader(row: Record<string, unknown>): FollowedTrader {
  return {
    wallet: String(row.wallet),
    label: row.label ? String(row.label) : null,
    enabled: bool(row.enabled),
    allocationMode: row.allocation_mode as FollowedTrader["allocationMode"],
    allocationValue: Number(row.allocation_value),
    score: Number(row.score),
    riskScore: Number(row.risk_score),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}

function rowToTraderStats(row: Record<string, unknown>): TraderStats {
  return {
    wallet: String(row.wallet),
    estimatedPnl: Number(row.estimated_pnl),
    totalRoi: Number(row.total_roi),
    roi7d: Number(row.roi_7d),
    roi30d: Number(row.roi_30d),
    roi90d: Number(row.roi_90d),
    winrate: Number(row.winrate),
    maxDrawdown: Number(row.max_drawdown),
    totalVolume: Number(row.total_volume),
    trades: Number(row.trades),
    tradingFrequency: Number(row.trading_frequency),
    avgPositionSize: Number(row.avg_position_size),
    medianPositionSize: Number(row.median_position_size),
    marketDiversification: Number(row.market_diversification),
    maxMarketExposure: Number(row.max_market_exposure),
    avgHoldDurationHours: Number(row.avg_hold_duration_hours),
    profitFactor: Number(row.profit_factor),
    consistency: Number(row.consistency),
    volatility: Number(row.volatility),
    riskScore: Number(row.risk_score),
    performanceScore: Number(row.performance_score),
    consistencyScore: Number(row.consistency_score),
    globalScore: Number(row.global_score),
    recommendation: row.recommendation as TraderStats["recommendation"],
    updatedAt: String(row.updated_at)
  };
}

function fallbackTraderStats(wallet: string): TraderStats {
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
    riskScore: 50,
    performanceScore: 0,
    consistencyScore: 0,
    globalScore: 0,
    recommendation: "eviter",
    updatedAt: new Date().toISOString()
  };
}
