"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";
import { CATEGORIES, getDefaults, type ComponentDefinition, type PropValue, type PropValues } from "@/lib/model";
import { ComponentRenderer } from "../library/ComponentRenderer";
import { ComponentCard, LiveThumbnail, SHELF_ITEM, SHELF_ROW } from "../library/ComponentCard";
import { ControlsPanel } from "../playground/ControlsPanel";
import { useExport } from "../playground/ExportPanel";
import { CodeBlock } from "../ui/Code";
import { Troupe } from "../people/Troupe";
import { cn } from "../ui";
import { Pipeline } from "./Pipeline";
import { Ribbon } from "./Ribbon";
import type { Part } from "../people/Troupe";

const byId = (id: string) => BUILTIN_COMPONENTS.find((c) => c.id === id)!;

function Heading({ title, body, className }: { title: string; body?: string; className?: string }) {
  return (
    <div className={cn("mx-auto max-w-3xl text-center", className)}>
      <h2 className="display text-[38px] sm:text-[48px] lg:text-[60px]">{title}</h2>
      {body && <p className="mx-auto mt-4 max-w-xl text-[18px] leading-7 text-muted md:text-[20px] md:leading-8">{body}</p>}
    </div>
  );
}

/* ================================= HERO ================================= */

/** Letters that settle in, then hop when touched. */
function Letters({ text, from = 0 }: { text: string; from?: number }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {text.split(" ").map((word, w, all) => {
          const before = from + all.slice(0, w).join(" ").length;
          return (
            <span key={w} className="inline-block whitespace-nowrap">
              {Array.from(word).map((ch, i) => (
                <span key={i} className="hero-letter inline-block" style={{ ["--i" as string]: before + i, ["--r" as string]: (before + i) % 2 ? "9deg" : "-9deg" }}>
                  {ch}
                </span>
              ))}
              {w < all.length - 1 && "\u00a0"}
            </span>
          );
        })}
      </span>
    </>
  );
}

function Hero() {
  return (
    <section data-flow="1.04 0.12" className="px-4 pb-[150px] pt-14 text-center md:px-8 md:pb-[190px] md:pt-20 lg:pb-[150px]">
      <style>{`
        @keyframes hero-rise { from { transform: translateY(.34em) rotate(var(--r, 0deg)) } }
        .hero-letter { transition: transform .45s cubic-bezier(.3, 2, .5, 1); animation: hero-rise .75s cubic-bezier(.2, 1.5, .4, 1) calc(var(--i) * .016s) backwards }
        .hero-letter:hover { transform: translateY(-.13em) rotate(var(--r)); color: var(--cobalt); transition-duration: .12s }
        @media (prefers-reduced-motion: reduce) { .hero-letter { animation: none } }
      `}</style>
      <h1 data-pick="Heading" className="display mx-auto w-fit max-w-[1100px] text-[13vw] sm:text-[76px] lg:text-[112px]">
        <Letters text="Components that" />
        <br />
        <Letters text="can’t sit still" from={15} />
      </h1>
      <p className="mx-auto mt-6 max-w-[560px] text-[19px] leading-7 text-muted md:text-[22px] md:leading-8">Pick one up, change anything about it while it runs, then take the code home.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-2.5">
        <Link href="/components" className="pill px-6 py-3 text-[17px]">
          Browse components
        </Link>
        <Link href="/explore" className="pill pill-line px-6 py-3 text-[17px]">
          Visit the gallery
        </Link>
      </div>
    </section>
  );
}

/* ================================ STACKS ================================ */

const FANS = [
  { title: "Words", body: "Headlines that split, shimmer and light up", href: "/components?category=text", ids: ["party-neon", "split-text", "gradient-text"], tone: "bg-[#ffd9e6]" },
  { title: "Scenes", body: "Ponds, crowds, black holes and a corner shop", href: "/components?category=3d", ids: ["koi-pond", "corner-shop", "cheering-crowd"], tone: "bg-lime" },
  { title: "Interface", body: "Cards, docks, tabs and switches with some give", href: "/components?category=cards", ids: ["toggle-switch", "glass-card", "dock"], tone: "bg-sky" },
];

