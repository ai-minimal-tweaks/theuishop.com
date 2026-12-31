"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import { motion, useInView, useReducedMotion, useScroll, useSpring, useTransform, useVelocity, type MotionValue } from "motion/react";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";
import { CATEGORIES, getDefaults, type ComponentDefinition, type PropValue, type PropValues } from "@/lib/schema";
import { ComponentRenderer } from "../library/ComponentRenderer";
import { ComponentCard, formatLine, LiveThumbnail } from "../library/ComponentCard";
import { ControlsPanel } from "../playground/ControlsPanel";
import { useExport } from "../playground/ExportPanel";
import { CodeBlock } from "../ui/Code";
import { cn } from "../ui";
import { MARK } from "../shell/Logo";
import { TONE_CLASS, toneOf } from "../shell/nav";
import { useMediaQuery } from "@/hooks/useMediaQuery";

const Hero3D = dynamic(() => import("./Hero3D"), { ssr: false, loading: () => null });

const TOTAL = BUILTIN_COMPONENTS.length;
const byId = (id: string) => BUILTIN_COMPONENTS.find((c) => c.id === id)!;

/* ============================ 1. SHOP WINDOW ============================ */

/** Letters that spring in, hop when touched and ripple every few seconds. */
function Bouncy({ text, delay = 0 }: { text: string; delay?: number }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="inline-block whitespace-nowrap">
        {Array.from(text).map((ch, i) => (
          <motion.span
            key={i}
            className="hero-letter inline-block"
            initial={{ y: "70%", rotate: i % 2 ? 14 : -14, opacity: 0 }}
            animate={{ y: 0, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 280, damping: 15, delay: delay + i * 0.022 }}
            whileHover={{ y: -14, rotate: i % 2 ? 9 : -9, transition: { type: "spring", stiffness: 500, damping: 10 } }}
            style={{ ["--i" as string]: i }}
          >
            {ch === " " ? "\u00a0" : ch}
          </motion.span>
        ))}
      </span>
    </>
  );
}

function Hero() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const lift = useTransform(scrollYProgress, [0, 1], [0, 110]);
  return (
    <section ref={ref} className="relative overflow-hidden bg-sky">
      <style>{`
        @keyframes hero-hop { 0%, 90%, 100% { translate: 0 0 } 93% { translate: 0 -0.13em } 96.5% { translate: 0 0.015em } }
        .hero-letter { animation: hero-hop 8s ease-in-out infinite; animation-delay: calc(3s + var(--i) * 0.04s); }
        @media (prefers-reduced-motion: reduce) { .hero-letter { animation: none } }
      `}</style>
      <Hero3D className="absolute inset-0" />
      <motion.div style={{ y: lift }} className="pointer-events-none relative z-10 mx-auto flex max-w-[1100px] flex-col items-center px-4 pb-14 pt-[218px] text-center text-ink md:pb-12 md:pt-[min(286px,34dvh)]">
        <h1 className="display text-[11.6vw] sm:text-[68px] lg:text-[88px]">
          <span className="pointer-events-auto">
            <Bouncy text={`${TOTAL} components`} delay={0.25} />
          </span>
          <br />
          <span className="pointer-events-auto relative inline-block">
            {/* Marker scribble, drawn once the words have landed */}
            <svg viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden className="absolute -bottom-[0.1em] left-[-2%] -z-10 h-[0.42em] w-[104%] overflow-visible">
              <motion.path
                d="M8 30C150 8 420 4 588 16 420 20 210 28 96 44 250 36 400 36 500 48"
                fill="none"
                stroke="#d7ff81"
                strokeWidth="17"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: 1.1, duration: 0.9, ease: [0.6, 0, 0.2, 1] }}
              />
            </svg>
            <Bouncy text="that can’t sit still" delay={0.5} />
          </span>
        </h1>
        <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85 }} className="mt-6 max-w-[540px] text-[17px] leading-7 text-[#26303f] md:text-[19px] md:leading-8">
          Pick one up. Poke it, stretch it, change its colour while it runs. When it feels right, take the code home.
        </motion.p>
        <motion.div initial={{ opacity: 0, scale: 0.8, rotate: 6 }} animate={{ opacity: 1, scale: 1, rotate: -3 }} transition={{ delay: 1, type: "spring", stiffness: 260, damping: 13 }} className="pointer-events-auto mt-7">
          <Link href="/components" className="slab px-9 py-4 text-[19px]">
            Start browsing
          </Link>
        </motion.div>
      </motion.div>
    </section>
  );
}

