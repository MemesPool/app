import { useId, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { cn } from "@/lib/cn";
import { PondPeekMark } from "../PondPeek";
import { formatAmount, formatChange, formatCompactUsd, formatPrice, formatUsdAmount } from "@/lib/format";
import { elysium, PAIR_SYMBOLS } from "@/lib/chain";
import { buildMint, deadlineIn } from "@/lib/actions";
import { ADD_SLIPPAGE_BPS, TX_DEADLINE_SECONDS } from "@/lib/chain";
import { approvalSteps, pmStep } from "@/lib/txSteps";
import { ratioFromSqrtPrice, ratioInv, ratioToNumber } from "@/lib/v4math";
import { useBalances, usePoolSetup, type SetupMode } from "@/hooks/usePoolSetup";
import { useDeposit, type Side } from "@/hooks/useDeposit";
import { useTxFlow } from "@/hooks/useTxFlow";
import type { HookPool, MontraToken, PairSymbol } from "@/shared/types";
import { WalletButton } from "../wallet/WalletButton";
import { TokenLogo } from "./TokenLogo";
import { PairIcon } from "./PairIcon";
import { TxSteps } from "./TxSteps";

interface OpenPoolPanelProps {
  token: MontraToken | null;
}

const PAIRS = PAIR_SYMBOLS;
type PairAsset = PairSymbol;

const isPair = (v: string | null): v is PairAsset => PAIRS.some((p) => p === v);

const CHIPS = [3, 5, 10, 20, 30]; // tenths of a percent
const MIN_TENTHS = 3;
const MAX_TENTHS = 30;

const feeLabel = (tenths: number): string => `${(tenths / 10).toFixed(1)}%`;

/** Exchange rate with enough significant digits for tiny memecoin prices. */
function formatRate(n: number): string {
  if (n === 0) return "0";
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return n.toPrecision(4);
}
const chipLabel = (tenths: number): string => `${tenths / 10}%`;

/** Keeps only a plain decimal number while typing. */
const cleanAmount = (v: string): string => {
  const s = v.replace(/,/g, ".").replace(/[^\d.]/g, "");
  const i = s.indexOf(".");
  return i === -1 ? s : `${s.slice(0, i + 1)}${s.slice(i + 1).replace(/\./g, "")}`;
};

interface AmountFieldProps {
  label: string;
  unit: string;
  icon: ReactNode;
  value: string;
  onChange: (v: string) => void;
  balance?: string | null;
  onMax?: () => void;
  disabled?: boolean;
}

export function AmountField({ label, unit, icon, value, onChange, balance, onMax, disabled }: AmountFieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block truncate font-mono text-[0.68rem] uppercase tracking-[0.14em] text-bone/55">{label}</label>
      <div className={cn("field !px-3", disabled && "opacity-50")}>
        <input id={id} inputMode="decimal" autoComplete="off" placeholder="0.0" value={value} disabled={disabled} onChange={(e) => onChange(cleanAmount(e.target.value))} />
        <span className="flex max-w-[56%] shrink-0 items-center gap-1.5 font-mono text-[0.75rem] text-bone/70" title={unit}>
          {icon}
          <span className="truncate">{unit}</span>
        </span>
      </div>
      {balance !== undefined && (
        <p className="m-0 mt-1.5 flex items-center justify-between gap-2 font-mono text-[0.64rem] text-bone/50">
          <span className="truncate">Balance {balance ?? "n/a"}</span>
          {onMax && (
            <button type="button" className="cursor-pointer rounded-full border border-white/15 bg-transparent px-1.5 py-px font-mono text-[0.6rem] uppercase tracking-[0.1em] text-bone/75 hover:border-white/35 hover:text-bone disabled:cursor-not-allowed disabled:opacity-40" disabled={disabled} onClick={onMax}>
              Max
            </button>
          )}
        </p>
      )}
    </div>
  );
}

const ELIG_TEXT: Record<string, string> = {
  paused: "Opening new pools is paused right now.",
  blocked: "This token is blocked from new pools.",
  "not-graduated": "Not eligible yet: the token has not graduated on the launchpad.",
  "not-launch-token": "Not eligible: this is not a supported launchpad token.",
};

function Check() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7" /></svg>
  );
}

