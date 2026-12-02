import type { IncomingMessage, ServerResponse } from "node:http";
import type { MontraToken } from "../src/shared/types";

const UPSTREAM = process.env.TOKENS_API_BASE ?? "";
const TIMEOUT_MS = 8000;

interface RawQuote {
  symbol?: unknown;
  usd?: unknown;
}

interface RawToken {
  address?: unknown;
  name?: unknown;
  symbol?: unknown;
  imageUrl?: unknown;
  priceUsd?: unknown;
  marketCapUsd?: unknown;
  volume24hUsd?: unknown;
  change24hPct?: unknown;
  holders?: unknown;
  launchedAt?: unknown;
  quote?: RawQuote | null;
  montra?: unknown;
  graduation?: { stage?: unknown; progressBps?: unknown; graduatedAt?: unknown } | null;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.length > 0 ? v : null);

function isoFromMs(v: unknown): string | null {
  const n = num(v);
  if (n === null) return null;
  const d = new Date(n);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function imageProxy(imageUrl: unknown, address: string): string | null {
  return str(imageUrl) ? `/api/img?a=${address.toLowerCase()}` : null;
}

function normalize(raw: RawToken): MontraToken | null {
  const address = str(raw.address);
  const name = str(raw.name);
  const symbol = str(raw.symbol);
  if (!address || !name || !symbol) return null;
  // Upstream calls this stage "graduated"; in our copy it is "migrated".
  const bps = num(raw.graduation?.progressBps);
  return {
    address,
    name,
    symbol,
    image: imageProxy(raw.imageUrl, address),
    priceUsd: num(raw.priceUsd),
    marketCapUsd: num(raw.marketCapUsd),
    volume24hUsd: num(raw.volume24hUsd),
    change24hPct: num(raw.change24hPct),
    liquidityUsd: null,
    holders: num(raw.holders),
    createdAt: isoFromMs(raw.launchedAt),
    quote: str(raw.quote?.symbol),
    quoteUsd: num(raw.quote?.usd),
    official: raw.montra === "official",
    migrated: raw.graduation?.stage === "graduated",
    migrationProgressPct: bps === null ? null : Math.min(Math.max(bps / 100, 0), 100),
    migratedAt: isoFromMs(raw.graduation?.graduatedAt),
  };
}

function send(res: ServerResponse, status: number, body: unknown, cache?: string): void {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  if (cache) res.setHeader("cache-control", cache);
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== "GET" && req.method !== "HEAD") {
    send(res, 405, { error: "method not allowed" });
    return;
  }
  const params = new URL(req.url ?? "/", "http://localhost").searchParams;
  const parsed = Number.parseInt(params.get("limit") ?? "24", 10);
  const limit = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), 50) : 24;

  try {
    // Only migrated tokens are eligible, so over-fetch to still return `limit` after filtering.
    const fetchLimit = Math.min(limit + 15, 100);
    const upstream = await fetch(`${UPSTREAM}?sort=mcap&limit=${fetchLimit}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!upstream.ok) {
      send(res, 502, { error: "upstream error" });
      return;
    }
    const body = (await upstream.json()) as { tokens?: unknown };
    if (!Array.isArray(body.tokens)) {
      send(res, 502, { error: "upstream payload" });
      return;
    }
    const tokens: MontraToken[] = [];
    for (const item of body.tokens as RawToken[]) {
      const t = normalize(item);
      if (t?.migrated) tokens.push(t);
    }
    send(res, 200, { tokens: tokens.slice(0, limit) }, "s-maxage=30, stale-while-revalidate=120");
  } catch {
    send(res, 504, { error: "upstream unavailable" });
  }
}
