import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { PondPeekMark } from "../PondPeek";
import { formatChange, formatCompactUsd, formatPrice, formatUsdAmount } from "@/lib/format";
import type { MontraToken } from "@/shared/types";
import { TokenLogo } from "./TokenLogo";
import { PairIcon } from "./PairIcon";

interface OpenPoolPanelProps {
  token: MontraToken | null;
  onAction: () => void;
}

const PAIRS = ["HYPE", "KNTQ", "MONTRA"] as const;
type PairAsset = (typeof PAIRS)[number];

const isPair = (v: string | null): v is PairAsset => PAIRS.some((p) => p === v);

const CHIPS = [3, 5, 10, 20, 30]; // tenths of a percent
const MIN_TENTHS = 3;
const MAX_TENTHS = 30;

const feeLabel = (tenths: number): string => `${(tenths / 10).toFixed(1)}%`;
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
}

function AmountField({ label, unit, icon, value, onChange }: AmountFieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-mono text-[0.68rem] uppercase tracking-[0.14em] text-bone/55">{label}</label>
      <div className="field !px-3">
        <input id={id} inputMode="decimal" autoComplete="off" placeholder="0.0" value={value} onChange={(e) => onChange(cleanAmount(e.target.value))} />
        <span className="flex max-w-[56%] shrink-0 items-center gap-1.5 font-mono text-[0.75rem] text-bone/70" title={unit}>
          {icon}
          <span className="truncate">{unit}</span>
        </span>
      </div>
    </div>
  );
}

export function OpenPoolPanel({ token, onAction }: OpenPoolPanelProps) {
  const [tenths, setTenths] = useState(10);
  const [tokenAmt, setTokenAmt] = useState("");
  const [pairAmt, setPairAmt] = useState("");
  const [volume, setVolume] = useState("");
  const [choice, setChoice] = useState<{ address: string; pair: PairAsset } | null>(null);
  const sliderId = useId();
  const pairId = useId();
  const volId = useId();

  if (!token) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-8 py-12 text-center">
        <PondPeekMark className="w-14 text-bone/50" />
        <p className="m-0 font-display text-[1.3rem] font-semibold tracking-[-0.02em]">Pick a token</p>
        <p className="m-0 max-w-[16rem] font-mono text-[0.8rem] text-bone/60">Choose a position from the list to set up its pool.</p>
      </div>
    );
  }

  // MONTRA cannot be paired with itself. The choice resets when the token changes.
  const fallback: PairAsset = isPair(token.quote) && !(token.official && token.quote === "MONTRA") ? token.quote : "HYPE";
  const picked = choice && choice.address === token.address ? choice.pair : null;
  const pair: PairAsset = picked && !(token.official && picked === "MONTRA") ? picked : fallback;
  const volNum = Number.parseFloat(volume);
  const earned = Number.isFinite(volNum) && volNum > 0 ? (volNum * tenths) / 1000 : null;
  const pct = ((tenths - MIN_TENTHS) / (MAX_TENTHS - MIN_TENTHS)) * 100;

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

      {token.migrated ? (
        <p className="m-0 flex items-center gap-2 font-mono text-[0.72rem] text-[#9fd6ab]">
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7" /></svg>
          Migrated
        </p>
      ) : (
        <p role="status" className="m-0 font-mono text-[0.72rem] text-coral">
          Not migrated yet{token.migrationProgressPct !== null ? ` (${Math.floor(token.migrationProgressPct)}%)` : ""}
        </p>
      )}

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
          onChange={(e) => setTenths(Number(e.target.value))}
        />
        <div className="mt-1 flex justify-between font-mono text-[0.62rem] text-bone/40" aria-hidden="true"><span>0.3%</span><span>3%</span></div>
        <div role="radiogroup" aria-label="Quick fee tiers" className="mt-3 flex flex-wrap gap-2">
          {CHIPS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={tenths === c} className="chip" onClick={() => setTenths(c)}>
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
                onClick={() => setChoice({ address: token.address, pair: p })}
              >
                <PairIcon symbol={p} size={22} />
                <span className="text-[0.72rem]">{p}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3" aria-label="Deposit">
        <AmountField label={`Deposit ${token.symbol}`} unit={token.symbol} icon={<TokenLogo src={token.image} symbol={token.symbol} size={22} />} value={tokenAmt} onChange={setTokenAmt} />
        <AmountField label={`Deposit ${pair}`} unit={pair} icon={<PairIcon symbol={pair} size={22} />} value={pairAmt} onChange={setPairAmt} />
      </section>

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
      <div className="sticky bottom-0 z-10 grid grid-cols-2 gap-2.5 border-t border-white/10 bg-[#14151a]/90 px-5 py-3.5 backdrop-blur-md md:px-6">
        <button type="button" className="btn-solid justify-center whitespace-nowrap !px-4" disabled={!token.migrated} onClick={onAction}>Open pool</button>
        <button type="button" className="btn-ghost whitespace-nowrap" disabled={!token.migrated} onClick={onAction}>Add liquidity</button>
      </div>
    </div>
  );
}
