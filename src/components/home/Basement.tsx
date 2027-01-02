"use client";
/** The end of the home page. Loaded when the reader gets near it. */
import Link from "next/link";
import { useEffect, useRef } from "react";
import { HeartButton } from "../library/ComponentCard";
import { Portrait } from "../people/Portrait";
import { onTick, Troupe } from "../people/Troupe";
import { clamp, inOut } from "./Deck";
import { Pit } from "./Pit";
import { Scene, Words } from "./Words";

/* ================================= 10: STEPPING BACK ================================= */

const WALL = ["interactive-orb", "koi-pond", "horizon-glyphs", "glass-carousel", "tilted-card", "party-neon", "cheering-crowd", "", "wardrobe-rail", "aurora", "holo-card", "zero-gravity", "particles", "liquid-showcase", "mesh-gradient"];
/* Column centres, widths and lifts, as shares of the window. The middle is biggest, the edges smallest. */
const COLS = [0.145, 0.3, 0.5, 0.7, 0.855], WIDE = [0.115, 0.13, 0.14, 0.13, 0.115], LIFT = [0.02, -0.012, -0.05, -0.012, 0.02];

/** One picture fills the screen, then shrinks into its place on a wall of others. */
export function ZoomOut() {
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wrap.current!, stage = el.firstElementChild as HTMLElement, hero = stage.querySelector<HTMLElement>("[data-hero]")!, notes = stage.querySelector<HTMLElement>("[data-notes]")!, tiles = [...stage.querySelectorAll<HTMLElement>("[data-tile]")];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let p = -1, stop: (() => void) | undefined;
    const draw = (to: number) => {
      const W = stage.clientWidth, H = stage.clientHeight, phone = W < 768, u = inOut(clamp(to / 0.72)), v = clamp((to - 0.34) / 0.4);
      const w1 = phone ? W * 0.46 : Math.min(W * 0.255, H * 0.46), h1 = w1 * 1.24, w = W * 0.95 + (w1 - W * 0.95) * u, h = H * 0.92 + (h1 - H * 0.92) * u;
      hero.style.width = `${w.toFixed(1)}px`;
      hero.style.height = `${h.toFixed(1)}px`;
      hero.style.transform = `translate(-50%, -50%) translateY(${((1 - u) * H * 0.02).toFixed(1)}px)`;
      notes.style.opacity = clamp((to - 0.62) / 0.14).toFixed(3);
      tiles.forEach((t) => {
        const i = Number(t.dataset.tile), c = i % 5, r = Math.floor(i / 5) - 1, k = phone ? 1.75 : 1, tw = W * WIDE[c] * k, spread = 0.72 + 0.28 * inOut(v);
        const x = W * (0.5 + (COLS[c] - 0.5) * k * spread), y = H * (0.5 + r * 0.335 * spread + LIFT[c]);
        t.style.width = `${tw.toFixed(1)}px`;
        t.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        t.style.opacity = v.toFixed(3);
      });
    };
    const read = () => {
      const r = el.getBoundingClientRect();
      return clamp((64 - r.top) / Math.max(1, r.height - stage.clientHeight));
    };
    const step = (dt: number) => {
      const to = read(), next = p < 0 ? to : p + (to - p) * (1 - Math.exp(-14 * dt));
      if (Math.abs(next - p) < 0.0004) return;
      p = next;
      draw(p);
    };
    draw(still ? 1 : read());
    const io = new IntersectionObserver(([e]) => {
      stop?.();
      stop = e.isIntersecting && !still ? onTick(step) : undefined;
    }, { rootMargin: "100px" });
    io.observe(el);
    const ro = new ResizeObserver(() => draw(still ? 1 : read()));
    ro.observe(stage);
    return () => {
      stop?.();
      io.disconnect();
      ro.disconnect();
    };
  }, []);
  return (
    <div className="pt-32 md:pt-40">
      <div ref={wrap} className="relative h-[230svh]">
        <div className="sticky top-16 h-[calc(100svh-64px)] overflow-hidden">
          {WALL.map((id, i) =>
            id ? (
              <Link key={id} href={`/components/${id}`} aria-label={`Open ${id.replace(/-/g, " ")}`} data-tile={i} className="absolute left-0 top-0 block aspect-[0.82]" style={{ opacity: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/posters/${id}.webp`} alt="" loading="lazy" decoding="async" className="h-full w-full rounded-[18px] border border-black/10 object-cover transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] hover:scale-105" />
              </Link>
            ) : null,
          )}
          <div data-hero="" data-pick="Corner Shop" className="absolute left-1/2 top-1/2 z-10 overflow-hidden rounded-[28px] bg-[#a83a2c]" style={{ width: "95%", height: "92%", transform: "translate(-50%, -50%)" }}>
            <Link href="/components/corner-shop" aria-label="Open Corner Shop" className="block h-full w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/large/corner-shop.webp" alt="A red corner shop on a busy street, with two children at the window" loading="lazy" decoding="async" className="h-full w-full object-cover object-[46%_40%]" />
            </Link>
            <div data-notes="" className="pointer-events-none absolute inset-0 p-4" style={{ opacity: 0 }}>
              <HeartButton id="corner-shop" name="Corner Shop" className="pointer-events-auto absolute right-4 top-4" />
              <p className="absolute inset-x-4 bottom-4 rounded-2xl bg-white px-4 py-3 text-[17px] font-bold tracking-[-0.035em] text-ink">Corner Shop</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =================================== 11: THE TUMBLE =================================== */

const LINE: [string, string][] = [["Buttons", "magnetic-button"], ["Text effects", "party-neon"], ["Backgrounds", "aurora"], ["Cards", "holo-card"], ["Layouts", "corner-shop"], ["3D", "interactive-orb"]];

export function Tumble() {
  return (
    <div className="px-4 pt-[200px] md:px-8 md:pt-[250px]">
      <div className="relative mx-auto max-w-[1280px]">
        <Troupe
          className="top-0"
          height={166}
          cast={[
            { who: "june", at: 0.12, does: "call", with: "megaphone" },
            { who: "ida", at: 0.4, does: ["look", "think", "point"], stroll: [0.28, 0.55], from: 700 },
            { who: "otis", at: 0.68, does: ["wave", "stand"], stroll: [0.58, 0.8], from: 900 },
            { who: "theo", at: 0.9, does: "read", with: "book", face: -1 },
          ]}
        />
        <div className="relative flex h-[480px] flex-col overflow-hidden rounded-3xl bg-lime text-ink md:h-[560px]">
          <div className="marquee marquee-slow pt-8 md:pt-10" aria-label={LINE.map(([t]) => t).join(", ")}>
            {[0, 1].map((k) => (
              <div key={k} aria-hidden className="display flex shrink-0 items-center pb-[.14em] text-[48px] md:text-[84px]">
                {LINE.map(([t, id]) => (
                  <span key={t} className="flex items-center whitespace-nowrap">
                    {t}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/posters/${id}.webp`} alt="" loading="lazy" className="mx-[.28em] h-[.78em] w-[.86em] rounded-[.16em] object-cover" />
                  </span>
                ))}
              </div>
            ))}
          </div>
          <Pit className="absolute inset-0" size={138} names={["bag", "heart", "tag", "cursor", "toggle", "star", "basket", "slider", "check", "receipt", "hanger", "swatch"]} />
        </div>
      </div>
    </div>
  );
}

