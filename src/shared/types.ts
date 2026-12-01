export interface MontraToken {
  address: string; // token contract address
  name: string;
  symbol: string;
  image: string | null; // same-origin proxied path, /api/img?id=<uuid>
  priceUsd: number | null;
  marketCapUsd: number | null;
  volume24hUsd: number | null;
  change24hPct: number | null;
  liquidityUsd: number | null; // not provided upstream, always null
  holders: number | null;
  createdAt: string | null; // ISO
  quote: string | null; // pair asset symbol (e.g. HYPE, KNTQ)
  official: boolean; // the Montra token itself
  migrated: boolean; // completed its launch curve and moved to open trading; required for a pool
  migrationProgressPct: number | null; // 0..100
  migratedAt: string | null; // ISO
}

/** Preview-only shape of an LP position row (no amounts: the /positions page is a design preview). */
export interface PositionPreview {
  token: Pick<MontraToken, "address" | "symbol" | "image"> | null; // null while tokens load
  pair: "HYPE" | "KNTQ" | "MONTRA";
  feeTier: "0.3%" | "1%" | "3%";
  status: "In range";
}
