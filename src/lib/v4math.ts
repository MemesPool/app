// Pure Uniswap v4 math, ported 1:1 from v4-core (TickMath, SqrtPriceMath) and v4-periphery (LiquidityAmounts).
// Everything is bigint and integer-exact so the numbers match the contracts.
import { encodeAbiParameters, keccak256, type Address, type Hex } from "viem";
import type { PoolKey } from "@/shared/types";

export const Q96 = 1n << 96n;
export const Q128 = 1n << 128n;
export const Q192 = 1n << 192n;
const MAX_U256 = (1n << 256n) - 1n;

export const MIN_TICK = -887272;
export const MAX_TICK = 887272;
export const MIN_SQRT_PRICE = 4295128739n;
export const MAX_SQRT_PRICE = 1461446703485210103287273052203988822378723970342n;

const TICK_MULTIPLIERS: readonly bigint[] = [
  0xfff97272373d413259a46990580e213an,
  0xfff2e50f5f656932ef12357cf3c7fdccn,
  0xffe5caca7e10e4e61c3624eaa0941cd0n,
  0xffcb9843d60f6159c9db58835c926644n,
  0xff973b41fa98c081472e6896dfb254c0n,
  0xff2ea16466c96a3843ec78b326b52861n,
  0xfe5dee046a99a2a811c461f1969c3053n,
  0xfcbe86c7900a88aedcffc83b479aa3a4n,
  0xf987a7253ac413176f2b074cf7815e54n,
  0xf3392b0822b70005940c7a398e4b70f3n,
  0xe7159475a2c29b7443b29c7fa6e889d9n,
  0xd097f3bdfd2022b8845ad8f792aa5825n,
  0xa9f746462d870fdf8a65dc1f90e061e5n,
  0x70d869a156d2a1b890bb3df62baf32f7n,
  0x31be135f97d08fd981231505542fcfa6n,
  0x9aa508b5b7a84e1c677de54f3e99bc9n,
  0x5d6af8dedb81196699c329225ee604n,
  0x2216e584f5fa1ea926041bedfe98n,
  0x48a170391f7dc42444e8fa2n,
];

/** TickMath.getSqrtPriceAtTick. */
export function getSqrtPriceAtTick(tick: number): bigint {
  const abs = Math.abs(tick);
  if (!Number.isInteger(tick) || abs > MAX_TICK) throw new Error(`Invalid tick ${tick}`);
  let price = abs & 1 ? 0xfffcb933bd6fad37aa2d162d1a594001n : 1n << 128n;
  for (let i = 0; i < TICK_MULTIPLIERS.length; i++) {
    if (abs & (2 << i)) price = (price * TICK_MULTIPLIERS[i]) >> 128n;
  }
  if (tick > 0) price = MAX_U256 / price;
  return (price + 0xffffffffn) >> 32n;
}

/** TickMath.minUsableTick / maxUsableTick (Solidity division truncates toward zero). */
export const minUsableTick = (spacing: number): number => Math.trunc(MIN_TICK / spacing) * spacing;
export const maxUsableTick = (spacing: number): number => Math.trunc(MAX_TICK / spacing) * spacing;

export function fullRange(spacing: number): { tickLower: number; tickUpper: number } {
  return { tickLower: minUsableTick(spacing), tickUpper: maxUsableTick(spacing) };
}

const divUp = (a: bigint, b: bigint): bigint => (a % b === 0n ? a / b : a / b + 1n);
const mulDivUp = (a: bigint, b: bigint, d: bigint): bigint => divUp(a * b, d);
const sortPair = (a: bigint, b: bigint): [bigint, bigint] => (a > b ? [b, a] : [a, b]);

/** SqrtPriceMath.getAmount0Delta(sqrtA, sqrtB, liquidity, roundUp). */
export function getAmount0Delta(sqrtA: bigint, sqrtB: bigint, liquidity: bigint, roundUp: boolean): bigint {
  const [lo, hi] = sortPair(sqrtA, sqrtB);
  if (lo === 0n) throw new Error("InvalidPrice");
  const n1 = liquidity << 96n;
  const n2 = hi - lo;
  return roundUp ? divUp(mulDivUp(n1, n2, hi), lo) : (n1 * n2) / hi / lo;
}

/** SqrtPriceMath.getAmount1Delta(sqrtA, sqrtB, liquidity, roundUp). */
export function getAmount1Delta(sqrtA: bigint, sqrtB: bigint, liquidity: bigint, roundUp: boolean): bigint {
  const [lo, hi] = sortPair(sqrtA, sqrtB);
  return roundUp ? mulDivUp(liquidity, hi - lo, Q96) : (liquidity * (hi - lo)) / Q96;
}

/** LiquidityAmounts.getLiquidityForAmount0. */
export function getLiquidityForAmount0(sqrtA: bigint, sqrtB: bigint, amount0: bigint): bigint {
  const [lo, hi] = sortPair(sqrtA, sqrtB);
  const intermediate = (lo * hi) / Q96;
  return (amount0 * intermediate) / (hi - lo);
}

/** LiquidityAmounts.getLiquidityForAmount1. */
export function getLiquidityForAmount1(sqrtA: bigint, sqrtB: bigint, amount1: bigint): bigint {
  const [lo, hi] = sortPair(sqrtA, sqrtB);
  return (amount1 * Q96) / (hi - lo);
}

/**
 * Token amounts the PoolManager charges (roundUp) or pays out (round down) for `liquidity`
 * in [tickLower, tickUpper] at the current `sqrtPriceX96` (Pool.modifyLiquidity).
 */