/* ============================== 2. SHELVES ============================== */

const newest = [...BUILTIN_COMPONENTS].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
const picks = [...BUILTIN_COMPONENTS].sort((a, b) => Number(b.featured ?? false) - Number(a.featured ?? false) || b.popularity - a.popularity);
const quiet = BUILTIN_COMPONENTS.filter((d) => ["buttons", "forms", "navigation", "text"].includes(d.category)).sort((a, b) => b.popularity - a.popularity);
const SHELVES = [
  { id: "picks", label: "Our picks", items: picks.slice(0, 8) },
  { id: "new", label: "Just in", items: newest.slice(0, 8) },
  { id: "small", label: "Small stuff", items: quiet.slice(0, 8) },
];

function Shelves() {
  const [tab, setTab] = useState("picks");
  const shelf = SHELVES.find((s) => s.id === tab)!;
  const move = (d: number) => {
    const i = (SHELVES.findIndex((s) => s.id === tab) + d + SHELVES.length) % SHELVES.length;
    setTab(SHELVES[i].id);
    document.getElementById(`shelf-${SHELVES[i].id}`)?.focus();
  };
  return (
    <section className="px-4 pb-20 pt-6 md:px-8 md:pb-28" aria-label="On the shelves">
      <div className="mx-auto max-w-[1600px]">
        <div role="tablist" aria-label="Shelves" className="mb-6 flex justify-center gap-1">
          {SHELVES.map((s) => (
            <button
              key={s.id}
              id={`shelf-${s.id}`}
              role="tab"
              aria-selected={tab === s.id}
              aria-controls="shelf-panel"
              tabIndex={tab === s.id ? 0 : -1}
              onClick={() => setTab(s.id)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") move(1);
                if (e.key === "ArrowLeft") move(-1);
              }}
              className={cn("relative h-11 rounded-full px-4 text-[15px] font-bold transition-colors sm:px-6 sm:text-[17px]", tab === s.id ? "text-paper" : "text-muted hover:text-fg")}
            >
              {tab === s.id && <motion.span layoutId="shelf-tab" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 480, damping: 34 }} />}
              <span className="relative">{s.label}</span>
            </button>
          ))}
        </div>
        <div id="shelf-panel" role="tabpanel" aria-labelledby={`shelf-${tab}`} key={tab} className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 pt-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:p-0 lg:grid-cols-3 xl:grid-cols-4">
          {shelf.items.map((d, i) => (
            <div key={d.id} className="w-[80vw] max-w-[330px] shrink-0 snap-center sm:w-auto sm:max-w-none">
              <ComponentCard def={d} index={i} />
            </div>
          ))}
        </div>
        <div className="mt-14 flex justify-center">
          <Link href="/components" className="slab slab-white px-8 py-3.5 text-[17px]">
            See all {TOTAL}
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ============================ 3. MOVING BAND ============================ */

function BandRow({ words, x, skew, outline }: { words: string[]; x: MotionValue<string>; skew: MotionValue<number>; outline?: boolean }) {
  return (
    <motion.div style={{ x, skewX: skew }} className="flex w-max whitespace-nowrap">
      {[...words, ...words].map((w, i) => (
        <span key={i} className="flex items-center text-[15vw] font-bold leading-[1.08] tracking-[-0.05em] md:text-[9vw]" style={outline ? { color: "transparent", WebkitTextStroke: "2px #16171b" } : undefined}>
          {w}
          <svg viewBox="-12 -12 24 24" className="mx-[0.22em] h-[0.42em] w-[0.42em]" aria-hidden>
            <path d={MARK.spark} fill={outline ? "none" : "#16171b"} stroke="#16171b" strokeWidth={outline ? 0.8 : 0} />
          </svg>
        </span>
      ))}
    </motion.div>
  );
}

