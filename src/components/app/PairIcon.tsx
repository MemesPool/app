import { useState } from "react";
import { cn } from "@/lib/cn";
import { TokenLogo } from "./TokenLogo";

/** Local, official pair asset icons (see public/pairs/SOURCES.md). */
const PAIR_ICONS: Record<string, string> = {
  HYPE: "/pairs/hype.png",
  KNTQ: "/pairs/kntq.png",
  MONTRA: "/pairs/montra.png",
};

interface PairIconProps {
  symbol: string;
  size?: number;
  className?: string;
}

/** Round pair-asset icon. Unknown symbols fall back to an initials tile. */
export function PairIcon({ symbol, size = 20, className }: PairIconProps) {
  const [failed, setFailed] = useState(false);
  const src = PAIR_ICONS[symbol.toUpperCase()];
  if (!src || failed) return <TokenLogo src={null} symbol={symbol} size={size} className={className} />;
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      decoding="async"
      onError={() => setFailed(true)}
      className={cn("shrink-0 rounded-full border border-white/15 bg-white/5 object-cover", className)}
      style={{ width: size, height: size }}
    />
  );
}

interface PairBadgeProps {
  symbol: string;
  size?: number;
  className?: string;
}

/** Icon plus small ticker. */
export function PairBadge({ symbol, size = 18, className }: PairBadgeProps) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <PairIcon symbol={symbol} size={size} />
      <span className="font-mono text-[0.72rem] leading-none text-bone/70">{symbol}</span>
    </span>
  );
}
