import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { NAV } from "@/lib/nav";
import { NavAnchor } from "./NavAnchor";
import { MobileMenu } from "./MobileMenu";
import { GitHubLink, XLink } from "./XLink";
import { PondPeekBadge } from "./PondPeek";
import { WalletButton } from "./wallet/WalletButton";

export function Header() {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    toggleRef.current?.focus();
  }, []);

  // Close on Escape, on resize to desktop; lock page scroll while open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const mq = window.matchMedia("(min-width: 1024px)");
    const onMq = () => mq.matches && setOpen(false);
    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
      document.body.style.overflow = prev;
    };
  }, [open, close]);

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 md:px-[5vw] md:pt-5">
        <div className="glass flex items-center rounded-[22px] py-2 pl-5 pr-2 md:rounded-[26px] md:pl-6">
          <Link to="/" className="flex items-center gap-2.5" aria-label="Memes Pool, home">
            <PondPeekBadge className="h-8 w-8" />
            <span className="whitespace-nowrap font-display text-[1.25rem] font-bold leading-none tracking-[-0.03em]">Memes Pool</span>
          </Link>

          <nav aria-label="Primary" className="ml-auto mr-4 hidden lg:block">
            <ul className="m-0 flex list-none items-center gap-1 p-0">
              {NAV.map((item) => (
                <li key={item.label}>
                  <NavAnchor href={item.href} className="nav-link">
                    <span className="nav-num">{item.num}</span>
                    <span>{item.label}</span>
                  </NavAnchor>
                </li>
              ))}
            </ul>
          </nav>

          <GitHubLink className="mr-2 hidden lg:inline-flex" />
          <XLink className="mr-2 hidden lg:inline-flex" />

          <NavAnchor href="/#app" className="btn-ghost mr-2 hidden xl:inline-flex">
            Enter
            <svg className="arrow" width="14" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M0 5h12M8 1l4 4-4 4" /></svg>
          </NavAnchor>

          <XLink className="ml-auto mr-2 lg:hidden" />

          <WalletButton className="mr-2 hidden md:block lg:mr-0" />

          <button
            ref={toggleRef}
            type="button"
            className="btn-solid lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            data-menu-focus
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Close" : "Menu"}
            <span className="menu-bars" aria-hidden="true"><i /><i /></span>
          </button>
        </div>
      </header>
      {open && <MobileMenu onNavigate={close} />}
    </>
  );
}
