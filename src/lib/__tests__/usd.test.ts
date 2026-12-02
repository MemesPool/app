import { describe, expect, it } from "vitest";
import { buildUsdPrices, formatUsdTotal, totalUsd } from "../usd";
import type { LpPosition, MontraToken } from "@/shared/types";

const tok = (o: Partial<MontraToken>): MontraToken => ({
  address: "0xAA", name: "A", symbol: "A", image: null, priceUsd: null, marketCapUsd: null, volume24hUsd: null, change24hPct: null,
  liquidityUsd: null, holders: null, createdAt: null, quote: null, quoteUsd: null, official: false, migrated: true,
  migrationProgressPct: null, migratedAt: null, ...o,
});

const pos = (o: Partial<LpPosition>): LpPosition =>
  ({
    token: "0xaa", tokenIsCurrency0: false, symbols: ["HYPE", "A"], decimals: [18, 18],
    amount0: 2n * 10n ** 18n, amount1: 1000n * 10n ** 18n, fees0: 0n, fees1: 10n * 10n ** 18n, ...o,
  }) as LpPosition;

describe("usd totals", () => {
  const prices = buildUsdPrices([tok({ priceUsd: 0.5, quote: "HYPE", quoteUsd: 60 })]);
  it("prices both sides", () => {
    expect(totalUsd([pos({})], "principal", prices)).toBe(120 + 500);
    expect(totalUsd([pos({})], "fees", prices)).toBe(5);
  });
  it("returns null when a side has no price", () => {
    expect(totalUsd([pos({ symbols: ["KNTQ", "A"] })], "principal", prices)).toBeNull();
    expect(totalUsd([pos({ token: "0xbb" })], "fees", prices)).toBeNull();
  });
  it("ignores unpriced assets with a zero amount", () => {
    expect(totalUsd([pos({ symbols: ["KNTQ", "A"], amount0: 0n })], "principal", prices)).toBe(500);
  });
  it("formats", () => {
    expect(formatUsdTotal(null)).toBe("--");
    expect(formatUsdTotal(1234.5)).toBe("$1,234.50");
    expect(formatUsdTotal(0.001)).toBe("<$0.01");
  });
});
