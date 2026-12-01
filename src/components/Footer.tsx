import { Link } from "react-router-dom";
import { PondPeekBadge } from "./PondPeek";
import { NavAnchor } from "./NavAnchor";
import { GITHUB_URL, GitHubLink, X_URL, XLink } from "./XLink";
import { getPage } from "@/content/docs";

interface FooterLink {
  label: string;
  href: string;
  external?: boolean;
}

const DOC_SLUGS = ["overview", "opening-a-pool", "fee-tiers", "earning-fees", "faq"] as const;

const docLinks: FooterLink[] = DOC_SLUGS.map((slug) => ({
  label: getPage(slug)?.title ?? slug,
  href: `/docs/${slug}`,
}));

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Pools", href: "/#app" },
      { label: "Open a pool", href: "/#create" },
      { label: "How it works", href: "/#how" },
    ],
  },
  { title: "Docs", links: docLinks },
  { title: "Community", links: [{ label: "X (@memespoolHQ)", href: X_URL, external: true }, { label: "GitHub", href: GITHUB_URL, external: true }] },
];

const linkClass = "inline-block py-[3px] font-mono text-[0.84rem] text-bone/70 transition-colors hover:text-bone focus-visible:text-bone";

/** Site footer. Lives at the bottom of the last landing section and under every docs page. */
export function Footer() {
  return (
    <footer className="relative z-10 border-t border-white/12 px-5 pb-8 pt-9 md:px-[5vw] md:pt-7">
      <div className="grid gap-9 md:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)] md:gap-10">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5" aria-label="Memes Pool, home">
            <PondPeekBadge className="h-9 w-9" />
            <span className="font-display text-[1.55rem] font-bold leading-none tracking-[-0.035em]">Memes Pool</span>
          </Link>
          <p className="mb-3 mt-3 font-display text-[1.05rem] tracking-[-0.01em] text-bone/70">Every meme gets a pool.</p>
          <span className="inline-flex gap-2">
            <XLink />
            <GitHubLink />
          </span>
          <p className="m-0 mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[0.72rem] text-bone/50">
            <span>© 2026 Memes Pool</span>
            <Link to="/terms" className="transition-colors hover:text-bone focus-visible:text-bone">Terms</Link>
            <Link to="/privacy" className="transition-colors hover:text-bone focus-visible:text-bone">Privacy</Link>
          </p>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title} className={col.title === "Community" ? "col-span-2 sm:col-span-1" : ""}>
              <h2 className="m-0 mb-2 border-b border-white/10 pb-2.5 font-mono text-[0.68rem] font-normal uppercase tracking-[0.18em] text-coral">{col.title}</h2>
              <ul className="m-0 list-none p-0">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.external ? (
                      <a href={l.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                        {l.label}
                        <span aria-hidden="true" className="ml-1.5 text-bone/40">↗</span>
                      </a>
                    ) : l.href.startsWith("/#") ? (
                      <NavAnchor href={l.href} className={linkClass}>{l.label}</NavAnchor>
                    ) : (
                      <Link to={l.href} className={linkClass}>{l.label}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </footer>
  );
}
