import { env } from "../../config/env.js";
import type { Market } from "../../types.js";
import { deterministicNumber } from "../../utils/math.js";

interface GammaMarket {
  id?: string | number;
  conditionId?: string;
  question?: string;
  title?: string;
  slug?: string;
  category?: string;
  active?: boolean;
  closed?: boolean;
  enableOrderBook?: boolean;
  volume?: number | string;
  volume24hr?: number | string;
  endDate?: string;
  endDateIso?: string;
  outcomes?: string[] | string;
  outcomePrices?: string[] | string;
  tokens?: Array<{ outcome?: string; price?: number | string }>;
}

export class GammaClient {
  constructor(private readonly baseUrl = env.POLYMARKET_GAMMA_API) {}

  async getActiveMarkets(limit = 80): Promise<Market[]> {
    const url = new URL("/markets", this.baseUrl);
    url.searchParams.set("active", "true");
    url.searchParams.set("closed", "false");
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("order", "volume24hr");
    url.searchParams.set("ascending", "false");

    try {
      const response = await fetchWithTimeout(url.toString(), 8_000);
      if (!response.ok) throw new Error(`Gamma returned ${response.status}`);
      const payload = (await response.json()) as GammaMarket[] | { data?: GammaMarket[] };
      const rows = Array.isArray(payload) ? payload : payload.data ?? [];
      const markets = rows.map((market) => this.normalizeMarket(market)).filter(Boolean) as Market[];
      return markets;
    } catch {
      return [];
    }
  }

  async getMarketById(id: string): Promise<Market | undefined> {
    try {
      const response = await fetchWithTimeout(`${this.baseUrl}/markets/${encodeURIComponent(id)}`, 8_000);
      if (!response.ok) return undefined;
      return this.normalizeMarket((await response.json()) as GammaMarket);
    } catch {
      return undefined;
    }
  }

  filterByCategory(markets: Market[], category?: string): Market[] {
    if (!category) return markets;
    return markets.filter((market) => market.category.toLowerCase() === category.toLowerCase());
  }

  filterWithOrderBook(markets: Market[]): Market[] {
    return markets.filter((market) => market.enableOrderBook);
  }

  private normalizeMarket(input: GammaMarket): Market | undefined {
    const id = String(input.conditionId ?? input.id ?? "");
    const question = input.question ?? input.title;
    if (!id || !question) return undefined;
    const prices = parseOutcomePrices(input);
    const volume = Number(input.volume24hr ?? input.volume ?? 0);
    return {
      id,
      question,
      slug: input.slug,
      category: input.category ?? "General",
      active: input.active !== false && input.closed !== true,
      enableOrderBook: input.enableOrderBook === true,
      yesPrice: prices.yes,
      noPrice: prices.no,
      volume: Number.isFinite(volume) ? volume : 0,
      endDate: input.endDateIso ?? input.endDate,
      outcomes: parseList(input.outcomes),
      raw: input as Record<string, unknown>,
      updatedAt: new Date().toISOString()
    };
  }
}

function parseOutcomePrices(input: GammaMarket): { yes: number; no: number } {
  if (input.tokens?.length) {
    const yes = input.tokens.find((token) => token.outcome?.toLowerCase() === "yes");
    const no = input.tokens.find((token) => token.outcome?.toLowerCase() === "no");
    return {
      yes: clampPrice(Number(yes?.price ?? 0.5)),
      no: clampPrice(Number(no?.price ?? 0.5))
    };
  }
  const prices = parseList(input.outcomePrices).map((price) => Number(price));
  const yes = clampPrice(prices[0] ?? 0.5);
  const no = clampPrice(prices[1] ?? 1 - yes);
  return { yes, no };
}

function parseList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return value.split(",").map((item) => item.trim());
  }
}

function clampPrice(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(0.99, Math.max(0.01, value));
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

export function mockMarkets(limit = 24): Market[] {
  const categories = ["Crypto", "Politics", "Sports", "Macro", "Culture"];
  const questions = [
    "Bitcoin above $100k by month end?",
    "Ethereum ETF weekly inflows positive?",
    "US inflation under forecast next print?",
    "NBA favorite wins tonight?",
    "Fed cuts rates at next meeting?",
    "Top AI model release this quarter?",
    "Oil closes above weekly resistance?",
    "Premier League leader wins next match?"
  ];
  const now = Date.now();
  return Array.from({ length: limit }, (_, index) => {
    const seed = `${questions[index % questions.length]}-${index}`;
    const yesPrice = Math.round(deterministicNumber(seed, 0.18, 0.82) * 100) / 100;
    return {
      id: `mock_market_${index + 1}`,
      question: questions[index % questions.length],
      slug: `mock-market-${index + 1}`,
      category: categories[index % categories.length],
      active: true,
      enableOrderBook: index % 4 !== 0,
      yesPrice,
      noPrice: Math.round((1 - yesPrice) * 100) / 100,
      volume: Math.round(deterministicNumber(`${seed}-volume`, 1_000, 80_000)),
      endDate: new Date(now + (index + 1) * 86_400_000).toISOString(),
      outcomes: ["Yes", "No"],
      raw: { mocked: true },
      updatedAt: new Date().toISOString()
    };
  });
}