export function getAmountsForLiquidity(
  sqrtPriceX96: bigint,
  tickLower: number,
  tickUpper: number,
  liquidity: bigint,
  roundUp: boolean,
): { amount0: bigint; amount1: bigint } {
  const sa = getSqrtPriceAtTick(tickLower);
  const sb = getSqrtPriceAtTick(tickUpper);
  if (sqrtPriceX96 <= sa) return { amount0: getAmount0Delta(sa, sb, liquidity, roundUp), amount1: 0n };
  if (sqrtPriceX96 >= sb) return { amount0: 0n, amount1: getAmount1Delta(sa, sb, liquidity, roundUp) };
  return {
    amount0: getAmount0Delta(sqrtPriceX96, sb, liquidity, roundUp),
    amount1: getAmount1Delta(sa, sqrtPriceX96, liquidity, roundUp),
  };
}

/** Liquidity for one side's amount in the range at the current price (in-range position). */
export function liquidityForSide(
  side: 0 | 1,
  amount: bigint,
  sqrtPriceX96: bigint,
  tickLower: number,
  tickUpper: number,
): bigint {
  const sa = getSqrtPriceAtTick(tickLower);
  const sb = getSqrtPriceAtTick(tickUpper);
  return side === 0 ? getLiquidityForAmount0(sqrtPriceX96, sb, amount) : getLiquidityForAmount1(sa, sqrtPriceX96, amount);
}

/** Integer square root (floor). */
export function isqrt(n: bigint): bigint {
  if (n < 0n) throw new Error("negative");
  if (n < 2n) return n;
  // Newton from a power of two above the root converges monotonically down to the floor.
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y >= x) break;
    x = y;
  }
  return x;
}

/** A price as an exact fraction: `num / den` raw units of the quote per raw unit of the base. */
export interface Ratio {
  num: bigint;
  den: bigint;
}

export const ratioMul = (a: Ratio, b: Ratio): Ratio => ({ num: a.num * b.num, den: a.den * b.den });
export const ratioDiv = (a: Ratio, b: Ratio): Ratio => ({ num: a.num * b.den, den: a.den * b.num });
export const ratioInv = (a: Ratio): Ratio => ({ num: a.den, den: a.num });

/** Pool price as currency1 per currency0 (raw units). */
export const ratioFromSqrtPrice = (sqrtPriceX96: bigint): Ratio => ({ num: sqrtPriceX96 * sqrtPriceX96, den: Q192 });

/** sqrtPriceX96 = floor(sqrt(price * 2^192)) for price = currency1 / currency0 in raw units. */
export function sqrtPriceFromRatio(r: Ratio): bigint {
  if (r.num <= 0n || r.den <= 0n) throw new Error("Price must be positive");
  const s = isqrt((r.num << 192n) / r.den);
  if (s < MIN_SQRT_PRICE || s >= MAX_SQRT_PRICE) throw new Error("Price out of range");
  return s;
}

/** |a/b - 1| in basis points for two sqrtPrices, compared as prices. */
export function priceDeviationBps(sqrtA: bigint, sqrtB: bigint): number {
  const a = sqrtA * sqrtA;
  const b = sqrtB * sqrtB;
  const diff = a > b ? a - b : b - a;
  return Number((diff * 1_000_000n) / b) / 100;
}

/** Ratio to float, for display only. */
export function ratioToNumber(r: Ratio, decBase = 18, decQuote = 18): number {
  if (r.den === 0n) return Number.NaN;
  // Keep 18 significant digits of precision before converting.
  const scaled = (r.num * 10n ** 36n) / r.den;
  return (Number(scaled) / 1e36) * 10 ** (decBase - decQuote);
}

/** Sorts the two currencies the way the PoolManager requires (numerically). */
export function sortCurrencies(a: Address, b: Address): [Address, Address] {
  return BigInt(a) < BigInt(b) ? [a, b] : [b, a];
}

/** Local mirror of FeeTierHook.buildPoolKey. */
export function buildPoolKey(token: Address, pair: Address, fee: number, hooks: Address, divisor = 50): PoolKey {
  if (token.toLowerCase() === pair.toLowerCase()) throw new Error("SameAddress");
  const [currency0, currency1] = sortCurrencies(token, pair);
  return { currency0, currency1, fee, tickSpacing: Math.floor(fee / divisor), hooks };
}

const POOL_KEY_ABI = [
  { type: "address" },
  { type: "address" },
  { type: "uint24" },
  { type: "int24" },
  { type: "address" },
] as const;

/** PoolId = keccak256(abi.encode(key)). */
export function poolIdOf(key: PoolKey): Hex {
  return keccak256(encodeAbiParameters(POOL_KEY_ABI, [key.currency0, key.currency1, key.fee, key.tickSpacing, key.hooks]));
}

/** Uncollected fees from fee growth (Position.update, mod 2^256). */
export function feesOwed(feeGrowthInsideX128: bigint, feeGrowthInsideLastX128: bigint, liquidity: bigint): bigint {
  const delta = (feeGrowthInsideX128 - feeGrowthInsideLastX128 + (1n << 256n)) % (1n << 256n);
  return (delta * liquidity) / Q128;
}

/** PositionInfo is packed: poolId(200) | tickUpper(24) | tickLower(24) | hasSubscriber(8). */
export function decodePositionInfo(info: bigint): { tickLower: number; tickUpper: number } {
  const toInt24 = (v: bigint): number => {
    const x = Number(v & 0xffffffn);
    return x >= 0x800000 ? x - 0x1000000 : x;
  };
  return { tickLower: toInt24(info >> 8n), tickUpper: toInt24(info >> 32n) };
}

/** amount * (10000 + bps) / 10000, rounded up. */
export const withSlippage = (amount: bigint, bps: number): bigint => divUp(amount * BigInt(10_000 + bps), 10_000n);
