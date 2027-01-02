"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";
import { LiveThumbnail } from "../library/ComponentCard";
import { Portrait } from "../people/Portrait";
import { Troupe } from "../people/Troupe";
import { cn } from "../ui";
import { LAST } from "./baton";
import { type Beat, between, type Card, clamp, Deck, type Entrance, inOut, out, type Spot } from "./Deck";
import { Glass, GlassButton } from "./GlassButton";
import { Ribbon } from "./Ribbon";
import { Scene, Tag, Words } from "./Words";

const byId = (id: string) => BUILTIN_COMPONENTS.find((c) => c.id === id)!;

/** A card showing a component's picture. Several are in view at once, so they stay small. */
const shot = (id: string, now = false): Card => ({
  key: id,
  name: byId(id).name,
  href: `/components/${id}`,
  // eslint-disable-next-line @next/next/no-img-element
  face: <img src={id === "corner-shop" ? "/large/corner-shop-card.webp" : `/posters/${id}.webp`} alt="" draggable={false} loading={now ? "eager" : "lazy"} decoding="async" className="h-full w-full object-cover" />,
});

/* ================================== 1: THE RIBBON ================================== */

function Hero() {
  const stage = useRef<HTMLDivElement>(null), top = useRef<HTMLSpanElement>(null), bottom = useRef<HTMLSpanElement>(null), aside = useRef<HTMLDivElement>(null);
  const line = "display absolute inset-x-0 block -translate-y-1/2 whitespace-nowrap text-[8.9vw] sm:text-[clamp(56px,min(7.4vw,14svh),132px)]";
  return (
    <div ref={stage} className="relative h-[195svh] motion-reduce:h-auto">
      <Scene now className="sticky top-16 h-[calc(100svh-64px)] px-2 pb-2 text-center md:px-3 md:pb-3">
        <div className="hero-sheet relative h-full overflow-hidden rounded-[24px] md:rounded-[32px]">
          <Glass />
          <Ribbon stage={stage} lines={[top, bottom, aside]} />
          <h1 className="pointer-events-none absolute inset-0 z-10">
            {/* The outer span places the line, the inner one is moved by the scroll. */}
            <span className={cn(line, "top-[33%] md:top-[35%]")}>
              <span ref={top} className="block will-change-transform">
                <Words text="Animated" delay={0.1} /> <em className="tracking-[-0.055em]"><Words text="components" delay={0.1} from={1} /></em>
              </span>
            </span>{" "}
            <span className={cn(line, "top-[58%] md:top-[64%]")}>
              <span ref={bottom} className="block will-change-transform">
                <Words text="for your website" delay={0.1} from={2} />
              </span>
            </span>
          </h1>
          <div ref={aside} className="pointer-events-none absolute inset-0 z-30 [&_a]:pointer-events-auto">
            <p data-note="" className="hero-note absolute left-1/2 top-[45.5%] w-max max-w-[min(680px,calc(100%-64px))] -translate-x-1/2 -translate-y-1/2 text-balance text-[16px] font-medium leading-[1.4] text-cobalt md:top-[49.5%] md:text-[18px]">
              <Words text="The UI Shop is a library of animated components for React and HTML websites. Preview one, change its settings, then copy the code." delay={0.7} step={0.03} />
            </p>
            <div className="absolute inset-x-3 top-[67%] flex flex-wrap justify-center gap-2.5 md:top-[76%] md:gap-3">
              <GlassButton href="/components" tint="cobalt" delay={1}>Browse Components</GlassButton>
              <GlassButton href="/explore" tint="clear" delay={1.12}>Visit Gallery</GlassButton>
              <GlassButton href="/artefacts/book/how-to-build-with-ai" tint="lime" delay={1.24}>How to Build with AI</GlassButton>
            </div>
            <p aria-hidden className="absolute inset-x-0 bottom-[3%] flex flex-col items-center gap-2 text-[14px] font-medium motion-reduce:hidden">
              Scroll to explore
              <span className="scroll-cue" />
            </p>
          </div>
        </div>
      </Scene>
    </div>
  );
}

