"use client";
/** The reader: the 3D book fills the frame. At its foot is the page number, which opens into the other controls when you reach for it. */
import { useEffect, useRef, useState } from "react";
import type { Block, Book } from "@/lib/books";
import { cn } from "../ui";
import { Pager } from "../ui/Pager";
import { type Calm, makeCalm } from "./calm";
import { Contents } from "./Contents";
import type { BookScene, Place } from "./scene";

const saved = (b: Book) => `theuishop:book:${b.slug}`;
const ICONS = {
  music: "M7.500 15.500V5.200l8-1.700v10.200M7.500 15.500a2.200 2.200 0 1 1-4.400 0 2.200 2.200 0 0 1 4.400 0Zm8-1.800a2.200 2.200 0 1 1-4.400 0 2.200 2.200 0 0 1 4.400 0Z",
  near: "M9 14.500a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11Zm4-1.500 3.500 3.500M9 6.800v4.400M6.800 9h4.400",
  grow: "M3.500 7.500v-4h4M16.500 7.500v-4h-4M3.500 12.500v4h4M16.500 12.500v4h-4",
  play: "M6.500 4.300v11.400L16 10Z",
  hold: "M7 4.500v11M13 4.500v11",
  shrink: "M7.500 3.500v4h-4M12.500 3.500v4h4M7.500 16.500v-4h-4M12.500 16.500v-4h4",
};

