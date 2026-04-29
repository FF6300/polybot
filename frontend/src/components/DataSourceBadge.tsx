type DataSource = "POLYMARKET" | "REAL" | "API" | "MOCK" | "LOCAL" | "OFF" | "FALLBACK";

export function DataSourceBadge({ source, label }: { source: DataSource; label?: string }) {
  const config = {
    POLYMARKET: { label: "REALTIME POLYMARKET", className: "border-[#abefc6] bg-[#ecfdf3] text-[#027a48]" },
    REAL: { label: "REAL POLYMARKET DATA", className: "border-[#abefc6] bg-[#ecfdf3] text-[#027a48]" },
    API: { label: "API CONNECTED", className: "border-[#bfdbfe] bg-[#eef4ff] text-[#1652f0]" },
    MOCK: { label: "MOCK DATA", className: "border-[#fecaca] bg-[#fef3f2] text-[#b42318]" },
    LOCAL: { label: "LOCAL SIMULATION", className: "border-[#bfdbfe] bg-[#eef4ff] text-[#1652f0]" },
    OFF: { label: "API OFF", className: "border-[#e5e7eb] bg-[#f2f4f7] text-[#667085]" },
    FALLBACK: { label: "WS FALLBACK", className: "border-[#fedf89] bg-[#fffaeb] text-[#b54708]" }
  }[source];
  return (
    <span className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold ${config.className}`}>
      {label ?? config.label}
    </span>
  );
}
