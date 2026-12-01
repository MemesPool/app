import { useEffect, useRef } from "react";
import { PondPeekMark } from "./PondPeek";

interface Mote {
  x: number; // 0..1 of width
  y: number; // 0..1 of height
  z: number; // depth 0 far .. 1 near
  vx: number; // fraction of width per second
  vy: number;
  ph: number;
  soft: boolean;
}

const MOTE_COUNT_WIDE = 46;
const MOTE_COUNT_NARROW = 26;

/** Pre-rendered soft sprite: hard core for sharp motes, wide falloff for out-of-focus ones. */
function makeSprite(rgb: string, soft: boolean): HTMLCanvasElement {
  const s = 32;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d");
  if (!g) return c;
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  if (soft) {
    grad.addColorStop(0, `rgba(${rgb},0.55)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
  } else {
    grad.addColorStop(0, `rgba(${rgb},1)`);
    grad.addColorStop(0.45, `rgba(${rgb},0.85)`);
    grad.addColorStop(0.62, `rgba(${rgb},0)`);
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  return c;
}

/**
 * Hero background life: a Pond Peek watermark (breathing, light pointer parallax),
 * slow water rings from its waterline and a few drifting dust motes.
 * One canvas, paused offscreen and while the tab is hidden, static under reduced motion.
 */
export function HeroAmbient() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const markBox = markRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !markBox || !canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const sprites = [makeSprite("240,237,230", false), makeSprite("240,237,230", true), makeSprite("226,150,125", true)];

    let w = 0;
    let h = 0;
    let dpr = 1;
    let motes: Mote[] = [];
    const seed = (n: number) => {
      const out: Mote[] = [];
      for (let i = 0; i < n; i++) {
        const z = Math.random();
        out.push({
          x: Math.random(),
          y: Math.random(),
          z,
          vx: (0.004 + Math.random() * 0.006) * (0.4 + z),
          vy: (-0.002 - Math.random() * 0.004) * (0.4 + z),
          ph: Math.random() * Math.PI * 2,
          soft: z > 0.72 || Math.random() < 0.25,
        });
      }
      return out;
    };

    const resize = () => {
      w = wrap.clientWidth;
      h = wrap.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const n = w >= 768 ? MOTE_COUNT_WIDE : MOTE_COUNT_NARROW;
      if (motes.length !== n) motes = seed(n);
    };

    let px = 0;
    let py = 0;
    let tx = 0;
    let ty = 0;
    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    const draw = (t: number, dt: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Dust motes, drifting right and slightly up, with a slow sideways wobble.
      for (const p of motes) {
        if (!reduced) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.x > 1.04) p.x = -0.04;
          if (p.y < -0.04) p.y = 1.04;
        }
        const wob = Math.sin(t * 0.18 + p.ph) * 14 * p.z;
        const size = (p.soft ? 9 + p.z * 16 : 2.2 + p.z * 3.2);
        const twinkle = 0.7 + 0.3 * Math.sin(t * 0.25 + p.ph * 3);
        ctx.globalAlpha = (p.soft ? 0.2 : 0.18 + p.z * 0.3) * (reduced ? 1 : twinkle);
        const sprite = sprites[p.soft ? (p.ph > 3.1 ? 2 : 1) : 0];
        ctx.drawImage(sprite, p.x * w + wob - size / 2, p.y * h - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    };

    resize();
    let raf = 0;
    let running = false;
    let visible = true;
    let last = 0;
    let clock = 40; // start mid-cycle so rings already exist on load

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      clock += dt;
      if (fine) {
        px += (tx - px) * Math.min(1, dt * 2.2);
        py += (ty - py) * Math.min(1, dt * 2.2);
        markBox.style.transform = `translate3d(${(px * -14).toFixed(2)}px, ${(py * -9).toFixed(2)}px, 0)`;
      }
      draw(clock, dt);
    };
    const sync = () => {
      const should = visible && document.visibilityState === "visible" && !reduced;
      if (should && !running) {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      } else if (!should && running) {
        running = false;
        cancelAnimationFrame(raf);
      }
    };

    draw(clock, 0);
    const ro = new ResizeObserver(() => {
      resize();
      if (!running) draw(clock, 0);
    });
    ro.observe(wrap);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    });
    io.observe(wrap);
    document.addEventListener("visibilitychange", sync);
    if (fine && !reduced) window.addEventListener("pointermove", onMove, { passive: true });
    sync();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div ref={wrapRef} className="pointer-events-none absolute inset-0" style={{ zIndex: -1 }} aria-hidden="true">
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div ref={markRef} className="will-change-transform">
          <div className="hero-mark-breathe w-[min(92vw,70svh)] text-bone">
            <PondPeekMark className="block h-auto w-full" />
          </div>
        </div>
      </div>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
