import { useEffect, useId, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount, usePublicClient } from "wagmi";
import type { Address } from "viem";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { PairIcon } from "@/components/app/PairIcon";
import { TokenLogo } from "@/components/app/TokenLogo";
import { AmountField } from "@/components/app/OpenPoolPanel";
import { TxSteps } from "@/components/app/TxSteps";
import { WalletButton } from "@/components/wallet/WalletButton";
import { useTopTokens } from "@/hooks/useTopTokens";
import { useBalances } from "@/hooks/usePoolSetup";
import { useDeposit, type Side } from "@/hooks/useDeposit";
import { useTxFlow } from "@/hooks/useTxFlow";
import { buildDecrease, buildIncrease, deadlineIn } from "@/lib/actions";
import { ADD_SLIPPAGE_BPS, addressUrl, elysium, TX_DEADLINE_SECONDS } from "@/lib/chain";
import { cn } from "@/lib/cn";
import { formatAmount } from "@/lib/format";
import { readPositions } from "@/lib/positions";
import { buildUsdPrices, formatUsdTotal, totalUsd, type UsdPrices } from "@/lib/usd";
import { approvalSteps, pmStep } from "@/lib/txSteps";
import { getAmountsForLiquidity, getSqrtPriceAtTick, maxUsableTick, minUsableTick } from "@/lib/v4math";
import type { LpPosition } from "@/shared/types";

/** Unfilled amount placeholder. */
function Bar({ w = "w-16", className }: { w?: string; className?: string }) {
  return <span aria-hidden="true" className={cn("block h-2.5 rounded-full bg-white/18", w, className)} />;
}

const LABEL = "whitespace-nowrap font-mono text-[0.62rem] uppercase tracking-[0.14em] text-bone/50";
const COLS = "md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]";
const feeText = (pips: number): string => `${(pips / 10000).toFixed(1)}%`;

