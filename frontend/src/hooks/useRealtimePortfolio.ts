import { useEffect, useMemo, useState } from "react";
import { emptyDashboard } from "../lib/mockData";
import type { DashboardPayload } from "../types";
import { useWebSocket, type LiveMessage } from "./useWebSocket";

type EquityPoint = DashboardPayload["equityCurve"][number];

interface PortfolioUpdate {
  heartbeat?: boolean;
  source?: string;
  openPnl?: number;
  initialCapital?: number;
  portfolioValue?: number;
  buyingPower?: number;
  totalProfit?: number;
  activity?: DashboardPayload["activity"];
  positions?: DashboardPayload["positions"];
  equityPoint?: EquityPoint;
  equityCurve?: EquityPoint[];
  updatedAt?: string;
}

export type PortfolioFeedSource = "WS_REALTIME" | "MOCK_REALTIME";

export function useRealtimePortfolio(initial: DashboardPayload = emptyDashboard) {
  const [portfolio, setPortfolio] = useState(initial);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(Date.now());
  const [feedSource, setFeedSource] = useState<PortfolioFeedSource>("MOCK_REALTIME");

  const ws = useWebSocket((message: LiveMessage) => {
    if (message.type !== "portfolio.update" && message.type !== "pnl") return;
    const payload = message.payload as PortfolioUpdate;
    setFeedSource("WS_REALTIME");
    setPortfolio((current) => applyPortfolioUpdate(current, payload, message.sentAt));
    setLastUpdatedAt(Date.now());
  });

  useEffect(() => {
    setPortfolio((current) => ({
      ...initial,
      equityCurve: current.equityCurve.length > initial.equityCurve.length ? current.equityCurve : initial.equityCurve
    }));
  }, [initial]);

  useEffect(() => {
    if (ws.status === "LIVE") return;
    setFeedSource("MOCK_REALTIME");
    const timer = window.setInterval(() => {
      setPortfolio((current) => {
        const point = buildMockPoint(current.summary.portfolioValue);
        return {
          ...current,
          summary: {
            ...current.summary,
            initialCapital: current.summary.initialCapital,
            portfolioValue: point.value,
            totalProfit: roundCurrency(point.value - current.summary.initialCapital),
            openPnl: roundCurrency(current.summary.openPnl + mockDelta() / 3),
            buyingPower: roundCurrency(Math.max(0, (current.summary.buyingPower ?? current.summary.initialCapital) + mockDelta() / 4))
          },
          equityCurve: appendPoint(current.equityCurve, point)
        };
      });
      setLastUpdatedAt(Date.now());
    }, 5_000);
    return () => window.clearInterval(timer);
  }, [ws.status]);

  return useMemo(() => ({ portfolio, lastUpdatedAt, feedSource, ...ws }), [feedSource, lastUpdatedAt, portfolio, ws]);
}

function applyPortfolioUpdate(current: DashboardPayload, payload: PortfolioUpdate, sentAt: string): DashboardPayload {
  const portfolioValue = roundCurrency(payload.portfolioValue ?? current.summary.portfolioValue);
  const point = payload.equityPoint ?? { time: payload.updatedAt ?? sentAt ?? new Date().toISOString(), value: portfolioValue };
  return {
    ...current,
    summary: {
      ...current.summary,
      initialCapital: roundCurrency(payload.initialCapital ?? current.summary.initialCapital),
      openPnl: roundCurrency(payload.openPnl ?? current.summary.openPnl),
      portfolioValue,
      buyingPower: roundCurrency(payload.buyingPower ?? current.summary.buyingPower ?? current.summary.initialCapital),
      totalProfit: roundCurrency(payload.totalProfit ?? current.summary.totalProfit)
    },
    positions: payload.positions ?? current.positions,
    activity: payload.activity ?? current.activity,
    equityCurve: payload.equityCurve ? trimPoints(payload.equityCurve) : appendPoint(current.equityCurve, point)
  };
}

function appendPoint(points: EquityPoint[], point: EquityPoint): EquityPoint[] {
  const last = points[points.length - 1];
  if (last?.time === point.time) {
    return [...points.slice(0, -1), point];
  }
  return trimPoints([...points, point]);
}

function trimPoints(points: EquityPoint[]): EquityPoint[] {
  return points.slice(-500);
}

function buildMockPoint(previousValue: number): EquityPoint {
  const value = roundCurrency(previousValue + mockDelta());
  return { time: new Date().toISOString(), value };
}

function mockDelta() {
  const bucket = Math.floor(Date.now() / 5_000);
  return Math.round((Math.sin(bucket / 2) * 0.85 + Math.cos(bucket / 5) * 0.35) * 100) / 100;
}

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}
