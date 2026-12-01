import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Connector } from "wagmi";
import { cn } from "@/lib/cn";
import { addressUrl } from "@/lib/chain";
import { shortAddress } from "@/lib/format";
import { decodeTxError } from "@/lib/txError";
import { useWallet } from "@/hooks/useWallet";

interface WalletButtonProps {
  className?: string;
  /** Full-width variant for the mobile menu and panels. */
  block?: boolean;
  /** Menu opens upward (mobile menu footer). */
  up?: boolean;
  onNavigate?: () => void;
}

const MENU = "absolute right-0 z-[70] mt-2 min-w-[15rem] rounded-[18px] border border-white/14 bg-[#131418]/[0.97] p-1.5 font-mono text-[0.78rem] shadow-[0_18px_40px_-12px_rgb(0_0_0/0.8)] backdrop-blur-xl fade-in";
const ITEM = "flex w-full cursor-pointer items-center justify-between gap-3 rounded-[12px] border-0 bg-transparent px-3 py-2.5 text-left text-bone/85 hover:bg-white/10 hover:text-bone";

function WalletGlyph() {
  return (
    <svg width="14" height="12" viewBox="0 0 14 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="0.75" y="1.75" width="12.5" height="9.5" rx="2" />
      <path d="M9.5 6.5h1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Connect / switch network / connected address with a small menu. */
export function WalletButton({ className, block, up, onNavigate }: WalletButtonProps) {
  const w = useWallet();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Close the picker once a wallet connects.
  useEffect(() => {
    if (w.isConnected) setOpen(false);
  }, [w.isConnected]);

  const pick = (c: Connector) => {
    w.connect(c);
  };

  const onMain = () => {
    if (w.isConnected && w.wrongChain) return w.switchToElysium();
    if (!w.isConnected && w.connectors.length === 1) return pick(w.connectors[0]);
    setOpen((v) => !v);
  };

  const label = !w.isConnected
    ? w.isConnecting
      ? "Connecting"
      : "Connect wallet"
    : w.wrongChain
      ? w.isSwitching
        ? "Switching"
        : "Switch network"
      : shortAddress(w.address ?? "");

  const copy = async () => {
    if (!w.address) return;
    try {
      await navigator.clipboard.writeText(w.address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };

  const connected = w.isConnected && !w.wrongChain;
  const showMenu = open && (!w.isConnected || connected);

  return (
    <div ref={rootRef} className={cn("relative", block && "w-full", className)}>
      <button
        type="button"
        className={cn(
          connected ? "btn-ghost" : "btn-solid",
          "whitespace-nowrap",
          block && "w-full justify-between",
          w.wrongChain && "!bg-coral !text-[#0c0d0f]",
        )}
        aria-haspopup={w.wrongChain ? undefined : "menu"}
        aria-expanded={w.wrongChain ? undefined : showMenu}
        aria-controls={showMenu ? menuId : undefined}
        data-menu-focus
        onClick={onMain}
      >
        {connected && <span className="h-2 w-2 rounded-full bg-[#9fd6ab]" aria-hidden="true" />}
        <span className={connected ? "font-mono normal-case tracking-[0.06em]" : undefined}>{label}</span>
        {!connected && !w.wrongChain && <WalletGlyph />}
      </button>

      {showMenu && (
        <div id={menuId} role="menu" className={cn(MENU, up && "bottom-full mb-2 mt-0", block && "left-0 right-0")}>
          {!w.isConnected && (
            <>
              <p className="m-0 px-3 pb-1.5 pt-2 text-[0.62rem] uppercase tracking-[0.14em] text-bone/45">Choose a wallet</p>
              {w.connectors.length === 0 && <p className="m-0 px-3 py-2.5 text-bone/70">No wallet found. Install MetaMask or Rabby.</p>}
              {w.connectors.map((c) => (
                <button key={c.uid} type="button" role="menuitem" className={ITEM} onClick={() => pick(c)}>
                  <span className="flex items-center gap-2.5">
                    {c.icon ? <img src={c.icon} alt="" width={20} height={20} className="h-5 w-5 rounded-md" /> : <WalletGlyph />}
                    {c.id === "injected" ? "Browser wallet" : c.name}
                  </span>
                  <span aria-hidden="true" className="text-bone/40">→</span>
                </button>
              ))}
              {w.error && <p role="alert" className="m-0 px-3 py-2 text-coral">{decodeTxError(w.error)}</p>}
            </>
          )}
          {connected && w.address && (
            <>
              <p className="m-0 break-all px-3 pb-2 pt-2 text-[0.7rem] text-bone/55">{w.address}</p>
              <Link to="/positions" role="menuitem" className={ITEM} onClick={() => { setOpen(false); onNavigate?.(); }}>Your positions</Link>
              <button type="button" role="menuitem" className={ITEM} onClick={copy}>{copied ? "Copied" : "Copy address"}</button>
              <a href={addressUrl(w.address)} target="_blank" rel="noreferrer" role="menuitem" className={ITEM}>
                View on explorer <span aria-hidden="true" className="text-bone/40">↗</span>
              </a>
              <button type="button" role="menuitem" className={cn(ITEM, "text-coral hover:text-coral")} onClick={() => { w.disconnect(); setOpen(false); }}>Disconnect</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
