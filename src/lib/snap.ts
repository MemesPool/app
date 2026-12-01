const DURATION = 800;

let locked = false;

export const isSnapLocked = (): boolean => locked;

export const prefersReducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Top of the app section in document coordinates, clamped to what the page can actually scroll to. */
export function appOffset(): number {
  const el = document.getElementById("app");
  if (!el) return 0;
  const top = Math.round(el.getBoundingClientRect().top + window.scrollY);
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  return Math.min(top, max);
}

/** Top of the how-it-works section (the last page), clamped like appOffset. */
export function howOffset(): number {
  const el = document.getElementById("how");
  if (!el) return appOffset();
  const top = Math.round(el.getBoundingClientRect().top + window.scrollY);
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  return Math.min(top, max);
}

/** Cubic ease in-out: a page-like slide with a soft start and a soft landing. */
const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function jumpTo(y: number): void {
  window.scrollTo({ top: y, behavior: "instant" });
}

/** One animated move to a section edge. The snap hook ignores input while this runs. */
export function snapTo(y: number): void {
  if (locked) return;
  const from = window.scrollY;
  if (Math.abs(from - y) < 2) return;
  locked = true;
  if (prefersReducedMotion()) {
    jumpTo(y);
    window.setTimeout(() => {
      locked = false;
    }, 60);
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / DURATION);
    jumpTo(from + (y - from) * ease(t));
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      jumpTo(y);
      // Short grace period so trackpad inertia from the gesture that started the slide is swallowed.
      window.setTimeout(() => {
        locked = false;
      }, 140);
    }
  };
  requestAnimationFrame(step);
}
