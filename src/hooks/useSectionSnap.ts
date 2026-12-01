import { useEffect } from "react";
import { appOffset, howOffset, isSnapLocked, snapTo } from "../lib/snap";

/** Distance in px that still counts as "at the edge" of a section. */
const EDGE = 8;
/** Quiet time in ms that separates one wheel gesture from the next. */
const GESTURE_GAP = 110;
const MIN_WHEEL = 3;
const TOUCH_THRESHOLD = 14;

const FIELD = 'input, textarea, select, [contenteditable="true"]';
const FREE = '[data-no-snap], [role="dialog"], input, textarea, select';
const SPACE_BLOCK = `${FIELD}, button, a, [role="tab"], [role="radio"]`;

const DOWN_KEYS = new Set(["PageDown", "ArrowDown", "End"]);
const UP_KEYS = new Set(["PageUp", "ArrowUp", "Home"]);

/** True when the event started inside something that scrolls on its own and still has room to. */
function ownsScroll(target: EventTarget | null, up: boolean): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest(FREE)) return true;
  for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
    const { overflowY } = window.getComputedStyle(el);
    if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight + 1) {
      if (up ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
    }
  }
  return false;
}

/**
 * Makes the hero and the app behave as two full pages. Downward intent in the hero slides to the
 * app, upward intent at the very top of the app slides back. Inner scroll areas keep their own
 * scrolling and only hand off at their edge.
 */
