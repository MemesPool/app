// On-chain reads: eligibility, market price (derived only from on-chain pools), our pool registry.
import { decodeFunctionResult, encodeFunctionData, getAddress, isAddressEqual, toFunctionSelector, type Address, type Hex, type PublicClient } from "viem";
import { feeTierHookAbi } from "./abi/feeTierHook";
import { launchStageVerifierAbi } from "./abi/launchStageVerifier";
import { launchHookAbi, launchTokenAbi, stateViewAbi } from "./abi/v4views";
import {
  FEE_TIER_HOOK,
  KNTQ,
  KNTQ_HYPE_REF_POOLS,
  LAUNCH_HOOK,
  LAUNCH_STAGE_VERIFIER,
  NATIVE,
  PAIR_ASSETS,
  REF_AGREEMENT_BPS,
  STATE_VIEW,
} from "./chain";
import {
  buildPoolKey,
  poolIdOf,
  priceDeviationBps,
  ratioDiv,
  ratioFromSqrtPrice,
  ratioInv,
  ratioMul,
  sqrtPriceFromRatio,
  type Ratio,
} from "./v4math";
import type { HookPool, PairSymbol, PoolKey } from "@/shared/types";

export class PriceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PriceError";
  }
}

const POOL_CONFIG_SELECTOR = toFunctionSelector("poolConfig(bytes32)");
const WORD_QUOTE_IS_CURRENCY0 = 4;

export const pairSymbolOf = (addr: Address): PairSymbol | null => {
  for (const [sym, a] of Object.entries(PAIR_ASSETS) as Array<[PairSymbol, Address]>) {
    if (isAddressEqual(a, addr)) return sym;
  }
  return null;
};

export async function readSlot0(client: PublicClient, poolId: Hex): Promise<{ sqrtPriceX96: bigint; tick: number; lpFee: number }> {
  const [sqrtPriceX96, tick, , lpFee] = await client.readContract({ address: STATE_VIEW, abi: stateViewAbi, functionName: "getSlot0", args: [poolId] });
  return { sqrtPriceX96, tick, lpFee };
}

/** A launch token's price in its launch pool's quote asset (raw quote units per raw token unit). */
export async function launchPrice(client: PublicClient, token: Address): Promise<{ quote: Address; price: Ratio }> {
  const [hook, poolId] = await Promise.all([
    client.readContract({ address: token, abi: launchTokenAbi, functionName: "hook" }),
    client.readContract({ address: token, abi: launchTokenAbi, functionName: "poolId" }),
  ]);
  if (!isAddressEqual(hook, LAUNCH_HOOK)) throw new PriceError("This token is not from a supported launchpad.");
  const [c0, c1, fee, tickSpacing, keyHooks] = await client.readContract({ address: hook, abi: launchHookAbi, functionName: "poolKey", args: [poolId] });
  const key: PoolKey = { currency0: c0, currency1: c1, fee, tickSpacing, hooks: keyHooks };
  if (poolIdOf(key) !== poolId || !isAddressEqual(keyHooks, hook)) throw new PriceError("Launch pool data does not match.");
  const cfg = await client.call({ to: hook, data: `${POOL_CONFIG_SELECTOR}${poolId.slice(2)}` as Hex });
  const raw = cfg.data ?? "0x";
  const word = raw.slice(2 + WORD_QUOTE_IS_CURRENCY0 * 64, 2 + (WORD_QUOTE_IS_CURRENCY0 + 1) * 64);
  if (word.length !== 64) throw new PriceError("Launch pool config unreadable.");
  const quoteIsC0 = BigInt(`0x${word}`) === 1n;
  const launched = quoteIsC0 ? c1 : c0;
  if (!isAddressEqual(launched, token)) throw new PriceError("Launch pool does not belong to this token.");
  const { sqrtPriceX96 } = await readSlot0(client, poolId);
  if (sqrtPriceX96 === 0n) throw new PriceError("Launch pool has no price.");
  const r = ratioFromSqrtPrice(sqrtPriceX96); // currency1 per currency0
  return quoteIsC0 ? { quote: c0, price: ratioInv(r) } : { quote: c1, price: r };
}

/** HYPE per KNTQ from the two deepest hookless HYPE/KNTQ v4 pools; they must agree. */
export async function kntqHypePrice(client: PublicClient): Promise<Ratio> {
  const reads = await Promise.all(
    KNTQ_HYPE_REF_POOLS.map(async (id) => {
      const [{ sqrtPriceX96 }, liquidity] = await Promise.all([
        readSlot0(client, id),
        client.readContract({ address: STATE_VIEW, abi: stateViewAbi, functionName: "getLiquidity", args: [id] }),
      ]);
      return { sqrtPriceX96, liquidity };
    }),
  );
  const [main, check] = reads;
  if (main.sqrtPriceX96 === 0n || main.liquidity === 0n) throw new PriceError("KNTQ price source is empty.");
  if (check.sqrtPriceX96 !== 0n && check.liquidity > 0n && priceDeviationBps(main.sqrtPriceX96, check.sqrtPriceX96) > REF_AGREEMENT_BPS) {
    throw new PriceError("KNTQ price sources disagree right now. Try again shortly.");
  }
  // Pools are HYPE(currency0)/KNTQ(currency1): price is KNTQ per HYPE.
  return ratioInv(ratioFromSqrtPrice(main.sqrtPriceX96));
}

