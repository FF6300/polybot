export const ACTIVITY_TIMEFRAMES = ["5m", "15m", "1h", "4h", "1D", "1W", "1M", "ALL"] as const;
export type ActivityTimeframe = (typeof ACTIVITY_TIMEFRAMES)[number];

export function ActivityTimeframeTabs({ value, onChange }: { value: ActivityTimeframe; onChange: (value: ActivityTimeframe) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {ACTIVITY_TIMEFRAMES.map((item) => (
        <button
          key={item}
          onClick={() => onChange(item)}
          className={value === item ? "rounded-md bg-[#eef4ff] px-3 py-1.5 text-xs font-bold text-[#1652f0]" : "rounded-md px-3 py-1.5 text-xs font-bold text-[#667085] transition hover:bg-[#f7f8fa]"}
        >
          {item}
        </button>
      ))}
    </div>
  );
}
