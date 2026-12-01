import { describe, expect, it } from "vitest";
import {
  MAX_SQRT_PRICE,
  MAX_TICK,
  MIN_SQRT_PRICE,
  MIN_TICK,
  Q96,
  buildPoolKey,
  decodePositionInfo,
  feesOwed,
  getAmount0Delta,
  getAmount1Delta,
  getLiquidityForAmount0,
  getLiquidityForAmount1,
  getSqrtPriceAtTick,
  maxUsableTick,
  minUsableTick,
  poolIdOf,
  priceDeviationBps,
  ratioFromSqrtPrice,
  sqrtPriceFromRatio,
} from "../v4math";

// Reference values produced by the real v4-core / v4-periphery libraries (forge, solc 0.8.26).
describe("TickMath", () => {
  it("matches getSqrtPriceAtTick", () => {
    const vec: Array<[number, bigint]> = [
      [-887200, 4310618292n],
      [-200000, 3598751819609688046946419n],
      [-19780, 29470249696521793335657199812n],
      [-1, 79224201403219477170569942574n],
      [0, 79228162514264337593543950336n],
      [1, 79232123823359799118286999568n],
      [54820, 1228064684570496774092699300420n],
      [200000, 1744244129640337381386292603617838n],
      [887220, 1457652066949847389969617340386294118487833376468n],
    ];
    for (const [t, v] of vec) expect(getSqrtPriceAtTick(t)).toBe(v);
    expect(getSqrtPriceAtTick(MIN_TICK)).toBe(MIN_SQRT_PRICE);
    expect(getSqrtPriceAtTick(MAX_TICK)).toBe(MAX_SQRT_PRICE);
  });

  it("usable tick bounds", () => {
    expect(minUsableTick(60)).toBe(-887220);
    expect(maxUsableTick(600)).toBe(886800);
    expect(minUsableTick(200)).toBe(-887200);
    expect(maxUsableTick(200)).toBe(887200);
  });
});

describe("liquidity math", () => {
  const p = 29471468557069329135939981967n; // MONTRA launch pool slot0 at block 14.64M
  const a = getSqrtPriceAtTick(minUsableTick(200));
  const b = getSqrtPriceAtTick(maxUsableTick(200));
  it("matches LiquidityAmounts and SqrtPriceMath", () => {
    const L = getLiquidityForAmount0(p, b, 10n ** 18n);
    expect(L).toBe(371982229825956761n);
    expect(getLiquidityForAmount1(a, p, 10n ** 18n)).toBe(2688300461201817404n);
    expect(getAmount0Delta(p, b, L, true)).toBe(999999999999999999n);
    expect(getAmount1Delta(a, p, L, true)).toBe(138370779306290916n);
    expect(getAmount0Delta(p, b, L, false)).toBe(999999999999999998n);
    expect(getAmount1Delta(a, p, L, false)).toBe(138370779306290915n);
  });

  it("fees from fee growth wrap mod 2^256", () => {
    expect(feesOwed(5n << 128n, 2n << 128n, 7n)).toBe(21n);
    expect(feesOwed(1n, (1n << 256n) - 1n, 1n << 128n)).toBe(2n);
  });
});

describe("prices", () => {
  it("sqrtPrice round trip", () => {
    expect(sqrtPriceFromRatio({ num: 1n, den: 1n })).toBe(Q96);
    const s = 1228064684570496774092699300420n;
    const back = sqrtPriceFromRatio(ratioFromSqrtPrice(s));
    expect(back).toBe(s);
    expect(sqrtPriceFromRatio({ num: 4n, den: 1n })).toBe(2n * Q96);
  });
  it("deviation in bps", () => {
    expect(priceDeviationBps(Q96, Q96)).toBe(0);
    const s101 = sqrtPriceFromRatio({ num: 101n, den: 100n });
    expect(Math.round(priceDeviationBps(s101, Q96))).toBe(100);
  });
});

describe("PoolKey", () => {
  const hook = "0x24DB6c3058E518Df626d07A79d7707Cbd804e000" as const;
  const montra = "0x063F7Cc5339f92a5FD7BaF3D22233044FdA1F327" as const;
  it("sorts currencies and derives spacing", () => {
    const k = buildPoolKey(montra, "0x0000000000000000000000000000000000000000", 10000, hook);
    expect(k.currency0).toBe("0x0000000000000000000000000000000000000000");
    expect(k.currency1).toBe(montra);
    expect(k.tickSpacing).toBe(200);
    expect(poolIdOf(k)).toBe("0x8417f734f5cc6d79a630824bae6c5aaf2edd35e6a57f197120269f7a6abdca5c");
  });
  it("decodes packed PositionInfo", () => {
    const enc = (t: number) => BigInt(t < 0 ? t + 0x1000000 : t);
    const info = (123n << 56n) | (enc(887200) << 32n) | (enc(-887200) << 8n);
    expect(decodePositionInfo(info)).toEqual({ tickLower: -887200, tickUpper: 887200 });
  });
});