/* ================================== 2: THE STAIRS ================================== */

/** The first one arrives from the hero. */
const STAIRS: Card[] = [LAST, "liquid-showcase", "corner-shop", "glass-carousel", "zero-gravity", "cheering-crowd", "koi-pond"].map((id) => shot(id, id === LAST));

/* Shares of the window, measured from the reference: see .reanimate/home-flow/spec.md */
const pile = (i: number, n: number, { W, H, phone }: { W: number; H: number; phone: boolean }): Spot => ({ x: W * (phone ? 0.5 : 0.56) - i * 1.5, y: H * 0.74, w: phone ? W * 0.32 : Math.min(W * 0.16, H * 0.3), r: -i * 1.2 });
const stairs = (i: number, n: number, { W, H, phone }: { W: number; H: number; phone: boolean }): Spot => (phone ? { x: W * (0.24 + i * 0.155), y: H * (0.7 + i * 0.055), w: W * 0.4, r: 0 } : { x: W * (0.47 + i * 0.128), y: H * (0.66 + i * 0.07), w: W * 0.193, r: 0 });
const OPEN: Beat[] = [
  { at: 0, spot: pile },
  { at: 0.92, spot: stairs },
  { at: 1, spot: stairs },
];

function Stairs() {
  const big = "display sm:text-[66px] lg:text-[clamp(56px,min(6.2vw,11.5svh),104px)]";
  return (
    <div className="relative">
      <Deck cards={STAIRS} plan={OPEN} caught />
      <Scene className="sticky top-16 min-h-[calc(100svh-64px)] px-4 pt-[7svh] md:px-8">
        <div className="mx-auto max-w-[1376px]">
          <h2 className={cn(big, "text-[10vw]")}>
            <Words text="Try it live," />
            <br />
            <span className="text-cobalt">
              <Words text="adjust settings," from={3} />
            </span>
            <br />
            <Words text="copy the code" from={5} />
          </h2>
          <p className="mt-5 max-w-[34ch] text-[18px] leading-7 text-muted md:max-w-[30ch] md:text-[19px]">
            <Words text="Each component has its own controls, such as text, colour and speed. The code you copy includes your changes." delay={0.5} step={0.05} />
          </p>
          <Link href="/docs" className="focus-in pill pill-ink relative z-30 mt-6 px-5 text-[16px]" style={{ ["--d" as string]: "0.8s" }}>
            How it works
          </Link>
        </div>
        <Tag name="June" colour="#16171b" delay={0} className="tag-end left-[22%] top-[55%] -rotate-3 md:left-[45%] md:top-[44%]" />
        <Tag name="Ravi" colour="#d7ff81" ink="#16171b" delay={0} className="tag-end left-[56%] top-[66%] rotate-3 md:left-[73%] md:top-[58%]" />
      </Scene>
      <div className="h-[75svh] motion-reduce:h-0" />
    </div>
  );
}

/* ================================ 3: THE BIG SCREEN ================================ */

const REEL = ["koi-pond", "party-neon", "wardrobe-rail", "horizon-glyphs", "liquid-showcase"];

