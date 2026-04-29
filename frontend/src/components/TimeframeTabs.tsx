export function TimeframeTabs({
  active,
  value,
  onChange,
  options = ["1D", "1W", "1M", "3M", "1Y", "ALL"]
}: {
  active?: string;
  value?: string;
  onChange?: (value: string) => void;
  options?: string[];
}) {
  const selected = value ?? active ?? options[0];
  return (
    <div className="flex items-center gap-1">
      {options.map((tab) => (
        <button
          key={tab}
          onClick={() => onChange?.(tab)}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
            selected === tab ? "bg-[#eef4ff] text-[#1652f0]" : "text-[#344054] hover:bg-[#f7f8fa]"
          }`}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}
