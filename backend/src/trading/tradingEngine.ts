import type { MarketSide, OrderAction, OrderRequest, Position, Trade } from "../types.js";
import { OrderManager } from "./orderManager.js";
import { PositionManager } from "./positionManager.js";
import { RiskManager } from "./riskManager.js";

export class TradingEngine {
  constructor(
    private readonly orderManager = new OrderManager(),
    private readonly positionManager = new PositionManager(),
    private readonly riskManager = new RiskManager()
  ) {}

  async buy(input: Omit<OrderRequest, "action">): Promise<{ trade: Trade; position: Position }> {
    return this.execute({ ...input, action: "BUY" });
  }

  async sell(input: Omit<OrderRequest, "action">): Promise<{ trade: Trade; position: Position }> {
    return this.execute({ ...input, action: "SELL" });
  }

  async execute(request: OrderRequest): Promise<{ trade: Trade; position: Position }> {
    const trade = await this.orderManager.placeOrder(request);
    const position = this.positionManager.updateAfterTrade(request, trade);
    return { trade, position };
  }

  async closePosition(positionId: string, price?: number): Promise<{ trade: Trade; position: Position }> {
    const position = this.positionManager.listOpenPositions().find((item) => item.id === positionId);
    if (!position) throw new Error(`Open position not found: ${positionId}`);
    return this.execute(this.positionManager.closePosition(position, price));
  }

  positions(): Position[] {
    return this.positionManager.listOpenPositions();
  }

  exposureTotal(): number {
    return this.positionManager.exposureTotal();
  }

  openPnl(): number {
    return this.positionManager.openPnl();
  }

  emergencyStopped(): boolean {
    return this.riskManager.isEmergencyStopped();
  }
}

export function orderRequestFromSignal(signal: {
  marketId: string;
  market: string;
  side: MarketSide;
  action: OrderAction;
  price: number;
  size: number;
}): OrderRequest {
  return signal;
}
