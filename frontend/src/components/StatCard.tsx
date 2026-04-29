import clsx from "clsx";
import type { ReactNode } from "react";
import { Sparkline } from "./LineChart";

interface StatCardProps {
  label: string;
  value: string;
  delta?: string;
  tone?: "neutral" | "good" | "bad" | "violet";
  icon?: ReactNode;
  spark?: number[];
}

export function StatCard({ label, value, delta, tone = "neutral", icon, spark }: StatCardProps) {
  return (
    <div className="app-card app-card-hover p-[18px]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="label">{label}</p>
          <p className="value mt-2">{value}</p>
        </div>
        {icon && <div className="rounded-lg bg-[#f2f4f7] p-2 text-[#667085]">{icon}</div>}
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        {delta && (
          <p
            className={clsx("text-sm font-medium", {
              "text-[#667085]": tone === "neutral",
              "text-[#12b76a]": tone === "good",
              "text-[#f04438]": tone === "bad",
              "text-[#1652f0]": tone === "violet"
            })}
          >
            {delta}
          </p>
        )}
        {spark && <Sparkline data={spark} color={tone === "bad" ? "#f04438" : tone === "good" ? "#12b76a" : "#1652f0"} />}
      </div>
    </div>
  );
}
