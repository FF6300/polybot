export interface PolymarketActivity {
  wallet: string;
  marketId: string;
  market?: string;
  outcome?: string;
  side?: string;
  price: number;
  size: number;
  value: number;
  pnl: number;
  timestamp: string;
  raw: Record<string, unknown>;
}

export interface TraderFetchResult {
  source: "POLYMARKET" | "UNAVAILABLE";
  activity: PolymarketActivity[];
  reason?: string;
}

const DATA_API = "https://data-api.polymarket.com";

export class PolymarketDataClient {
  constructor(private readonly baseUrl = DATA_API) {}

  async getActivity(options: { wallet?: string; limit?: number } = {}): Promise<TraderFetchResult> {
    const urls = this.activityUrls(options);
    const results = await Promise.allSettled(urls.map((url) => this.fetchActivityUrl(url, options.wallet)));
    for (const result of results) {
      if (result.status === "fulfilled" && result.value.length) {
        return { source: "POLYMARKET", activity: result.value };
      }
    }
    return { source: "UNAVAILABLE", activity: [], reason: "Donn\u00e9e indisponible" };
  }

  private async fetchActivityUrl(url: string, wallet?: string): Promise<PolymarketActivity[]> {
    const response = await fetchWithTimeout(url, 3_500);
    if (!response.ok) return [];
    const payload = await response.json();
    const rows = Array.isArray(payload) ? payload : Array.isArray((payload as { data?: unknown[] }).data) ? (payload as { data: unknown[] }).data : [];
    const activity = rows.map((row) => normalizeActivity(row)).filter(Boolean) as PolymarketActivity[];
    return wallet ? activity.filter((item) => item.wallet.toLowerCase() === wallet.toLowerCase()) : activity;
  }

  private activityUrls(options: { wallet?: string; limit?: number }): string[] {
    const limit = String(options.limit ?? 500);
    const urls = [new URL("/activity", this.baseUrl), new URL("/trades", this.baseUrl)];
    for (const url of urls) {
      url.searchParams.set("limit", limit);
      if (options.wallet) {
        url.searchParams.set("user", options.wallet);
        url.searchParams.set("wallet", options.wallet);
      }
    }
    return urls.map((url) => url.toString());
  }
}

function normalizeActivity(input: unknown): PolymarketActivity | undefined {
  if (!input || typeof input !== "object") return undefined;
  const row = input as Record<string, unknown>;
  const wallet = String(row.proxyWallet ?? row.wallet ?? row.user ?? row.trader ?? "");
  if (!wallet || !wallet.startsWith("0x")) return undefined;
  const price = numberFrom(row.price ?? row.avgPrice ?? row.outcomePrice);
  const size = numberFrom(row.size ?? row.shares ?? row.amount);
  const value = numberFrom(row.value ?? row.usdcSize ?? row.cost ?? price * size);
  const pnl = numberFrom(row.pnl ?? row.realizedPnl ?? row.profit ?? 0);
  const timestamp = String(row.timestamp ?? row.createdAt ?? row.created_at ?? row.time ?? new Date().toISOString());
  return {
    wallet,
    marketId: String(row.conditionId ?? row.marketId ?? row.market ?? row.marketSlug ?? "unknown"),
    market: typeof row.title === "string" ? row.title : typeof row.question === "string" ? row.question : undefined,
    outcome: typeof row.outcome === "string" ? row.outcome : undefined,
    side: typeof row.side === "string" ? row.side : typeof row.type === "string" ? row.type : undefined,
    price,
    size,
    value,
    pnl,
    timestamp: normalizeTimestamp(timestamp),
    raw: row
  };
}

function numberFrom(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeTimestamp(value: string) {
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return new Date(numeric > 1_000_000_000_000 ? numeric : numeric * 1000).toISOString();
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : new Date().toISOString();
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}