export function useSectionSnap(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;

    let lastWheel = 0;
    let ownedGesture = false;
    let innerGesture = false;
    let touchStartY = 0;
    let touchStartScroll = 0;
    let touchFired = false;
    let touchExempt = false;
    let touchExemptDown = false;
    let touching = false;
    let prevY = window.scrollY;
    let dir = 1;
    let idle = 0;

    const inHero = (y: number, end: number) => y < end - EDGE;
    const atAppTop = (y: number, end: number) => y <= end + EDGE && y >= end - EDGE;
    const atHowTop = (y: number) => Math.abs(y - howOffset()) <= EDGE;
    /** Between the app and the how-it-works page (a slide in progress or a settled-in-between scroll). */
    const inTransit = (y: number, end: number) => y > end + EDGE && y < howOffset() - EDGE;
    /** On very short screens the hero is taller than the viewport, so it must scroll normally. */
    const tooTall = () => appOffset() > window.innerHeight * 1.25;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented) return;
      const now = performance.now();
      const fresh = now - lastWheel > GESTURE_GAP;
      lastWheel = now;
      if (fresh) {
        ownedGesture = false;
        innerGesture = false;
      }
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
      const dy = e.deltaY * unit;
      if (Math.abs(dy) < MIN_WHEEL) return;
      if (innerGesture) return;
      const end = appOffset();
      if (isSnapLocked() || ownedGesture) {
        if (isSnapLocked() || window.scrollY < howOffset() + EDGE) e.preventDefault();
        return;
      }
      if (tooTall()) return;
      const y = window.scrollY;

      if (dy > 0 && inHero(y, end)) {
        e.preventDefault();
        ownedGesture = true;
        snapTo(end);
        return;
      }
      if (dy < 0 && y > EDGE && inHero(y, end)) {
        e.preventDefault();
        ownedGesture = true;
        snapTo(0);
        return;
      }
      if (dy > 0 && inTransit(y, end)) {
        e.preventDefault();
        ownedGesture = true;
        snapTo(howOffset());
        return;
      }
      if (dy < 0 && inTransit(y, end)) {
        e.preventDefault();
        ownedGesture = true;
        snapTo(end);
        return;
      }
      if (dy < 0 && atHowTop(y) && !atAppTop(y, end)) {
        if (ownsScroll(e.target, true)) {
          innerGesture = true;
          return;
        }
        e.preventDefault();
        if (!fresh) return;
        ownedGesture = true;
        snapTo(end);
        return;
      }
      if (dy > 0 && atAppTop(y, end) && !ownsScroll(e.target, false)) {
        e.preventDefault();
        if (!fresh) return;
        ownedGesture = true;
        snapTo(howOffset());
        return;
      }
      if (dy < 0 && atAppTop(y, end)) {
        if (ownsScroll(e.target, true)) {
          innerGesture = true;
          return;
        }
        // Inertia that carried an inner list to its top must not also trigger the slide.
        if (!fresh) {
          e.preventDefault();
          return;
        }
        e.preventDefault();
        ownedGesture = true;
        snapTo(0);
      } else if (dy > 0 && ownsScroll(e.target, false)) {
        innerGesture = true;
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      touching = true;
      touchFired = false;
      touchStartY = e.touches[0]?.clientY ?? 0;
      touchStartScroll = window.scrollY;
      touchExempt = ownsScroll(e.target, true);
      touchExemptDown = ownsScroll(e.target, false);
    };

    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      if (isSnapLocked()) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      if (tooTall()) return;
      const y = window.scrollY;
      const end = appOffset();
      const dy = touchStartY - t.clientY;
      if (inHero(y, end)) {
        if (e.cancelable) e.preventDefault();
        if (!touchFired && Math.abs(dy) > TOUCH_THRESHOLD) {
          touchFired = true;
          if (dy > 0) snapTo(end);
          else if (y > EDGE) snapTo(0);
        }
        return;
      }
      if (!touchFired && !touchExemptDown && dy > 0 && atAppTop(touchStartScroll, end) && atAppTop(y, end)) {
        if (e.cancelable) e.preventDefault();
        if (dy > TOUCH_THRESHOLD) {
          touchFired = true;
          snapTo(howOffset());
        }
        return;
      }
      if (!touchFired && !touchExempt && dy < 0 && atHowTop(touchStartScroll) && atHowTop(y) && !atAppTop(y, end)) {
        if (e.cancelable) e.preventDefault();
        if (-dy > TOUCH_THRESHOLD) {
          touchFired = true;
          snapTo(end);
        }
        return;
      }
      if (touchFired || touchExempt || !atAppTop(touchStartScroll, end) || !atAppTop(y, end) || dy >= 0) return;
      if (e.cancelable) e.preventDefault();
      if (-dy > TOUCH_THRESHOLD) {
        touchFired = true;
        snapTo(0);
      }
    };

    const onTouchEnd = () => {
      touching = false;
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest(FIELD)) return;
      const space = e.key === " ";
      if (space && target?.closest(SPACE_BLOCK)) return;
      const down = DOWN_KEYS.has(e.key) || (space && !e.shiftKey);
      const up = UP_KEYS.has(e.key) || (space && e.shiftKey);
      if (!down && !up) return;
      if (target?.closest('[role="dialog"], [role="radiogroup"], [role="tablist"]') && e.key.startsWith("Arrow")) return;
      if (target?.closest("[data-no-snap]")) return;
      if (tooTall()) return;
      const y = window.scrollY;
      const end = appOffset();
      if (isSnapLocked()) {
        if (y < howOffset() + EDGE) e.preventDefault();
        return;
      }
      if (down && inHero(y, end)) {
        e.preventDefault();
        snapTo(end);
      } else if (up && inHero(y, end) && y > EDGE) {
        e.preventDefault();
        snapTo(0);
      } else if (up && atAppTop(y, end) && !ownsScroll(target, true)) {
        e.preventDefault();
        snapTo(0);
      } else if (down && atAppTop(y, end) && !ownsScroll(target, false)) {
        e.preventDefault();
        snapTo(howOffset());
      } else if (up && atHowTop(y) && !atAppTop(y, end)) {
        e.preventDefault();
        snapTo(end);
      } else if (up && inTransit(y, end)) {
        e.preventDefault();
        snapTo(end);
      } else if (down && inTransit(y, end)) {
        e.preventDefault();
        snapTo(howOffset());
      }
    };

    // Catches scrollbar drags and fling momentum that end between the two pages.
    const onScroll = () => {
      const y = window.scrollY;
      if (y !== prevY) dir = y < prevY ? -1 : 1;
      prevY = y;
      window.clearTimeout(idle);
      if (isSnapLocked()) return;
      idle = window.setTimeout(() => {
        if (isSnapLocked() || touching || tooTall()) return;
        const cur = window.scrollY;
        const end = appOffset();
        if (cur > EDGE && inHero(cur, end)) snapTo(dir < 0 ? 0 : end);
        else if (inTransit(cur, end)) snapTo(dir < 0 ? end : howOffset());
      }, 160);
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(idle);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    };
  }, [enabled]);
}