function MovingBand() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const { scrollY } = useScroll();
  const velocity = useSpring(useVelocity(scrollY), { stiffness: 120, damping: 30 });
  const skew = useTransform(velocity, [-2500, 0, 2500], [8, 0, -8]);
  const x1 = useTransform(scrollYProgress, [0, 1], ["2%", "-32%"]);
  const x2 = useTransform(scrollYProgress, [0, 1], ["-32%", "2%"]);
  return (
    <section ref={ref} aria-label="Works with React, Next.js, HTML, CSS, Tailwind and TypeScript" className="overflow-hidden border-y-[1.5px] border-ink bg-lime py-8 text-ink md:py-12">
      <div aria-hidden>
        <BandRow words={["React", "Next.js", "Motion", "Tailwind"]} x={x1} skew={skew} />
        <BandRow words={["HTML", "CSS", "TypeScript", "Three.js", "JSON"]} x={x2} skew={skew} outline />
      </div>
    </section>
  );
}

/* ======================== 4. THREE STACKING CARDS ======================== */

const DEMO = byId("glass-card");
const DEMO_KEYS = ["blur", "tint", "radius", "title", "width"].filter((k) => k in DEMO.props);
const DEMO_DIALS: ComponentDefinition = { ...DEMO, props: Object.fromEntries(DEMO_KEYS.map((k) => [k, { ...DEMO.props[k], group: "Glass Card" }])) };

function StackCard({ index, progress, className, title, body, href, cta, children }: { index: number; progress: MotionValue<number>; className: string; title: string; body: string; href: string; cta: string; children: React.ReactNode }) {
  const sticky = useMediaQuery("(min-width: 1024px) and (min-height: 700px)", true);
  const reduce = useReducedMotion();
  // Each card settles back a little as the next one slides over it.
  const scale = useTransform(progress, [(index + 0.35) / 3, (index + 1.2) / 3], [1, index === 2 ? 1 : 0.93]);
  return (
    <div className={cn("pb-6", sticky && "sticky top-[88px]")} style={sticky ? { paddingTop: index * 14 } : undefined}>
      <motion.article
        style={sticky && !reduce ? { scale, transformOrigin: "50% 0%" } : undefined}
        initial={sticky ? false : { opacity: 0, y: 50, rotate: index % 2 ? 1.5 : -1.5 }}
        whileInView={sticky ? undefined : { opacity: 1, y: 0, rotate: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ type: "spring", stiffness: 130, damping: 18 }}
        className={cn("grid overflow-hidden rounded-[32px] lg:h-[min(620px,calc(100dvh-150px))] lg:grid-cols-[1fr_1.35fr]", className)}
      >
        <div className="flex flex-col justify-between gap-8 p-7 md:p-11">
          <h3 className="display text-[42px] sm:text-6xl xl:text-[72px]">{title}</h3>
          <div>
            <p className="max-w-md text-[17px] leading-7 opacity-85">{body}</p>
            <Link href={href} className="slab slab-white mt-7 px-6 py-3 text-[16px]">
              {cta}
            </Link>
          </div>
        </div>
        {children}
      </motion.article>
    </div>
  );
}

const CODE_TABS = [
  ["react", "React"],
  ["html", "HTML"],
  ["tailwind", "Tailwind"],
  ["json", "JSON"],
] as const;

function CodeDemo({ values }: { values: PropValues }) {
  const [format, setFormat] = useState<(typeof CODE_TABS)[number][0]>("react");
  const { result } = useExport(DEMO, values, format);
  const file = result?.files[0];
  return (
    <div className="flex min-h-[420px] min-w-0 flex-col p-4 pt-0 lg:p-8 lg:pl-0">
      <div className="mb-3 flex gap-1" role="group" aria-label="Code format">
        {CODE_TABS.map(([id, label]) => (
          <button key={id} aria-pressed={format === id} onClick={() => setFormat(id)} className={cn("h-10 rounded-full px-3.5 text-[14px] font-bold transition-colors sm:px-4", format === id ? "bg-ink text-paper" : "hover:bg-ink/10")}>
            {label}
          </button>
        ))}
      </div>
      <div className="on-ink min-h-0 flex-1 overflow-hidden rounded-2xl bg-bg">{file && <CodeBlock key={format} code={file.code} lang={file.language === "md" ? "text" : file.language} filename={file.filename} maxHeight={430} className="!rounded-2xl !border-0" />}</div>
    </div>
  );
}

