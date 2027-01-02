"use client";
import Link from "next/link";
import { type ReactNode, useEffect, useRef } from "react";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";
import { clamp, inOut } from "../home/Deck";
import { Scene, Words } from "../home/Words";
import { LiveThumbnail } from "../library/ComponentCard";
import { onTick, Troupe } from "../people/Troupe";
import { cn } from "../ui";
import { type Drive, Halftone } from "./Halftone";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Calls back with how far the reader is through a tall section, 0 to 1, while it is on screen. */
function useThrough(fn: (p: number, el: HTMLElement) => void) {
  const ref = useRef<HTMLDivElement>(null), call = useRef(fn);
  useEffect(() => {
    const el = ref.current!;
    let stop: (() => void) | undefined, p = -1;
    const read = () => { const r = el.getBoundingClientRect(); return clamp((64 - r.top) / Math.max(1, r.height - (window.innerHeight - 64))); };
    const step = (dt: number) => {
      const to = read(), next = p < 0 ? to : p + (to - p) * (1 - Math.exp(-11 * dt));
      if (Math.abs(next - p) < 0.0003) return;
      call.current((p = next), el);
    };
    if (calm()) return void call.current(1, el);
    const io = new IntersectionObserver(([e]) => { stop?.(); stop = e.isIntersecting ? onTick(step) : undefined; }, { rootMargin: "100px" });
    io.observe(el);
    return () => { stop?.(); io.disconnect(); };
  }, []);
  return ref;
}

/* =================================== 1: THE TWO OF US =================================== */

/** Two halves of one page. Pointing at one pushes the line between them aside. The headline runs across it. */
function Duo() {
  const half = "duo-half relative min-h-0 min-w-0 overflow-hidden";
  const words = "display absolute top-[5%] z-0 whitespace-nowrap text-[14.5vw] md:top-[6%] md:text-[6.6vw]";
  const tag = "absolute top-[19%] z-20 max-w-[150px] text-[16px] leading-[1.35] md:bottom-8 md:top-auto md:max-w-[150px] md:text-[18px]";
  // The prints keep their size while the halves move, so nothing is redrawn at a new size on the way.
  const print = "absolute bottom-0 h-full w-full md:w-[62vw]";
  return (
    <Scene now className="duo flex h-[150svh] flex-col md:h-[calc(100svh-64px)] md:min-h-[560px] md:flex-row">
      <h1 className="sr-only">Two childhood friends made The UI Shop</h1>
      <div className={cn(half, "bg-lime text-ink")}>
        <p aria-hidden className={cn(words, "left-4 md:left-auto md:right-[0.11em]")}><Words text="Two childhood" delay={0.15} /></p>
        <Halftone src="/people/aman.webp" alt="Aman, smiling in a denim cap and giving a thumbs up" ink="#16171b" dot={8} tones={[0.1, 0.8]} focus={[0.57, 0.24]} place={(W, H, r) => { const h = Math.min(H * 0.8, (W / r) * 0.98), w = h * r; return { x: W - w + 2, y: H - h, w, h }; }} className={cn(print, "right-0 z-10")} />
        <p className={cn(tag, "left-4 md:left-8")}><b className="block text-[22px] tracking-[-0.04em] md:text-[28px]">Aman</b>Senior product manager, AI health tech</p>
      </div>
      <div className={cn(half, "bg-cobalt text-white")}>
        <p aria-hidden className={cn(words, "left-4 md:left-[0.11em]")}><Words text="friends" delay={0.15} from={2} /></p>
        <Halftone src="/people/anshul.webp" alt="Anshul, laughing in a grey jacket and pointing sideways with two fingers" ink="#ffffff" light dot={8} tones={[0.1, 0.86]} focus={[0.27, 0.17]} place={(W, H, r) => { const h = Math.min(H * 1.06, (W / r) * 1.3), w = h * r; return { x: W < 768 ? W * 0.28 : W * 0.015, y: H * 0.17, w, h }; }} className={cn(print, "left-0 z-10")} />
        <p className={cn(tag, "left-4 md:left-auto md:right-8 md:text-right")}><b className="block text-[22px] tracking-[-0.04em] md:text-[28px]">Anshul</b>Co-founder and CEO, Minimal Tweaks</p>
      </div>
    </Scene>
  );
}

/* ===================================== 2: THE REASON ===================================== */

const REASON = "The cost of building has come down for everyone. Looking world class should not be the expensive part. So we (Anshul & Aman) are curating a library of premium components for your website or your app, for little to no fee.";

