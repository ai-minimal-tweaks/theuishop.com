"use client";
/** Round things that fall in from the top left, knock into each other and roll to a stop. The pointer pushes them about. */
import { useEffect, useRef } from "react";
import { onTick } from "../people/Troupe";
import { cn } from "../ui";
import { Glyph, type GlyphName } from "./Glyphs";

type Ball = { x: number; y: number; vx: number; vy: number; a: number; r: number; wait: number };

export function Pit({ names, size = 86, className }: { names: GlyphName[]; /** Diameter in pixels on a wide screen. */ size?: number; /** Must place the box (relative or absolute) and give it a height. */ className: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!, nodes = [...el.children] as HTMLElement[], still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 1, H = 1, stop: (() => void) | undefined, started = false, calm = 0, mouse: { x: number; y: number; vx: number; vy: number } | null = null;
    let balls: Ball[] = [];
    const fit = () => {
      W = el.clientWidth;
      H = el.clientHeight;
      const d = Math.min(size, W / 7.5);
      nodes.forEach((n) => (n.style.width = n.style.height = `${d}px`));
      balls.forEach((b) => (b.r = d / 2));
      return d / 2;
    };
    const paint = () => balls.forEach((b, i) => (nodes[i].style.transform = `translate3d(${(b.x - b.r).toFixed(1)}px, ${(b.y - b.r).toFixed(1)}px, 0) rotate(${b.a.toFixed(3)}rad)`));
    const spill = () => {
      const r = fit();
      balls = nodes.map((_, i) => ({ x: W * 0.05 + r + (i % 3) * r * 1.3, y: -r - 6, vx: 130 + i * 34, vy: 40, a: i, r, wait: i * 0.13 }));
    };
    const step = (dt: number) => {
      const h = dt / 4;
      let fast = 0;
      for (let k = 0; k < 4; k++) {
        for (const b of balls) {
          if (b.wait > 0) {
            b.wait -= h;
            continue;
          }
          b.vy += 1900 * h;
          if (mouse) {
            const dx = b.x - mouse.x, dy = b.y - mouse.y, d = Math.hypot(dx, dy) || 1, near = b.r + 46;
            if (d < near) {
              b.vx += ((dx / d) * 2600 + mouse.vx * 5) * h;
              b.vy += ((dy / d) * 2600 + mouse.vy * 5) * h;
            }
          }
          b.x += b.vx * h;
          b.y += b.vy * h;
          if (b.y > H - b.r) {
            b.y = H - b.r;
            b.vy *= b.vy > 90 ? -0.34 : 0;
            b.vx *= Math.exp(-0.75 * h);
          }
          if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.5; }
          if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.5; }
          b.a += (b.vx * h) / b.r;
        }
        for (let i = 0; i < balls.length; i++)
          for (let j = i + 1; j < balls.length; j++) {
            const a = balls[i], b = balls[j];
            if (a.wait > 0 || b.wait > 0) continue;
            const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, gap = a.r + b.r - d;
            if (gap <= 0) continue;
            const nx = dx / d, ny = dy / d, rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
            a.x -= (nx * gap) / 2; a.y -= (ny * gap) / 2; b.x += (nx * gap) / 2; b.y += (ny * gap) / 2;
            if (rel < 0) { const push = rel * 0.66; a.vx += push * nx; a.vy += push * ny; b.vx -= push * nx; b.vy -= push * ny; }
          }
      }
      if (mouse) { mouse.vx *= 0.8; mouse.vy *= 0.8; }
      paint();
      for (const b of balls) fast = Math.max(fast, b.wait > 0 ? 99 : Math.abs(b.vx) + Math.abs(b.vy) * 0.3);
      // Nothing left to work out once they have come to rest.
      calm = fast < 7 && !mouse ? calm + dt : 0;
      if (calm > 0.6) { stop?.(); stop = undefined; }
    };
    const wake = () => {
      calm = 0;
      if (started && !still) stop ??= onTick(step);
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      mouse = { x, y, vx: mouse ? Math.max(-900, Math.min(900, (x - mouse.x) * 50)) : 0, vy: mouse ? Math.max(-900, Math.min(900, (y - mouse.y) * 50)) : 0 };
      wake();
    };
    const leave = () => (mouse = null);
    spill();
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) { stop?.(); stop = undefined; return; }
      if (!started) {
        started = true;
        spill();
        nodes.forEach((n) => (n.style.opacity = "1"));
        if (still) { balls.forEach((b, i) => { b.y = H - b.r; b.x = b.r + 8 + i * Math.min(b.r * 2.3, (W - b.r * 2 - 16) / Math.max(1, balls.length - 1)); }); paint(); }
      }
      wake();
    }, { threshold: 0.25 });
    io.observe(el);
    const ro = new ResizeObserver(() => { fit(); wake(); });
    ro.observe(el);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => { stop?.(); io.disconnect(); ro.disconnect(); el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
  }, [size]);
  return (
    <div ref={box} aria-hidden className={cn("overflow-hidden", className)}>
      {names.map((n, i) => (
        <span key={i} className="absolute left-0 top-0 grid place-items-center rounded-full bg-white" style={{ opacity: 0 }}>
          <Glyph name={n} className="h-[54%] w-[54%]" />
        </span>
      ))}
    </div>
  );
}