/** A pair of doors that open as the card arrives, with something live behind them. */
function DoorDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-35% 0px -35% 0px" });
  const def = byId("wardrobe-rail");
  return (
    <Link href="/explore" ref={ref as never} aria-label="Open the gallery" className="group relative m-4 mt-0 block min-h-[320px] overflow-hidden rounded-2xl border-[1.5px] border-ink bg-white [perspective:1400px] lg:m-8 lg:ml-0 lg:min-h-0">
      <div className="absolute inset-0">
        <LiveThumbnail def={def} active={inView} className="h-full w-full" />
      </div>
      {(["left", "right"] as const).map((side) => (
        <motion.span
          key={side}
          aria-hidden
          className="absolute top-0 h-full w-1/2 border-[1.5px] border-ink bg-cobalt [backface-visibility:hidden]"
          style={{ [side]: 0, transformOrigin: `${side} center` }}
          animate={{ rotateY: inView ? (side === "left" ? -98 : 98) : 0 }}
          transition={{ duration: 1.3, delay: inView ? 0.25 : 0, ease: [0.6, 0, 0.2, 1] }}
        >
          <span className="absolute inset-[9%_12%] border-[1.5px] border-ink bg-[#2b7bff]" />
          <span className={cn("absolute top-1/2 h-16 w-3 -translate-y-1/2 rounded-full border-[1.5px] border-ink bg-lime", side === "left" ? "right-[4%]" : "left-[4%]")} />
        </motion.span>
      ))}
    </Link>
  );
}

function Stack() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [values, setValues] = useState<PropValues>(() => getDefaults(DEMO));
  return (
    <section ref={ref} className="px-4 pb-14 pt-20 md:px-8 md:pt-28">
      <div className="mx-auto max-w-[1440px]">
        <h2 className="display mb-10 max-w-3xl text-[44px] md:mb-14 md:text-[76px]">Please do touch the merchandise</h2>
        <StackCard
          index={0}
          progress={scrollYProgress}
          className="on-ink bg-ink"
          title="Try it on first"
          body="Every component comes with its own dials. These ones are wired to the card beside them, so go ahead and make a mess."
          href={`/components/${DEMO.id}`}
          cta="Open the full set of controls"
        >
          <div className="grid min-h-0 min-w-0 md:grid-cols-[1fr_270px]">
            <div className="relative min-h-[360px]" style={{ background: DEMO.preview.background }}>
              <ComponentRenderer def={DEMO} values={values} />
            </div>
            <div className="max-h-[340px] min-h-0 overflow-y-auto bg-panel md:max-h-none">
              <ControlsPanel def={DEMO_DIALS} values={values} onChange={(k: string, v: PropValue) => setValues((p) => ({ ...p, [k]: v }))} onReset={() => setValues(getDefaults(DEMO))} />
            </div>
          </div>
        </StackCard>
        <StackCard
          index={1}
          progress={scrollYProgress}
          className="bg-sky text-ink"
          title="Leave with the real thing"
          body="Not a screenshot, not a dependency on us. This is the code for the card you just changed, with your settings already in it."
          href="/docs#export"
          cta="How exporting works"
        >
          <CodeDemo values={values} />
        </StackCard>
        <StackCard
          index={2}
          progress={scrollYProgress}
          className="bg-lime text-ink"
          title="Or just have a wander"
          body="Behind the shop there is a gallery. Push the doors, stroll between the frames and stop at whatever moves you."
          href="/explore"
          cta="Walk the gallery"
        >
          <DoorDemo />
        </StackCard>
      </div>
    </section>
  );
}

/* ============================== 5. AISLES ============================== */

function AisleTile({ cat, index, progress }: { cat: { id: string; label: string; count: number; hero: ComponentDefinition; formats: string }; index: number; progress: MotionValue<number> }) {
  const [hover, setHover] = useState(false);
  const wide = useMediaQuery("(min-width: 1024px)", false);
  const reduce = useReducedMotion();
  const y = useTransform(progress, [0, 1], [index % 2 ? 130 : 40, 0]);
  return (
    <motion.div style={wide && !reduce ? { y } : undefined} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <Link href={`/components?category=${cat.id}`} className="block">
        <div className={cn("overflow-hidden rounded-[24px] p-[7%] transition-transform duration-300", TONE_CLASS[toneOf(cat.id)], hover && "-rotate-2 scale-[1.03]")}>
          <LiveThumbnail def={cat.hero} active={hover} className={cn("aspect-[4/3] w-full rounded-[14px] transition-transform duration-300", hover && "rotate-2")} />
        </div>
        <div className="mt-4 flex items-baseline justify-between gap-3 px-1">
          <span className="text-[16px] font-bold leading-tight tracking-[-0.03em] sm:text-[19px]">{cat.label}</span>
          <span className="shrink-0 text-[15px] text-muted">{cat.count}</span>
        </div>
        <p className="mt-1 px-1 text-[13.5px] text-muted sm:text-[15px]">{cat.formats}</p>
      </Link>
    </motion.div>
  );
}

