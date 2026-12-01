import { useEffect, useRef } from "react";
import { NAV } from "@/lib/nav";
import { NavAnchor } from "./NavAnchor";
import { WalletButton } from "./wallet/WalletButton";

interface MobileMenuProps {
  onNavigate: () => void;
}

const FOCUSABLE = "[data-menu-focus]";

export function MobileMenu({ onNavigate }: MobileMenuProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Move focus into the panel and keep Tab inside the menu (toggle + panel links).
  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      id="mobile-menu"
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      className="menu-panel fixed inset-0 z-40 flex flex-col px-5 pt-24 text-bone lg:hidden"
    >
      <nav aria-label="Mobile" className="flex-1">
        <ul className="m-0 list-none border-t border-white/12 p-0">
          {NAV.map((item) => (
            <li key={item.label}>
              <NavAnchor href={item.href} onClick={onNavigate} data-menu-focus className="menu-link">
                <span className="font-mono text-[0.75rem] tracking-[0.14em] text-coral">{item.num}</span>
                <span className="font-display text-[clamp(2.6rem,13vw,4rem)] font-semibold leading-none tracking-[-0.04em]">{item.label}</span>
              </NavAnchor>
            </li>
          ))}
        </ul>
      </nav>
      <div className="grid gap-2.5 pb-8">
        <WalletButton block up onNavigate={onNavigate} />
        <NavAnchor href="/#app" onClick={onNavigate} data-menu-focus className="btn-ghost w-full !justify-between">
          Enter
          <svg className="arrow" width="14" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M0 5h12M8 1l4 4-4 4" /></svg>
        </NavAnchor>
      </div>
    </div>
  );
}
