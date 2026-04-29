import clsx from "clsx";

export type WsStatus = "LIVE" | "RECONNECTING" | "FALLBACK" | "OFF";

export function LiveStatusBadge({ status = "LIVE", latencyMs }: { status?: WsStatus; latencyMs?: number }) {
  const live = status === "LIVE";
  return (
    <span
      className={clsx("inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold", {
        "border-[#d0f8df] bg-white text-[#101828]": live,
        "border-[#fedf89] bg-[#fffaeb] text-[#b54708]": status === "RECONNECTING",
        "border-[#bfdbfe] bg-[#eff6ff] text-[#1652f0]": status === "FALLBACK",
        "border-[#e5e7eb] bg-[#f7f8fa] text-[#667085]": status === "OFF"
      })}
    >
      <span className={clsx("h-2 w-2 rounded-full", live ? "live-dot bg-[#12b76a]" : "bg-[#f79009]")} />
      {status}
      {latencyMs !== undefined && <span className="font-normal text-[#667085]">{latencyMs}ms</span>}
    </span>
  );
}