/** Three pictures in a loose pile that fans out when pointed at. */
function Fan({ fan, flow }: { fan: (typeof FANS)[number]; flow?: string }) {
  return (
    <Link href={fan.href} className="group block">
      <div data-pick={fan.title} data-flow={flow} className={cn("relative h-[300px] overflow-hidden rounded-3xl md:h-[340px]", fan.tone)}>
        {fan.ids.map((id, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={id}
            src={`/posters/${id}.webp`}
            alt=""
            loading="lazy"
            width={800}
            height={547}
            className={cn(
              "absolute left-1/2 w-[62%] rounded-2xl border border-black/10 transition-transform duration-700 ease-[cubic-bezier(.16,1,.3,1)]",
              ["top-[4%] -translate-x-[68%] -rotate-3 group-hover:-translate-x-[74%] group-hover:-rotate-6", "top-[31%] -translate-x-[32%] rotate-3 group-hover:-translate-x-[26%] group-hover:rotate-6", "top-[59%] -translate-x-[62%] -rotate-1 group-hover:-translate-x-[66%] group-hover:-translate-y-3 group-hover:rotate-0"][i],
            )}
          />
        ))}
      </div>
      <h3 className="mt-5 text-[22px] font-bold tracking-[-0.04em] transition-colors group-hover:text-accent">{fan.title}</h3>
      <p className="mt-1 text-[17px] text-muted">{fan.body}</p>
    </Link>
  );
}

