"use client";
/**
 * Design-tool hover for the whole site. Point at anything marked `data-pick`
 * and a selection frame glides over to it, with its real size underneath.
 * Going straight from one thing to another measures the space between them.
 */
import { useEffect, useRef } from "react";

type Box = { x: number; y: number; w: number; h: number };
const read = (n: Element): Box => {
  const r = n.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

export function Inspector() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const el = root.current!, [frame, size, name, gap] = [...el.children] as HTMLElement[], still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const now: Box = { x: 0, y: 0, w: 0, h: 0 }, v: Box = { x: 0, y: 0, w: 0, h: 0 };
    let on: HTMLElement | null = null, before: HTMLElement | null = null, left = 0, shown = 0, raf = 0, last = 0;

    const measure = () => {
      // The red line: the shortest straight gap between the last thing and this one.
      const ok = before && on && before !== on && before.isConnected && performance.now() - left < 1500;
      gap.style.opacity = ok ? "1" : "0";
      if (!ok) return;
      const a = read(before!), b = read(on!), dx = Math.max(b.x - a.x - a.w, a.x - b.x - b.w), dy = Math.max(b.y - a.y - a.h, a.y - b.y - b.h), flat = dx >= dy, d = Math.round(Math.max(dx, dy));
      if (d < 2) return void (gap.style.opacity = "0");
      const lo = flat ? Math.max(a.y, b.y) : Math.max(a.x, b.x), hi = flat ? Math.min(a.y + a.h, b.y + b.h) : Math.min(a.x + a.w, b.x + b.w), mid = lo < hi ? (lo + hi) / 2 : flat ? b.y + b.h / 2 : b.x + b.w / 2;
      gap.className = `pick-gap ${flat ? "pick-flat" : "pick-tall"}`;
      gap.style.transform = flat ? `translate(${(b.x > a.x ? a.x + a.w : b.x + b.w).toFixed(1)}px, ${mid.toFixed(1)}px)` : `translate(${mid.toFixed(1)}px, ${(b.y > a.y ? a.y + a.h : b.y + b.h).toFixed(1)}px)`;
      gap.style.width = flat ? `${d}px` : "0";
      gap.style.height = flat ? "0" : `${d}px`;
      gap.firstElementChild!.textContent = String(d);
    };
    const draw = (t: number) => {
      raf = 0;
      const dt = Math.min(0.034, (t - (last || t)) / 1000);
      last = t;
      if (on && !on.isConnected) on = null;
      if (on) {
        const to = read(on);
        if (shown < 0.02 || still) Object.assign(now, to);
        else
          for (const k of ["x", "y", "w", "h"] as const)
            for (let i = 0; i < 2; i++) {
              v[k] += ((to[k] - now[k]) * 520 - v[k] * 38) * (dt / 2);
              now[k] += v[k] * (dt / 2);
            }
        size.textContent = `${Math.round(to.w)} × ${Math.round(to.h)}`;
      }
      shown += ((on ? 1 : 0) - shown) * (still ? 1 : 1 - Math.exp(-17 * dt));
      if (!on && shown < 0.01) {
        shown = 0;
        el.style.opacity = "0";
        gap.style.opacity = "0";
        last = 0;
        return;
      }
      el.style.opacity = shown.toFixed(3);
      frame.style.transform = `translate(${now.x.toFixed(1)}px, ${now.y.toFixed(1)}px)`;
      frame.style.width = `${now.w.toFixed(1)}px`;
      frame.style.height = `${now.h.toFixed(1)}px`;
      size.style.transform = `translate(${(now.x + now.w / 2).toFixed(1)}px, ${(now.y + now.h + 9).toFixed(1)}px) translateX(-50%)`;
      name.style.transform = `translate(${now.x.toFixed(1)}px, ${(now.y - 24).toFixed(1)}px)`;
      measure();
      raf = requestAnimationFrame(draw);
    };
    const over = (e: PointerEvent) => {
      const hit = e.pointerType === "mouse" ? (e.target as Element).closest?.<HTMLElement>("[data-pick]") ?? null : null;
      if (hit === on) return;
      if (on) {
        before = on;
        left = performance.now();
      }
      on = hit;
      if (on) name.textContent = on.dataset.pick!;
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const press = (down: boolean) => () => frame.classList.toggle("pick-down", down);
    const dn = press(true), up = press(false), out = () => { on = null; };
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerdown", dn);
    document.addEventListener("pointerup", up);
    document.documentElement.addEventListener("pointerleave", out);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerdown", dn);
      document.removeEventListener("pointerup", up);
      document.documentElement.removeEventListener("pointerleave", out);
    };
  }, []);
  return (
    <div ref={root} aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden" style={{ opacity: 0 }}>
      <div className="pick-frame">
        {["tl", "tr", "bl", "br"].map((c) => (
          <i key={c} className={`pick-${c}`} />
        ))}
        {["tl", "tr", "bl", "br"].map((c) => (
          <b key={c} className={`pick-r pick-r-${c}`} />
        ))}
      </div>
      <span className="pick-size" />
      <span className="pick-name" />
      <div className="pick-gap" style={{ opacity: 0 }}>
        <span />
      </div>
    </div>
  );
}