function Summary({ positions, prices }: { positions: LpPosition[] | null; prices: UsdPrices | null }) {
  const usd = (field: "principal" | "fees"): string | null => (positions && prices ? formatUsdTotal(totalUsd(positions, field, prices)) : null);
  const cells = positions
    ? [
        { l: "Position value", v: usd("principal"), wide: true },
        { l: "Uncollected fees", v: usd("fees"), wide: true },
        { l: "Open positions", v: String(positions.filter((p) => p.liquidity > 0n).length) },
        { l: "Pools", v: String(new Set(positions.map((p) => p.poolId)).size) },
        { l: "With unclaimed fees", v: String(positions.filter((p) => p.fees0 > 0n || p.fees1 > 0n).length) },
      ]
    : [{ l: "Position value", v: null, wide: true }, { l: "Uncollected fees", v: null, wide: true }, { l: "Open positions", v: null }, { l: "Pools", v: null }, { l: "With unclaimed fees", v: null }];
  return (
    <dl className="m-0 grid grid-cols-6 gap-px overflow-hidden rounded-2xl border border-white/12 bg-white/10 md:grid-cols-5">
      {cells.map(({ l, v, wide }) => (
        <div key={l} className={cn("bg-[#101113]/90 px-3 py-4 md:col-span-1 md:px-5", wide ? "col-span-3" : "col-span-2")}>
          <dt className={cn(LABEL, "whitespace-normal! lg:whitespace-nowrap!")}>{l}</dt>
          <dd className="m-0 mt-2 font-display text-[1.6rem] font-semibold leading-none tracking-[-0.03em]">{v ?? <Bar w="w-12 md:w-20" className="mt-1 h-3.5" />}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Two amounts, launch token first. */
function Amounts({ p, a0, a1 }: { p: LpPosition; a0: bigint; a1: bigint }) {
  const rows = p.tokenIsCurrency0
    ? [
        [a0, 0],
        [a1, 1],
      ]
    : [
        [a1, 1],
        [a0, 0],
      ];
  return (
    <span className="grid gap-0.5 font-mono text-[0.8rem] tabular-nums text-bone/90">
      {rows.map(([amt, i]) => (
        <span key={Number(i)} className="truncate">
          {formatAmount(amt as bigint, p.decimals[Number(i)])} <span className="text-bone/50">{p.symbols[Number(i)]}</span>
        </span>
      ))}
    </span>
  );
}

function share(p: LpPosition): string {
  if (p.poolLiquidity === 0n || p.liquidity === 0n) return "0%";
  const bps = Number((p.liquidity * 1_000_000n) / p.poolLiquidity) / 10_000;
  if (bps >= 99.995) return "100%";
  if (bps < 0.01) return "<0.01%";
  return `${bps.toFixed(2)}%`;
}

function rangeLabel(p: LpPosition): { text: string; inRange: boolean } {
  if (p.liquidity === 0n) return { text: "Closed", inRange: false };
  const full = p.tickLower === minUsableTick(p.key.tickSpacing) && p.tickUpper === maxUsableTick(p.key.tickSpacing);
  const inRange = p.sqrtPriceX96 >= getSqrtPriceAtTick(p.tickLower) && p.sqrtPriceX96 < getSqrtPriceAtTick(p.tickUpper);
  return { text: full ? "Full range" : inRange ? "In range" : "Out of range", inRange };
}

const PCTS = [25, 50, 75, 100] as const;

function RemovePanel({ p, owner, onDone }: { p: LpPosition; owner: Address; onDone: () => void }) {
  const [pct, setPct] = useState<number>(100);
  const [burn, setBurn] = useState(true);
  const flow = useTxFlow();
  const burnId = useId();
  const liq = p.liquidity === 0n ? 0n : (p.liquidity * BigInt(pct)) / 100n;
  const out = liq > 0n ? getAmountsForLiquidity(p.sqrtPriceX96, p.tickLower, p.tickUpper, liq, false) : { amount0: 0n, amount1: 0n };
  const willBurn = pct === 100 && burn;

  const submit = () =>
    void flow.run(
      async () => [
        pmStep("pm", willBurn ? "Remove liquidity and close position" : `Remove ${pct}% of liquidity`, owner, () =>
          buildDecrease({
            tokenId: p.tokenId,
            key: p.key,
            liquidity: liq,
            amount0Min: (out.amount0 * 995n) / 1000n,
            amount1Min: (out.amount1 * 995n) / 1000n,
            recipient: owner,
            deadline: deadlineIn(TX_DEADLINE_SECONDS),
            burn: willBurn,
          }),
        ),
      ],
      onDone,
    );

  return (
    <div className="grid gap-3">
      {p.liquidity > 0n && (
        <div role="radiogroup" aria-label="Amount to remove" className="flex flex-wrap gap-2">
          {PCTS.map((v) => (
            <button key={v} type="button" role="radio" aria-checked={pct === v} className="chip" disabled={flow.running} onClick={() => setPct(v)}>
              {v}%
            </button>
          ))}
        </div>
      )}
      <p className="m-0 font-mono text-[0.76rem] text-bone/70">
        You receive about <Amounts p={p} a0={out.amount0 + p.fees0} a1={out.amount1 + p.fees1} />
        <span className="mt-1 block text-[0.68rem] text-bone/45">Includes unclaimed fees. At most 0.5% less if the price moves.</span>
      </p>
      {pct === 100 && (
        <label htmlFor={burnId} className="flex cursor-pointer items-center gap-2 font-mono text-[0.74rem] text-bone/75">
          <input id={burnId} type="checkbox" checked={burn} onChange={(e) => setBurn(e.target.checked)} className="h-4 w-4 accent-[#e2705a]" />
          Also close the position (burns the NFT)
        </label>
      )}
      <TxSteps flow={flow} successText={willBurn ? "Position closed." : "Liquidity removed."} />
      <button type="button" className="btn-solid justify-center" disabled={flow.running || (liq === 0n && !willBurn) || flow.done} onClick={submit}>
        {flow.running ? "Working…" : willBurn ? (p.liquidity === 0n ? "Close position" : "Remove and close") : "Remove"}
      </button>
    </div>
  );
}

function AddPanel({ p, owner, onDone }: { p: LpPosition; owner: Address; onDone: () => void }) {
  const balancesQ = useBalances(owner, [p.key.currency0, p.key.currency1]);
  const balances = useMemo<[bigint, bigint] | null>(() => {
    const b = balancesQ.data;
    return b ? [b[p.key.currency0.toLowerCase()] ?? 0n, b[p.key.currency1.toLowerCase()] ?? 0n] : null;
  }, [balancesQ.data, p.key.currency0, p.key.currency1]);
  const deposit = useDeposit({ key: p.key, sqrtPriceX96: p.sqrtPriceX96, decimals: p.decimals, symbols: p.symbols, balances, otherSlippageBps: ADD_SLIPPAGE_BPS });
  const flow = useTxFlow();
  const order: Side[] = p.tokenIsCurrency0 ? [0, 1] : [1, 0];

  const submit = () => {
    const { liquidity, max } = deposit;
    void flow.run(
      async () => [
        ...(await approvalSteps(owner, p.key.currency0, p.symbols[0], max[0])),
        ...(await approvalSteps(owner, p.key.currency1, p.symbols[1], max[1])),
        pmStep("pm", "Add liquidity", owner, () =>
          buildIncrease({ tokenId: p.tokenId, key: p.key, liquidity, amount0Max: max[0], amount1Max: max[1], owner, deadline: deadlineIn(TX_DEADLINE_SECONDS) }),
        ),
      ],
      () => {
        deposit.clear();
        onDone();
      },
    );
  };

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        {order.map((side) => (
          <AmountField
            key={side}
            label={`Add ${p.symbols[side]}`}
            unit={p.symbols[side]}
            icon={p.pairSymbol === p.symbols[side] ? <PairIcon symbol={p.symbols[side]} size={20} /> : <TokenLogo src={null} symbol={p.symbols[side]} size={20} />}
            value={deposit.texts[side]}
            onChange={(v) => deposit.setText(side, v)}
            balance={balances ? formatAmount(balances[side], p.decimals[side]) : null}
            onMax={() => deposit.setMax(side)}
            disabled={flow.running}
          />
        ))}
      </div>
      {deposit.error && <p role="alert" className="m-0 font-mono text-[0.72rem] text-coral">{deposit.error}</p>}
      <p className="m-0 font-mono text-[0.68rem] text-bone/45">Adds at the pool's current price, full range. Tokens deposited into a pool do not earn launchpad holder rewards.</p>
      <TxSteps flow={flow} successText="Liquidity added." />
      <button type="button" className="btn-solid justify-center" disabled={!deposit.ready || flow.running} onClick={submit}>
        {flow.running ? "Working…" : "Add liquidity"}
      </button>
    </div>
  );
}

function Row({ p, owner, logo, onChanged }: { p: LpPosition; owner: Address; logo: string | null; onChanged: () => void }) {
  const [panel, setPanel] = useState<"add" | "remove" | null>(null);
  const collectFlow = useTxFlow();
  const cols = ["Your liquidity", "Pool share", "Unclaimed fees"] as const;
  const range = rangeLabel(p);
  const tokenSym = p.symbols[p.tokenIsCurrency0 ? 0 : 1];
  const pairSym = p.pairSymbol ?? p.symbols[p.tokenIsCurrency0 ? 1 : 0];
  const hasFees = p.fees0 > 0n || p.fees1 > 0n;

  const collect = () =>
    void collectFlow.run(
      async () => [
        pmStep("pm", "Collect fees", owner, () =>
          buildDecrease({ tokenId: p.tokenId, key: p.key, liquidity: 0n, amount0Min: 0n, amount1Min: 0n, recipient: owner, deadline: deadlineIn(TX_DEADLINE_SECONDS), burn: false }),
        ),
      ],
      onChanged,
    );

  const toggle = (v: "add" | "remove") => setPanel((cur) => (cur === v ? null : v));

  return (
    <li className="glass !rounded-2xl p-4 md:px-5">
      <div className={cn("grid gap-4 md:items-center md:gap-5", COLS)}>
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex flex-none items-center">
            <TokenLogo src={logo} symbol={tokenSym} size={36} />
            <PairIcon symbol={pairSym} size={26} className="-ml-2 ring-2 ring-[#14110f]" />
          </span>
          <div className="min-w-0">
            <p className="m-0 truncate font-display text-[1.05rem] font-semibold leading-tight tracking-[-0.02em]">
              {tokenSym}
              <span className="text-bone/45"> / {pairSym}</span>
            </p>
            <p className="m-0 mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[0.64rem] uppercase tracking-[0.1em]">
              <span className="rounded-full border border-white/16 px-2 py-0.5 text-bone/75">{feeText(p.key.fee)}</span>
              <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5", range.inRange ? "border-coral/50 text-coral" : "border-white/16 text-bone/55")}>
                <span className={cn("h-1.5 w-1.5 rounded-full", range.inRange ? "bg-coral" : "bg-bone/40")} aria-hidden="true" />
                {range.text}
              </span>
              <span className="text-bone/40">#{p.tokenId.toString()}</span>
            </p>
          </div>
        </div>
        {cols.map((c) => (
          <div key={c} className="flex items-start justify-between gap-3 md:block">
            <span className={cn(LABEL, "pt-0.5 md:hidden")}>{c}</span>
            {c === "Your liquidity" && <Amounts p={p} a0={p.amount0} a1={p.amount1} />}
            {c === "Pool share" && <span className="font-mono text-[0.85rem] tabular-nums">{share(p)}</span>}
            {c === "Unclaimed fees" && <Amounts p={p} a0={p.fees0} a1={p.fees1} />}
          </div>
        ))}
        <div className="flex gap-2 md:w-[14.5rem] md:justify-end">
          <button type="button" className="btn-ghost btn-sm flex-1 md:flex-none" aria-expanded={panel === "add"} disabled={p.liquidity === 0n} onClick={() => toggle("add")}>Add</button>
          <button type="button" className="btn-ghost btn-sm flex-1 md:flex-none" aria-expanded={panel === "remove"} onClick={() => toggle("remove")}>{p.liquidity === 0n ? "Close" : "Remove"}</button>
          <button type="button" className="btn-ghost btn-sm flex-1 md:flex-none" disabled={!hasFees || collectFlow.running} title={hasFees ? "Collect unclaimed fees" : "No fees yet"} onClick={collect}>
            {collectFlow.running ? "Collecting" : "Collect"}
          </button>
        </div>
      </div>
      {(collectFlow.steps.length > 0 || collectFlow.error) && <TxSteps flow={collectFlow} successText="Fees collected." className="mt-4" />}
      {panel && (
        <div className="mt-4 border-t border-white/10 pt-4 fade-in">
          {panel === "add" ? <AddPanel p={p} owner={owner} onDone={onChanged} /> : <RemovePanel p={p} owner={owner} onDone={onChanged} />}
        </div>
      )}
    </li>
  );
}

function SkeletonList() {
  return (
    <>
      <Summary positions={null} prices={null} />
      <ul className="m-0 mt-9 grid list-none gap-3 p-0" aria-hidden="true">
        {[0, 1].map((i) => (
          <li key={i} className="glass !rounded-2xl p-4 md:px-5">
            <div className={cn("grid gap-4 md:items-center md:gap-5", COLS)}>
              <div className="flex items-center gap-3">
                <span className="skel h-9 w-9 !rounded-full" />
                <span className="grid gap-2"><Bar w="w-24" /><Bar w="w-16" /></span>
              </div>
              <Bar w="w-20" />
              <Bar w="w-12" />
              <Bar w="w-20" />
              <span className="skel h-8 w-40 !rounded-full" />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function Positions({ owner }: { owner: Address }) {
  const client = usePublicClient({ chainId: elysium.id });
  const qc = useQueryClient();
  const { state } = useTopTokens(50);
  const q = useQuery({ queryKey: ["positions", owner], queryFn: () => readPositions(client!, owner), enabled: Boolean(client), refetchInterval: 30_000 });
  const logos = useMemo(() => new Map(state.tokens.map((t) => [t.address.toLowerCase(), t.image])), [state.tokens]);
  const prices = useMemo(() => (state.status === "loading" && state.tokens.length === 0 ? null : buildUsdPrices(state.tokens)), [state.status, state.tokens]);
  const onChanged = () => {
    void qc.invalidateQueries({ queryKey: ["positions"] });
    void qc.invalidateQueries({ queryKey: ["balances"] });
  };

  if (q.isLoading) return <SkeletonList />;
  if (q.isError) {
    return (
      <section role="alert" className="glass grid place-items-center gap-5 px-6 py-14 text-center">
        <p className="m-0 font-display text-[1.4rem] font-semibold tracking-[-0.03em]">Positions did not load.</p>
        <p className="m-0 font-mono text-[0.8rem] text-bone/60">The network did not answer. Try again.</p>
        <button type="button" className="btn-solid" onClick={() => void q.refetch()}>Retry</button>
      </section>
    );
  }
  const list = q.data ?? [];
  if (list.length === 0) {
    return (
      <section className="glass grid place-items-center gap-5 px-6 py-14 text-center">
        <p className="m-0 font-display text-[1.4rem] font-semibold tracking-[-0.03em]">No positions yet.</p>
        <Link to="/#app" className="btn-solid">Open a pool</Link>
      </section>
    );
  }
  return (
    <>
      <Summary positions={list} prices={prices} />
      <div className={cn("mt-6 hidden gap-5 px-5 md:grid", COLS)} aria-hidden="true">
        <span className={LABEL}>Pool</span>
        <span className={LABEL}>Your liquidity</span>
        <span className={LABEL}>Pool share</span>
        <span className={LABEL}>Unclaimed fees</span>
        <span className={cn(LABEL, "w-[14.5rem]")} />
      </div>
      <ul className="m-0 mt-3 grid list-none gap-3 p-0">
        {list.map((p) => (
          <Row key={p.tokenId.toString()} p={p} owner={owner} logo={logos.get(p.token.toLowerCase()) ?? null} onChanged={onChanged} />
        ))}
      </ul>
      <p className="m-0 mt-5 font-mono text-[0.68rem] text-bone/45">
        Positions are Uniswap v4 NFTs held by your wallet.{" "}
        <a href={addressUrl(owner)} target="_blank" rel="noreferrer" className="underline decoration-white/25 underline-offset-2 hover:text-bone">View wallet on explorer ↗</a>
      </p>
    </>
  );
}

/** The connected wallet's LP positions in Memes Pool pools. */
export function PositionsPage() {
  const { address, isConnected, chainId } = useAccount();
  const wrongChain = isConnected && chainId !== elysium.id;

  useEffect(() => {
    document.title = "Your positions | Memes Pool";
    return () => {
      document.title = "Memes Pool";
    };
  }, []);

  return (
    <div className="relative min-h-svh">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="bg-field">
          <div className="tone tone-coral left-[-12%] top-[38%] h-[60vw] w-[48vw] min-h-[320px]" />
          <div className="tone tone-cobalt right-[-10%] top-[34%] h-[55vw] w-[50vw] min-h-[300px]" />
          <div className="tone tone-rust left-[38%] top-[-18%] h-[34vw] w-[40vw] min-h-[200px]" />
        </div>
        <div className="grain" />
      </div>
      <Header />
      <main id="main" className="mx-auto min-h-[70svh] max-w-[64rem] px-4 pb-20 pt-24 md:px-[5vw] md:pt-32">
        <div>
          <p className="m-0 font-mono text-[0.72rem] uppercase tracking-[0.18em] text-coral">Positions</p>
          <h1 className="mb-2 mt-3 font-display text-[clamp(2.4rem,6vw,3.6rem)] font-bold leading-[0.95] tracking-[-0.045em]">Your positions</h1>
          <p className="m-0 text-[1.02rem] leading-[1.7] text-bone/65">Liquidity you have added across Memes Pool.</p>
        </div>

        <div className="mt-8">
          {!isConnected || !address ? (
            <section className="glass grid place-items-center gap-5 px-6 py-14 text-center">
              <p className="m-0 font-display text-[1.4rem] font-semibold tracking-[-0.03em]">Connect a wallet to see your positions.</p>
              <WalletButton />
            </section>
          ) : wrongChain ? (
            <section className="glass grid place-items-center gap-5 px-6 py-14 text-center">
              <p className="m-0 font-display text-[1.4rem] font-semibold tracking-[-0.03em]">Switch your wallet to the right network.</p>
              <WalletButton />
            </section>
          ) : (
            <Positions owner={address} />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
