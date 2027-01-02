"use client";
/** The middle of the home page. Loaded when the reader gets near it. */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { BUILTIN_COMPONENTS } from "@/lib/registry/definitions";
import { ComponentCard } from "../library/ComponentCard";
import { Portrait } from "../people/Portrait";
import { onTick, Troupe } from "../people/Troupe";
import type { Who } from "../people/cast";
import { copyText } from "../ui/Code";
import { cn } from "../ui";
import { Scene, Words } from "./Words";

/* ================================== 7: THE CROWD ================================== */

type Tile = { id: string } | { who: Who; colour: string };
const ROWS: Tile[][] = [
  [{ id: "koi-pond" }, { who: "mira", colour: "#ffd9e6" }, { id: "party-neon" }, { id: "interactive-orb" }, { who: "otis", colour: "#d7ff81" }, { id: "zero-gravity" }, { id: "mesh-gradient" }, { who: "june", colour: "#c1dbfe" }, { id: "horizon-glyphs" }, { id: "corner-shop" }, { who: "ravi", colour: "#ffc531" }, { id: "glass-carousel" }],
  [{ id: "particles" }, { who: "noor", colour: "#c1dbfe" }, { id: "cheering-crowd" }, { id: "holo-card" }, { who: "kit", colour: "#ffd9e6" }, { id: "wardrobe-rail" }, { id: "glass-card" }, { who: "theo", colour: "#d7ff81" }, { id: "liquid-showcase" }, { id: "aurora" }, { who: "ida", colour: "#ff8d74" }, { id: "tilted-card" }],
];

/** Two rows of little tiles riding a slow wave, one each way. */
export function Crowd() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!, still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rows = [...el.querySelectorAll<HTMLElement>("[data-row]")].map((r) => [...r.children] as HTMLElement[]);
    let time = 0, stop: (() => void) | undefined;
    const place = (dt: number) => {
      time += dt;
      const W = el.clientWidth, size = Math.max(74, Math.min(124, W * 0.08)), gap = size * 1.16;
      rows.forEach((tiles, r) => {
        const long = tiles.length * gap, way = r ? -1 : 1;
        tiles.forEach((t, i) => {
          const x = ((((i * gap + way * time * 26) % long) + long) % long) - gap - (long - W - gap) / 2, y = Math.sin((x / W) * 7.5 + r * 2.2 + time * 0.25) * size * 0.3;
          t.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(Math.cos((x / W) * 7.5 + r * 2.2 + time * 0.25) * 5).toFixed(2)}deg)`;
        });
      });
    };
    place(0);
    const io = new IntersectionObserver(([e]) => {
      stop?.();
      stop = e.isIntersecting && !still ? onTick(place) : undefined;
    });
    io.observe(el);
    return () => {
      stop?.();
      io.disconnect();
    };
  }, []);
  return (
    <Scene className="pt-[120px]">
      <div ref={box} className="relative flex min-h-[min(820px,100svh)] flex-col justify-between overflow-hidden py-10 text-center">
        {ROWS.map((row, r) => (
          <div key={r} data-row="" className={cn("relative h-[130px] w-full md:h-[180px]", r > 0 && "order-3")}>
            {row.map((t, i) => (
              <Link
                key={i}
                href={"id" in t ? `/components/${t.id}` : "/explore"}
                aria-label={"id" in t ? `Open ${BUILTIN_COMPONENTS.find((d) => d.id === t.id)?.name}` : "Visit the gallery"}
                tabIndex={"id" in t ? undefined : -1}
                className="absolute left-0 top-[18%] block h-[clamp(74px,8vw,124px)] w-[clamp(74px,8vw,124px)]"
              >
                <span className="block h-full w-full overflow-hidden rounded-[22%] border border-black/10 transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] hover:scale-[1.22]" style={"who" in t ? { background: t.colour } : undefined}>
                  {"id" in t ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/posters/${t.id}.webp`} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  ) : (
                    <Portrait who={t.who} close className="h-full w-full" />
                  )}
                </span>
              </Link>
            ))}
          </div>
        ))}
        <div className="order-2 px-4 py-6">
          <h2 className="display text-[44px] sm:text-[60px] lg:text-[84px]">
            <Words text="Components for" />
            <br />
            <Words text="every part of a site" from={2} />
          </h2>
          <p className="mx-auto mt-4 max-w-[36ch] text-[18px] leading-7 text-muted md:text-[20px] md:leading-8">
            <Words text="Text effects, backgrounds, cards, navigation, buttons, layouts, forms and 3D." delay={0.5} step={0.05} />
          </p>
        </div>
      </div>
    </Scene>
  );
}

/* ================================= 8: WHAT YOU GET ================================= */

type Look = { radius: number; size: number; color: string };
const COLORS = ["#0a5fe8", "#16171b", "#d7ff81", "#ff7a59", "#ffc9de"];
const TOUR: Look[] = [
  { radius: 34, size: 24, color: "#0a5fe8" },
  { radius: 8, size: 24, color: "#0a5fe8" },
  { radius: 8, size: 32, color: "#ff7a59" },
  { radius: 34, size: 32, color: "#d7ff81" },
  { radius: 20, size: 27, color: "#16171b" },
];
const FORMATS = ["React", "HTML and CSS", "Tailwind", "JSON", "ZIP download"];

