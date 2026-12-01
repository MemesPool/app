import { useState } from "react";
import { cn } from "@/lib/cn";

interface TokenLogoProps {
  src: string | null;
  symbol: string;
  size?: number;
  className?: string;
}

const TINTS = ["#5a251a", "#152c4a", "#3d1c14", "#2b2f36", "#33281a", "#1d3330"];

function tint(symbol: string): string {
  let h = 0;
  for (const ch of symbol) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length];
}

/** Token image with an initials tile when the image is missing or fails to load. */
export function TokenLogo({ src, symbol, size = 36, className }: TokenLogoProps) {
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size };
  if (!src || failed) {
    return (
      <span
        aria-hidden="true"
        className={cn("grid shrink-0 place-items-center rounded-full border border-white/15 font-display font-semibold uppercase text-bone/90", className)}
        style={{ ...box, background: tint(symbol), fontSize: Math.round(size * 0.36) }}
      >
        {symbol.slice(0, 2)}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={cn("shrink-0 rounded-full border border-white/15 bg-white/5 object-cover", className)}
      style={box}
    />
  );
}
