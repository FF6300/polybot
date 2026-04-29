export function formatRemaining(endDate?: string): { label: string; status: "active" | "ended" | "indefinite" } {
  if (!endDate) return { label: "Ind\u00e9fini", status: "indefinite" };
  const end = Date.parse(endDate);
  if (!Number.isFinite(end)) return { label: "Ind\u00e9fini", status: "indefinite" };
  const diff = end - Date.now();
  if (diff <= 0) return { label: "Termin\u00e9", status: "ended" };
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  if (days > 0) return { label: `${days}d ${hours}h`, status: "active" };
  if (hours > 0) return { label: `${hours}h ${minutes}m`, status: "active" };
  return { label: `${minutes}m`, status: "active" };
}

export function timeAgo(iso: string) {
  const date = Date.parse(iso);
  if (!Number.isFinite(date)) return "Donn\u00e9e indisponible";
  const seconds = Math.max(1, Math.floor((Date.now() - date) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
