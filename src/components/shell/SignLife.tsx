"use client";
/**
 * Everything that moves around the shop's name: pieces of interface adrift in
 * space, letters that lean away from the pointer, and the shop radio.
 * It only runs while the sign is on screen.
 */
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { Glyph, type GlyphName } from "../home/Glyphs";
import { Troupe } from "../people/Troupe";
import { cn } from "../ui";
import { makeRadio, type Radio } from "./radio";

/* Where each piece floats, in percent of the sign, its size in pixels, and how near it seems (nearer ones move more). */
type Piece = { what: GlyphName | "button" | "search" | "price"; x: number; y: number; size: number; near: number; phone?: boolean };
const PIECES: Piece[] = [
  { what: "bag", x: 8, y: 22, size: 92, near: 1.1, phone: true },
  { what: "toggle", x: 21, y: 38, size: 96, near: 0.7 },
  { what: "button", x: 30, y: 13, size: 168, near: 0.9, phone: true },
  { what: "heart", x: 44, y: 32, size: 74, near: 1.3, phone: true },
  { what: "cursor", x: 55, y: 14, size: 58, near: 1.5, phone: true },
  { what: "search", x: 71, y: 29, size: 214, near: 0.6 },
  { what: "tag", x: 78, y: 17, size: 84, near: 1, phone: true },
  { what: "star", x: 91, y: 37, size: 72, near: 1.3, phone: true },
  { what: "slider", x: 73, y: 52, size: 82, near: 0.7 },
  { what: "receipt", x: 15, y: 10, size: 66, near: 0.8 },
  { what: "swatch", x: 35, y: 41, size: 60, near: 1.1 },
  { what: "price", x: 88, y: 60, size: 84, near: 1.4 },
  { what: "check", x: 4, y: 52, size: 56, near: 1.4 },
  { what: "hanger", x: 66, y: 9, size: 74, near: 0.8 },
  { what: "basket", x: 50, y: 52, size: 74, near: 1.5, phone: true },
];

function Drawn({ what }: { what: Piece["what"] }) {
  const base = "flex items-center whitespace-nowrap rounded-full border-[3px] border-ink font-bold tracking-[-0.04em] text-ink";
  if (what === "button") return <span className={cn(base, "justify-center bg-lime py-[9%] text-[clamp(14px,1.5vw,26px)]")}>Add to bag</span>;
  if (what === "price") return <span className={cn(base, "justify-center bg-white py-[12%] text-[clamp(15px,1.5vw,26px)]")}>Free</span>;
  if (what === "search")
    return (
      <span className={cn(base, "gap-3 bg-white px-4 py-[6%] text-[clamp(14px,1.25vw,22px)]")}>
        <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden>
          <path d="M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12Zm4.500-1.500L17 17" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" />
        </svg>
        Something shiny
      </span>
    );
  return <Glyph name={what} className="block w-full" />;
}

