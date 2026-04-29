import clsx from "clsx";

export function RiskBadge({ score, label }: { score?: number; label?: "LOW" | "MEDIUM" | "HIGH" }) {
  const level = label ?? (score === undefined ? "MEDIUM" : score > 65 ? "HIGH" : score > 35 ? "MEDIUM" : "LOW");
  return (
    <span
      className={clsx("inline-flex min-w-14 items-center justify-center rounded-lg px-2.5 py-1 text-xs font-bold", {
        "bg-[#ecfdf3] text-[#027a48]": level === "LOW",
        "bg-[#fffaeb] text-[#b54708]": level === "MEDIUM",
        "bg-[#fef3f2] text-[#b42318]": level === "HIGH"
      })}
    >
      {level}
    </span>
  );
}