/** Raw HYPE per raw unit of `asset`. */
async function hypeValue(client: PublicClient, asset: Address, depth = 0): Promise<Ratio> {
  if (isAddressEqual(asset, NATIVE)) return { num: 1n, den: 1n };
  if (isAddressEqual(asset, KNTQ)) return kntqHypePrice(client);
  if (depth > 2) throw new PriceError("Price route too long.");
  const { quote, price } = await launchPrice(client, asset);
  return ratioMul(price, await hypeValue(client, quote, depth + 1));
}

/** Market price of `token` in `pair` (raw pair units per raw token unit), on-chain only. */
export async function marketRatio(client: PublicClient, token: Address, pair: Address): Promise<Ratio> {
  const { quote, price } = await launchPrice(client, token);
  if (isAddressEqual(quote, pair)) return price;
  const [q, p] = await Promise.all([hypeValue(client, quote), hypeValue(client, pair)]);
  return ratioDiv(ratioMul(price, q), p);
}

/** sqrtPriceX96 for `key` at the token's market price. */
export async function marketSqrtPrice(client: PublicClient, token: Address, pair: Address, key: PoolKey): Promise<bigint> {
  const r = await marketRatio(client, token, pair);
  const c1PerC0 = isAddressEqual(key.currency0, token) ? r : ratioInv(r);
  return sqrtPriceFromRatio(c1PerC0);
}

export type EligibilityReason = "ok" | "paused" | "blocked" | "not-graduated" | "not-launch-token";

export interface Eligibility {
  eligible: boolean;
  paused: boolean;
  reason: EligibilityReason;
  stage: number | null;
}

export async function readEligibility(client: PublicClient, token: Address): Promise<Eligibility> {
  const [eligible, paused, blocked, inspect] = await Promise.all([
    client.readContract({ address: FEE_TIER_HOOK, abi: feeTierHookAbi, functionName: "isEligible", args: [token] }),
    client.readContract({ address: FEE_TIER_HOOK, abi: feeTierHookAbi, functionName: "openingPaused" }),
    client.readContract({ address: FEE_TIER_HOOK, abi: feeTierHookAbi, functionName: "isBlocked", args: [token] }),
    client.readContract({ address: LAUNCH_STAGE_VERIFIER, abi: launchStageVerifierAbi, functionName: "inspect", args: [token] }),
  ]);
  const [found, , , stage] = inspect;
  const reason: EligibilityReason = paused ? "paused" : eligible ? "ok" : blocked ? "blocked" : found ? "not-graduated" : "not-launch-token";
  return { eligible, paused, reason, stage: found ? Number(stage) : null };
}

/** Pools registered in our hook for `token`, with live state. */
export async function readTokenPools(client: PublicClient, token: Address): Promise<HookPool[]> {
  const ids = await client.readContract({ address: FEE_TIER_HOOK, abi: feeTierHookAbi, functionName: "getTokenPoolIds", args: [token, 0n, 500n] });
  return Promise.all(ids.map((id) => readHookPool(client, id)));
}

export async function readHookPool(client: PublicClient, poolId: Hex): Promise<HookPool> {
  const [rec, slot0, liquidity] = await Promise.all([
    client.readContract({ address: FEE_TIER_HOOK, abi: feeTierHookAbi, functionName: "poolRecord", args: [poolId] }),
    readSlot0(client, poolId),
    client.readContract({ address: STATE_VIEW, abi: stateViewAbi, functionName: "getLiquidity", args: [poolId] }),
  ]);
  const key = buildPoolKey(getAddress(rec.token), getAddress(rec.pair), rec.fee, FEE_TIER_HOOK);
  return {
    poolId,
    key,
    token: getAddress(rec.token),
    pair: getAddress(rec.pair),
    pairSymbol: pairSymbolOf(rec.pair),
    fee: rec.fee,
    sqrtPriceX96: slot0.sqrtPriceX96,
    liquidity,
    openedAt: Number(rec.openedAt),
  };
}

/** Number of our pools per token, one multicall. */
export async function readPoolCounts(client: PublicClient, tokens: Address[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (tokens.length === 0) return out;
  const res = await client.multicall({
    contracts: tokens.map((t) => ({ address: FEE_TIER_HOOK, abi: feeTierHookAbi, functionName: "tokenPoolCount", args: [t] }) as const),
  });
  res.forEach((r, i) => {
    if (r.status === "success") out.set(tokens[i].toLowerCase(), Number(r.result));
  });
  return out;
}

/** Preflight a key with the hook's own validation view. */
export async function checkKey(client: PublicClient, key: PoolKey): Promise<{ ok: boolean; reason: Hex }> {
  const data = encodeFunctionData({ abi: feeTierHookAbi, functionName: "checkKey", args: [key] });
  const res = await client.call({ to: FEE_TIER_HOOK, data });
  const [ok, reason] = decodeFunctionResult({ abi: feeTierHookAbi, functionName: "checkKey", data: res.data ?? "0x" });
  return { ok, reason };
}