export default function SignLife() {
  const space = useRef<HTMLDivElement>(null);
  const radio = useRef<Radio | null>(null);
  const beat = useRef<(half: number) => void>(() => {});
  const wants = useRef(false);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = space.current!, sign = el.parentElement!, still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const letters = [...sign.querySelectorAll<HTMLElement>(".sign-letter")], pieces = [...el.querySelectorAll<HTMLElement>("[data-piece]")].filter((p) => p.offsetParent);
    let here = false, off = () => {};

    const ctx = gsap.context(() => {
      if (still) return;
      // Adrift: three slow swings of different lengths, so it never quite repeats.
      const drift = pieces.flatMap((p, i) => {
        const inner = p.firstElementChild, near = Number(p.dataset.near), r = gsap.utils.random;
        return [
          gsap.fromTo(inner, { y: -13 * near }, { y: 15 * near, duration: r(2.6, 4.2), ease: "sine.inOut", repeat: -1, yoyo: true, delay: -i * 0.7 }),
          gsap.fromTo(inner, { x: -10 * near }, { x: 12 * near, duration: r(4.4, 6.8), ease: "sine.inOut", repeat: -1, yoyo: true, delay: -i * 1.1 }),
          gsap.fromTo(inner, { rotation: -11 }, { rotation: 12, duration: r(3.4, 6), ease: "sine.inOut", repeat: -1, yoyo: true, delay: -i * 0.9 }),
        ];
      });
      gsap.from(pieces, { scale: 0, duration: 0.9, ease: "back.out(1.8)", stagger: { each: 0.05, from: "random" } });
      // Every few seconds a ripple runs along the name.
      const ripple = gsap.timeline({ repeat: -1, repeatDelay: 3.4, delay: 1 }).to(letters, { keyframes: { yPercent: [0, -9, 2, 0], rotation: [0, -3, 1.5, 0] }, duration: 0.95, ease: "sine.inOut", stagger: 0.07 });
      const all = [...drift, ripple];

      // The pointer pushes pieces aside and makes nearby letters lean back.
      const push = pieces.map((p) => ({ p, near: Number(p.dataset.near), x: gsap.quickTo(p, "x", { duration: 0.9, ease: "power3" }), y: gsap.quickTo(p, "y", { duration: 0.9, ease: "power3" }), cx: 0, cy: 0 }));
      const lean = letters.map((l) => ({ l, skew: gsap.quickTo(l, "skewX", { duration: 0.6, ease: "power3" }), grow: gsap.quickTo(l, "scaleY", { duration: 0.6, ease: "power3" }), cx: 0, cy: 0 }));
      const measure = () => {
        const s = sign.getBoundingClientRect();
        push.forEach((q) => Object.assign(q, { cx: q.p.offsetLeft, cy: q.p.offsetTop }));
        lean.forEach((q) => Object.assign(q, { cx: q.l.offsetLeft + q.l.offsetWidth / 2, cy: s.height * 0.76 }));
      };
      const move = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        const s = sign.getBoundingClientRect(), x = e.clientX - s.left, y = e.clientY - s.top, mx = x / s.width - 0.5, my = y / s.height - 0.5;
        push.forEach((q) => {
          const dx = q.cx - x, dy = q.cy - y, d = Math.hypot(dx, dy) || 1, f = Math.max(0, 1 - d / 210) * 84;
          q.x(-mx * 46 * q.near + (dx / d) * f);
          q.y(-my * 30 * q.near + (dy / d) * f);
        });
        lean.forEach((q) => {
          const dx = q.cx - x, f = Math.max(0, 1 - Math.hypot(dx, (q.cy - y) * 0.7) / (s.width * 0.2));
          q.skew(-Math.sign(dx || 1) * f * 9);
          q.grow(1 + f * 0.16);
        });
      };
      const leave = () => {
        push.forEach((q) => (q.x(0), q.y(0)));
        lean.forEach((q) => (q.skew(0), q.grow(1)));
      };
      const spin = (e: Event) => {
        const p = (e.target as Element).closest?.<HTMLElement>("[data-piece]");
        if (!p || (e.type === "pointerover" && p.contains((e as PointerEvent).relatedTarget as Node | null))) return;
        const art = p.firstElementChild!.firstElementChild!;
        gsap.timeline({ overwrite: true }).to(art, { scale: 1.25, rotation: gsap.utils.random([-16, 16]), duration: 0.16, ease: "power2.out", overwrite: "auto" }).to(art, { scale: 1, rotation: 0, duration: 0.9, ease: "elastic.out(1, 0.4)" });
        if (wants.current) radio.current?.pluck(pieces.indexOf(p));
      };
      beat.current = (half) => {
        if (half % 2) return;
        const n = half / 2, l = letters[(n * 4) % letters.length], art = pieces.filter((_, i) => i % 4 === n % 4).map((p) => p.firstElementChild!.firstElementChild!);
        gsap.fromTo(l, { y: 0 }, { keyframes: { y: [0, -sign.clientWidth * 0.018, 0] }, duration: 0.42, ease: "power2.out" });
        gsap.fromTo(art, { scale: 1.17 }, { scale: 1, duration: 0.5, ease: "power2.out", overwrite: "auto" });
      };
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(sign);
      sign.addEventListener("pointermove", move);
      sign.addEventListener("pointerleave", leave);
      el.addEventListener("pointerover", spin);
      el.addEventListener("click", spin);
      const awake = (yes: boolean) => all.forEach((t) => t.paused(!yes));
      sign.addEventListener("sign:awake", (e) => awake((e as CustomEvent).detail));
      off = () => {
        ro.disconnect();
        sign.removeEventListener("pointermove", move);
        sign.removeEventListener("pointerleave", leave);
      };
    }, el);

    /** Out of sight, or in a hidden tab, nothing moves and nothing plays. */
    const check = () => {
      const yes = here && !document.hidden;
      sign.dispatchEvent(new CustomEvent("sign:awake", { detail: yes }));
      if (!wants.current) return;
      if (yes) radio.current?.play();
      else radio.current?.hush();
    };
    const io = new IntersectionObserver(([e]) => {
      here = e.isIntersecting;
      check();
    });
    io.observe(sign);
    document.addEventListener("visibilitychange", check);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", check);
      off();
      ctx.revert();
      radio.current?.close();
      radio.current = null;
    };
  }, []);

  const flip = () => {
    const yes = !wants.current;
    wants.current = yes;
    setOn(yes);
    if (yes) (radio.current ??= makeRadio((h) => beat.current(h))).play();
    else radio.current?.hush();
  };

  return (
    <>
      <div ref={space} aria-hidden className="absolute inset-x-0 bottom-0 top-[64px] [--glyph-blue:#c1dbfe] [--glyph-mark:#16171b] md:top-0">
        {PIECES.map((p, i) => (
          <span key={i} data-piece="" data-near={p.near} className={cn("absolute h-0 w-0", !p.phone && "hidden md:block")} style={{ left: `${p.x}%`, top: `${p.y}%` }}>
            <span className="block w-fit">
              <span className="block -translate-x-1/2 -translate-y-1/2 cursor-pointer" style={{ width: `clamp(${Math.round(p.size * 0.62)}px, ${(p.size / 14.4).toFixed(2)}vw, ${Math.round(p.size * 1.25)}px)` }}>
                <Drawn what={p.what} />
              </span>
            </span>
          </span>
        ))}
      </div>
      {on && (
        // On top of the letters: 7% is where the name sits, the rest is the height of a capital.
        <div className="pointer-events-none absolute inset-x-0 bottom-[calc(7%+14.7vw)]">
          <Troupe
            className="bottom-0"
            height={150}
            cast={[
              { who: "ravi", at: 0.09, does: "cheer" },
              { who: "kit", at: 0.42, does: "cheer", from: 120 },
              { who: "june", at: 0.62, does: "cheer", face: -1, from: 240 },
            ]}
          />
        </div>
      )}
      <button onClick={flip} aria-pressed={on} className={cn("absolute right-5 top-5 z-10 flex h-12 items-center gap-3 rounded-full bg-white pl-4 pr-5 text-[16px] font-medium text-ink transition-[scale,background-color] duration-300 hover:bg-lime active:scale-95 md:right-8 md:top-8", on && "radio-on !bg-lime")}>
        <span aria-hidden className="flex h-4 items-end gap-[3px]">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="radio-bar h-full w-[3px] rounded-full bg-ink" style={{ animationDelay: `${-i * 0.23}s`, animationDuration: `${0.5 + (i % 3) * 0.13}s` }} />
          ))}
        </span>
        {on ? "Turn the music off" : "Play some music"}
      </button>
    </>
  );
}
