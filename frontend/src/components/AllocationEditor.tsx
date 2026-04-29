import type { AllocationMode } from "../types";

export function AllocationEditor({
  mode,
  value,
  onModeChange,
  onValueChange
}: {
  mode: AllocationMode;
  value: number;
  onModeChange: (mode: AllocationMode) => void;
  onValueChange: (value: number) => void;
}) {
  return (
    <div className="grid gap-2 md:grid-cols-[1fr_90px]">
      <div className="flex rounded-lg border border-[#e5e7eb] bg-[#f7f8fa] p-1">
        {(["FIXED", "PROPORTIONAL"] as AllocationMode[]).map((item) => (
          <button
            type="button"
            key={item}
            onClick={() => onModeChange(item)}
            className={`flex-1 rounded-md px-2 py-1.5 text-xs font-semibold ${mode === item ? "bg-white text-[#1652f0] shadow-sm" : "text-[#667085]"}`}
          >
            {item === "FIXED" ? "Fixed" : "Proportional"}
          </button>
        ))}
      </div>
      <input
        type="number"
        min={0}
        value={value}
        onChange={(event) => onValueChange(Number(event.target.value))}
        className="rounded-lg border border-[#e5e7eb] bg-white px-2 py-1.5 text-xs text-[#101828] outline-none focus:border-[#1652f0]"
      />
    </div>
  );
}
