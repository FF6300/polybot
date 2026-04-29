import { useEffect, useState } from "react";
import { Card } from "../components/Card";
import { DataSourceBadge } from "../components/DataSourceBadge";
import { PositionsTable } from "../components/PositionsTable";
import { CopyTraderPositions } from "../components/positions/CopyTraderPositions";
import { PositionCard } from "../components/positions/PositionCard";
import { StatCard } from "../components/StatCard";
import { useAutoRefresh } from "../hooks/useAutoRefresh";
import { api } from "../lib/api";
import { calculatePositionPnl } from "../lib/pnl";
import { showActionToast } from "../lib/uiActions";
import type { FollowedTrader, Position } from "../types";

export function PositionsPage() {
  const [positions, setPositions] = useState<Position[]>([]);
  const [traders, setTraders] = useState<FollowedTrader[]>([]);
  const [source, setSource] = useState<"POLYMARKET" | "MOCK" | "LOCAL">("MOCK");

  async function refresh() {
    const [positionResult, traderResult] = await Promise.all([api.positionsResult(), api.copyTradingTraders()]);
    setPositions(positionResult.data);
    setSource(positionResult.ok ? (positionResult.data.some((position) => position.dataSource === "POLYMARKET") ? "POLYMARKET" : "LOCAL") : "MOCK");
    const traderPayload = traderResult.data as { traders?: FollowedTrader[] };
    setTraders(traderResult.ok ? traderPayload.traders ?? [] : []);
  }

  useEffect(() => void refresh(), []);
  useAutoRefresh(refresh);

  const metrics = positions.reduce(
    (acc, position) => {
      const pnl = calculatePositionPnl(position);
      acc.openPnl += pnl.pnl;
      acc.value += pnl.currentValue;
      acc.invested += pnl.invested;
      return acc;
    },
    { openPnl: 0, value: 0, invested: 0 }
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#101828]">Positions</h1>
          <p className="mt-1 text-sm text-[#667085]">Current portfolio positions, copied trader exposure and live PnL calculations.</p>
        </div>
        <DataSourceBadge source={source} />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Open Positions" value={String(positions.length)} />
        <StatCard label="Open PnL" value={`$${metrics.openPnl.toFixed(2)}`} tone={metrics.openPnl >= 0 ? "good" : "bad"} />
        <StatCard label="Exposure" value={`$${metrics.value.toFixed(2)}`} />
      </div>

      <Card title="Current Portfolio Positions">
        {positions.length === 0 ? (
          <div className="rounded-2xl border border-[#e5e7eb] bg-[#f7f8fa] p-6 text-sm text-[#667085]">
            {"Donn\u00e9e indisponible: aucune position ouverte."}
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {positions.map((position) => (
              <PositionCard key={position.id} position={position} onClose={closePosition} />
            ))}
          </div>
        )}
      </Card>

      <Card title="Copied Trader Positions">
        <CopyTraderPositions positions={positions} traders={traders} />
      </Card>

      <Card title="Detailed Positions Table">
        <PositionsTable
          positions={positions}
          onClose={closePosition}
        />
      </Card>
    </div>
  );

  async function closePosition(position: Position) {
    await api.closePosition(position.id, position.currentPrice);
    setPositions((current) => current.filter((item) => item.id !== position.id));
    showActionToast("Position close simulated", position.market, "success");
  }
}