/* ==================================== 12: TWO DOORS ==================================== */

export function Doors() {
  const door = "settle group relative flex h-[440px] flex-col justify-end overflow-hidden rounded-3xl p-7 md:h-[560px] md:p-9";
  return (
    <Scene className="px-4 pt-5 md:px-8">
      <div className="mx-auto grid max-w-[1280px] gap-5 md:grid-cols-2">
        <Link href="/explore" data-pick="Gallery" className={`${door} bg-[#ff8d74] text-ink`}>
          <Portrait whole who="noor" does="wave" className="absolute right-0 top-[4%] h-[52%] w-[64%] md:right-[2%] md:top-[6%] md:h-[88%] md:w-[62%] origin-bottom transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:-rotate-3 group-hover:scale-105" />
          <h2 className="display relative text-[40px] md:text-[56px]">
            <Words text="Visit" />
            <br />
            <Words text="the gallery" from={1} />
          </h2>
          <p className="relative mt-3 max-w-[22ch] text-[17px] leading-6">See our picks, the newest components and every category.</p>
          <span className="pill pill-ink relative mt-5 w-fit px-5 text-[16px]">Open the gallery</span>
        </Link>
        <Link href="/docs" data-pick="Docs" className={`${door} bg-sky text-ink`}>
          <Portrait whole who="theo" does="think" className="absolute right-0 top-[4%] h-[52%] w-[64%] md:right-[2%] md:top-[6%] md:h-[88%] md:w-[62%] origin-bottom transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)] group-hover:rotate-3 group-hover:scale-105" />
          <h2 className="display relative text-[40px] md:text-[56px]">
            <Words text="Read" />
            <br />
            <Words text="the docs" from={1} />
          </h2>
          <p className="relative mt-3 max-w-[22ch] text-[17px] leading-6">Learn how to add a component to your project.</p>
          <span className="pill pill-ink relative mt-5 w-fit px-5 text-[16px]">Open the docs</span>
        </Link>
      </div>
    </Scene>
  );
}