function Aisles() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const progress = useSpring(scrollYProgress, { stiffness: 90, damping: 24 });
  const cats = useMemo(
    () =>
      CATEGORIES.map((c) => {
        const items = BUILTIN_COMPONENTS.filter((d) => d.category === c.id).sort((a, b) => b.popularity - a.popularity);
        const formats = ["React", "HTML", "Tailwind"].filter((f) => items.some((d) => formatLine(d).includes(f))).join(", ");
        return { ...c, count: items.length, hero: items[0], formats };
      }).filter((c) => c.hero),
    [],
  );
  return (
    <section ref={ref} className="overflow-x-clip px-4 pb-24 pt-10 md:px-8 md:pb-32 md:pt-16">
      <div className="mx-auto max-w-[1440px]">
        <h2 className="display mb-12 text-center text-[44px] md:mb-20 md:text-[76px]">Pick an aisle</h2>
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-8 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-14">
          {cats.map((c, i) => (
            <AisleTile key={c.id} cat={c} index={i} progress={progress} />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============================== 6. RECEIPT ============================== */

const DIALS = BUILTIN_COMPONENTS.reduce((n, d) => n + Object.keys(d.props).length, 0);
const LINES: [string, string][] = [
  ["Components, all moving", String(TOTAL)],
  ["Dials to turn", String(DIALS)],
  ["Aisles to get lost in", String(CATEGORIES.length)],
  ["Formats to take home", "5"],
  ["Accounts to create", "0"],
];
/** Bar widths for the barcode. Fixed, so server and client agree. */
const BARS = [3, 1, 2, 1, 1, 4, 1, 2, 3, 1, 1, 2, 4, 1, 1, 3, 2, 1, 1, 1, 3, 1, 4, 2, 1, 1, 2, 3, 1, 2, 1, 4, 1, 1, 3];

function Receipt() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "center 48%"] });
  const print = useSpring(scrollYProgress, { stiffness: 110, damping: 26 });
  const y = useTransform(print, [0, 1], ["-94%", "0%"]);
  return (
    <section ref={ref} className="overflow-hidden bg-stone px-4 py-24 md:px-8 md:py-32">
      <div className="mx-auto grid max-w-[1200px] items-center gap-14 lg:grid-cols-[1fr_440px] lg:gap-24">
        <div>
          <h2 className="display text-[44px] md:text-[76px]">Here is what you’re getting</h2>
          <p className="mt-6 max-w-lg text-[17px] leading-8 text-muted md:text-[19px]">
            Walk straight in. There is nothing to sign up for and nothing to install before you can play. Your bag and every setting you change stay in this browser, waiting for you.
          </p>
        </div>
        <div className="mx-auto w-full max-w-[440px]">
          {/* The printer slot */}
          <div className="relative z-10 h-5 rounded-full bg-ink" />
          <div className="-mt-2.5 overflow-hidden px-4 pb-6">
            <motion.div style={reduce ? undefined : { y }} className="bg-white px-6 pb-12 pt-10 font-mono text-[14px] text-ink [clip-path:polygon(0_0,100%_0,100%_calc(100%-10px),95%_100%,90%_calc(100%-10px),85%_100%,80%_calc(100%-10px),75%_100%,70%_calc(100%-10px),65%_100%,60%_calc(100%-10px),55%_100%,50%_calc(100%-10px),45%_100%,40%_calc(100%-10px),35%_100%,30%_calc(100%-10px),25%_100%,20%_calc(100%-10px),15%_100%,10%_calc(100%-10px),5%_100%,0_calc(100%-10px))] sm:px-8 sm:text-[15px]">
              <p className="text-center font-sans text-[26px] font-bold tracking-[-0.04em]">The UI Shop</p>
              <p className="mt-1 text-center text-[#5d5f68]">theuishop.com</p>
              <dl className="mt-7 border-y-[1.5px] border-dashed border-ink py-5">
                {LINES.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-1.5">
                    <dt>{k}</dt>
                    <dd className="tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex justify-between py-5 text-[17px] font-bold">
                <span>Total</span>
                <span>Good times</span>
              </div>
              <svg viewBox="0 0 100 18" preserveAspectRatio="none" className="h-14 w-full" aria-hidden>
                {BARS.map((w, i) => {
                  const x = BARS.slice(0, i).reduce((n, b) => n + b + 1.05, 0);
                  return <rect key={i} x={x} width={w} height="18" fill="#16171b" />;
                })}
              </svg>
              <p className="mt-5 text-center">Returns welcome. Come back any time.</p>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================ 7. LAST ORDERS ============================ */

function Fly({ progress, from, children }: { progress: MotionValue<number>; from: [number, number, number]; children: React.ReactNode }) {
  const x = useTransform(progress, [0, 1], [from[0], 0]);
  const y = useTransform(progress, [0, 1], [from[1], 0]);
  const rotate = useTransform(progress, [0, 1], [from[2], 0]);
  return <motion.g style={{ x, y, rotate }}>{children}</motion.g>;
}

/** The tag builds itself: letters fly in, then the cord threads through. */
function LastOrders() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end end"] });
  const p = useSpring(scrollYProgress, { stiffness: 90, damping: 22 });
  const letters = useTransform(p, (v) => (reduce ? 1 : Math.min(1, v / 0.55)));
  const cord = useTransform(p, (v) => (reduce ? 1 : Math.min(1, Math.max(0, (v - 0.45) / 0.4))));
  const cordOpacity = useTransform(cord, [0, 0.03], [0, 1]);
  const spark = useTransform(p, (v) => (reduce ? 1 : Math.min(1, Math.max(0, (v - 0.82) / 0.13))));
  const spin = useTransform(spark, [0, 1], [-120, 0]);
  const thread = { pathLength: cord, opacity: cordOpacity };
  return (
    <section ref={ref} className="overflow-hidden bg-sky px-4 pb-24 text-ink md:pb-32">
      <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
        <svg viewBox="10 -8 130 134" className="h-[300px] w-[300px] overflow-visible md:h-[420px] md:w-[420px]" aria-hidden>
          <motion.path d="M78 45.6C52 43.5 33 20 30.5-6V-60" fill="none" stroke="#fff" strokeWidth="6.6" strokeLinecap="round" style={thread} />
          <Fly progress={letters} from={[-190, 70, -70]}>
            <path d={MARK.heel} fill="#0139af" />
            <path d={MARK.u} fill="#0a5fe8" />
            <circle cx="86" cy="51.4" r="6.6" fill="#0139af" />
            <circle cx="86" cy="51.4" r="4.8" fill="#072a72" />
          </Fly>
          <Fly progress={letters} from={[200, 40, 80]}>
            <path d={MARK.i} fill="#0a5fe8" />
            <path d="M98.8 46v65" stroke="#0139af" strokeWidth="1.2" />
          </Fly>
          <motion.path d="M119-60V-6c-1.4 24-9.5 32.6-20 38.6-8 4.6-12.8 8-13 18.6" fill="none" stroke="#fff" strokeWidth="6.6" strokeLinecap="round" style={thread} />
          {[
            [138, 30, 1],
            [14, 104, 0.7],
            [146, 96, 0.55],
          ].map(([x, y, s]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
              <motion.path d={MARK.spark} fill="#d7ff81" stroke="#16171b" strokeWidth="1.6" strokeLinejoin="round" style={{ scale: spark, rotate: spin }} />
            </g>
          ))}
        </svg>
        <h2 className="display mt-12 text-[48px] md:text-[92px]">Go on, touch everything</h2>
        <Link href="/components" className="slab mt-10 px-9 py-4 text-[19px]">
          Browse the shop
        </Link>
      </div>
    </section>
  );
}

/* ================================ PAGE ================================ */

export function HomePage() {
  return (
    <>
      <Hero />
      <Shelves />
      <MovingBand />
      <Stack />
      <Aisles />
      <Receipt />
      <LastOrders />
    </>
  );
}
