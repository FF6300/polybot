import { env } from "../../config/env.js";

const WALLET_RE = /^0x[a-fA-F0-9]{40}$/;
const PROFILE_WALLET_RE = /proxyWallet["\\:]+(0x[a-fA-F0-9]{40})/i;
const ANY_WALLET_RE = /0x[a-fA-F0-9]{40}/;

export interface PolymarketProfile {
  wallet: string;
  available: boolean;
  profileUrl: string;
  name?: string;
  pseudonym?: string;
  profileImage?: string;
  verifiedBadge?: boolean;
  source: "GAMMA" | "PROFILE_PAGE" | "WALLET_ONLY";
}

export interface ResolvedTraderInput {
  ok: boolean;
  status: number;
  wallet?: string;
  profile?: PolymarketProfile;
  inputType?: "wallet" | "profileUrl" | "username";
  error?: string;
}

interface GammaProfilePayload {
  proxyWallet?: string | null;
  name?: string | null;
  pseudonym?: string | null;
  profileImage?: string | null;
  profileImageOptimized?: string | null;
  verifiedBadge?: boolean | null;
}

export class PolymarketProfileClient {
  private readonly cache = new Map<string, PolymarketProfile>();

  constructor(
    private readonly gammaBaseUrl = env.POLYMARKET_GAMMA_API,
    private readonly siteBaseUrl = "https://polymarket.com"
  ) {}

  async resolve(input: string): Promise<ResolvedTraderInput> {
    const value = input.trim();
    if (!value) return { ok: false, status: 400, error: "Format invalide: entrez un wallet 0x... ou un lien profil Polymarket." };

    if (WALLET_RE.test(value)) {
      return this.resolveWallet(value, "wallet");
    }
    if (value.toLowerCase().startsWith("0x")) {
      return { ok: false, status: 400, error: "Format wallet invalide: une adresse Polygon doit contenir 42 caracteres et commencer par 0x." };
    }

    if (looksLikeUrl(value)) {
      const url = safePolymarketUrl(value);
      if (!url) return { ok: false, status: 400, error: "Format invalide: seuls les liens Polymarket officiels sont acceptes." };
      const directWallet = value.match(ANY_WALLET_RE)?.[0];
      if (directWallet && WALLET_RE.test(directWallet)) {
        return this.resolveWallet(directWallet, "profileUrl");
      }
      const pageWallet = await this.walletFromProfileUrl(url);
      if (!pageWallet) return { ok: false, status: 404, error: "Trader introuvable sur Polymarket" };
      return this.resolveWallet(pageWallet, "profileUrl");
    }

    const username = value.replace(/^@/, "");
    if (!/^[a-zA-Z0-9_.-]{2,64}$/.test(username)) {
      return { ok: false, status: 400, error: "Format invalide: utilisez un wallet 0x..., un lien profil Polymarket ou un username simple." };
    }
    const pageWallet = await this.walletFromProfilePage(`${this.siteBaseUrl}/@${encodeURIComponent(username)}`);
    if (!pageWallet) return { ok: false, status: 404, error: "Trader introuvable sur Polymarket" };
    return this.resolveWallet(pageWallet, "username");
  }

  async getProfileByWallet(wallet: string): Promise<PolymarketProfile> {
    const normalized = wallet.toLowerCase();
    const cached = this.cache.get(normalized);
    if (cached) return cached;
    const profile = await this.fetchPublicProfile(normalized);
    this.cache.set(normalized, profile);
    return profile;
  }

  profileUrl(wallet: string): string {
    return `${this.siteBaseUrl}/profile/${wallet.toLowerCase()}`;
  }

  private async resolveWallet(wallet: string, inputType: ResolvedTraderInput["inputType"]): Promise<ResolvedTraderInput> {
    const normalized = wallet.toLowerCase();
    const profile = await this.getProfileByWallet(normalized);
    return { ok: true, status: 200, wallet: normalized, profile, inputType };
  }

  private async fetchPublicProfile(wallet: string): Promise<PolymarketProfile> {
    const url = new URL("/public-profile", this.gammaBaseUrl);
    url.searchParams.set("address", wallet);
    try {
      const response = await fetchWithTimeout(url.toString(), 5_000);
      if (!response.ok) return walletOnlyProfile(wallet);
      const payload = (await response.json()) as GammaProfilePayload;
      const resolvedWallet = payload.proxyWallet && WALLET_RE.test(payload.proxyWallet) ? payload.proxyWallet.toLowerCase() : wallet;
      return {
        wallet: resolvedWallet,
        available: true,
        profileUrl: this.profileUrl(resolvedWallet),
        name: cleanString(payload.name),
        pseudonym: cleanString(payload.pseudonym),
        profileImage: cleanString(payload.profileImageOptimized ?? payload.profileImage),
        verifiedBadge: payload.verifiedBadge === true,
        source: "GAMMA"
      };
    } catch {
      return walletOnlyProfile(wallet);
    }
  }

  private async walletFromProfileUrl(url: URL): Promise<string | undefined> {
    for (const candidate of profileUrlCandidates(url)) {
      const wallet = await this.walletFromProfilePage(candidate);
      if (wallet) return wallet;
    }
    return undefined;
  }

  private async walletFromProfilePage(url: string): Promise<string | undefined> {
    try {
      const response = await fetchWithTimeout(url, 5_000);
      if (!response.ok) return undefined;
      const html = await response.text();
      const profileMatch = html.match(PROFILE_WALLET_RE)?.[1];
      const fallbackMatch = html.match(ANY_WALLET_RE)?.[0];
      const wallet = profileMatch ?? fallbackMatch;
      return wallet && WALLET_RE.test(wallet) ? wallet.toLowerCase() : undefined;
    } catch {
      return undefined;
    }
  }
}

function profileUrlCandidates(url: URL): string[] {
  const candidates = new Set<string>();
  candidates.add(url.toString());

  const segments = url.pathname.split("/").filter(Boolean);
  const withoutLocale = segments.length > 1 && /^[a-z]{2}$/i.test(segments[0]) ? segments.slice(1) : segments;
  const first = withoutLocale[0] ?? "";

  if (first.startsWith("@")) {
    candidates.add(new URL(`/${first}`, url.origin).toString());
  }
  if (first === "profile" && withoutLocale[1]) {
    candidates.add(new URL(`/profile/${withoutLocale[1]}`, url.origin).toString());
  }

  return Array.from(candidates);
}

function walletOnlyProfile(wallet: string): PolymarketProfile {
  return {
    wallet: wallet.toLowerCase(),
    available: false,
    profileUrl: `https://polymarket.com/profile/${wallet.toLowerCase()}`,
    source: "WALLET_ONLY"
  };
}

function looksLikeUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

function safePolymarketUrl(value: string): URL | undefined {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    if (hostname !== "polymarket.com" && !hostname.endsWith(".polymarket.com")) return undefined;
    return url;
  } catch {
    return undefined;
  }
}

function cleanString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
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
