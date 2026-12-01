import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useTopTokens } from "@/hooks/useTopTokens";
import { goToApp, requestSelect } from "@/lib/appBus";
import { appOffset, snapTo } from "@/lib/snap";
import { cn } from "@/lib/cn";
import { TokenLogo } from "./app/TokenLogo";

/** Slot: x and y in percent of the hero, depth layer (0 near, 2 far). Placed in the gaps around the text and boxes. */
type Slot = readonly [x: number, y: number, layer: 0 | 1 | 2];

/** Candidates in priority order. Any slot that would touch the hero text, header or boxes is dropped at runtime. */
const SLOTS_WIDE: Slot[] = [
  [93, 29, 0], [80, 52, 1], [62, 52, 0], [93, 56, 2], [45, 56, 1], [30, 52, 2],
  [24, 68, 1], [72, 66, 2], [5, 56, 2], [35, 79, 0], [92, 14, 1], [53, 42, 2], [14, 63, 0],
  [96, 42, 2], [8, 70, 1], [50, 90, 2], [66, 85, 1], [88, 78, 0], [18, 90, 2], [40, 46, 1],
];
const SLOTS_NARROW: Slot[] = [
  [84, 22, 0], [60, 40, 1], [82, 47, 2], [34, 40, 0], [12, 58, 1], [8, 76, 2], [88, 33, 2], [50, 50, 2],
  [90, 14, 2], [10, 46, 2], [72, 33, 1], [92, 62, 2], [22, 33, 2],
];
const SIZE_WIDE = [72, 52, 36] as const;
const SIZE_NARROW = [46, 36, 28] as const;
const OPACITY = [1, 0.85, 0.6] as const;
const DURATION = [9, 12, 15] as const;
const AMPLITUDE = [14, 10, 7] as const;

interface Item {
  key: string;
  symbol: string;
  image: string | null;
  address: string | null;
}

/** Pair assets float among the tokens as plain tiles. */
const PAIR_ITEMS: Item[] = [
  { key: "pair-HYPE", symbol: "HYPE", image: "/pairs/hype.png", address: null },
  { key: "pair-KNTQ", symbol: "KNTQ", image: "/pairs/kntq.png", address: null },
];

const PAD = 12;

interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

/** Rects of everything a logo must stay clear of, in hero-relative pixels. */
function obstacles(hero: HTMLElement): Box[] {
  const h = hero.getBoundingClientRect();
  const out: Box[] = [];
  const push = (r: DOMRect) => out.push({ l: r.left - h.left, t: r.top - h.top, r: r.right - h.left, b: r.bottom - h.top });
  const section = hero.parentElement;
  const header = document.querySelector("header");
  if (header) push(header.getBoundingClientRect());
  section?.querySelectorAll("h1, h1 ~ p").forEach((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    Array.from(range.getClientRects()).filter((r) => r.width > 2).forEach(push);
  });
  section?.querySelectorAll("ul > li").forEach((el) => push(el.getBoundingClientRect()));
  return out;
}

/** Floating token logos behind the hero text. Hover lights one up, click opens the app on that token. */
export function FloatingTokens() {
  const { state } = useTopTokens(24);
  const wide = useMediaQuery("(min-width: 768px)");
  const slots = wide ? SLOTS_WIDE : SLOTS_NARROW;
  const sizes = wide ? SIZE_WIDE : SIZE_NARROW;

  const rootRef = useRef<HTMLDivElement>(null);
  const [free, setFree] = useState<Slot[]>([]);

  // Keep only the slots clear of the text, header and boxes. Re-measured when the hero or fonts change.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => {
      const w = root.clientWidth;
      const hgt = root.clientHeight;
      const obs = obstacles(root);
      const sizes = wide ? SIZE_WIDE : SIZE_NARROW;
      setFree(
        slots.filter(([x, y, layer]) => {
          const half = sizes[layer] / 2 + PAD + AMPLITUDE[layer] + 4;
          const cx = (x / 100) * w;
          const cy = (y / 100) * hgt;
          if (cx - half < 0 || cx + half > w || cy - half < 0 || cy + half + 14 > hgt) return false;
          return !obs.some((o) => cx + half > o.l && cx - half < o.r && cy + half > o.t && cy - half < o.b);
        }),
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    void document.fonts.ready.then(measure);
    return () => ro.disconnect();
  }, [slots, wide]);

  const items = useMemo<Item[]>(() => {
    const real: Item[] = state.tokens
      .filter((t) => t.migrated || t.official)
      .slice(0, 12)
      .map((t) => ({ key: t.address, symbol: t.symbol, image: t.image, address: t.address }));
    const out = [...real];
    out.splice(Math.min(3, out.length), 0, PAIR_ITEMS[0]);
    out.splice(Math.min(8, out.length), 0, PAIR_ITEMS[1]);
    return out.slice(0, free.length);
  }, [state.tokens, free.length]);

  const open = (item: Item) => {
    if (item.address) {
      requestSelect(item.address);
      snapTo(appOffset());
    } else {
      goToApp("pools");
    }
  };

  return (
    <div ref={rootRef} className="pointer-events-none absolute inset-0 z-10" role="group" aria-label="Montra tokens">
      {items.map((item, i) => {
        const [x, y, layer] = free[i];
        const size = sizes[layer];
        return (
          <div
            key={item.key}
            className="float-slot absolute"
            style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, zIndex: 3 - layer }}
          >
            <div
              className="float-drift h-full w-full"
              style={{
                animationDuration: `${DURATION[layer] + (i % 3)}s`,
                animationDelay: `${-(i * 2.3)}s`,
                ["--dy" as string]: `${AMPLITUDE[layer]}px`,
                ["--dx" as string]: `${(i % 2 ? 1 : -1) * Math.round(AMPLITUDE[layer] * 0.6)}px`,
              }}
            >
              <button
                type="button"
                onClick={() => open(item)}
                aria-label={item.address ? `Open a pool for ${item.symbol}` : `Browse pools paired with ${item.symbol}`}
                className="float-tok pointer-events-auto relative block h-full w-full cursor-pointer rounded-full border-0 bg-transparent p-0"
                style={{ opacity: OPACITY[layer] }}
              >
                <TokenLogo src={item.image} symbol={item.symbol} size={size} className={cn("float-img", item.address ? "" : "!border-white/25")} />
                <span className="float-ring" aria-hidden="true" />
                <span className="float-tip" aria-hidden="true">
                  ${item.symbol}
                </span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
