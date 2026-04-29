import { AreaSeries, ColorType, createChart, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { useEffect, useMemo, useRef } from "react";

interface MiniLineChartProps {
  data: Array<Record<string, number | string>>;
  xKey?: string;
  yKey?: string;
  color?: string;
  height?: number;
  showAxis?: boolean;
  interactive?: boolean;
}

export function MiniLineChart({
  data,
  xKey = "time",
  yKey = "value",
  color = "#1652f0",
  height = 220,
  showAxis = false,
  interactive = false
}: MiniLineChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Area"> | null>(null);
  const points = useMemo(
    () =>
      normalizeChartPoints(
        data
          .map((item, index) => ({
            time: toChartTime(item[xKey], index),
            value: Number(item[yKey] ?? 0)
          }))
          .filter((point) => Number.isFinite(point.time) && Number.isFinite(point.value)),
        1200
      ),
    [data, xKey, yKey]
  );

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      height,
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#ffffff" },
        textColor: "#667085",
        fontSize: 11
      },
      grid: {
        vertLines: { color: "rgba(229, 231, 235, 0.55)" },
        horzLines: { color: "rgba(229, 231, 235, 0.75)" }
      },
      rightPriceScale: {
        visible: showAxis,
        borderVisible: false
      },
      handleScroll: interactive,
      handleScale: interactive,
      timeScale: {
        visible: showAxis,
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false
      },
      crosshair: {
        vertLine: { color: "#d0d5dd", labelBackgroundColor: "#1652f0" },
        horzLine: { color: "#d0d5dd", labelBackgroundColor: "#1652f0" }
      }
    });
    const series = chart.addSeries(AreaSeries, {
      lineColor: color,
      topColor: withAlpha(color, 0.18),
      bottomColor: withAlpha(color, 0.02),
      lineWidth: 2,
      priceLineVisible: true,
      lastValueVisible: showAxis
    });
    chartRef.current = chart;
    seriesRef.current = series;
    series.setData(points);
    chart.timeScale().fitContent();
    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [color, height, showAxis]);

  useEffect(() => {
    seriesRef.current?.setData(points);
    chartRef.current?.timeScale().fitContent();
  }, [points]);

  return <div ref={containerRef} style={{ height }} className="w-full" />;
}

export function Sparkline({ data, color = "#1652f0" }: { data: number[]; color?: string }) {
  const width = 110;
  const height = 34;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const path = data
    .map((value, index) => {
      const x = (index / Math.max(1, data.length - 1)) * width;
      const y = height - ((value - min) / range) * height;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function toChartTime(value: number | string | undefined, index: number): UTCTimestamp {
  const fallback = Math.floor(Date.now() / 1000) - (1000 - index) * 60;
  if (typeof value === "number") return Math.floor(value > 1_000_000_000_000 ? value / 1000 : value) as UTCTimestamp;
  const parsed = value ? Date.parse(value) : Number.NaN;
  return Math.floor((Number.isFinite(parsed) ? parsed : fallback * 1000) / 1000) as UTCTimestamp;
}

function normalizeChartPoints(points: Array<{ time: UTCTimestamp; value: number }>, maxPoints: number) {
  const sorted = [...points].sort((a, b) => Number(a.time) - Number(b.time));
  let previous = 0;
  const unique = sorted.map((point) => {
    let time = Number(point.time);
    if (time <= previous) time = previous + 1;
    previous = time;
    return { ...point, time: time as UTCTimestamp };
  });
  return downsample(unique, maxPoints);
}

function downsample<T>(points: T[], maxPoints: number): T[] {
  if (points.length <= maxPoints) return points;
  const step = Math.ceil(points.length / maxPoints);
  return points.filter((_, index) => index % step === 0);
}

function withAlpha(hex: string, alpha: number): string {
  const normalized = hex.replace("#", "");
  const value = Number.parseInt(normalized.length === 3 ? normalized.split("").map((char) => char + char).join("") : normalized, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
