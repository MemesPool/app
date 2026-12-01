// PositionManager call builders. Encodings mirror contracts/test/fork/ForkBase.sol exactly.
import { encodeAbiParameters, encodeFunctionData, encodePacked, isAddressEqual, type Address, type Hex } from "viem";
import { positionManagerAbi } from "./abi/positionManager";
import { NATIVE, POSITION_MANAGER } from "./chain";
import type { PoolKey } from "@/shared/types";

/** v4-periphery Actions. */
export const Actions = {
  INCREASE_LIQUIDITY: 0x00,
  DECREASE_LIQUIDITY: 0x01,
  MINT_POSITION: 0x02,
  BURN_POSITION: 0x03,
  SETTLE_PAIR: 0x0d,
  TAKE_PAIR: 0x11,
  CLOSE_CURRENCY: 0x12,
  SWEEP: 0x14,
} as const;

const POOL_KEY_TUPLE = {
  type: "tuple",
  components: [
    { name: "currency0", type: "address" },
    { name: "currency1", type: "address" },
    { name: "fee", type: "uint24" },
    { name: "tickSpacing", type: "int24" },
    { name: "hooks", type: "address" },
  ],
} as const;

export interface PmCall {
  to: Address;
  data: Hex;
  value: bigint;
}

const isNative = (key: PoolKey): boolean => isAddressEqual(key.currency0, NATIVE);

function actionBytes(list: number[]): Hex {
  return encodePacked(
    list.map(() => "uint8" as const),
    list,
  );
}

/** abi.encode(bytes actions, bytes[] params) */
function unlockData(actions: number[], params: Hex[]): Hex {
  return encodeAbiParameters([{ type: "bytes" }, { type: "bytes[]" }], [actionBytes(actions), params]);
}

const currencyPair = (key: PoolKey): Hex => encodeAbiParameters([{ type: "address" }, { type: "address" }], [key.currency0, key.currency1]);
const takePair = (key: PoolKey, to: Address): Hex =>
  encodeAbiParameters([{ type: "address" }, { type: "address" }, { type: "address" }], [key.currency0, key.currency1, to]);
const sweepNative = (to: Address): Hex => encodeAbiParameters([{ type: "address" }, { type: "address" }], [NATIVE, to]);

function modifyLiquiditiesData(actions: number[], params: Hex[], deadline: bigint): Hex {
  return encodeFunctionData({ abi: positionManagerAbi, functionName: "modifyLiquidities", args: [unlockData(actions, params), deadline] });
}

export interface MintArgs {
  key: PoolKey;
  tickLower: number;
  tickUpper: number;
  liquidity: bigint;
  amount0Max: bigint;
  amount1Max: bigint;
  owner: Address;
  deadline: bigint;
  /** When set, the pool is initialized at this price in the same transaction. */
  initSqrtPriceX96: bigint | null;
}

/** MINT_POSITION + SETTLE_PAIR (+ SWEEP native), optionally preceded by initializePool, through multicall. */
export function buildMint(a: MintArgs): PmCall {
  const native = isNative(a.key);
  const mint = encodeAbiParameters(
    [POOL_KEY_TUPLE, { type: "int24" }, { type: "int24" }, { type: "uint256" }, { type: "uint128" }, { type: "uint128" }, { type: "address" }, { type: "bytes" }],
    [a.key, a.tickLower, a.tickUpper, a.liquidity, a.amount0Max, a.amount1Max, a.owner, "0x"],
  );
  const actions: number[] = [Actions.MINT_POSITION, Actions.SETTLE_PAIR];
  const params: Hex[] = [mint, currencyPair(a.key)];
  if (native) {
    actions.push(Actions.SWEEP);
    params.push(sweepNative(a.owner));
  }
  const modify = modifyLiquiditiesData(actions, params, a.deadline);
  const value = native ? a.amount0Max : 0n;
  if (a.initSqrtPriceX96 === null) return { to: POSITION_MANAGER, data: modify, value };
  const init = encodeFunctionData({ abi: positionManagerAbi, functionName: "initializePool", args: [a.key, a.initSqrtPriceX96] });
  return { to: POSITION_MANAGER, data: encodeFunctionData({ abi: positionManagerAbi, functionName: "multicall", args: [[init, modify]] }), value };
}

export interface IncreaseArgs {
  tokenId: bigint;
  key: PoolKey;
  liquidity: bigint;
  amount0Max: bigint;
  amount1Max: bigint;
  owner: Address;
  deadline: bigint;
}

/**
 * INCREASE_LIQUIDITY + CLOSE_CURRENCY x2 (+ SWEEP native). CLOSE instead of SETTLE_PAIR because uncollected fees
 * are credited on increase and can leave a positive delta, which SETTLE_PAIR rejects.
 */
export function buildIncrease(a: IncreaseArgs): PmCall {
  const native = isNative(a.key);
  const inc = encodeAbiParameters(
    [{ type: "uint256" }, { type: "uint256" }, { type: "uint128" }, { type: "uint128" }, { type: "bytes" }],
    [a.tokenId, a.liquidity, a.amount0Max, a.amount1Max, "0x"],
  );
  const one = (c: Address): Hex => encodeAbiParameters([{ type: "address" }], [c]);
  const actions: number[] = [Actions.INCREASE_LIQUIDITY, Actions.CLOSE_CURRENCY, Actions.CLOSE_CURRENCY];
  const params: Hex[] = [inc, one(a.key.currency0), one(a.key.currency1)];
  if (native) {
    actions.push(Actions.SWEEP);
    params.push(sweepNative(a.owner));
  }
  return { to: POSITION_MANAGER, data: modifyLiquiditiesData(actions, params, a.deadline), value: native ? a.amount0Max : 0n };
}

export interface DecreaseArgs {
  tokenId: bigint;
  key: PoolKey;
  liquidity: bigint; // 0 = collect fees only
  amount0Min: bigint;
  amount1Min: bigint;
  recipient: Address;
  deadline: bigint;
  burn: boolean;
}

/** DECREASE_LIQUIDITY + TAKE_PAIR (+ BURN_POSITION), as in the fork test's _collect / _exitDecreaseThenBurn. */
export function buildDecrease(a: DecreaseArgs): PmCall {
  const dec = encodeAbiParameters(
    [{ type: "uint256" }, { type: "uint256" }, { type: "uint128" }, { type: "uint128" }, { type: "bytes" }],
    [a.tokenId, a.liquidity, a.amount0Min, a.amount1Min, "0x"],
  );
  const actions: number[] = [Actions.DECREASE_LIQUIDITY, Actions.TAKE_PAIR];
  const params: Hex[] = [dec, takePair(a.key, a.recipient)];
  if (a.burn) {
    actions.push(Actions.BURN_POSITION);
    params.push(encodeAbiParameters([{ type: "uint256" }, { type: "uint128" }, { type: "uint128" }, { type: "bytes" }], [a.tokenId, 0n, 0n, "0x"]));
  }
  return { to: POSITION_MANAGER, data: modifyLiquiditiesData(actions, params, a.deadline), value: 0n };
}

export const deadlineIn = (seconds: number): bigint => BigInt(Math.floor(Date.now() / 1000) + seconds);
