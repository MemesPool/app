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
  quoteUsd: number | null; // USD price of that pair asset, as sent with the token
  official: boolean; // the Montra token itself
  migrated: boolean; // completed its launch curve and moved to open trading; required for a pool
  migrationProgressPct: number | null; // 0..100
  migratedAt: string | null; // ISO
}

export type PairSymbol = "HYPE" | "KNTQ" | "MONTRA";

type Addr = `0x${string}`;

/** Uniswap v4 PoolKey (currencies sorted, address(0) = native HYPE). */
export interface PoolKey {
  currency0: Addr;
  currency1: Addr;
  fee: number;
  tickSpacing: number;
  hooks: Addr;
}

/** A pool registered in FeeTierHook, with its live state from StateView. */
export interface HookPool {
  poolId: Addr;
  key: PoolKey;
  token: Addr;
  pair: Addr;
  pairSymbol: PairSymbol | null;
  fee: number;
  sqrtPriceX96: bigint;
  liquidity: bigint;
  openedAt: number; // unix seconds
}

/** An LP position NFT of the connected wallet in one of our pools. */
export interface LpPosition {
  tokenId: bigint;
  poolId: Addr;
  key: PoolKey;
  tickLower: number;
  tickUpper: number;
  liquidity: bigint;
  sqrtPriceX96: bigint;
  amount0: bigint; // current principal, rounded down
  amount1: bigint;
  fees0: bigint; // uncollected
  fees1: bigint;
  poolLiquidity: bigint;
  token: Addr; // the launch token side
  tokenIsCurrency0: boolean;
  pairSymbol: PairSymbol | null;
  symbols: [string, string]; // currency0, currency1
  decimals: [number, number];
}
