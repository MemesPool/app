import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/cn";
import { DOC_GROUPS, DOC_PAGES, type DocPage } from "@/content/docs";

function PageList({ current, onPick }: { current: string; onPick?: () => void }) {
  return (
    <nav aria-label="Documentation">
      {DOC_GROUPS.map((group) => (
        <div key={group} className="mb-5 last:mb-0">
          <p className="m-0 mb-2 px-3 font-mono text-[0.66rem] uppercase tracking-[0.18em] text-bone/45">{group}</p>
          <ul className="m-0 list-none p-0">
            {DOC_PAGES.filter((p) => p.group === group).map((p) => {
              const active = p.slug === current;
              return (
                <li key={p.slug}>
                  <Link
                    to={`/docs/${p.slug}`}
                    onClick={onPick}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2 rounded-full px-3 py-1.5 font-mono text-[0.82rem] transition-colors",
                      active ? "bg-white/12 text-bone" : "text-bone/65 hover:bg-white/8 hover:text-bone",
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full", active ? "bg-coral" : "bg-transparent")} aria-hidden="true" />
                    {p.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Desktop: sticky glass column. */
export function Sidebar({ page }: { page: DocPage }) {
  return (
    <aside className="sticky top-28 hidden max-h-[calc(100svh-8rem)] self-start overflow-y-auto lg:block">
      <div className="glass !rounded-[22px] p-3">
        <PageList current={page.slug} />
      </div>
    </aside>
  );
}

/** Mobile: collapsible glass picker. */
export function MobilePicker({ page }: { page: DocPage }) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="relative z-30 lg:hidden">
      <button
        ref={btnRef}
        type="button"
        aria-expanded={open}
        aria-controls="docs-picker"
        onClick={() => setOpen((v) => !v)}
        className="glass flex w-full cursor-pointer items-center justify-between !rounded-[18px] px-4 py-3 text-left text-bone"
      >
        <span className="flex flex-col gap-0.5">
          <span className="font-mono text-[0.64rem] uppercase tracking-[0.18em] text-coral">{page.group}</span>
          <span className="font-display text-[1.05rem] font-semibold leading-none tracking-[-0.02em]">{page.title}</span>
        </span>
        <svg width="12" height="8" viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className={cn("transition-transform", open && "rotate-180")}>
          <path d="M1 1.5l5 5 5-5" />
        </svg>
      </button>
      {open && (
        <div id="docs-picker" className="menu-panel absolute inset-x-0 top-full mt-2 max-h-[65svh] overflow-y-auto rounded-[22px] border border-white/15 p-3 shadow-2xl">
          <PageList
            current={page.slug}
            onPick={() => setOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