function Tool({ icon, label, on, className, ...rest }: { icon: keyof typeof ICONS; label: string; on?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button aria-label={label} title={label} {...rest} className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-full transition-[background-color,scale,opacity] duration-200 hover:bg-ink/[.07] active:scale-90 disabled:opacity-30", on && "!bg-lime", className)}>
      <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden>
        <path d={ICONS[icon]} fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export function BookReader({ book }: { book: Book }) {
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), scene = useRef<BookScene | null>(null), calm = useRef<Calm | null>(null), panel = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), opener = useRef<HTMLButtonElement>(null);
  const playing = useRef(false);
  const [place, setPlace] = useState<Place>({ page: 0, spread: true, left: null, right: 0 });
  const [full, setFull] = useState(false), [music, setMusic] = useState(false), [contents, setContents] = useState(false), [quiet, setQuiet] = useState(false), [flat, setFlat] = useState(false), [near, setNear] = useState(false), [words, setWords] = useState<string[]>([]), [wide, setWide] = useState(true), [lively, setLively] = useState(true), [scrub, setScrub] = useState<number | null>(null);
  const last = book.pages.length - 1, moving = book.pages.some((p) => p.live);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    let gone = false;
    const el = canvas.current!, still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let start = 0;
    try { start = Number(localStorage.getItem(saved(book))) || 0; } catch {}
    void Promise.all([import("./scene"), document.fonts.ready]).then(([{ openBook }]) => {
      if (gone) return;
      try {
        scene.current = openBook(el, book, start, still, () => (el.clientWidth / el.clientHeight > 1.02 ? { top: 12, bottom: 12 } : { top: 12, bottom: 128 }), (p) => {
          setPlace(p);
          try { localStorage.setItem(saved(book), String(p.page)); } catch {}
        }, () => playing.current && calm.current?.rustle(), setNear);
      } catch {
        setFlat(true);
      }
    });
    return () => {
      gone = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [book]);

  /* Full mode covers the window. Where the browser allows it, it takes the whole screen too. */
  const grow = (yes: boolean) => {
    setFull(yes);
    setQuiet(false);
    if (yes) void root.current!.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  };
  useEffect(() => {
    const changed = () => !document.fullscreenElement && setFull(false);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("book-full", full);
    return () => document.documentElement.classList.remove("book-full");
  }, [full]);

  /* In full mode the controls leave when nothing has moved for a while. */
  useEffect(() => {
    if (!full || contents) return;
    let t: ReturnType<typeof setTimeout>;
    const stir = () => {
      setQuiet(false);
      clearTimeout(t);
      t = setTimeout(() => !root.current?.querySelector(".book-bar:focus-within :focus-visible") && setQuiet(true), 2800);
    };
    stir();
    const events = ["pointermove", "pointerdown", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, stir, { passive: true }));
    return () => {
      clearTimeout(t);
      events.forEach((e) => window.removeEventListener(e, stir));
    };
  }, [full, contents]);

  useEffect(() => {
    if (!book.words) return;
    let gone = false;
    fetch(book.words).then((r) => r.json()).then((w: string[]) => !gone && setWords(w), () => {});
    return () => void (gone = true);
  }, [book]);

  const tune = (yes: boolean) => {
    playing.current = yes;
    setMusic(yes);
    if (yes) (calm.current ??= makeCalm()).play();
    else calm.current?.hush();
  };
  useEffect(() => {
    const check = () => playing.current && (document.hidden ? calm.current?.hush() : calm.current?.play());
    document.addEventListener("visibilitychange", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      playing.current = false;
      calm.current?.close();
      calm.current = null;
    };
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.documentElement.classList.contains("search-open") || /textarea|select/i.test((e.target as HTMLElement).tagName)) return;
      const slider = (e.target as HTMLElement).tagName === "INPUT";
      if (e.key === "Escape") {
        if (contents) { setContents(false); opener.current?.focus(); } else if (near) scene.current?.zoom(false); else if (full) grow(false);
      } else if (slider) return;
      else if (e.key === "ArrowRight" || e.key === "PageDown") scene.current?.next();
      else if (e.key === "ArrowLeft" || e.key === "PageUp") scene.current?.prev();
      else if (e.key === "Home") scene.current?.go(0);
      else if (e.key === "End") scene.current?.go(last);
      else if (e.key === "f") grow(!full);
      else if (e.key === "z") scene.current?.zoom(!near);
      else if (e.key === "m") tune(!playing.current);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    if (!contents) return;
    panel.current?.querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true });
    const outside = (e: PointerEvent) => !panel.current?.contains(e.target as Node) && !opener.current?.contains(e.target as Node) && setContents(false);
    window.addEventListener("pointerdown", outside);
    return () => window.removeEventListener("pointerdown", outside);
  }, [contents]);

  /* The bar opens when you reach for it, and closes to just the page number when you leave. Where there is room below the book it stays open. */
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const close = (ms: number) => {
      clearTimeout(t);
      t = setTimeout(() => !bar.current?.matches(":hover, :focus-within:has(:focus-visible)") && setWide(false), ms);
    };
    const reach = (e: PointerEvent) => {
      if (bar.current?.contains(e.target as Node)) { clearTimeout(t); setWide(true); if (e.pointerType !== "mouse") close(5000); } else if (e.type === "pointermove") { clearTimeout(t); close(700); }
    };
    const focus = (e: FocusEvent) => (bar.current?.contains(e.target as Node) && (e.target as HTMLElement).matches(":focus-visible") ? (clearTimeout(t), setWide(true)) : close(700));
    close(4200);
    const first = setTimeout(() => window.addEventListener("pointermove", reach, { passive: true }), 4200);
    window.addEventListener("pointerdown", reach, { passive: true });
    window.addEventListener("focusin", focus);
    return () => {
      clearTimeout(t);
      clearTimeout(first);
      window.removeEventListener("pointermove", reach);
      window.removeEventListener("pointerdown", reach);
      window.removeEventListener("focusin", focus);
    };
  }, []);

  const { left, right, page, spread } = place, seen = spread ? (right ?? left ?? 0) : page;
  const section = book.sections.filter((s) => s.page <= (spread ? (right ?? last) : page)).at(-1);
  const first = spread ? (left ?? right ?? 0) : page, final = spread ? (right ?? left ?? 0) : page, all = book.pages.length;
  const where = first === 0 ? "Cover" : first === last ? "Back cover" : first === final ? `Page ${first + 1} of ${all}` : `Pages ${first + 1} and ${final + 1} of ${all}`;
  const open = wide || !spread || contents || scrub !== null;
  const scrubbed = (e: React.PointerEvent<HTMLInputElement>) => { const r = e.currentTarget.getBoundingClientRect(); setScrub(Math.round(Math.min(1, Math.max(0, (e.clientX - r.left - 9) / (r.width - 18))) * last)); };

  return (
    <section ref={root} data-reader="" aria-label={book.title} className={cn("book relative h-[calc(100svh-64px)] min-h-[300px] overflow-hidden", full && "book-is-full")}>
      <h1 className="sr-only">{book.title}</h1>
      {flat ? <Flat book={book} words={words} /> : <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full touch-none" />}
      <p role="status" className="sr-only">{`${where}, ${section?.title}`}</p>
      {words.length > 0 && <div className="sr-only">{(spread ? [left, right] : [page]).map((p) => p !== null && words[p] && <p key={p}>{words[p]}</p>)}</div>}

      <div ref={panel} id="book-contents" role="dialog" aria-label="Contents" inert={!contents} className={cn("book-contents absolute inset-0 z-20 overflow-y-auto", contents && "is-open")}>
        {opened && <Contents key={String(contents)} book={book} here={section} onPick={(p) => { setContents(false); scene.current?.go(p); }} />}
        <p aria-hidden className="display absolute left-5 top-5 text-[30px] text-paper sm:left-6">Contents</p>
        <button onClick={() => { setContents(false); opener.current?.focus(); }} className="absolute right-3 top-3 h-11 rounded-full bg-paper px-5 text-[15px] font-medium tracking-[-0.02em] text-ink transition-transform active:scale-95 sm:right-4">Close</button>
      </div>

      <div ref={bar} data-open={open || undefined} className={cn("book-bar absolute bottom-3 left-1/2 z-10 flex max-w-[calc(100%-16px)] -translate-x-1/2 items-center rounded-[28px] p-1 text-ink transition-[opacity,translate] duration-500 max-sm:w-[336px] max-sm:flex-wrap max-sm:justify-center sm:bottom-4", quiet && "pointer-events-none translate-y-6 opacity-0", flat && "hidden")}>
        <button ref={opener} aria-expanded={contents} aria-controls="book-contents" onClick={() => { setOpened(true); setContents(true); }} className="h-11 shrink-0 rounded-full px-4 text-[15px] font-medium tracking-[-0.02em] transition-colors hover:bg-ink/[.07] max-sm:order-2 sm:px-5">
          Contents
        </button>
        <div className="bar-side bar-slide">
          <div className="flex items-center">
            <span className="relative block px-2">
              <input
                type="range" min={0} max={last} value={seen} aria-label="Go to page" aria-valuetext={where}
                onChange={(e) => scene.current?.go(Number(e.target.value))}
                onPointerMove={scrubbed} onPointerDown={scrubbed} onPointerLeave={() => setScrub(null)}
                className="shop-range block w-[130px] lg:w-[220px]" style={{ ["--fill" as string]: `${(seen / last) * 100}%` }}
              />
              {scrub !== null && book.drafts && <Scrub book={book} page={scrub} spread={spread} />}
            </span>
          </div>
        </div>
        <Pager page={first + 1} to={final + 1} of={all} onPage={(p) => scene.current?.go(p - 1)} onPrev={() => scene.current?.prev()} onNext={() => scene.current?.next()} className="max-sm:w-full max-sm:justify-center" />
        <div className="bar-side max-sm:order-3">
          <div className="flex items-center">
            <Tool icon="near" label={near ? "Zoom out" : "Zoom in"} aria-pressed={near} on={near} onClick={() => scene.current?.zoom(!near)} />
            {moving && <Tool icon={lively ? "hold" : "play"} label={lively ? "Hold the pictures still" : "Let the pictures move"} onClick={() => { scene.current?.lively(!lively); setLively(!lively); }} />}
            <Tool icon="music" label={music ? "Turn music off" : "Turn music on"} aria-pressed={music} on={music} onClick={() => tune(!music)} />
            <Tool icon={full ? "shrink" : "grow"} label={full ? "Leave full screen" : "Full screen"} aria-pressed={full} onClick={() => grow(!full)} />
          </div>
        </div>
      </div>

      {/* The same words as ordinary text, for screen readers and search engines. */}
      {!flat && <div className="sr-only"><Words book={book} /></div>}
    </section>
  );
}

