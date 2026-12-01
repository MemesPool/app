import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import type { DocSection } from "@/content/docs";

export function Toc({ sections }: { sections: DocSection[] }) {
  const [active, setActive] = useState(sections[0]?.id ?? "");

  useEffect(() => {
    setActive(sections[0]?.id ?? "");
    const els = sections.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => e !== null);
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-110px 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  return (
    <aside className="sticky top-28 hidden self-start xl:block" aria-label="On this page">
      <p className="m-0 mb-3 font-mono text-[0.66rem] uppercase tracking-[0.18em] text-bone/45">On this page</p>
      <ul className="m-0 list-none border-l border-white/12 p-0">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              className={cn(
                "-ml-px block border-l py-1.5 pl-4 font-mono text-[0.8rem] leading-snug transition-colors",
                active === s.id ? "border-coral text-bone" : "border-transparent text-bone/55 hover:text-bone",
              )}
            >
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}