function Stacks() {
  return (
    <section className="settle px-4 md:px-8">
      <div className="mx-auto max-w-[1280px]">
        <Heading title="Start with something that moves" body="Three good places to begin. Open any piece and it runs right there on the page." />
        <div className="relative mt-[150px] grid gap-x-5 gap-y-10 md:mt-[230px] md:grid-cols-3">
          <Troupe
            className="top-0"
            cast={[
              { who: "ida", at: 0.18, with: "board", does: "carry", cross: true },
              { who: "theo", at: 0.62, with: "board", does: "carry", cross: true, from: 700 },
              { who: "ravi", at: 0.9, with: "mug", does: "sip", face: -1, from: 700 },
            ]}
          />
          {FANS.map((f, i) => (
            <Fan key={f.title} fan={f} flow={["0.5 0.5", undefined, undefined][i]} />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ================================ SHELVES ================================ */

const newest = [...BUILTIN_COMPONENTS].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
const picks = [...BUILTIN_COMPONENTS].sort((a, b) => Number(b.featured ?? false) - Number(a.featured ?? false) || b.popularity - a.popularity);
const quiet = BUILTIN_COMPONENTS.filter((d) => ["buttons", "forms", "navigation", "text"].includes(d.category)).sort((a, b) => b.popularity - a.popularity);
const SHELVES = [
  { id: "picks", label: "Our picks", items: picks.slice(0, 6) },
  { id: "new", label: "Just in", items: newest.slice(0, 6) },
  { id: "small", label: "Small stuff", items: quiet.slice(0, 6) },
];

function Shelves() {
  const [tab, setTab] = useState("picks");
  const [touched, setTouched] = useState(false);
  const shelf = SHELVES.find((s) => s.id === tab)!;
  const pick = (id: string) => {
    setTouched(true);
    setTab(id);
  };
  const move = (d: number) => {
    const next = SHELVES[(SHELVES.findIndex((s) => s.id === tab) + d + SHELVES.length) % SHELVES.length].id;
    pick(next);
    document.getElementById(`shelf-${next}`)?.focus();
  };
  return (
    <section className="settle px-4 md:px-8" aria-label="On the shelves">
      <div className="mx-auto max-w-[1280px]">
        <div className="mb-[92px] flex justify-center md:mb-[104px]">
          <div role="tablist" aria-label="Shelves" className="flex gap-1 rounded-full border border-line bg-white p-1">
            {SHELVES.map((s) => (
              <button
                key={s.id}
                id={`shelf-${s.id}`}
                role="tab"
                aria-selected={tab === s.id}
                aria-controls="shelf-panel"
                tabIndex={tab === s.id ? 0 : -1}
                onClick={() => pick(s.id)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight") move(1);
                  if (e.key === "ArrowLeft") move(-1);
                }}
                className={cn("relative h-11 rounded-full px-4 text-[16px] font-medium tracking-[-0.02em] transition-colors sm:px-5", tab === s.id ? "text-white" : "text-muted hover:text-fg")}
              >
                {tab === s.id && <motion.span layoutId="shelf-tab" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 480, damping: 38 }} />}
                <span className="relative">{s.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="relative">
          <Troupe
            className="top-0"
            height={150}
            cast={[
              { who: "theo", at: 0.1, does: "read", with: "book" },
              { who: "noor", at: 0.86, does: "sit", face: -1 },
            ]}
          />
        <div id="shelf-panel" role="tabpanel" aria-labelledby={`shelf-${tab}`} key={tab} data-flow="0.84 0.5" className={cn(SHELF_ROW, "!grid-cols-none sm:!grid-cols-2 sm:!gap-y-10 lg:!grid-cols-3")}>
          {shelf.items.map((d, i) => (
            <div key={d.id} className={SHELF_ITEM}>
              <ComponentCard def={d} index={i} enter={touched} />
            </div>
          ))}
        </div>
        </div>
        <div className="mt-12 flex justify-center">
          <Link href="/components" className="pill pill-line px-6 py-3 text-[17px]">
            See the whole shop
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ================================ SPLITS ================================ */

function Split({ title, body, cta, href, flip, flow, cast, children }: { cast: Part[]; title: string; body: string; cta: string; href: string; flip?: boolean; flow: string; children: React.ReactNode }) {
  return (
    <section className="settle px-4 md:px-8">
      <div className={cn("mx-auto grid max-w-[1280px] items-center gap-[136px] lg:gap-16", flip ? "lg:grid-cols-[1.45fr_1fr]" : "lg:grid-cols-[1fr_1.45fr]")}>
        <div className={cn(flip && "lg:order-2")}>
          <h2 className="display text-[38px] sm:text-[48px] lg:text-[56px]">{title}</h2>
          <p className="mt-4 max-w-[38ch] text-[18px] leading-7 text-muted md:text-[20px] md:leading-8">{body}</p>
          <Link href={href} className="pill pill-line mt-6 px-5 py-2.5 text-[16px]">
            {cta}
          </Link>
        </div>
        <div data-flow={flow} className="relative min-w-0">
          <Troupe className="top-0" cast={cast} />
          {children}
        </div>
      </div>
    </section>
  );
}

const DEMO = byId("glass-card");
const DEMO_KEYS = ["blur", "tint", "radius", "title", "width"].filter((k) => k in DEMO.props);
const DEMO_DIALS: ComponentDefinition = { ...DEMO, props: Object.fromEntries(DEMO_KEYS.map((k) => [k, { ...DEMO.props[k], group: "Glass Card" }])) };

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
    <div data-pick="Code" className="rounded-3xl bg-sky p-3 md:p-5">
      <div className="mb-3 flex gap-1" role="group" aria-label="Code format">
        {CODE_TABS.map(([id, label]) => (
          <button key={id} aria-pressed={format === id} onClick={() => setFormat(id)} className={cn("h-11 rounded-full px-3.5 text-[15px] font-medium transition-colors sm:px-4", format === id ? "bg-ink text-white" : "text-ink hover:bg-white/50")}>
            {label}
          </button>
        ))}
      </div>
      <div className="on-ink h-[420px] overflow-hidden rounded-2xl bg-ink">{file && <CodeBlock key={format} code={file.code} lang={file.language === "md" ? "text" : file.language} filename={file.filename} maxHeight={376} className="!rounded-2xl !border-0 !bg-ink" />}</div>
    </div>
  );
}

function Splits() {
  const [values, setValues] = useState<PropValues>(() => getDefaults(DEMO));
  return (
    <>
      <Split title="Try it on first" body="Every component comes with its own dials. These are wired to the card beside them, so go ahead and make a mess." href={`/components/${DEMO.id}`} cta="Open all the controls" flow="0.08 0.5" cast={[{ who: "otis", at: 0.2, does: ["draw", "think"], with: "pencil", stroll: [0.08, 0.3] }, { who: "june", at: 0.5, does: "sit", face: -1, from: 480 }]}>
        <div data-pick="Glass Card" className="grid overflow-hidden rounded-3xl border border-line bg-white md:grid-cols-[1fr_280px]">
          <div className="relative min-h-[340px] md:min-h-[460px]" style={{ background: DEMO.preview.background }}>
            <ComponentRenderer def={DEMO} values={values} />
          </div>
          <div className="max-h-[320px] overflow-y-auto md:max-h-[460px]">
            <ControlsPanel def={DEMO_DIALS} values={values} onChange={(k: string, v: PropValue) => setValues((p) => ({ ...p, [k]: v }))} onReset={() => setValues(getDefaults(DEMO))} />
          </div>
        </div>
      </Split>
      <Split title="Leave with the real thing" body="Not a screenshot, and nothing that ties you to us. This is the code for the card you just changed." href="/docs#export" cta="How exporting works" flip flow="0.9 0.5" cast={[{ who: "ida", at: 0.84, does: "type", with: "laptop", face: -1 }, { who: "theo", at: 0.3, does: ["wave", "stand", "point"], stroll: [0.1, 0.5], from: 480 }]}>
        <CodeDemo values={values} />
      </Split>
      <Split title="Or just have a wander" body="The gallery hangs our favourites on one long wall. Point at a frame and it comes to life." href="/explore" cta="Visit the gallery" flow="0.3 0.5" cast={[{ who: "noor", at: 0.3, does: ["look", "point", "think"], stroll: [0.1, 0.55] }, { who: "ravi", at: 0.78, does: ["look", "stand"], stroll: [0.62, 0.94], face: -1, from: 480 }]}>
        <div data-pick="Wardrobe Rail">
          <LiveThumbnail def={byId("wardrobe-rail")} className="aspect-[16/11] w-full rounded-3xl border border-line" />
        </div>
      </Split>
    </>
  );
}

/* =============================== QUESTIONS =============================== */

const QUESTIONS: [string, string][] = [
  ["Do I need an account?", "No. There is nothing to sign up for. Your bag and every setting you change stay in this browser."],
  ["What can I take a component home as?", "JSON and a ZIP for all of them, and React for everything we make. Many also come as plain HTML, and some as Tailwind. Each page lists what it offers."],
  ["Do the settings I choose end up in the code?", "Yes. The export always carries the values you can see on screen, so what you copy matches what you made."],
  ["Will it work on a phone?", "Yes. Previews run on phones and tablets, and anything you can point at with a mouse also answers to a tap."],
  ["What happens if someone prefers less motion?", "Many of our moving scenes check for that setting and hold still. So does this site."],
];

function Questions() {
  return (
    <section className="settle px-4 md:px-8">
      <div className="mx-auto max-w-[760px]">
        <Heading title="Questions" />
        <div data-pick="Questions" data-flow="0.5 0.2" className="mt-10 rounded-3xl border border-line bg-white px-5 md:px-7">
          {QUESTIONS.map(([q, a]) => (
            <details key={q} className="group border-b border-line last:border-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[19px] font-medium tracking-[-0.03em] transition-colors hover:text-accent [&::-webkit-details-marker]:hidden">
                {q}
                <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0 transition-transform duration-300 group-open:rotate-45" aria-hidden>
                  <path d="M10 3v14M3 10h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </summary>
              <p className="-mt-1 max-w-[58ch] pb-6 text-[17px] leading-7 text-muted">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ================================ CLOSING ================================ */

/** Where the ribbon ends up: it pours into one big block of the same colour. */
function Closing() {
  return (
    <section className="px-3 md:px-5">
      <div data-flow="0.5 0.35" className="closing relative rounded-[36px] bg-lime px-5 py-24 text-center text-ink md:rounded-[48px] md:py-36">
        <Troupe
          className="top-0"
          height={176}
          cheerWith=".closing"
          cast={[
            { who: "june", at: 0.1, does: "call", with: "megaphone" },
            { who: "theo", at: 0.27, does: ["stand", "wave", "think"], stroll: [0.2, 0.4], from: 700 },
            { who: "mira", at: 0.45, does: ["wave", "stand"], stroll: [0.38, 0.6], from: 900 },
            { who: "kit", at: 0.6, does: ["cheer", "look", "wave"], stroll: [0.5, 0.75], pace: 1.5 },
            { who: "otis", at: 0.76, does: ["stand", "point"], stroll: [0.66, 0.86], face: -1, from: 900 },
            { who: "ravi", at: 0.9, does: "sip", with: "mug", face: -1 },
          ]}
        />
        <h2 className="display mx-auto max-w-[1000px] text-[14vw] sm:text-[80px] lg:text-[120px]">
          <Letters text="Go on, touch everything" />
        </h2>
        <div className="mt-9 flex flex-wrap justify-center gap-2.5">
          <Link href="/components" className="pill pill-ink px-6 py-3 text-[17px]">
            Browse components
          </Link>
          <Link href="/docs" className="pill pill-line !border-transparent px-6 py-3 text-[17px]">
            Read the docs
          </Link>
        </div>
      </div>
    </section>
  );
}

export function HomePage() {
  const more = useMemo(() => CATEGORIES.filter((c) => BUILTIN_COMPONENTS.some((d) => d.category === c.id)), []);
  const pipe = useRef<HTMLDivElement>(null);
  return (
    <div className="relative isolate overflow-x-clip">
      <Ribbon />
      <Hero />
      <div ref={pipe} className="px-4 md:px-8">
        <div data-flow="0.5 0.45" className="relative mx-auto max-w-[1280px]">
          <Troupe
            className="top-0"
            height={168}
            cast={[
              { who: "mira", at: 0.1, does: "type", with: "laptop" },
              { who: "otis", at: 0.24, does: ["think", "look", "stand"], stroll: [0.2, 0.3], from: 1000 },
              { who: "june", at: 0.9, does: ["look", "stand", "point"], stroll: [0.71, 0.97] },
              { who: "theo", at: 0.72, does: ["stand", "wave", "look"], stroll: [0.7, 0.86], face: -1, from: 1000 },
            ]}
          />
          <Pipeline />
        </div>
      </div>
      <div className="space-y-32 pt-28 md:space-y-60 md:pt-44">
        <div>
          <Stacks />
          <nav aria-label="Categories" className="mx-auto mt-14 flex max-w-4xl flex-wrap justify-center gap-x-7 gap-y-2 px-4">
            {more.map((c) => (
              <Link key={c.id} href={`/components?category=${c.id}`} className="py-1.5 text-[17px] font-medium tracking-[-0.02em] text-muted transition-colors hover:text-accent">
                {c.label}
              </Link>
            ))}
          </nav>
        </div>
        <Shelves />
        <Splits />
        <Questions />
        <Closing />
      </div>
    </div>
  );
}