/** What is at that point of the book, while you move along the slider. */
function Scrub({ book, page, spread }: { book: Book; page: number; spread: boolean }) {
  const d = book.drafts!, k = Math.ceil(page / 2), pages = (spread ? [k * 2 - 1, k * 2] : [page]).filter((p) => p >= 0 && p < book.pages.length);
  return (
    <span aria-hidden className="pointer-events-none absolute bottom-9 z-10 flex -translate-x-1/2 flex-col items-center gap-1.5 rounded-2xl bg-paper p-2 shadow-[0_12px_30px_rgb(40_0_6/.35)]" style={{ left: `calc(17px + (100% - 34px) * ${page / (book.pages.length - 1)})` }}>
      <span className="flex overflow-hidden rounded-md">
        {pages.map((p) => <i key={p} className="block" style={{ width: d.w * 0.8, height: d.h * 0.8, background: `${book.pages[p].paper} url(${d.src}) ${-(p % d.across) * d.w * 0.8}px ${-Math.floor(p / d.across) * d.h * 0.8}px / ${d.across * d.w * 0.8}px auto` }} />)}
      </span>
      <span className="whitespace-nowrap text-[13px] font-medium tabular-nums">{pages.map((p) => p + 1).join("–")}</span>
    </span>
  );
}

function Say({ b }: { b: Block }) {
  if ("title" in b) return <h2 className="mt-10 text-4xl font-bold tracking-[-0.045em]">{b.title}</h2>;
  if ("head" in b) return <h3 className="mt-8 text-2xl font-bold tracking-[-0.04em]">{b.head}</h3>;
  if ("lead" in b) return <p className="mt-4 text-xl font-bold tracking-[-0.03em]">{b.lead}</p>;
  if ("p" in b) return <p className="mt-4">{b.p}</p>;
  if ("small" in b) return <p className="mt-4">{b.small}</p>;
  if ("prompt" in b) return <p className="mt-4 whitespace-pre-line rounded-2xl bg-mist p-5">{b.prompt}</p>;
  if ("list" in b) return b.numbered ? <ol className="mt-4 list-decimal space-y-2 pl-6">{b.list.map((t) => <li key={t}>{t}</li>)}</ol> : <ul className="mt-4 list-disc space-y-2 pl-6">{b.list.map((t) => <li key={t}>{t}</li>)}</ul>;
  if ("rows" in b) return <dl className="mt-4 space-y-2">{b.rows.map(([l, r]) => <div key={l} className="flex justify-between gap-6"><dt className="font-bold">{l}</dt><dd>{r}</dd></div>)}</dl>;
  return null;
}
const Words = ({ book }: { book: Book }) => <>{book.pages.flatMap((p, i) => (p.blocks ?? []).map((b, k) => <Say key={`${i}-${k}`} b={b} />))}</>;

/** Without WebGL the book is simply text. */
const Flat = ({ book, words }: { book: Book; words: string[] }) => (
  <div className="absolute inset-0 overflow-y-auto px-4 pb-20">
    <article className="mx-auto max-w-[620px] text-[18px] leading-8">
      <p className="display mt-14 text-6xl">{book.title}</p>
      <Words book={book} />
      {book.pages.map((p, i) => p.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={p.image} src={p.image} alt={words[i] || `Page ${i}`} loading="lazy" className="mt-5 w-full rounded-lg" style={{ aspectRatio: book.ratio }} />
      ))}
      {book.credit && <p className="mt-6 text-[15px] leading-6 text-muted">{book.credit}</p>}
    </article>
  </div>
);