function Box({ className, title, body, children, pick }: { className?: string; title: string; body: string; children: React.ReactNode; pick: string }) {
  return (
    <div data-pick={pick} className={cn("settle flex flex-col overflow-hidden rounded-3xl", className)}>
      <div className="relative flex-1">{children}</div>
      <div className="p-6 md:p-8">
        <h3 className="text-[26px] font-bold leading-[1.05] tracking-[-0.045em] md:text-[30px]">{title}</h3>
        <p className="mt-2 max-w-[40ch] text-[17px] leading-6 opacity-75">{body}</p>
      </div>
    </div>
  );
}

export function Features() {
  const [look, setLook] = useState<Look>(TOUR[0]);
  const [mine, setMine] = useState(false);
  const [done, setDone] = useState(false);
  const [turn, setTurn] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const take = (patch: Partial<Look>) => {
    setMine(true);
    setLook((l) => ({ ...l, ...patch }));
  };
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0, timer: ReturnType<typeof setInterval> | undefined;
    const io = new IntersectionObserver(([e]) => {
      clearInterval(timer);
      if (e.isIntersecting)
        timer = setInterval(() => {
          i++;
          setTurn(i);
          if (!mine) setLook(TOUR[i % TOUR.length]);
        }, 1900);
    });
    io.observe(ref.current!);
    return () => {
      clearInterval(timer);
      io.disconnect();
    };
  }, [mine]);
  const light = look.color === "#d7ff81" || look.color === "#ffc9de" || look.color === "#ff7a59";
  const code = `<Button\n  radius={${look.radius}}\n  size={${look.size}}\n  color="${look.color}"\n>\n  Get started\n</Button>`;
  const value = "rounded bg-white/15 px-1 text-lime";
  return (
    <Scene className="px-4 pt-32 md:px-8 md:pt-44">
      <h2 className="display mx-auto max-w-[900px] text-center text-[38px] sm:text-[48px] lg:text-[64px]">
        <Words text="What you can do" />
        <br />
        <Words text="with each component" from={4} />
      </h2>
      <div ref={ref} className="mx-auto mt-12 grid max-w-[1120px] gap-5 md:mt-16 md:grid-cols-2">
        <div className="flex flex-col gap-5">
          <Box pick="Dials" className="min-h-[560px] border border-line bg-white" title="Change the settings" body="Move a control and the preview updates straight away. There is nothing to install.">
            <div className="grid h-[250px] place-items-center">
              <span className="inline-block whitespace-nowrap font-bold tracking-[-0.03em] transition-all duration-700 ease-[cubic-bezier(.16,1,.3,1)]" style={{ background: look.color, color: light ? "#16171b" : "#fff", borderRadius: look.radius, fontSize: look.size, padding: `${look.size * 0.62}px ${look.size * 1.15}px`, lineHeight: 1 }}>
                Get started
              </span>
            </div>
            <div className="mx-6 space-y-4 rounded-2xl bg-mist p-5 md:mx-8">
              {(
                [
                  ["Corner", "radius", 0, 34],
                  ["Size", "size", 16, 34],
                ] as const
              ).map(([label, key, min, max]) => (
                <label key={key} className="grid grid-cols-[62px_1fr_28px] items-center gap-3 text-[15px] font-medium">
                  {label}
                  <input type="range" className="shop-range w-full" min={min} max={max} value={look[key]} onChange={(e) => take({ [key]: Number(e.target.value) })} style={{ ["--fill" as string]: `${((look[key] - min) / (max - min)) * 100}%` }} />
                  <span className="text-right tabular-nums text-muted">{look[key]}</span>
                </label>
              ))}
              <div className="grid grid-cols-[62px_1fr] items-center gap-3 text-[15px] font-medium">
                Colour
                <div className="flex gap-2">
                  {COLORS.map((c) => (
                    <button key={c} aria-label={`Colour ${c}`} aria-pressed={look.color === c} onClick={() => take({ color: c })} className={cn("h-8 w-8 rounded-full border-[3px] transition-transform active:scale-90", look.color === c ? "border-cobalt" : "border-white")} style={{ background: c, outline: "1px solid rgba(22,23,27,.14)", outlineOffset: -1 }} />
                  ))}
                </div>
              </div>
            </div>
          </Box>
          <Box pick="No account" className="min-h-[440px] bg-[#ffd9e6] text-ink" title="Use it without an account" body="Your bag, saved components and settings are stored in this browser.">
            <div className="absolute inset-x-0 bottom-0 border-b-[3px] border-ink">
              <Troupe
                className="bottom-0"
                height={176}
                cast={[
                  { who: "noor", at: 0.2, does: ["wave", "stand"], cross: true },
                  { who: "ravi", at: 0.72, does: "sip", with: "mug", face: -1 },
                ]}
              />
            </div>
          </Box>
        </div>
        <div className="flex flex-col gap-5 md:pt-24">
          <Box pick="Code" className="min-h-[470px] bg-cobalt text-white" title="Copy the code" body="This is the code for the example button, with your settings already in it.">
            <pre className="p-7 pb-0 font-mono text-[15px] leading-[1.9] md:p-9 md:pb-0 md:text-[17px]">
              <code>
                <span className="text-sky">&lt;Button</span>
                {"\n  radius={"}
                <span className={value}>{look.radius}</span>
                {"}\n  size={"}
                <span className={value}>{look.size}</span>
                {'}\n  color="'}
                <span className={value}>{look.color}</span>
                {'"\n'}
                <span className="text-sky">&gt;</span>
                {"\n  Get started\n"}
                <span className="text-sky">&lt;/Button&gt;</span>
              </code>
            </pre>
            <button
              onClick={async () => {
                await copyText(code, "Button copied");
                setDone(true);
                setTimeout(() => setDone(false), 1400);
              }}
              className="absolute right-6 top-6 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-medium text-ink transition-colors hover:bg-lime"
            >
              {done ? <Check size={16} /> : <Copy size={16} />}
              {done ? "Copied" : "Copy"}
            </button>
          </Box>
          <Box pick="Formats" className="min-h-[530px] bg-ink text-white" title="Choose a format" body="Copy the code or download a ZIP. Each component page lists the formats it supports.">
            <div aria-label={FORMATS.join(", ")} className="relative h-[330px] overflow-hidden">
              {FORMATS.map((f, i) => {
                const n = FORMATS.length, d = ((i - turn) % n + n + Math.floor(n / 2)) % n - Math.floor(n / 2);
                return (
                  <span key={f} aria-hidden className="display absolute left-7 top-1/2 origin-left whitespace-nowrap text-[40px] transition-[transform,opacity] duration-700 ease-[cubic-bezier(.16,1,.3,1)] md:left-9 md:text-[52px]" style={{ transform: `translateY(calc(-50% + ${d * 1.12}em)) scale(${1 - Math.abs(d) * 0.1})`, opacity: d === 0 ? 1 : Math.abs(d) === 1 ? 0.34 : 0.1 }}>
                    {f}
                  </span>
                );
              })}
            </div>
          </Box>
        </div>
      </div>
    </Scene>
  );
}

