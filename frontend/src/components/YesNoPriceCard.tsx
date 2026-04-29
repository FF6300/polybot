import { Sparkline } from "./LineChart";

export function YesNoPriceCard({
  side,
  price,
  change,
  data,
  onClick
}: {
  side: "YES" | "NO";
  price: number;
  change: number;
  data: number[];
  onClick?: () => void;
}) {
  const yes = side === "YES";
  const color = yes ? "#12b76a" : "#f04438";
  return (
    <button
      onClick={onClick}
      className={`rounded-xl border p-3 text-left transition hover:-translate-y-0.5 active:scale-[0.98] ${
        yes ? "border-[#abefc6] bg-[#f6fef9]" : "border-[#fecdca] bg-[#fffbfa]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`text-sm font-bold ${yes ? "text-[#027a48]" : "text-[#b42318]"}`}>{side}</p>
          <p className="mt-1 text-2xl font-bold text-[#101828]">{Math.round(price * 100)}c</p>
          <p className={`mt-1 text-sm font-semibold ${change >= 0 ? "text-[#12b76a]" : "text-[#f04438]"}`}>
            {change >= 0 ? "+" : ""}
            {Math.round(change * 100)}c ({change >= 0 ? "+" : ""}
            {((change / Math.max(price - change, 0.01)) * 100).toFixed(2)}%)
          </p>
        </div>
        <Sparkline data={data} color={color} />
      </div>
    </button>
  );
}
