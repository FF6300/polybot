const WALLET_RE = /^0x[a-fA-F0-9]{40}$/;

export type TraderImportPayload = { wallet?: string; profileUrl?: string; username?: string };

export function normalizeTraderImportInput(value: string): { ok: true; payload: TraderImportPayload; label: string } | { ok: false; error: string } {
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, error: "Entrez un wallet 0x..., un lien profil Polymarket ou un username." };

  if (WALLET_RE.test(trimmed)) {
    return { ok: true, payload: { wallet: trimmed.toLowerCase() }, label: trimmed.toLowerCase() };
  }
  if (trimmed.toLowerCase().startsWith("0x")) {
    return { ok: false, error: "Adresse wallet invalide: elle doit contenir exactement 42 caracteres et commencer par 0x." };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const host = url.hostname.toLowerCase();
      if (host !== "polymarket.com" && !host.endsWith(".polymarket.com")) {
        return { ok: false, error: "Lien invalide: seuls les profils officiels polymarket.com sont acceptes." };
      }
      const wallet = trimmed.match(/0x[a-fA-F0-9]{40}/)?.[0];
      if (wallet) return { ok: true, payload: { wallet: wallet.toLowerCase(), profileUrl: trimmed }, label: wallet.toLowerCase() };
      if (!url.pathname.includes("/profile/") && !url.pathname.includes("@")) {
        return { ok: false, error: "Lien invalide: utilisez une URL de profil Polymarket." };
      }
      return { ok: true, payload: { profileUrl: trimmed }, label: trimmed };
    } catch {
      return { ok: false, error: "URL invalide." };
    }
  }

  const username = trimmed.replace(/^@/, "");
  if (/^[a-zA-Z0-9_.-]{2,64}$/.test(username)) {
    return { ok: true, payload: { username }, label: `@${username}` };
  }

  return { ok: false, error: "Format invalide: utilisez un wallet 0x..., un lien profil Polymarket ou un username simple." };
}

export function polymarketProfileUrl(wallet: string): string {
  return `https://polymarket.com/profile/${wallet.toLowerCase()}`;
}
