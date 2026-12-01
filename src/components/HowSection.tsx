import { Link } from "react-router-dom";
import { getPage } from "@/content/docs";
import { PairIcon } from "./app/PairIcon";
import { Footer } from "./Footer";
import { PondPeekBadge } from "./PondPeek";
import { cn } from "@/lib/cn";

/** Pulls the short answers straight from the FAQ so the copy lives in one place. */
const QUESTION_TERMS = ["Can anyone open a pool?", "Where do fees come from?", "Can I change the fee after opening?", "Is there a lockup?"];

function useFaq(): { term: string; text: string }[] {
  const defs = getPage("faq")?.sections.flatMap((s) => s.blocks).find((b) => b.type === "defs");
  if (!defs || defs.type !== "defs") return [];
  return QUESTION_TERMS.flatMap((t) => defs.items.filter((i) => i.term === t));
}

const PAIRS = ["HYPE", "KNTQ", "MONTRA"] as const;

/** Schematic token row: no real token, no numbers. */
function TokenFragment() {
  return (
    <div className="glass !rounded-2xl p-3.5" aria-hidden="true">
      <div className="flex items-center gap-3.5">
        <span className="relative flex-none">
          <img src="/pairs/montra.png" alt="" width={48} height={48} decoding="async" className="h-12 w-12 rounded-full border border-white/20 bg-white/5 object-cover" />
          <span className="absolute -bottom-1.5 -right-3 rounded-full bg-coral px-1.5 py-[3px] font-mono text-[0.5rem] font-medium uppercase leading-none tracking-[0.1em] text-[#0c0d0f] ring-2 ring-[#14110f]">Migrated</span>
        </span>
        <div className="grid flex-1 gap-1.5 pl-1">
          <span className="font-mono text-[0.78rem] font-medium uppercase leading-none tracking-[0.1em] text-bone">MONTRA</span>
          <span className="h-1.5 w-1/2 rounded-full bg-white/12" />
        </div>
      </div>
    </div>
  );
}

function FeeFragment() {
  return (
    <div className="glass !rounded-2xl p-3.5" aria-hidden="true">
      <div className="flex items-center justify-between font-mono text-[0.62rem] uppercase tracking-[0.12em] text-bone/55">
        <span>0.3%</span>
        <span>3%</span>
      </div>
      <div className="relative mt-2.5 h-5">
        <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded bg-white/16" />
        <span className="absolute left-0 top-1/2 h-1 w-[38%] -translate-y-1/2 rounded bg-coral" />
        <span className="absolute left-[38%] top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[#0c0d0f] bg-bone ring-[1.5px] ring-bone" />
      </div>
      <div className="mt-3 flex gap-1.5">
        {PAIRS.map((p, i) => (
          <span
            key={p}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-2.5 font-mono text-[0.64rem]",
              i === 0 ? "border-bone bg-bone text-[#0c0d0f]" : "border-white/16 bg-white/[0.03] text-bone/75",
            )}
          >
            <PairIcon symbol={p} size={16} />
            {p}
          </span>
        ))}
      </div>
    </div>
  );
}

function EarnFragment() {
  return (
    <div className="glass !rounded-2xl p-3.5" aria-hidden="true">
      <div className="flex items-center gap-3">
        <div className="flex-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-2 py-[5px]">
              <span className="h-1.5 w-1.5 flex-none rounded-full bg-bone/45" />
              <span className="h-px flex-1 bg-gradient-to-r from-white/30 to-coral/80" />
            </div>
          ))}
        </div>
        <PondPeekBadge className="h-11 w-11" />
      </div>
      <p className="m-0 mt-2 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-bone/55">Fee on every trade</p>
    </div>
  );
}

const STEPS = [
  { num: "01", title: "Pick a migrated token", line: "Any Montra token that has finished its launch curve can get a pool.", fragment: <TokenFragment /> },
  { num: "02", title: "Set the fee and the pair", line: "Choose a tier from 0.3% to 3%, and pair with HYPE, KNTQ or MONTRA.", fragment: <FeeFragment /> },
  { num: "03", title: "Liquidity earns from every trade", line: "Each swap pays the fee into the pool. Providers share it.", fragment: <EarnFragment /> },
];

/** Third page of the landing: the sequence, a few FAQ answers, and the footer. */
export function HowSection() {
  const faq = useFaq();
  return (
    <section id="how" aria-label="How it works" className="relative isolate flex min-h-svh flex-col overflow-hidden">
      <div className="bg-field" aria-hidden="true">
        <div className="tone tone-coral right-[-10%] top-[8%] h-[46vw] w-[40vw] min-h-[280px]" />
        <div className="tone tone-cobalt left-[-12%] top-[40%] h-[52vw] w-[46vw] min-h-[300px]" />
        <div className="tone tone-rust left-[30%] bottom-[-20%] h-[30vw] w-[40vw] min-h-[200px]" />
      </div>
      <div className="grain" aria-hidden="true" />

      <div className="relative z-10 grid flex-1 content-center gap-10 px-5 pb-10 pt-[6.5rem] md:px-[5vw] lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-[5vw] lg:pb-5 lg:pt-[5.9rem]">
        <div>
          <p className="m-0 font-mono text-[0.72rem] uppercase tracking-[0.18em] text-coral">03 / How it works</p>
          <h2 className="mb-5 mt-2 font-display text-[clamp(2.4rem,4.6vw,3.9rem)] font-bold leading-[0.92] tracking-[-0.045em] lg:mb-5">
            Three steps<span className="text-bone/45">,</span>
            <br />
            <span className="text-bone/55">one pool.</span>
          </h2>
          <ol className="m-0 list-none border-t border-white/12 p-0">
            {STEPS.map((s) => (
              <li key={s.num} className="grid gap-4 border-b border-white/12 py-5 sm:grid-cols-[3.6rem_minmax(0,1fr)_15.5rem] sm:items-center sm:gap-5 lg:py-3">
                <span className="font-display text-[2.6rem] font-semibold leading-none tracking-[-0.05em] text-coral sm:text-[2.9rem]">{s.num}</span>
                <div>
                  <h3 className="m-0 font-display text-[1.4rem] font-semibold leading-tight tracking-[-0.03em]">{s.title}</h3>
                  <p className="m-0 mt-1.5 font-mono text-[0.82rem] leading-[1.55] text-bone/65">{s.line}</p>
                </div>
                <div className="max-w-[17rem] sm:max-w-none">{s.fragment}</div>
              </li>
            ))}
          </ol>
        </div>

        <aside aria-label="Questions" className="lg:self-end">
          <div className="glass !rounded-[22px] p-5 md:p-6">
            <h2 className="m-0 mb-1 flex items-baseline justify-between border-b border-white/12 pb-3 font-mono text-[0.72rem] font-normal uppercase tracking-[0.18em] text-bone/60">
              <span>Questions</span>
              <span className="text-coral">FAQ</span>
            </h2>
            <dl className="m-0">
              {faq.map((q) => (
                <div key={q.term} className="border-b border-white/10 py-3 last:border-b-0">
                  <dt className="font-display text-[1.08rem] font-semibold leading-snug tracking-[-0.02em]">{q.term}</dt>
                  <dd className="m-0 mt-1 font-mono text-[0.78rem] leading-[1.55] text-bone/62">{q.text}</dd>
                </div>
              ))}
            </dl>
            <Link to="/docs" className="btn-ghost mt-3 w-full justify-between">
              Read the docs
              <svg width="14" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M0 5h12M8 1l4 4-4 4" /></svg>
            </Link>
          </div>
        </aside>
      </div>

      <Footer />
    </section>
  );
}
