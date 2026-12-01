import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { formatChange, formatCompactUsd, formatCount, formatPrice } from "@/lib/format";
import type { TokensState } from "@/hooks/useTopTokens";
import type { MontraToken } from "@/shared/types";
import { TokenLogo } from "./TokenLogo";
import { PairBadge } from "./PairIcon";

type SortKey = "marketCapUsd" | "volume24hUsd" | "change24hPct";
type SortDir = "desc" | "asc";

const SORTS: Array<{ key: SortKey; label: string }> = [
  { key: "marketCapUsd", label: "Market cap" },
  { key: "volume24hUsd", label: "Volume" },
  { key: "change24hPct", label: "24h" },
];

interface PositionsListProps {
  state: TokensState;
  selected: string | null;
  onPick: (token: MontraToken) => void;
  onRetry: () => void;
  /** Our pools per token address (lowercase), when loaded. */
  poolCounts?: Map<string, number>;
}

interface RankedToken {
  token: MontraToken;
  rank: number;
}

const ROW_H = "h-[4.25rem] md:h-[3.75rem]";

function ChangeText({ value }: { value: number | null }) {
  return (
    <span className={cn("tabular-nums", value === null ? "text-bone/45" : value < 0 ? "text-coral" : "text-[#9fd6ab]")}>
      {formatChange(value)}
    </span>
  );
}

function SkeletonRows() {
  return (
    <ul className="m-0 list-none p-0" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => (
        <li key={i} className={cn("pos-grid border-t border-white/[0.06] px-4", ROW_H)}>
          <span className="skel pos-cell-md h-3 w-5" />
          <span className="flex min-w-0 flex-1 items-center gap-3">
            <span className="skel h-9 w-9 shrink-0 !rounded-full" />
            <span className="grid flex-1 gap-1.5">
              <span className="skel h-3 w-24" />
              <span className="skel h-2.5 w-14" />
            </span>
          </span>
          <span className="skel h-3 w-16 md:w-full" />
          <span className="skel pos-cell-md h-3 w-full" />
          <span className="skel pos-cell-lg h-3 w-full" />
          <span className="skel pos-cell-md h-3 w-full" />
          <span className="skel pos-cell-xxl h-3 w-full" />
          <span className="skel pos-cell-lg h-3 w-full" />
          <span className="skel pos-cell-md h-7 w-full !rounded-full" />
        </li>
      ))}
    </ul>
  );
}

