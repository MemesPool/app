import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAddress, type Address, type PublicClient } from "viem";
import { usePublicClient } from "wagmi";
import { erc20Abi } from "@/lib/abi/erc20";
import { feeTierHookAbi } from "@/lib/abi/feeTierHook";
import { stateViewAbi } from "@/lib/abi/v4views";
import { elysium, FEE_TIER_HOOK, NATIVE, PAIR_ASSETS, SQUAT_TOLERANCE_BPS, STATE_VIEW } from "@/lib/chain";
import { marketSqrtPrice, PriceError, readEligibility, readSlot0, readTokenPools, type Eligibility } from "@/lib/pools";
import { buildPoolKey, poolIdOf, priceDeviationBps } from "@/lib/v4math";
import type { HookPool, PairSymbol, PoolKey } from "@/shared/types";

export type SetupMode =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ineligible"; eligibility: Eligibility }
  | { kind: "open"; sqrtPriceX96: bigint }
  | { kind: "add"; sqrtPriceX96: bigint; deviationBps: number; liquidity: bigint }
  | { kind: "blocked"; deviationBps: number | null };

export interface PoolSetup {
  key: PoolKey;
  poolId: `0x${string}`;
  token: Address;
  pair: Address;
  tokenDecimals: number | null;
  eligibility: Eligibility | undefined;
  marketSqrtPriceX96: bigint | undefined;
  tokenPools: HookPool[] | undefined;
  tokenPoolsLoading: boolean;
  mode: SetupMode;
  refetch: () => void;
}

const REFRESH_MS = 20_000;

async function readPoolState(client: PublicClient, poolId: `0x${string}`) {
  const [slot0, liquidity, registered] = await Promise.all([
    readSlot0(client, poolId),
    client.readContract({ address: STATE_VIEW, abi: stateViewAbi, functionName: "getLiquidity", args: [poolId] }),
    client.readContract({ address: FEE_TIER_HOOK, abi: feeTierHookAbi, functionName: "isRegistered", args: [poolId] }),
  ]);
  return { sqrtPriceX96: slot0.sqrtPriceX96, liquidity, registered };
}

const errText = (e: unknown): string => (e instanceof PriceError ? e.message : "Could not read the on-chain price. Try again.");

/** Everything the open-pool panel needs for one token, pair and fee: eligibility, market price, squat check. */
export function usePoolSetup(tokenAddress: string, pairSymbol: PairSymbol, fee: number): PoolSetup {
  const client = usePublicClient({ chainId: elysium.id });
  const token = getAddress(tokenAddress);
  const pair = PAIR_ASSETS[pairSymbol];
  const key = useMemo(() => buildPoolKey(token, pair, fee, FEE_TIER_HOOK), [token, pair, fee]);
  const poolId = useMemo(() => poolIdOf(key), [key]);
  const enabled = Boolean(client);

  const elig = useQuery({ queryKey: ["eligibility", token], queryFn: () => readEligibility(client!, token), enabled });
  const decimals = useQuery({
    queryKey: ["decimals", token],
    queryFn: () => client!.readContract({ address: token, abi: erc20Abi, functionName: "decimals" }),
    enabled,
    staleTime: Infinity,
  });
  const market = useQuery({
    queryKey: ["market", token, pair, fee],
    queryFn: () => marketSqrtPrice(client!, token, pair, key),
    enabled,
    refetchInterval: REFRESH_MS,
  });
  const pool = useQuery({ queryKey: ["poolState", poolId], queryFn: () => readPoolState(client!, poolId), enabled, refetchInterval: REFRESH_MS });
  const pools = useQuery({ queryKey: ["tokenPools", token], queryFn: () => readTokenPools(client!, token), enabled });

  const mode = useMemo<SetupMode>(() => {
    if (pool.isError) return { kind: "error", message: "Could not read the pool. Try again." };
    if (!pool.data) return { kind: "loading" };
    const exists = pool.data.sqrtPriceX96 !== 0n;
    if (exists) {
      if (!pool.data.registered) return { kind: "blocked", deviationBps: null };
      if (market.isError) return { kind: "error", message: errText(market.error) };
      if (market.data === undefined) return { kind: "loading" };
      const dev = priceDeviationBps(pool.data.sqrtPriceX96, market.data);
      if (dev > SQUAT_TOLERANCE_BPS) return { kind: "blocked", deviationBps: dev };
      return { kind: "add", sqrtPriceX96: pool.data.sqrtPriceX96, deviationBps: dev, liquidity: pool.data.liquidity };
    }
    if (elig.isError) return { kind: "error", message: "Could not check eligibility. Try again." };
    if (!elig.data) return { kind: "loading" };
    if (!elig.data.eligible || elig.data.paused) return { kind: "ineligible", eligibility: elig.data };
    if (market.isError) return { kind: "error", message: errText(market.error) };
    if (market.data === undefined) return { kind: "loading" };
    return { kind: "open", sqrtPriceX96: market.data };
  }, [pool.isError, pool.data, market.isError, market.error, market.data, elig.isError, elig.data]);

  return {
    key,
    poolId,
    token,
    pair,
    tokenDecimals: decimals.data ?? null,
    eligibility: elig.data,
    marketSqrtPriceX96: market.data,
    tokenPools: pools.data,
    tokenPoolsLoading: pools.isLoading,
    mode,
    refetch: () => {
      void pool.refetch();
      void market.refetch();
      void elig.refetch();
      void pools.refetch();
    },
  };
}

/** Wallet balances for a set of currencies (address(0) = native HYPE). */
export function useBalances(owner: Address | undefined, currencies: Address[]) {
  const client = usePublicClient({ chainId: elysium.id });
  return useQuery({
    queryKey: ["balances", owner, ...currencies],
    enabled: Boolean(client && owner),
    refetchInterval: REFRESH_MS,
    queryFn: async () => {
      const out: Record<string, bigint> = {};
      await Promise.all(
        currencies.map(async (c) => {
          out[c.toLowerCase()] =
            c === NATIVE
              ? await client!.getBalance({ address: owner! })
              : await client!.readContract({ address: c, abi: erc20Abi, functionName: "balanceOf", args: [owner!] });
        }),
      );
      return out;
    },
  });
}
