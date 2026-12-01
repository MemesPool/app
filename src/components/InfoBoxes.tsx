import { NavAnchor } from "./NavAnchor";
import { cn } from "@/lib/cn";

interface Box {
  num: string;
  label: string;
  title: string;
  line: string;
  className: string;
  to?: string;
}

const BOXES: Box[] = [
  { num: "01", label: "POOLS", title: "Meme pools", to: "/#app", line: "Every pool in one place.", className: "w-[84%] md:absolute md:bottom-14 md:left-[5vw] md:w-[22rem] md:py-9" },
  { num: "02", label: "CREATE", title: "Start a pool", to: "/#create", line: "Open a pool for any migrated meme.", className: "ml-auto w-[74%] md:absolute md:bottom-36 md:left-[40vw] md:ml-0 md:w-[25rem] md:py-7" },
  { num: "03", label: "ABOUT", title: "How it works", to: "/docs", line: "Simple rules, open to everyone.", className: "w-[90%] md:absolute md:bottom-20 md:right-[5vw] md:w-[21rem] md:py-6" },
];

export function InfoBoxes() {
  return (
    <ul className="relative z-10 mt-auto flex list-none flex-col gap-3 p-0 px-5 pb-6 pt-10 md:static md:mt-0 md:block md:p-0">
      {BOXES.map(({ num, label, title, line, className, to }) => (
        <li key={num} className={cn("glass box px-6 py-5 md:px-7", className)}>
          <p className="m-0 flex items-center gap-2 font-mono text-[0.7rem] uppercase tracking-[0.16em] text-bone/60">
            <span className="text-coral">{num}</span>
            {label}
          </p>
          <h2 className="mb-1.5 mt-3 font-display text-[1.6rem] font-semibold leading-none tracking-[-0.025em] text-bone md:text-[1.85rem]">
            {to ? (
              <NavAnchor href={to} className="after:absolute after:inset-0 after:rounded-[inherit] after:content-['']">{title}</NavAnchor>
            ) : (
              title
            )}
          </h2>
          <p className="m-0 font-mono text-[0.85rem] text-bone/70">{line}</p>
        </li>
      ))}
    </ul>
  );
}
