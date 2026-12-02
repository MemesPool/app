// USD valuation of LP positions from the live token feed (/api/tokens). Never guesses: no price, no number.
import type { LpPosition, MontraToken } from "@/shared/types";

export interface UsdPrices {
  /** Launch token address (lowercase) to USD per token. */
  byAddress: Map<string, number>;
  /** Pair asset symbol to USD per token. */
  bySymbol: Map<string, number>;
}

const positive = (n: number | null): n is number => n !== null && Number.isFinite(n) && n > 0;

/** Builds price lookups from the feed. HYPE and KNTQ come from the quote price sent with each token. */
export function buildUsdPrices(tokens: readonly MontraToken[]): UsdPrices {
  const byAddress = new Map<string, number>();
  const bySymbol = new Map<string, number>();
  for (const t of tokens) {
    if (positive(t.priceUsd)) byAddress.set(t.address.toLowerCase(), t.priceUsd);
    if (t.quote && positive(t.quoteUsd) && !bySymbol.has(t.quote)) bySymbol.set(t.quote, t.quoteUsd);
    if (t.official && positive(t.priceUsd)) bySymbol.set("MONTRA", t.priceUsd);
  }
  return { byAddress, bySymbol };
}

function units(raw: bigint, decimals: number): number {
  return Number(raw) / 10 ** decimals;
}

/** USD for one side of a position, or null when that side has an amount but no price. */
function sideUsd(p: LpPosition, side: 0 | 1, raw: bigint, prices: UsdPrices): number | null {
  if (raw === 0n) return 0;
  const isToken = (side === 0) === p.tokenIsCurrency0;
  const price = isToken ? prices.byAddress.get(p.token.toLowerCase()) : prices.bySymbol.get(p.symbols[side]);
  return price === undefined ? null : units(raw, p.decimals[side]) * price;
}

/** Sum in USD across positions; null if any non-zero amount cannot be priced. */
export function totalUsd(positions: readonly LpPosition[], field: "principal" | "fees", prices: UsdPrices): number | null {
  let sum = 0;
  for (const p of positions) {
    const [a0, a1] = field === "principal" ? [p.amount0, p.amount1] : [p.fees0, p.fees1];
    const v0 = sideUsd(p, 0, a0, prices);
    const v1 = sideUsd(p, 1, a1, prices);
    if (v0 === null || v1 === null) return null;
    sum += v0 + v1;
  }
  return sum;
}

/** "$1,234.56", "<$0.01" or "--" when unknown. */
export function formatUsdTotal(n: number | null): string {
  if (n === null) return "--";
  if (n === 0) return "$0.00";
  if (n < 0.01) return "<$0.01";
  return `$${n.toLocaleString("en-US", n >= 10000 ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
