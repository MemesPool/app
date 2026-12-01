import { defineChain, type Address, type Hex } from "viem";
import type { PairSymbol } from "@/shared/types";

/** Elysium mainnet. Native gas token is HYPE (18 decimals). */
export const elysium = defineChain({
  id: 99901,
  name: "Elysium",
  nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.elysium.kinetiq.xyz"] } },
  blockExplorers: { default: { name: "Elysium Explorer", url: "https://elysium.kinetiq.xyz" } },
  contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } },
});

export const EXPLORER = elysium.blockExplorers.default.url;
export const txUrl = (hash: Hex): string => `${EXPLORER}/tx/${hash}`;
export const addressUrl = (addr: Address): string => `${EXPLORER}/address/${addr}`;

/** Our contracts (contracts/deployments/elysium.json). */
export const FEE_TIER_HOOK: Address = "0x24DB6c3058E518Df626d07A79d7707Cbd804e000";
export const LAUNCH_STAGE_VERIFIER: Address = "0xaB249c3bf80027139f5318350E9bC6d33f12D7f3";
/** First block of our deployment (verifier CREATE); log scans start here. */
export const DEPLOY_BLOCK = 14_639_202n;

/** Official Uniswap v4 deployment on Elysium (contracts/script/lib/ElysiumAddresses.sol). */
export const POOL_MANAGER: Address = "0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1";
export const POSITION_MANAGER: Address = "0x1d1C51b9d07fD27d36412A2b66CC23D19Eb3E518";
export const STATE_VIEW: Address = "0x27eD73aE0652fdCf71d6793412A7525f32bE9dfE";
export const PERMIT2: Address = "0x000000000022D473030F116dDEE9F6B43aC78BA3";

/** Launchpad hook every approved launch pool uses. */
export const LAUNCH_HOOK: Address = "0x6b1216A40B65c83e9c9e18a562C446697B8cf8EC";

export const NATIVE: Address = "0x0000000000000000000000000000000000000000";
export const KNTQ: Address = "0xe45a355d9e9cAd2aD85F2d03E3eE3102A036acF0";
export const MONTRA: Address = "0x063F7Cc5339f92a5FD7BaF3D22233044FdA1F327";

export const PAIR_ASSETS: Record<PairSymbol, Address> = { HYPE: NATIVE, KNTQ, MONTRA };
export const PAIR_SYMBOLS: readonly PairSymbol[] = ["HYPE", "KNTQ", "MONTRA"];

/**
 * On-chain KNTQ/HYPE reference: the two deepest plain (hookless) native HYPE/KNTQ v4 pools.
 * The price is taken from the first and must agree with the second within REF_AGREEMENT_BPS.
 */
export const KNTQ_HYPE_REF_POOLS: readonly Hex[] = [
  "0xf9b8a9101438145d62c9f03156b203c6c573931167e2d36f9061a32575706c8a", // fee 0.3%, spacing 60
  "0xc96bfd21d36f8e7252f0d80fcb5f3bcacdf47c8b927b20711104713ebeb383ac", // fee 1%, spacing 200
];
export const REF_AGREEMENT_BPS = 300;

/** Fee grid of the hook (pips). tickSpacing = fee / 50. */
export const FEE_MIN = 3000;
export const FEE_MAX = 30000;
export const FEE_STEP = 1000;
export const TICK_SPACING_DIVISOR = 50;

/** An existing pool whose price is further than this from market is treated as squatted. */
export const SQUAT_TOLERANCE_BPS = 200;
/** Slippage on the non-anchor side when adding to an existing pool. */
export const ADD_SLIPPAGE_BPS = 50;
/** HYPE kept back for gas when using MAX on the native side. */
export const GAS_RESERVE_WEI = 5_000_000_000_000_000n; // 0.005 HYPE
/** Permit2 allowance lifetime for the PositionManager. */
export const PERMIT2_EXPIRY_SECONDS = 60 * 60 * 24;
export const TX_DEADLINE_SECONDS = 60 * 20;

/** Optional WalletConnect project id (never hardcoded). */
export const WC_PROJECT_ID: string | undefined = import.meta.env?.VITE_WC_PROJECT_ID || undefined;