/** One line under the token header: on-chain eligibility. */
function EligibilityLine({ mode, stage }: { mode: SetupMode; stage: number | null | undefined }) {
  if (mode.kind === "loading") return <p className="m-0 font-mono text-[0.72rem] text-bone/50">Checking eligibility on chain…</p>;
  if (mode.kind === "ineligible") {
    return <p role="status" className="m-0 font-mono text-[0.72rem] text-coral">{ELIG_TEXT[mode.eligibility.paused ? "paused" : mode.eligibility.reason] ?? "Not eligible."}</p>;
  }
  if (mode.kind === "add" || mode.kind === "blocked") {
    return <p className="m-0 flex items-center gap-2 font-mono text-[0.72rem] text-[#9fd6ab]"><Check />Pool registered on chain</p>;
  }
  return (
    <p className="m-0 flex items-center gap-2 font-mono text-[0.72rem] text-[#9fd6ab]">
      <Check />
      Eligible{stage !== null && stage !== undefined ? ", graduated on the launchpad" : ""}
    </p>
  );
}

const feeText = (pips: number): string => `${(pips / 10000).toFixed(1)}%`;

/** Our pools that already exist for this token. Picking one selects its pair and fee. */
function ExistingPools({ pools, loading, current, onPick }: { pools: HookPool[] | undefined; loading: boolean; current: string; onPick: (p: HookPool) => void }) {
  if (loading) return <div className="skel h-9 w-full" aria-hidden="true" />;
  if (!pools || pools.length === 0) return <p className="m-0 font-mono text-[0.72rem] text-bone/50">No pools yet for this token. You can open the first one.</p>;
  return (
    <ul className="m-0 grid list-none gap-1.5 p-0">
      {pools.map((p) => {
        const active = p.poolId === current;
        return (
          <li key={p.poolId}>
            <button type="button" aria-pressed={active} onClick={() => onPick(p)} className={cn("flex w-full cursor-pointer items-center gap-2.5 rounded-[12px] border px-3 py-2 text-left font-mono text-[0.74rem] transition-colors", active ? "border-coral/60 bg-coral/10 text-bone" : "border-white/10 bg-white/[0.03] text-bone/80 hover:bg-white/[0.07]")}>
              <PairIcon symbol={p.pairSymbol ?? "?"} size={18} />
              <span className="flex-1">{p.pairSymbol ?? "?"} pair</span>
              <span className="rounded-full border border-white/16 px-2 py-0.5 text-[0.64rem]">{feeText(p.fee)}</span>
              <span className={cn("text-[0.64rem]", p.liquidity > 0n ? "text-[#9fd6ab]" : "text-bone/45")}>{p.liquidity > 0n ? "Has liquidity" : "Empty"}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function OpenPoolPanel({ token }: OpenPoolPanelProps) {
  if (!token) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-8 py-12 text-center">
        <PondPeekMark className="w-14 text-bone/50" />
        <p className="m-0 font-display text-[1.3rem] font-semibold tracking-[-0.02em]">Pick a token</p>
        <p className="m-0 max-w-[16rem] font-mono text-[0.8rem] text-bone/60">Choose a position from the list to set up its pool.</p>
      </div>
    );
  }
  return <TokenPoolPanel token={token} />;
}

function TokenPoolPanel({ token }: { token: MontraToken }) {
  const [tenths, setTenths] = useState(10);
  const [volume, setVolume] = useState("");
  const [choice, setChoice] = useState<{ address: string; pair: PairAsset } | null>(null);
  const sliderId = useId();
  const pairId = useId();
  const volId = useId();

  // MONTRA cannot be paired with itself. The choice resets when the token changes.
  const fallback: PairAsset = isPair(token.quote) && !(token.official && token.quote === "MONTRA") ? token.quote : "HYPE";
  const picked = choice && choice.address === token.address ? choice.pair : null;
  const pair: PairAsset = picked && !(token.official && picked === "MONTRA") ? picked : fallback;
  const volNum = Number.parseFloat(volume);
  const earned = Number.isFinite(volNum) && volNum > 0 ? (volNum * tenths) / 1000 : null;
  const pct = ((tenths - MIN_TENTHS) / (MAX_TENTHS - MIN_TENTHS)) * 100;
  const fee = tenths * 1000;

  const { address: owner, chainId } = useAccount();
  const onChain = Boolean(owner) && chainId === elysium.id;
  const qc = useQueryClient();
  const setup = usePoolSetup(token.address, pair, fee);
  const { key, mode } = setup;
  const tokenIsC0 = key.currency0 === setup.token;
  const tokenSide: Side = tokenIsC0 ? 0 : 1;
  const pairSide: Side = tokenIsC0 ? 1 : 0;
  const symbols: [string, string] = tokenIsC0 ? [token.symbol, pair] : [pair, token.symbol];
  const decimals: [number, number] | null = setup.tokenDecimals === null ? null : tokenIsC0 ? [setup.tokenDecimals, 18] : [18, setup.tokenDecimals];
  const balancesQ = useBalances(onChain ? owner : undefined, [key.currency0, key.currency1]);
  const balances = useMemo<[bigint, bigint] | null>(() => {
    const b = balancesQ.data;
    if (!b) return null;
    return [b[key.currency0.toLowerCase()] ?? 0n, b[key.currency1.toLowerCase()] ?? 0n];
  }, [balancesQ.data, key.currency0, key.currency1]);
  const price = mode.kind === "open" || mode.kind === "add" ? mode.sqrtPriceX96 : null;
  const deposit = useDeposit({ key, sqrtPriceX96: price, decimals, symbols, balances: onChain ? balances : null, otherSlippageBps: mode.kind === "add" ? ADD_SLIPPAGE_BPS : 0 });
  const flow = useTxFlow();

  // Token priced in the pair asset, from the price the transaction will use (display only).
  const shownSqrt = price ?? setup.marketSqrtPriceX96 ?? null;
  const tokenInPair =
    shownSqrt && setup.tokenDecimals !== null
      ? ratioToNumber(tokenIsC0 ? ratioFromSqrtPrice(shownSqrt) : ratioInv(ratioFromSqrtPrice(shownSqrt)), setup.tokenDecimals, 18)
      : null;

  const changeSetup = (fn: () => void) => {
    if (flow.running) return;
    flow.reset();
    fn();
  };

  const pickPool = (p: HookPool) =>
    changeSetup(() => {
      if (p.pairSymbol) setChoice({ address: token.address, pair: p.pairSymbol });
      setTenths(Math.round(p.fee / 1000));
    });

  const balText = (side: Side): string | null | undefined => {
    if (!onChain) return undefined;
    if (!balances || !decimals) return null;
    return formatAmount(balances[side], decimals[side]);
  };

  const submit = () => {
    if (!owner || !price || !deposit.ready) return;
    const isOpen = mode.kind === "open";
    const { liquidity, max, tickLower, tickUpper } = deposit;
    void flow.run(
      async () => [
        ...(await approvalSteps(owner, key.currency0, symbols[0], max[0])),
        ...(await approvalSteps(owner, key.currency1, symbols[1], max[1])),
        pmStep("pm", isOpen ? `Open ${token.symbol}/${pair} ${feeLabel(tenths)} and deposit` : `Add liquidity to ${token.symbol}/${pair}`, owner, () =>
          buildMint({ key, tickLower, tickUpper, liquidity, amount0Max: max[0], amount1Max: max[1], owner, deadline: deadlineIn(TX_DEADLINE_SECONDS), initSqrtPriceX96: isOpen ? price : null }),
        ),
      ],
      () => {
        deposit.clear();
        setup.refetch();
        void qc.invalidateQueries({ queryKey: ["balances"] });
        void qc.invalidateQueries({ queryKey: ["positions"] });
        void qc.invalidateQueries({ queryKey: ["poolCounts"] });
      },
    );
  };

  const blockedReason: string | null =
    mode.kind === "blocked"
      ? "This pool was opened at an off-market price, adding liquidity is disabled."
      : mode.kind === "ineligible"
        ? (ELIG_TEXT[mode.eligibility.paused ? "paused" : mode.eligibility.reason] ?? "Not eligible.")
        : mode.kind === "error"
          ? mode.message
          : null;
  const actionLabel = mode.kind === "add" || mode.kind === "blocked" ? "Add liquidity" : "Open pool";
  const inputsDisabled = mode.kind !== "open" && mode.kind !== "add";

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-4 px-5 pb-5 pt-5 md:px-6">
      <p className="m-0 flex items-center gap-2 font-mono text-[0.7rem] uppercase tracking-[0.16em] text-bone/60">
        <span className="text-coral">02</span>
        Open a pool
      </p>

      <div className="flex items-center gap-3.5">
        <TokenLogo src={token.image} symbol={token.symbol} size={48} />
        <div className="min-w-0 flex-1">
          <p className="m-0 flex items-center gap-2 font-display text-[1.4rem] font-semibold leading-tight tracking-[-0.02em]">
            <span className="truncate">{token.name}</span>
            {token.official && (
              <span className="shrink-0 rounded-full border border-coral/50 px-1.5 py-px font-mono text-[0.58rem] font-normal uppercase tracking-[0.12em] text-coral">Official</span>
            )}
          </p>
          <p className="m-0 mt-0.5 flex items-center gap-2 font-mono text-[0.75rem] text-bone/55">
            <span className="flex shrink-0 items-center" aria-hidden="true">
              <TokenLogo src={token.image} symbol={token.symbol} size={18} className="relative z-10 ring-2 ring-[#14151a]" />
              <PairIcon symbol={pair} size={18} className="-ml-1" />
            </span>
            <span className="truncate">{token.symbol} / {pair}</span>
          </p>
        </div>
      </div>

      <EligibilityLine mode={mode} stage={setup.eligibility?.stage} />

      <dl className="m-0 grid grid-cols-3 gap-px overflow-hidden rounded-[14px] border border-white/10 bg-white/10">
        {[
          { k: "Price", v: formatPrice(token.priceUsd) },
          { k: "Market cap", v: formatCompactUsd(token.marketCapUsd) },
          { k: "24h", v: formatChange(token.change24hPct) },
        ].map(({ k, v }) => (
          <div key={k} className="bg-[#101114]/80 px-3 py-2.5">
            <dt className="font-mono text-[0.6rem] uppercase tracking-[0.14em] text-bone/50">{k}</dt>
            <dd className={cn("m-0 mt-1 truncate font-mono text-[0.88rem] tabular-nums", k === "24h" && token.change24hPct !== null && (token.change24hPct < 0 ? "text-coral" : "text-[#9fd6ab]"))}>{v}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby={`${sliderId}-h`}>
        <div className="mb-3 flex items-baseline justify-between">
          <h3 id={`${sliderId}-h`} className="m-0 font-mono text-[0.68rem] font-normal uppercase tracking-[0.14em] text-bone/55">Fee tier</h3>
          <output htmlFor={sliderId} className="font-display text-[1.9rem] font-semibold leading-none tracking-[-0.03em]">{feeLabel(tenths)}</output>
        </div>
        <input
          id={sliderId}
          type="range"
          className="fee-range"
          min={MIN_TENTHS}
          max={MAX_TENTHS}
          step={1}
          value={tenths}
          style={{ "--pct": `${pct}%` } as CSSProperties}
          aria-label="Fee tier"
          aria-valuetext={feeLabel(tenths)}
          onChange={(e) => {
            const v = Number(e.target.value);
            changeSetup(() => setTenths(v));
          }}
        />
        <div className="mt-1 flex justify-between font-mono text-[0.62rem] text-bone/40" aria-hidden="true"><span>0.3%</span><span>3%</span></div>
        <div role="radiogroup" aria-label="Quick fee tiers" className="mt-3 flex flex-wrap gap-2">
          {CHIPS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={tenths === c} className="chip" onClick={() => changeSetup(() => setTenths(c))}>
              {chipLabel(c)}
            </button>
          ))}
        </div>
        <p className="m-0 mt-3 font-mono text-[0.76rem] leading-relaxed text-bone/60">
          Lower fees tend to draw more volume. Higher fees pay more on every trade.
        </p>
      </section>

      <section aria-labelledby={`${pairId}-h`}>
        <h3 id={`${pairId}-h`} className="m-0 mb-2 font-mono text-[0.68rem] font-normal uppercase tracking-[0.14em] text-bone/55">Pair with</h3>
        <div role="radiogroup" aria-labelledby={`${pairId}-h`} className="flex flex-wrap gap-2">
          {PAIRS.map((p) => {
            const disabled = token.official && p === "MONTRA";
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={pair === p}
                disabled={disabled}
                title={disabled ? "MONTRA cannot be paired with itself" : p}
                className={cn("chip inline-flex items-center !gap-2 !py-[0.4rem] !pl-[0.45rem]", disabled && "cursor-not-allowed opacity-35 grayscale hover:bg-transparent")}
                onClick={() => changeSetup(() => setChoice({ address: token.address, pair: p }))}
              >
                <PairIcon symbol={p} size={22} />
                <span className="text-[0.72rem]">{p}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-label="Pools for this token">
        <h3 className="m-0 mb-2 font-mono text-[0.68rem] font-normal uppercase tracking-[0.14em] text-bone/55">Pools for {token.symbol}</h3>
        <ExistingPools pools={setup.tokenPools} loading={setup.tokenPoolsLoading} current={setup.poolId} onPick={pickPool} />
      </section>

      <section aria-label="Pool status" aria-live="polite" className={cn("rounded-[14px] border px-3.5 py-3 font-mono text-[0.74rem] leading-relaxed", mode.kind === "blocked" || mode.kind === "error" || mode.kind === "ineligible" ? "border-coral/45 bg-coral/[0.07]" : "border-white/10 bg-white/[0.03]")}>
        <p className="m-0 flex items-center justify-between gap-3">
          <span className="text-bone/55">{token.symbol} / {pair} at {feeLabel(tenths)}</span>
          <span className={cn("shrink-0 uppercase tracking-[0.12em] text-[0.62rem]", mode.kind === "add" ? "text-[#9fd6ab]" : mode.kind === "open" ? "text-bone/80" : mode.kind === "loading" ? "text-bone/45" : "text-coral")}>
            {mode.kind === "open" ? "New pool" : mode.kind === "add" ? "Pool exists" : mode.kind === "blocked" ? "Blocked" : mode.kind === "loading" ? "Checking" : mode.kind === "ineligible" ? "Not eligible" : "Unavailable"}
          </span>
        </p>
        <p className="m-0 mt-1.5 text-bone/85">
          {tokenInPair !== null && Number.isFinite(tokenInPair) ? (
            <>1 {token.symbol} = <span className="tabular-nums">{formatRate(tokenInPair)}</span> {pair}</>
          ) : mode.kind === "loading" ? (
            <span className="text-bone/45">Reading the on-chain price…</span>
          ) : (
            <span className="text-bone/45">Price unavailable</span>
          )}
        </p>
        <p className={cn("m-0 mt-1.5", blockedReason ? "text-coral" : "text-bone/55")}>
          {blockedReason ??
            (mode.kind === "add"
              ? "This pool is open at the market price. Your deposit adds liquidity to it."
              : mode.kind === "open"
                ? "Starts at the token's on-chain market price. Full range."
                : "")}
        </p>
      </section>

      <section className="grid grid-cols-2 gap-3" aria-label="Deposit">
        <AmountField label={`Deposit ${token.symbol}`} unit={token.symbol} icon={<TokenLogo src={token.image} symbol={token.symbol} size={22} />} value={deposit.texts[tokenSide]} onChange={(v) => deposit.setText(tokenSide, v)} balance={balText(tokenSide)} onMax={() => deposit.setMax(tokenSide)} disabled={inputsDisabled} />
        <AmountField label={`Deposit ${pair}`} unit={pair} icon={<PairIcon symbol={pair} size={22} />} value={deposit.texts[pairSide]} onChange={(v) => deposit.setText(pairSide, v)} balance={balText(pairSide)} onMax={() => deposit.setMax(pairSide)} disabled={inputsDisabled} />
      </section>
      {deposit.error && !inputsDisabled && <p role="alert" className="-mt-2 m-0 font-mono text-[0.72rem] text-coral">{deposit.error}</p>}
      <p className="-mt-1 m-0 font-mono text-[0.7rem] leading-relaxed text-bone/50">Tokens deposited into a pool do not earn launchpad holder rewards.</p>

      <section className="rounded-[16px] border border-white/10 bg-white/[0.035] p-4" aria-label="Fee example">
        <h3 className="m-0 font-mono text-[0.68rem] font-normal uppercase tracking-[0.14em] text-bone/55">Fee example</h3>
        <label htmlFor={volId} className="mb-1.5 mt-2.5 block font-mono text-[0.76rem] text-bone/70">If this pool trades</label>
        <div className="field !py-2.5">
          <span className="font-mono text-[0.9rem] text-bone/50">$</span>
          <input id={volId} inputMode="decimal" autoComplete="off" placeholder="Enter a volume" value={volume} onChange={(e) => setVolume(cleanAmount(e.target.value))} />
        </div>
        <p className="m-0 mt-2.5 font-mono text-[0.76rem] text-bone/70" aria-live="polite">
          {earned === null ? (
            "Type a volume to see the fees a pool at this tier would collect."
          ) : (
            <>
              LPs earn <span className="font-display text-[1.2rem] font-semibold tracking-[-0.02em] text-bone">{formatUsdAmount(earned)}</span> at {feeLabel(tenths)}, shared by pool share.
            </>
          )}
        </p>
      </section>

      </div>
      <div className="sticky bottom-0 z-10 grid gap-2.5 border-t border-white/10 bg-[#14151a]/90 px-5 py-3.5 backdrop-blur-md md:px-6">
        <TxSteps flow={flow} successText={mode.kind === "add" || flow.steps.some((s) => s.id === "pm" && s.label.startsWith("Add")) ? "Liquidity added." : "Pool opened. Your position is live."} />
        {onChain ? (
          <button type="button" className="btn-solid w-full justify-center whitespace-nowrap !px-4" disabled={!deposit.ready || flow.running || inputsDisabled} onClick={submit}>
            {flow.running ? "Working…" : actionLabel}
          </button>
        ) : (
          <WalletButton block up />
        )}
        <p className="m-0 text-center font-mono text-[0.64rem] text-bone/45">Internal review only, no third-party audit yet. Use at your own risk.</p>
      </div>
    </div>
  );
}