/** A statement that inks itself in, word by word, as you read down it. */
function Reason() {
  const words = REASON.split(" ");
  const ref = useThrough((p, el) => {
    const all = el.querySelectorAll<HTMLElement>("[data-w]");
    all.forEach((w, i) => (w.style.opacity = (0.13 + 0.87 * clamp(p * 1.12 * (all.length + 5) - i, 0, 5) / 5).toFixed(3)));
  });
  return (
    <div ref={ref} className="relative h-[230svh] motion-reduce:h-auto">
      <div className="sticky top-16 flex min-h-[calc(100svh-64px)] items-center px-4 py-16 md:px-8">
        <p className="display mx-auto max-w-[1180px] text-pretty text-[10vw] leading-[1.04] sm:text-[52px] lg:text-[clamp(48px,min(5.4vw,9.8svh),92px)]">
          {words.map((w, i) => (
            <span key={i}>
              <span data-w="" className={cn(i >= words.length - 5 && "text-cobalt")}>{w}</span>{" "}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

/* ===================================== 3: EACH OF US ===================================== */

/** A portrait that starts as a handful of enormous dots and comes into focus as you scroll, until it is the photograph. */
function Chapter({ name, src, alt, paper, ink, right, face, size, tones, children }: { name: string; src: string; alt: string; paper: string; ink: string; right?: boolean; /** Middle of the face in the picture, as shares of it, and the picture's height in box heights. */ face: [x: number, y: number, size: number]; /** How big the name is on a wide screen. */ size: string; tones: [number, number]; children: ReactNode }) {
  const drive = useRef<Drive>({ dot: 64, photo: 0 });
  const note = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null);
  const ref = useThrough((p) => {
    const big = window.innerWidth < 768 ? 40 : 76, u = clamp(p / 0.62);
    drive.current = { dot: Math.max(6, big * Math.pow(6 / big, u)), photo: inOut(clamp((p - 0.6) / 0.28)) };
    title.current!.style.transform = `translate3d(${((1 - p) * (right ? -9 : 9)).toFixed(2)}vw, 0, 0)`;
    const v = inOut(clamp((p - 0.3) / 0.25));
    note.current!.style.opacity = v.toFixed(3);
    note.current!.style.transform = `translate3d(0, ${((1 - v) * 44).toFixed(1)}px, 0)`;
  });
  return (
    <div ref={ref} className="relative h-[260svh] motion-reduce:h-auto">
      <section aria-label={name} className="sticky top-16 h-[calc(100svh-64px)] min-h-[540px] overflow-hidden text-ink" style={{ background: paper }}>
        <h2 ref={title} className={cn("display absolute top-[3%] z-0 whitespace-nowrap text-[31vw] leading-[0.9] md:top-auto md:bottom-[-0.02em]", size, right ? "left-3 md:left-6" : "left-3 md:left-auto md:right-6")}>{name}</h2>
        <Halftone src={src} alt={alt} ink={ink} dot={64} tones={tones} lens={0} drive={drive} place={(W, H, r) => { const h = H * face[2] * (W < 768 ? 0.74 : 1), w = h * r, cx = W * (W < 768 ? 0.5 : right ? 0.7 : 0.25); return { x: cx - w * face[0], y: H * (W < 768 ? 0.43 : 0.4) - h * face[1], w, h }; }} className="absolute inset-0 z-10 h-full w-full" />
        <div ref={note} className={cn("absolute inset-x-3 bottom-4 z-20 rounded-3xl bg-white p-6 md:inset-x-auto md:bottom-auto md:top-[9%] md:w-[min(440px,36vw)] md:p-8", right ? "md:left-8" : "md:right-8")}>{children}</div>
      </section>
    </div>
  );
}

/* ==================================== 4: TWO WAYS IN ==================================== */

const neon = BUILTIN_COMPONENTS.find((c) => c.id === "party-neon")!;
const CODE = `import { PartyNeon } from "./components/PartyNeon";

export default function Page() {
  return (
    <PartyNeon
      text={"Party\\ntonight"}
      size={1}
      glow={1}
      flicker={0.35}
    />
  );
}`;

/** One component seen two ways. Drag the line: the running thing on one side, its code on the other. */
function TwoWays() {
  const box = useRef<HTMLDivElement>(null), own = useRef(false);
  const set = (v: number) => box.current!.style.setProperty("--cut", `${v}%`);
  useEffect(() => {
    const el = box.current!;
    let t = 0, stop: (() => void) | undefined;
    if (calm()) return;
    // Sways gently until somebody takes hold of it.
    const io = new IntersectionObserver(([e]) => { stop?.(); stop = e.isIntersecting ? onTick((dt) => { if (!own.current) { t += dt; el.style.setProperty("--cut", `${(52 + Math.sin(t * 0.9) * 13).toFixed(2)}%`); } }) : undefined; }, { threshold: 0.2 });
    io.observe(el);
    return () => { stop?.(); io.disconnect(); };
  }, []);
  return (
    <Scene className="px-4 pt-32 md:px-8 md:pt-44">
      <div className="mx-auto max-w-[1280px]">
        <h2 className="display text-[10vw] sm:text-[56px] lg:text-[84px]">
          <Words text="If you code," /> <br className="hidden md:block" />
          <span className="text-cobalt"><Words text="and if you don’t" from={3} /></span>
        </h2>
        <p className="mt-5 max-w-[46ch] text-[18px] leading-7 text-muted md:text-[20px] md:leading-8">
          <Words text="We want everyone to be able to build amazing websites with little to no hassle. Change a component by moving its controls, or take the source code and make it your own." delay={0.4} step={0.03} />
        </p>
        <div ref={box} className="group relative mt-10 h-[460px] overflow-hidden rounded-3xl bg-ink md:mt-14 md:h-[600px]" style={{ ["--cut" as string]: "52%" }}>
          <LiveThumbnail def={neon} eager className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 z-[11] bg-cobalt" style={{ clipPath: "inset(0 0 0 var(--cut))" }}>
            <pre aria-label="The code for this component" className="absolute left-[var(--cut)] top-1/2 -translate-y-1/2 pl-12 font-mono text-[12px] leading-[1.9] text-white sm:text-[15px] md:pl-16 md:text-[18px]">{CODE}</pre>
          </div>
          <span aria-hidden className="pointer-events-none absolute inset-y-0 z-[12] w-[3px] -translate-x-1/2 bg-white" style={{ left: "var(--cut)" }}>
            <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-ink transition-transform duration-300 group-hover:scale-110">
              <svg viewBox="0 0 24 24" className="h-6 w-6"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </span>
          </span>
          <input type="range" min={4} max={96} defaultValue={52} aria-label="Show more of the preview or more of the code" onPointerDown={() => (own.current = true)} onChange={(e) => { own.current = true; set(Number(e.target.value)); }} className="two-ways absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0" />
        </div>
      </div>
    </Scene>
  );
}

/* ====================================== 5: YOUR TURN ====================================== */

function YourTurn() {
  return (
    <div className="px-4 pt-[220px] md:px-8 md:pt-[280px]">
      <div className="relative mx-auto max-w-[1280px]">
        <Troupe
          className="top-0"
          height={166}
          cast={[
            { who: "kit", at: 0.14, does: ["wave", "stand"], stroll: [0.06, 0.3] },
            { who: "ravi", at: 0.44, does: "type", with: "laptop" },
            { who: "mira", at: 0.68, does: ["point", "look"], stroll: [0.58, 0.78], from: 800 },
            { who: "otis", at: 0.9, does: "cheer", face: -1 },
          ]}
        />
        <Scene className="rounded-3xl bg-lime px-6 py-16 text-center text-ink md:py-24">
          <h2 className="display text-[12vw] sm:text-[72px] lg:text-[120px]">
            <Words text="Now it’s" />
            <br />
            <Words text="your turn" from={2} />
          </h2>
          <p className="mx-auto mt-5 max-w-[38ch] text-[18px] leading-7 md:text-[20px] md:leading-8">Pick a component and use it in something of yours.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-2.5">
            <Link href="/components" className="pill pill-ink px-6 py-3.5 text-[17px]">Browse components</Link>
            <Link href="/docs" className="pill pill-line !border-ink px-6 py-3.5 text-[17px]">Read the docs</Link>
          </div>
        </Scene>
      </div>
    </div>
  );
}

export function AboutPage() {
  const text = "text-[19px] font-medium leading-[1.4] tracking-[-0.025em] md:text-[24px] md:leading-[1.35]";
  return (
    <div className="relative overflow-x-clip">
      <Duo />
      <Reason />
      <Chapter name="Anshul" src="/people/anshul.webp" alt="A close portrait of Anshul" paper="#ffc531" ink="#16171b" right face={[0.27, 0.17, 2.4]} size="md:text-[21vw]" tones={[0.04, 0.6]}>
        <p className={text}>Anshul is the co-founder and CEO of Minimal Tweaks, a global design and marketing agency based in Gurgaon.</p>
        <a href="https://www.minimaltweaks.com" target="_blank" rel="noopener" className="pill pill-ink mt-5 px-5 text-[16px]">Visit Minimal Tweaks</a>
      </Chapter>
      <Chapter name="Aman" src="/people/aman.webp" alt="A close portrait of Aman" paper="#c1dbfe" ink="#0139af" face={[0.57, 0.24, 1.7]} size="md:text-[17vw]" tones={[0.06, 0.82]}>
        <p className={text}>Aman is a senior product manager at an AI health-tech company based in Gurgaon, with more than eight years of building platform and AI products.</p>
      </Chapter>
      <TwoWays />
      <YourTurn />
    </div>
  );
}