function Arrow({ back, ...rest }: { back?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} className={cn("grid h-12 w-12 place-items-center rounded-full bg-white text-ink transition-[scale,background-color] duration-300 hover:bg-lime active:scale-90 disabled:opacity-35", rest.className)}>
      <svg viewBox="0 0 20 20" className={cn("h-5 w-5", back && "rotate-180")} aria-hidden>
        <path d="M4 10h11M10.500 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

function BigScreen() {
  const [at, setAt] = useState(0);
  const def = byId(REEL[at]);
  const go = (d: number) => setAt((i) => (i + d + REEL.length) % REEL.length);
  return (
    <Scene className="px-4 pt-32 md:px-8 md:pt-44">
      <div className="mx-auto max-w-[1280px]">
        <h2 className="display text-[38px] sm:text-[48px] lg:text-[64px]">
          <Words text="Every preview is" />
          <br />
          <Words text="the real component" from={3} />
        </h2>
        <div className="relative mt-[150px] md:mt-24">
          <Troupe
            className="top-0"
            cast={[
              { who: "theo", at: 0.72, does: ["point", "look", "stand"], stroll: [0.56, 0.95], face: -1 },
              { who: "kit", at: 0.48, does: ["look", "wave"], stroll: [0.43, 0.53], pace: 1.5, from: 900 },
            ]}
          />
          <div data-pick={def.name} className="relative overflow-hidden rounded-3xl">
            <LiveThumbnail key={def.id} def={def} eager className="aspect-[4/5] w-full sm:aspect-[16/10] lg:aspect-[16/8]" />
            <div className="absolute inset-x-4 bottom-4 z-20 flex items-center justify-between md:inset-x-6 md:bottom-6">
              <Link href={`/components/${def.id}`} className="pill bg-white px-5 text-[16px] !text-ink hover:!bg-lime">
                Open {def.name}
              </Link>
              <div className="flex gap-2">
                <Arrow back aria-label="Previous component" onClick={() => go(-1)} />
                <Arrow aria-label="Next component" onClick={() => go(1)} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Scene>
  );
}

/* =================================== 4: WORKS WITH =================================== */

const WORKS = ["React", "Next.js", "HTML", "CSS", "Tailwind", "TypeScript", "JSON"];

function WorksWith() {
  return (
    <Scene className="px-4 pt-24 md:px-8 md:pt-32">
      <div className="mx-auto max-w-[1280px]">
        <p className="text-[24px] font-bold tracking-[-0.04em] md:text-[28px]">
          <Words text="Works with" /> <span className="text-subtle"><Words text="React, HTML and Tailwind projects" from={2} /></span>
        </p>
        <div className="marquee mt-8" aria-label={`Works with ${WORKS.join(", ")}`}>
          {[0, 1, 2].map((k) => (
            <div key={k} aria-hidden className="flex shrink-0 items-center">
              {WORKS.map((w) => (
                <span key={w} className="px-7 text-[26px] font-bold tracking-[-0.045em] text-[#9a9eaa] transition-colors duration-300 hover:text-ink md:px-10 md:text-[34px]">
                  {w}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </Scene>
  );
}

/* ======================= 5 and 6: THE SENTENCE, THE FOLDER ======================= */

const person = (key: string, name: string, colour: string, who: Parameters<typeof Portrait>[0]["who"], does: Parameters<typeof Portrait>[0]["does"], prop?: Parameters<typeof Portrait>[0]["with"]): Card => ({
  key,
  name,
  face: (
    <span className="block h-full w-full" style={{ background: colour }}>
      <Portrait who={who} does={does} with={prop} className="h-full w-full" />
    </span>
  ),
});
const SCATTER: Card[] = [
  {
    key: "note",
    name: "Note",
    face: (
      <span className="flex h-full w-full flex-col justify-between bg-white p-6 text-ink">
        <span className="text-[30px] font-bold leading-[1.02] tracking-[-0.05em]">Live previews</span>
        <span className="text-[17px] leading-6 text-muted">Open any component and change its settings while it runs.</span>
      </span>
    ),
  },
  shot("tilted-card"),
  person("noor", "Noor", "#ffd9e6", "noor", "look"),
  shot("party-neon"),
  shot("wardrobe-rail"),
  shot("glass-carousel"),
  person("kit", "Kit", "#d7ff81", "kit", "cheer"),
];

/* Cards sprout from a gap in the sentence, one after another, each a little further up and back. */
const upright = (s: { W: number; H: number; phone: boolean }) => (s.phone ? s.W * 0.4 : Math.min(s.W * 0.17, s.H * 0.31));
const hand = (i: number, n: number, s: { W: number; H: number; phone: boolean }): Spot => ({ x: s.W / 2 + (i - 3) * s.W * 0.008, y: s.H * (s.phone ? 0.3 : 0.262) + Math.abs(i - 3) * 2, w: upright(s), r: -12 + i * 4.3 });
const diagonal = (i: number, n: number, { W, H, phone }: { W: number; H: number; phone: boolean }): Spot => (phone ? { x: W * (0.2 + i * 0.1), y: H * (0.16 + i * 0.115), w: W * 0.36, r: 0 } : { x: W * (0.115 + i * 0.128), y: H * (0.2 + i * 0.1), w: Math.min(W * 0.155, H * 0.32), r: 0 });
const lifted = (i: number, n: number, s: Parameters<Beat["spot"]>[2]): Spot => ({ ...hand(i, n, s), y: hand(i, n, s).y - s.travel * 0.17 });
const SORT: Beat[] = [
  { at: 0, spot: hand },
  // They ride up with the sentence, so they never cover it, and only then spread out.
  { at: 0.17, steady: true, spot: (i, n, s) => lifted(i, n, s) },
  { at: 0.44, spot: diagonal },
  { at: 0.56, spot: diagonal },
  // The note goes to the back of the folder; the other six take a place each.
  { at: 0.98, spot: (i, n, s) => (i === 0 ? { ...(s.slot(0) ?? diagonal(0, n, s)), o: 0 } : (s.slot(i - 1) ?? diagonal(i, n, s))) },
  { at: 1, spot: (i, n, s) => (i === 0 ? { ...(s.slot(0) ?? diagonal(0, n, s)), o: 0 } : (s.slot(i - 1) ?? diagonal(i, n, s))) },
];
const sprout: Entrance = (i, n, t, s, home) => {
  const begin = 0.55 + i * 0.14;
  if (t > 0.55 + n * 0.14 + 1.5) return null;
  const u = out(clamp((t - begin) / 0.75)), v = inOut(clamp((t - 1.75) / 0.75)), w = upright(s);
  const seed: Spot = { x: s.W / 2 + 6, y: s.H * 0.53, w: w * 0.1, r: 0 }, heap: Spot = { x: s.W / 2 + (3 - i) * w * 0.035, y: s.H * (s.phone ? 0.3 : 0.262) - (6 - i) * w * 0.045 + w * 0.12, w, r: 0 };
  return { ...between(between(seed, heap, u), home, v), o: t > begin ? 1 : 0 };
};

function Sentence() {
  return (
    <div className="relative">
      <Deck cards={SCATTER} plan={SORT} entrance={sprout} ratio={0.8} />
      <Scene className="relative min-h-[calc(100svh-64px)] px-4 text-center md:px-8">
        <p className="display mx-auto max-w-[1060px] pt-[53svh] text-[8.6vw] leading-[1.06] sm:text-[44px] lg:text-[clamp(40px,min(4.1vw,7.2svh),66px)]">
          <Words text="Find buttons, text effects, backgrounds and full page sections," step={0.07} /> <span className="text-cobalt"><Words text="adjust them to match your brand" step={0.07} from={9} /></span>{" "}
          <span className="text-[#a3a7b2]">
            <Words text="and copy the code" step={0.07} from={15} />
          </span>
        </p>
      </Scene>
      <div className="h-[110svh]" />
      <Scene className="relative flex min-h-[calc(100svh-64px)] items-center px-4 py-10 md:px-8">
        <div className="mx-auto grid w-full max-w-[1280px] items-center gap-9 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
          <div className="order-last lg:order-none">
            <h2 className="display text-[38px] sm:text-[48px] lg:text-[64px]">
              <Words text="Save components" />
              <br />
              <Words text="for later" from={2} />
            </h2>
            <p className="mt-4 max-w-[38ch] text-[18px] leading-7 text-muted md:text-[20px] md:leading-8">
              <Words text="Press the heart to save a component. Press the plus to add it to your bag, then download everything in one ZIP." delay={0.4} step={0.04} />
            </p>
            <Link href="/bag" className="focus-in pill pill-line mt-6 px-5 text-[16px]" style={{ ["--d" as string]: "0.9s" }}>
              Open your bag
            </Link>
          </div>
          {/* A folder with two tabs. The cards above land in its slots. */}
          <div className="relative mt-24 lg:mt-16">
            <Troupe className="top-0" height={132} cast={[{ who: "mira", at: 0.64, does: "type", with: "laptop" }]} />
            <div className="rounded-[28px] border border-line bg-white">
              <Link href="/bag#saved" className="flex h-[60px] items-center px-6 text-[20px] font-bold tracking-[-0.04em] transition-colors hover:text-accent">
                Saved
              </Link>
              <div className="relative">
                <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden className="absolute inset-x-0 top-0 h-[46px] w-full">
                  <path d="M0 2Q0 0 1.500 0H63C66 0 66.500 1 68 3.500L70 6.500Q72 10 75 10H0Z" fill="#16171b" />
                </svg>
                <div className="pt-[45px]">
                  <div className="grid grid-cols-3 rounded-b-[27px] bg-ink gap-2.5 p-2.5 pt-3 md:gap-4 md:p-4 md:pt-4">
                    {Array.from({ length: 6 }, (_, i) => (
                      <div key={i} data-slot="" className="aspect-[0.8] rounded-[18px] bg-white/10" />
                    ))}
                  </div>
                </div>
                <Link href="/bag" className="absolute left-0 top-0 flex h-[46px] items-center px-6 text-[20px] font-bold tracking-[-0.04em] text-white">
                  In your bag
                </Link>
              </div>
            </div>
          </div>
        </div>
      </Scene>
    </div>
  );
}

/* ================================ THE REST, LATER ================================ */

/** Keeps its place on the page, and fetches what goes there when the reader is getting near. */
function Later({ children, tall, className }: { children: ReactNode; /** About how tall it will be, as CSS, so the page does not jump. */ tall: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setNear(true), io.disconnect()), { rootMargin: "1800px 0px" });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={className} style={near ? undefined : { minHeight: tall }}>
      {near && children}
    </div>
  );
}
const Crowd = dynamic(() => import("./Downstairs").then((m) => m.Crowd), { ssr: false, loading: () => <div className="h-[calc(100svh+120px)]" /> });
const Features = dynamic(() => import("./Downstairs").then((m) => m.Features), { ssr: false, loading: () => <div className="h-[1500px]" /> });
const JustIn = dynamic(() => import("./Downstairs").then((m) => m.JustIn), { ssr: false, loading: () => <div className="h-[760px]" /> });
const ZoomOut = dynamic(() => import("./Basement").then((m) => m.ZoomOut), { ssr: false, loading: () => <div className="h-[calc(230svh+160px)]" /> });
const Tumble = dynamic(() => import("./Basement").then((m) => m.Tumble), { ssr: false, loading: () => <div className="h-[820px]" /> });
const Doors = dynamic(() => import("./Basement").then((m) => m.Doors), { ssr: false, loading: () => <div className="h-[620px]" /> });

export function HomePage() {
  return (
    <div className="relative overflow-x-clip">
      <Hero />
      <Stairs />
      <BigScreen />
      <WorksWith />
      <div className="h-24 md:h-36" />
      <Sentence />
      <Later tall="calc(100svh + 120px)"><Crowd /></Later>
      <Later tall="1500px"><Features /></Later>
      <Later tall="760px"><JustIn /></Later>
      <Later tall="calc(230svh + 160px)"><ZoomOut /></Later>
      <Later tall="820px"><Tumble /></Later>
      <Later tall="620px"><Doors /></Later>
    </div>
  );
}
