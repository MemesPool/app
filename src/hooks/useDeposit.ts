import { useCallback, useMemo, useState } from "react";
import { parseUnits } from "viem";
import { GAS_RESERVE_WEI, NATIVE } from "@/lib/chain";
import { toInputAmount } from "@/lib/format";
import { fullRange, getAmountsForLiquidity, liquidityForSide, withSlippage } from "@/lib/v4math";
import type { PoolKey } from "@/shared/types";

export type Side = 0 | 1;

interface DepositArgs {
  key: PoolKey;
  sqrtPriceX96: bigint | null;
  decimals: [number, number] | null;
  symbols: [string, string];
  balances: [bigint, bigint] | null; // null when not connected
  /** Extra room on the computed (non-typed) side. 0 when we set the price ourselves. */
  otherSlippageBps: number;
}

export interface Deposit {
  texts: [string, string];
  setText: (side: Side, text: string) => void;
  setMax: (side: Side) => void;
  clear: () => void;
  tickLower: number;
  tickUpper: number;
  liquidity: bigint;
  need: [bigint, bigint];
  max: [bigint, bigint];
  error: string | null;
  ready: boolean;
}

function parse(text: string, decimals: number): bigint | null {
  if (!text || text === ".") return null;
  try {
    return parseUnits(text, decimals);
  } catch {
    return null;
  }
}

/** Full-range deposit math: the typed side sets the liquidity, the other side follows from the price. */
export function useDeposit({ key, sqrtPriceX96, decimals, symbols, balances, otherSlippageBps }: DepositArgs): Deposit {
  const [anchor, setAnchor] = useState<{ side: Side; text: string }>({ side: 0, text: "" });
  const { tickLower, tickUpper } = useMemo(() => fullRange(key.tickSpacing), [key.tickSpacing]);
  const native0 = key.currency0 === NATIVE;

  const calc = useMemo(() => {
    const empty = { liquidity: 0n, need: [0n, 0n] as [bigint, bigint], max: [0n, 0n] as [bigint, bigint], other: "", error: null as string | null };
    if (!sqrtPriceX96 || !decimals) return empty;
    const raw = parse(anchor.text, decimals[anchor.side]);
    if (raw === null || raw === 0n) return empty;
    const liquidity = liquidityForSide(anchor.side, raw, sqrtPriceX96, tickLower, tickUpper);
    if (liquidity === 0n) return { ...empty, error: "Amount is too small." };
    const amounts = getAmountsForLiquidity(sqrtPriceX96, tickLower, tickUpper, liquidity, true);
    const need: [bigint, bigint] = [amounts.amount0, amounts.amount1];
    const o: Side = anchor.side === 0 ? 1 : 0;
    const max: [bigint, bigint] = [0n, 0n];
    max[anchor.side] = raw;
    max[o] = otherSlippageBps > 0 ? withSlippage(need[o], otherSlippageBps) : need[o];
    let error: string | null = null;
    if (balances) {
      for (const i of [0, 1] as const) {
        if (need[i] > balances[i]) error ??= `Not enough ${symbols[i]}.`;
        else if (max[i] > balances[i]) max[i] = balances[i];
      }
    }
    return { liquidity, need, max, other: toInputAmount(need[o], decimals[o]), error };
  }, [anchor, sqrtPriceX96, decimals, tickLower, tickUpper, otherSlippageBps, balances, symbols]);

  const setText = useCallback((side: Side, text: string) => setAnchor({ side, text }), []);
  const clear = useCallback(() => setAnchor((a) => ({ side: a.side, text: "" })), []);
  const setMax = useCallback(
    (side: Side) => {
      if (!balances || !decimals) return;
      let bal = balances[side];
      if (side === 0 && native0) bal = bal > GAS_RESERVE_WEI ? bal - GAS_RESERVE_WEI : 0n;
      setAnchor({ side, text: toInputAmount(bal, decimals[side], decimals[side]) });
    },
    [balances, decimals, native0],
  );

  const texts: [string, string] = anchor.side === 0 ? [anchor.text, calc.other] : [calc.other, anchor.text];
  return {
    texts,
    setText,
    setMax,
    clear,
    tickLower,
    tickUpper,
    liquidity: calc.liquidity,
    need: calc.need,
    max: calc.max,
    error: calc.error,
    ready: calc.liquidity > 0n && calc.error === null,
  };
}
