import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Block } from "@/content/docs";
import { EXPLORER } from "@/lib/chain";

/** Renders `backtick` spans as mono terms and bare https:// URLs as links. */
function Inline({ text }: { text: string }): ReactNode {
  return text.split(/(`[^`]+`|https:\/\/[^\s)]+)/g).map((part, i) => {
    if (part.startsWith("`")) {
      return (
        <code key={i} className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.88em] text-bone">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("https://")) {
      return (
        <a key={i} href={part} target="_blank" rel="noreferrer" className="text-coral underline decoration-coral/40 underline-offset-2 hover:decoration-coral">
          {part.replace(/^https:\/\//, "")}
        </a>
      );
    }
    return part;
  });
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.type) {
          case "p":
            return (
              <p key={i} className="my-4 text-[0.95rem] leading-[1.8] text-bone/80">
                <Inline text={b.text} />
              </p>
            );
          case "h3":
            return (
              <h3 key={i} className="mb-2 mt-8 font-display text-[1.2rem] font-semibold tracking-[-0.02em]">
                {b.text}
              </h3>
            );
          case "list":
            return (
              <ul key={i} className="my-4 list-none space-y-3 p-0">
                {b.items.map((it) => (
                  <li key={it} className="relative pl-6 text-[0.95rem] leading-[1.75] text-bone/80 before:absolute before:left-0 before:top-[0.8em] before:h-[2px] before:w-3 before:bg-coral">
                    <Inline text={it} />
                  </li>
                ))}
              </ul>
            );
          case "steps":
            return (
              <ol key={i} className="my-6 list-none space-y-5 p-0">
                {b.items.map((it, n) => (
                  <li key={it.title} className="grid grid-cols-[2.25rem_1fr] gap-x-3">
                    <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/5 font-mono text-[0.75rem] text-coral">
                      {String(n + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <p className="m-0 font-display text-[1.1rem] font-semibold tracking-[-0.015em]">{it.title}</p>
                      <p className="m-0 mt-1 text-[0.92rem] leading-[1.7] text-bone/70">
                        <Inline text={it.text} />
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            );
          case "table":
            return (
              <div key={i} className="glass my-6 overflow-x-auto !rounded-2xl">
                <table className="w-full border-collapse text-left text-[0.88rem]">
                  <thead>
                    <tr>
                      {b.head.map((h) => (
                        <th key={h} scope="col" className="border-b border-white/12 px-5 py-3 font-mono text-[0.7rem] font-normal uppercase tracking-[0.16em] text-bone/55">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row) => (
                      <tr key={row[0]} className="border-b border-white/8 last:border-0">
                        {row.map((cell, c) => (
                          <td key={c} className={cn("px-5 py-3.5 align-top leading-[1.6]", c === 0 ? "whitespace-nowrap font-mono text-coral" : "text-bone/80")}>
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "defs":
            return (
              <dl key={i} className="my-6 divide-y divide-white/10 border-y border-white/10">
                {b.items.map((d) => (
                  <div key={d.term} className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr] sm:gap-6">
                    <dt className="font-mono text-[0.82rem] text-coral">{d.term}</dt>
                    <dd className="m-0 text-[0.93rem] leading-[1.7] text-bone/80">
                      <Inline text={d.text} />
                    </dd>
                  </div>
                ))}
              </dl>
            );
          case "contracts":
            return (
              <ul key={i} className="glass my-6 list-none divide-y divide-white/10 !rounded-2xl p-0">
                {b.items.map((c) => (
                  <li key={c.address} className="px-5 py-4">
                    <p className="m-0 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <span className="font-display text-[1.05rem] font-semibold tracking-[-0.015em]">{c.name}</span>
                      <a href={`${EXPLORER}/address/${c.address}`} target="_blank" rel="noreferrer" className="break-all font-mono text-[0.8rem] text-coral underline decoration-coral/40 underline-offset-2 hover:decoration-coral">
                        {c.address} ↗
                      </a>
                    </p>
                    <p className="m-0 mt-1.5 text-[0.9rem] leading-[1.65] text-bone/70">{c.text}</p>
                  </li>
                ))}
              </ul>
            );
          case "callout":
            return (
              <aside key={i} className="glass my-6 !rounded-2xl px-5 py-4" aria-label={b.kind}>
                <p className="m-0 flex items-center gap-2 font-mono text-[0.7rem] uppercase tracking-[0.16em] text-coral">
                  <span className={cn("h-1.5 w-1.5 rounded-full", b.kind === "Example" ? "bg-coral" : "border border-coral")} />
                  {b.kind}
                </p>
                <p className="m-0 mt-2 text-[0.92rem] leading-[1.75] text-bone/85">
                  <Inline text={b.text} />
                </p>
              </aside>
            );
        }
      })}
    </>
  );
}
