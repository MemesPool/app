import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { PairIcon } from "@/components/app/PairIcon";
import { TokenLogo } from "@/components/app/TokenLogo";
import { useTopTokens } from "@/hooks/useTopTokens";
import { cn } from "@/lib/cn";
import type { PositionPreview } from "@/shared/types";

type View = "disconnected" | "empty" | "positions";

const VIEWS: { id: View; label: string }[] = [
  { id: "disconnected", label: "Not connected" },
  { id: "empty", label: "Empty" },
  { id: "positions", label: "With positions" },
];

const PAIRS = ["HYPE", "KNTQ", "MONTRA"] as const;
const TIERS = ["0.3%", "1%", "3%"] as const;

/** Unfilled amount placeholder. */
function Bar({ w = "w-16", className }: { w?: string; className?: string }) {
  return <span aria-hidden="true" className={cn("block h-2.5 rounded-full bg-white/18", w, className)} />;
}

const LABEL = "font-mono text-[0.62rem] uppercase tracking-[0.14em] text-bone/50";

function Summary() {
  return (
    <dl className="m-0 grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-white/12 bg-white/10">
      {["Total value", "Fees earned", "Open positions"].map((l) => (
        <div key={l} className="bg-[#101113]/90 px-3 py-4 md:px-5">
          <dt className={LABEL}>{l}</dt>
          <dd className="m-0 mt-3"><Bar w="w-12 md:w-20" className="h-3.5" /></dd>
        </div>
      ))}
    </dl>
  );
}

function Row({ p }: { p: PositionPreview }) {
  const cols = ["Your liquidity", "Pool share", "Unclaimed fees"];
  return (
    <li className="glass !rounded-2xl p-4 md:px-5">
      <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto] md:items-center md:gap-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex flex-none items-center">
            {p.token ? <TokenLogo src={p.token.image} symbol={p.token.symbol} size={36} /> : <span className="h-9 w-9 rounded-full bg-white/10" />}
            <PairIcon symbol={p.pair} size={26} className="-ml-2 ring-2 ring-[#14110f]" />
          </span>
          <div className="min-w-0">
            <p className="m-0 font-display text-[1.05rem] font-semibold leading-tight tracking-[-0.02em]">
              {p.token ? p.token.symbol : <Bar w="w-16" className="h-3.5" />}
              {p.token && <span className="text-bone/45"> / {p.pair}</span>}
            </p>
            <p className="m-0 mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[0.64rem] uppercase tracking-[0.1em]">
              <span className="rounded-full border border-white/16 px-2 py-0.5 text-bone/75">{p.feeTier}</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-coral/50 px-2 py-0.5 text-coral">
                <span className="h-1.5 w-1.5 rounded-full bg-coral" aria-hidden="true" />
                {p.status}
              </span>
            </p>
          </div>
        </div>
        {cols.map((c) => (
          <div key={c} className="flex items-center justify-between md:block">
            <span className={cn(LABEL, "md:hidden")}>{c}</span>
            <Bar w="w-20" className="md:mt-0" />
          </div>
        ))}
        <div className="flex gap-2 md:justify-end">
          <button type="button" className="btn-ghost btn-sm flex-1 md:flex-none" title="Preview only">Add</button>
          <button type="button" className="btn-ghost btn-sm flex-1 md:flex-none" title="Preview only">Remove</button>
          <button type="button" disabled className="btn-ghost btn-sm flex-1 cursor-not-allowed opacity-45 md:flex-none" title="Coming soon">Claim</button>
        </div>
      </div>
    </li>
  );
}

function Positions() {
  const { state } = useTopTokens(24);
  const rows = useMemo<PositionPreview[]>(
    () =>
      [0, 1, 2].map((i) => {
        const t = state.tokens[i];
        return { token: t ? { address: t.address, symbol: t.symbol, image: t.image } : null, pair: PAIRS[i], feeTier: TIERS[i], status: "In range" };
      }),
    [state.tokens],
  );
  return (
    <>
      <Summary />
      <div className="mt-6 hidden grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto] gap-5 px-5 md:grid" aria-hidden="true">
        <span className={LABEL}>Pool</span>
        <span className={LABEL}>Your liquidity</span>
        <span className={LABEL}>Pool share</span>
        <span className={LABEL}>Unclaimed fees</span>
        <span className={cn(LABEL, "w-[13.75rem]")} />
      </div>
      <ul className="m-0 mt-3 grid list-none gap-3 p-0">
        {rows.map((p, i) => (
          <Row key={p.token?.address ?? `s${i}`} p={p} />
        ))}
      </ul>
    </>
  );
}

/** Hidden design preview of the LP positions dashboard. Not linked anywhere. */
export function PositionsPage() {
  const [view, setView] = useState<View>("disconnected");

  useEffect(() => {
    document.title = "Your positions | Memes Pool";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.appendChild(meta);
    return () => {
      meta.remove();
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
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="m-0 font-mono text-[0.72rem] uppercase tracking-[0.18em] text-coral">Positions</p>
            <h1 className="mb-2 mt-3 font-display text-[clamp(2.4rem,6vw,3.6rem)] font-bold leading-[0.95] tracking-[-0.045em]">Your positions</h1>
            <p className="m-0 text-[1.02rem] leading-[1.7] text-bone/65">Liquidity you have added across Memes Pool.</p>
          </div>
          <div role="group" aria-label="Preview state" className="flex max-w-full rounded-full border border-white/16 bg-white/[0.04] p-1 font-mono text-[0.66rem] uppercase tracking-[0.08em]">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={view === v.id}
                onClick={() => setView(v.id)}
                className={cn("cursor-pointer rounded-full border-0 px-3 py-1.5", view === v.id ? "bg-bone text-[#0c0d0f]" : "bg-transparent text-bone/70 hover:text-bone")}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8">
          {view === "disconnected" && (
            <section className="glass grid place-items-center gap-5 px-6 py-14 text-center">
              <p className="m-0 font-display text-[1.4rem] font-semibold tracking-[-0.03em]">Connect a wallet to see your positions.</p>
              <button type="button" disabled title="Coming soon" className="btn-solid cursor-not-allowed opacity-50">Connect wallet</button>
            </section>
          )}
          {view === "empty" && (
            <section className="glass grid place-items-center gap-5 px-6 py-14 text-center">
              <p className="m-0 font-display text-[1.4rem] font-semibold tracking-[-0.03em]">No positions yet.</p>
              <Link to="/#app" className="btn-solid">Open a pool</Link>
            </section>
          )}
          {view === "positions" && <Positions />}
        </div>
      </main>
      <Footer />
    </div>
  );
}
