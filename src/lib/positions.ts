// Reads the connected wallet's PositionManager NFTs in FeeTierHook pools, with live amounts and unclaimed fees.
import { getAddress, isAddressEqual, numberToHex, parseAbiItem, type Address, type PublicClient } from "viem";
import { erc20Abi } from "./abi/erc20";
import { positionManagerAbi } from "./abi/positionManager";
import { stateViewAbi } from "./abi/v4views";
import { DEPLOY_BLOCK, FEE_TIER_HOOK, MONTRA, NATIVE, POSITION_MANAGER, STATE_VIEW } from "./chain";
import { pairSymbolOf, readSlot0 } from "./pools";
import { decodePositionInfo, feesOwed, getAmountsForLiquidity, poolIdOf } from "./v4math";
import type { LpPosition, PoolKey } from "@/shared/types";

const TRANSFER = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 indexed id)");
const CHUNK = 2_000_000n;

/** Token ids ever sent to `owner` since our deploy block. Falls back to chunked scans if the RPC limits ranges. */
async function receivedTokenIds(client: PublicClient, owner: Address): Promise<bigint[]> {
  const ids = new Set<bigint>();
  const add = (logs: Array<{ args: { id?: bigint } }>) => logs.forEach((l) => l.args.id !== undefined && ids.add(l.args.id));
  try {
    add(await client.getLogs({ address: POSITION_MANAGER, event: TRANSFER, args: { to: owner }, fromBlock: DEPLOY_BLOCK, toBlock: "latest" }));
  } catch {
    const latest = await client.getBlockNumber();
    for (let from = DEPLOY_BLOCK; from <= latest; from += CHUNK) {
      const to = from + CHUNK - 1n > latest ? latest : from + CHUNK - 1n;
      add(await client.getLogs({ address: POSITION_MANAGER, event: TRANSFER, args: { to: owner }, fromBlock: from, toBlock: to }));
    }
  }
  return [...ids].sort((a, b) => (a < b ? 1 : -1));
}

async function tokenMeta(client: PublicClient, addr: Address): Promise<{ symbol: string; decimals: number }> {
  const sym = pairSymbolOf(addr);
  if (sym) return { symbol: sym, decimals: 18 };
  const [symbol, decimals] = await Promise.all([
    client.readContract({ address: addr, abi: erc20Abi, functionName: "symbol" }),
    client.readContract({ address: addr, abi: erc20Abi, functionName: "decimals" }),
  ]);
  return { symbol, decimals };
}

/** Launch-token side of a key: the side that is not a pair asset (MONTRA when both are). */
function tokenSideOf(key: PoolKey): Address {
  const p0 = pairSymbolOf(key.currency0) !== null;
  const p1 = pairSymbolOf(key.currency1) !== null;
  if (p0 && !p1) return key.currency1;
  if (p1 && !p0) return key.currency0;
  return isAddressEqual(key.currency0, MONTRA) ? key.currency0 : key.currency1;
}

export async function readPositions(client: PublicClient, owner: Address, hook: Address = FEE_TIER_HOOK): Promise<LpPosition[]> {
  const ids = await receivedTokenIds(client, owner);
  if (ids.length === 0) return [];
  const base = await client.multicall({
    contracts: ids.flatMap((id) => [
      { address: POSITION_MANAGER, abi: positionManagerAbi, functionName: "ownerOf", args: [id] } as const,
      { address: POSITION_MANAGER, abi: positionManagerAbi, functionName: "getPoolAndPositionInfo", args: [id] } as const,
      { address: POSITION_MANAGER, abi: positionManagerAbi, functionName: "getPositionLiquidity", args: [id] } as const,
    ]),
  });
  const mine: Array<{ tokenId: bigint; key: PoolKey; info: bigint; liquidity: bigint }> = [];
  ids.forEach((tokenId, i) => {
    const [own, pi, liq] = [base[i * 3], base[i * 3 + 1], base[i * 3 + 2]];
    if (own.status !== "success" || pi.status !== "success" || liq.status !== "success") return;
    if (!isAddressEqual(own.result as Address, owner)) return;
    const [k, info] = pi.result as readonly [{ currency0: Address; currency1: Address; fee: number; tickSpacing: number; hooks: Address }, bigint];
    if (!isAddressEqual(k.hooks, hook)) return;
    mine.push({ tokenId, key: { currency0: getAddress(k.currency0), currency1: getAddress(k.currency1), fee: k.fee, tickSpacing: k.tickSpacing, hooks: getAddress(k.hooks) }, info, liquidity: liq.result as bigint });
  });

  const metaCache = new Map<string, Promise<{ symbol: string; decimals: number }>>();
  const meta = (a: Address) => {
    const k = a.toLowerCase();
    if (!metaCache.has(k)) metaCache.set(k, tokenMeta(client, a));
    return metaCache.get(k)!;
  };

  return Promise.all(
    mine.map(async ({ tokenId, key, info, liquidity }) => {
      const poolId = poolIdOf(key);
      const { tickLower, tickUpper } = decodePositionInfo(info);
      const salt = numberToHex(tokenId, { size: 32 });
      const [slot0, poolLiquidity, posInfo, growth, m0, m1] = await Promise.all([
        readSlot0(client, poolId),
        client.readContract({ address: STATE_VIEW, abi: stateViewAbi, functionName: "getLiquidity", args: [poolId] }),
        client.readContract({ address: STATE_VIEW, abi: stateViewAbi, functionName: "getPositionInfo", args: [poolId, POSITION_MANAGER, tickLower, tickUpper, salt] }),
        client.readContract({ address: STATE_VIEW, abi: stateViewAbi, functionName: "getFeeGrowthInside", args: [poolId, tickLower, tickUpper] }),
        meta(key.currency0),
        meta(key.currency1),
      ]);
      const [posLiq, last0, last1] = posInfo;
      const amounts = liquidity > 0n ? getAmountsForLiquidity(slot0.sqrtPriceX96, tickLower, tickUpper, liquidity, false) : { amount0: 0n, amount1: 0n };
      const token = tokenSideOf(key);
      const pair = isAddressEqual(token, key.currency0) ? key.currency1 : key.currency0;
      return {
        tokenId,
        poolId,
        key,
        tickLower,
        tickUpper,
        liquidity,
        sqrtPriceX96: slot0.sqrtPriceX96,
        amount0: amounts.amount0,
        amount1: amounts.amount1,
        fees0: feesOwed(growth[0], last0, posLiq),
        fees1: feesOwed(growth[1], last1, posLiq),
        poolLiquidity,
        token: getAddress(token),
        tokenIsCurrency0: isAddressEqual(token, key.currency0),
        pairSymbol: pairSymbolOf(pair),
        symbols: [m0.symbol, m1.symbol],
        decimals: [m0.decimals, m1.decimals],
      } satisfies LpPosition;
    }),
  );
}

export const isNativeKey = (key: PoolKey): boolean => isAddressEqual(key.currency0, NATIVE);