/* ==================================== 9: JUST IN ==================================== */

const NEW = [...BUILTIN_COMPONENTS].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).slice(0, 9);

export function JustIn() {
  const rail = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [edge, setEdge] = useState<[boolean, boolean]>([true, false]);
  useEffect(() => {
    const el = rail.current!;
    const on = () => {
      const most = el.scrollWidth - el.clientWidth, seen = el.clientWidth / el.scrollWidth;
      bar.current!.style.transform = `translateX(${(el.scrollLeft / Math.max(1, most)) * (1 / seen - 1) * 100}%)`;
      bar.current!.style.width = `${seen * 100}%`;
      setEdge([el.scrollLeft < 8, el.scrollLeft > most - 8]);
    };
    on();
    el.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      el.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);
  const go = (d: number) => rail.current!.scrollBy({ left: d * rail.current!.clientWidth * 0.72, behavior: "smooth" });
  return (
    <Scene className="pt-32 md:pt-44">
      <div className="mx-auto max-w-[1280px] px-4 md:px-8 xl:px-0">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="display text-[38px] sm:text-[48px] lg:text-[64px]">
            <Words text="Recently added" />
            <br />
            <Words text="components" from={2} />
          </h2>
          <Link href="/components?sort=newest" className="focus-in pill px-5 text-[16px]" style={{ ["--d" as string]: "0.4s" }}>
            View the newest
          </Link>
        </div>
      </div>
      <div ref={rail} className="mt-10 flex snap-x snap-proximity gap-5 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:scroll-pl-8 md:px-8 xl:scroll-pl-[calc(50vw-640px)] xl:px-[calc(50vw-640px)]">
        {NEW.map((d, i) => (
          <div key={d.id} className="focus-in w-[78vw] max-w-[380px] shrink-0 snap-center md:snap-start" style={{ ["--d" as string]: `${0.3 + Math.min(i, 4) * 0.12}s` }}>
            <ComponentCard def={d} index={i} />
          </div>
        ))}
      </div>
      <div className="mx-auto mt-8 flex max-w-[1280px] items-center gap-5 px-4 md:px-8 xl:px-0">
        <div className="flex gap-2">
          {[-1, 1].map((d, i) => (
            <button key={d} aria-label={d < 0 ? "Back" : "Forward"} disabled={edge[i]} onClick={() => go(d)} className="grid h-12 w-12 place-items-center rounded-full border border-line-strong transition-[scale,opacity,border-color] duration-300 hover:border-ink active:scale-90 disabled:opacity-35">
              <svg viewBox="0 0 20 20" className={cn("h-5 w-5", d < 0 && "rotate-180")} aria-hidden>
                <path d="M4 10h11M10.500 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ))}
        </div>
        <span aria-hidden className="h-[3px] flex-1 overflow-hidden rounded-full bg-mist">
          <span ref={bar} className="block h-full rounded-full bg-ink" />
        </span>
      </div>
    </Scene>
  );
}