export function PositionsList({ state, selected, onPick, onRetry, poolCounts }: PositionsListProps) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("marketCapUsd");
  const [dir, setDir] = useState<SortDir>("desc");

  const rows = useMemo<RankedToken[]>(() => {
    const q = query.trim().toLowerCase();
    const ranked = state.tokens.map((token, i) => ({ token, rank: i + 1 }));
    const filtered = q ? ranked.filter(({ token }) => token.name.toLowerCase().includes(q) || token.symbol.toLowerCase().includes(q)) : ranked;
    const sign = dir === "desc" ? -1 : 1;
    return [...filtered].sort((a, b) => {
      const av = a.token[sortKey];
      const bv = b.token[sortKey];
      if (av === null && bv === null) return a.rank - b.rank;
      if (av === null) return 1;
      if (bv === null) return -1;
      return (av - bv) * sign || a.rank - b.rank;
    });
  }, [state.tokens, query, sortKey, dir]);

  const pickSort = (key: SortKey) => {
    if (key === sortKey) setDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setSortKey(key);
      setDir("desc");
    }
  };

  const loading = state.status === "loading" && state.tokens.length === 0;
  const failed = state.status === "error" && state.tokens.length === 0;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex flex-col gap-3 px-4 pb-3 pt-4 md:flex-row md:items-center md:gap-4 md:px-5 md:pt-5">
        <div className="md:mr-auto">
        <h2 className="m-0 flex items-baseline gap-2.5 whitespace-nowrap font-display text-[1.45rem] font-semibold leading-none tracking-[-0.025em] md:text-[1.7rem]">
          <span className="font-mono text-[0.68rem] font-normal tracking-[0.16em] text-coral">01</span>
          Available positions
        </h2>
        <p className="m-0 mt-1.5 whitespace-nowrap pl-[1.65rem] font-mono text-[0.64rem] uppercase tracking-[0.14em] text-bone/45">Migrated tokens only</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="field min-w-0 flex-1 !rounded-full !py-2 md:w-60 md:flex-none">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" className="shrink-0 text-bone/50" aria-hidden="true">
              <circle cx="6" cy="6" r="4.5" />
              <path d="M9.5 9.5L13 13" />
            </svg>
            <span className="sr-only">Search tokens</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or symbol"
              autoComplete="off"
              spellCheck={false}
              className="!text-[0.85rem]"
            />
          </label>
        </div>
        <div role="group" aria-label="Sort by" className="flex items-center gap-1.5">
          {SORTS.map(({ key, label }) => {
            const active = key === sortKey;
            return (
              <button key={key} type="button" className="chip !px-3 !py-[0.4rem] !text-[0.72rem]" aria-pressed={active} onClick={() => pickSort(key)}>
                {label}
                {active && <span aria-hidden="true"> {dir === "desc" ? "↓" : "↑"}</span>}
                {active && <span className="sr-only">{dir === "desc" ? ", high to low" : ", low to high"}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="pos-grid hidden h-9 shrink-0 border-y border-white/[0.08] font-mono text-[0.64rem] uppercase tracking-[0.14em] text-bone/45 md:grid" aria-hidden="true">
        <span>#</span>
        <span>Token</span>
        <span className="text-right">Price</span>
        <span className="pos-cell-md text-right">Mkt cap</span>
        <span className="pos-cell-lg text-right">Vol 24h</span>
        <span className="pos-cell-md text-right">24h</span>
        <span className="pos-cell-xxl text-right">Holders</span>
        <span className="pos-cell-lg">Pair</span>
        <span />
      </div>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain" tabIndex={-1}>
        {loading && <SkeletonRows />}

        {failed && (
          <div role="alert" className="mx-auto mt-10 flex max-w-sm flex-col items-center gap-4 rounded-[20px] border border-white/10 bg-white/[0.04] px-6 py-8 text-center">
            <p className="m-0 font-display text-[1.25rem] font-semibold tracking-[-0.02em]">Positions did not load</p>
            <p className="m-0 font-mono text-[0.8rem] text-bone/65">Check your connection and try again.</p>
            <button type="button" className="btn-solid" onClick={onRetry}>Retry</button>
          </div>
        )}

        {!loading && !failed && rows.length === 0 && (
          <div className="mx-auto mt-10 flex max-w-sm flex-col items-center gap-4 px-6 py-8 text-center">
            <p className="m-0 font-display text-[1.25rem] font-semibold tracking-[-0.02em]">
              {state.tokens.length === 0 ? "No tokens yet" : "No tokens match"}
            </p>
            {query.trim() && (
              <>
                <p className="m-0 break-all font-mono text-[0.8rem] text-bone/65">Nothing found for &quot;{query.trim()}&quot;.</p>
                <button type="button" className="btn-ghost" onClick={() => setQuery("")}>Clear search</button>
              </>
            )}
          </div>
        )}

        {rows.length > 0 && (
          <ul className="m-0 list-none p-0" aria-label="Available positions">
            {rows.map(({ token, rank }) => {
              const isSel = selected === token.address;
              return (
                <li key={token.address} data-selected={isSel} className={cn("pos-row pos-grid border-t border-white/[0.06] px-4", ROW_H)}>
                  <span className="pos-cell-md font-mono text-[0.75rem] tabular-nums text-bone/45">{rank}</span>
                  <span className="flex min-w-0 items-center gap-3">
                    <TokenLogo src={token.image} symbol={token.symbol} size={36} />
                    <span className="min-w-0">
                      <button type="button" className="row-hit block max-w-full truncate bg-transparent p-0 text-left font-display text-[1rem] font-semibold leading-tight tracking-[-0.01em] text-bone" aria-pressed={isSel} onClick={() => onPick(token)} aria-label={`${token.name}, ${token.symbol}, open pool setup`}>
                        {token.name}
                      </button>
                      <span className="mt-0.5 flex items-center gap-1.5 font-mono text-[0.72rem] text-bone/55">
                        <span className="truncate">{token.symbol}</span>
                        {token.official && (
                          <span className="shrink-0 rounded-full border border-coral/50 px-1.5 py-px text-[0.58rem] uppercase tracking-[0.12em] text-coral">Official</span>
                        )}
                        {(poolCounts?.get(token.address.toLowerCase()) ?? 0) > 0 && (
                          <span className="shrink-0 rounded-full bg-[#9fd6ab]/15 px-1.5 py-px text-[0.58rem] uppercase tracking-[0.12em] text-[#9fd6ab]">
                            {poolCounts?.get(token.address.toLowerCase())} {poolCounts?.get(token.address.toLowerCase()) === 1 ? "pool" : "pools"}
                          </span>
                        )}
                      </span>
                    </span>
                  </span>
                  <span className="ml-auto flex flex-col items-end text-right md:ml-0 md:block">
                    <span className="font-mono text-[0.85rem] tabular-nums">{formatPrice(token.priceUsd)}</span>
                    <span className="mt-0.5 block font-mono text-[0.72rem] md:hidden"><ChangeText value={token.change24hPct} /></span>
                  </span>
                  <span className="pos-cell-md text-right font-mono text-[0.85rem] tabular-nums text-bone/85">{formatCompactUsd(token.marketCapUsd)}</span>
                  <span className="pos-cell-lg text-right font-mono text-[0.85rem] tabular-nums text-bone/85">{formatCompactUsd(token.volume24hUsd)}</span>
                  <span className="pos-cell-md text-right font-mono text-[0.85rem]"><ChangeText value={token.change24hPct} /></span>
                  <span className="pos-cell-xxl text-right font-mono text-[0.85rem] tabular-nums text-bone/85">{formatCount(token.holders)}</span>
                  <span className="pos-cell-lg font-mono text-[0.75rem] text-bone/65">{token.quote ? <PairBadge symbol={token.quote} size={20} className="flex" /> : "n/a"}</span>
                  <span className="pos-cell-md relative z-10 text-right">
                    <button type="button" tabIndex={-1} aria-hidden="true" className="btn-ghost btn-sm whitespace-nowrap" onClick={() => onPick(token)}>Open pool</button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
