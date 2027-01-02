"use client";
/**
 * A deck of cards that travels down the page with the reader. It sits in a
 * layer that the browser keeps in view (position: sticky), so the cards never
 * lag behind the scroll; only their arrangement is worked out here.
 *
 * `plan` describes the arrangements the deck passes through. Each has a place
 * in the scroll (`at`, 0 to 1 through the wrapper) and a spot for every card.
 */
import Link from "next/link";
import { type ReactNode, useEffect, useRef } from "react";
import { onTick } from "../people/Troupe";
import { cn } from "../ui";

/** Centre and width in pixels of the layer, turn in degrees. */
export type Spot = { x: number; y: number; w: number; r: number; o?: number };
export type Stage = { W: number; H: number; phone: boolean; /** Pixels of scrolling from the first beat to the last. */ travel: number; /** Where the nth `data-slot` in the wrapper will be when the deck lets go. */ slot: (i: number) => Spot | null };
export type Beat = { at: number; /** Arrive at a steady pace, in step with the scroll. */ steady?: boolean; spot: (i: number, n: number, s: Stage) => Spot };
export type Card = { key: string; name: string; href?: string; face: ReactNode };
/** An entrance played on the clock, once. Returns null when it is over. */
export type Entrance = (i: number, n: number, t: number, s: Stage, home: Spot) => Spot | null;

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const out = (x: number) => 1 - Math.pow(1 - x, 3);
export const between = (a: Spot, b: Spot, u: number): Spot => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, w: a.w + (b.w - a.w) * u, r: a.r + (b.r - a.r) * u, o: (a.o ?? 1) + ((b.o ?? 1) - (a.o ?? 1)) * u });

const BASE = 280;

export function Deck({ cards, plan, entrance, ratio = 1.1, className }: { cards: Card[]; plan: Beat[]; entrance?: Entrance; /** Width over height of a card. */ ratio?: number; className?: string }) {
  const layer = useRef<HTMLDivElement>(null);
  const setup = useRef({ plan, entrance });

  useEffect(() => {
    const el = layer.current!, wrap = el.parentElement!.parentElement!.parentElement!, still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nodes = [...el.children] as HTMLElement[], n = nodes.length, { plan, entrance } = setup.current;
    const now: Spot[] = nodes.map(() => ({ x: 0, y: 0, w: 0, r: 0, o: 0 }));
    let stage: Stage = { W: 1, H: 1, phone: false, travel: 1, slot: () => null }, shown = false, began = -1, live = true, top = 0;

    const measure = () => {
      const W = el.clientWidth, H = el.clientHeight, end = wrap.getBoundingClientRect().bottom, slots = [...wrap.querySelectorAll("[data-slot]")].map((s) => {
        const r = s.getBoundingClientRect();
        return { x: r.left - el.getBoundingClientRect().left + r.width / 2, y: r.top + r.height / 2 - (end - H), w: r.width, r: 0 };
      });
      top = parseFloat(getComputedStyle(el.parentElement!).top) || 0;
      stage = { W, H, phone: W < 768, travel: wrap.offsetHeight - H, slot: (i) => slots[i] ?? null };
    };
    /** How far through the wrapper we have scrolled. */
    const through = () => {
      const r = wrap.getBoundingClientRect();
      return clamp((top - r.top) / Math.max(1, r.height - stage.H));
    };
    const aim = (i: number, p: number): Spot => {
      let k = 0;
      while (k < plan.length - 2 && p > plan[k + 1].at) k++;
      const a = plan[k], b = plan[Math.min(k + 1, plan.length - 1)];
      return between(a.spot(i, n, stage), b.spot(i, n, stage), b.steady ? clamp((p - a.at) / (b.at - a.at)) : inOut(clamp((p - a.at) / (b.at - a.at || 1))));
    };
    const paint = (i: number) => {
      const s = now[i];
      nodes[i].style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${s.r.toFixed(2)}deg) scale(${(s.w / BASE).toFixed(4)})`;
      nodes[i].style.opacity = (s.o ?? 1).toFixed(3);
    };
    /** Lets the text around the deck know how far along it is, for things that belong to one arrangement only. */
    const tell = (p: number) => {
      const beat = p < 0.05 ? "start" : p > 0.9 ? "end" : p < 0.4 ? "leaving" : "between";
      if (wrap.dataset.beat !== beat) wrap.dataset.beat = beat;
    };
    const settle = () => {
      const p = through();
      tell(p);
      nodes.forEach((_, i) => {
        Object.assign(now[i], { o: 1 }, aim(i, p));
        paint(i);
      });
    };
    const step = (dt: number) => {
      const p = through();
      tell(p);
      if (began >= 0) {
        began += dt;
        live = false;
        nodes.forEach((_, i) => {
          const home = aim(i, p), s = entrance!(i, n, began, stage, home);
          if (s) live = true;
          Object.assign(now[i], { o: 1 }, s ?? home);
          paint(i);
        });
        // Scrolling away cuts the entrance short; the cards carry on from wherever they are.
        if (!live || p > 0.04) began = -1;
        return;
      }
      nodes.forEach((_, i) => {
        const to = aim(i, p), s = now[i], k = 1 - Math.exp(-(15 - (i % 4) * 1.6) * dt), d = Math.abs(to.x - s.x) + Math.abs(to.y - s.y) + Math.abs(to.r - s.r) + Math.abs(to.w - s.w) + Math.abs((to.o ?? 1) - (s.o ?? 1)) * 40;
        if (d < 0.06) return;
        Object.assign(s, between(s, to, d < 0.5 ? 1 : k));
        paint(i);
      });
    };
    let stop: (() => void) | undefined;
    measure();
    if (still || !entrance) settle();
    const size = new ResizeObserver(() => {
      measure();
      if (began < 0 && shown) settle();
    });
    size.observe(wrap);
    const io = new IntersectionObserver(
      ([e]) => {
        stop?.();
        stop = undefined;
        if (!e.isIntersecting) return;
        if (!shown) {
          shown = true;
          // Keep time with the words beside it, which may have started before this script arrived.
          if (entrance && !still && through() < 0.04) began = Math.min(0.2, Number(wrap.querySelector(".word")?.getAnimations()[0]?.currentTime ?? 0) / 1000);
          else settle();
        }
        stop = still ? undefined : onTick(step);
      },
      { rootMargin: entrance ? "0px 0px -30% 0px" : "200px" },
    );
    io.observe(wrap);
    const jump = () => settle();
    if (still) window.addEventListener("scroll", jump, { passive: true });
    return () => {
      stop?.();
      io.disconnect();
      size.disconnect();
      window.removeEventListener("scroll", jump);
    };
  }, []);

  return (
    <div className={cn("pointer-events-none absolute inset-0 z-20", className)}>
      {/* The wrapper's own overflow is clipped sideways by the page, so cards can hang off the edge. */}
      <div className="sticky top-16 h-[calc(100svh-64px)]">
        <div ref={layer} className="relative h-full">
          {cards.map((c) => {
            const inner = <span className="deck-face block h-full w-full overflow-hidden rounded-[30px] border border-black/10 bg-white">{c.face}</span>;
            const box = { width: BASE, height: BASE / ratio, opacity: 0 };
            return c.href ? (
              <Link key={c.key} href={c.href} data-pick={c.name} aria-label={`Open ${c.name}`} style={box} className="deck-card pointer-events-auto absolute left-0 top-0">
                {inner}
              </Link>
            ) : (
              <span key={c.key} aria-hidden style={box} className="deck-card absolute left-0 top-0">
                {inner}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
