function compact(n: number): string {
  const units: Array<[number, string]> = [
    [1e12, "T"],
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "K"],
  ];
  for (const [size, suffix] of units) {
    if (n >= size) {
      const v = n / size;
      const fixed = v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
      return `${fixed.includes(".") ? fixed.replace(/0+$/, "").replace(/\.$/, "") : fixed}${suffix}`;
    }
  }
  return n >= 1 ? n.toFixed(0) : n.toFixed(2);
}

/** $2.78M, $830K. */
export function formatCompactUsd(n: number | null): string {
  if (n === null) return "n/a";
  return `$${compact(Math.abs(n))}`;
}

/** Four significant digits below $1 so tiny prices stay readable: $0.003412. */
export function formatPrice(n: number | null): string {
  if (n === null) return "n/a";
  if (n === 0) return "$0";
  if (n >= 1000) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  if (n >= 1) return `$${n.toFixed(2)}`;
  const decimals = Math.min(12, 3 - Math.floor(Math.log10(n)));
  return `$${n.toFixed(decimals)}`;
}

export function formatChange(n: number | null): string {
  if (n === null) return "n/a";
  const abs = Math.abs(n);
  const body = abs >= 1000 ? compact(abs) : abs.toFixed(abs >= 100 ? 0 : 2);
  if (n > 0) return `+${body}%`;
  if (n < 0) return `-${body}%`;
  return `${body}%`;
}

export function formatCount(n: number | null): string {
  if (n === null) return "n/a";
  return n.toLocaleString("en-US");
}

/** Plain dollar amount, cents only when small. */
export function formatUsdAmount(n: number): string {
  const opts: Intl.NumberFormatOptions =
    n >= 1000 ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  return `$${n.toLocaleString("en-US", opts)}`;
}
