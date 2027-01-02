"use client";
/** The reader: the 3D book, and a small bar of controls that gets out of the way. */
import { useEffect, useRef, useState } from "react";
import { type Block, type Book, folio } from "@/lib/books";
import { cn } from "../ui";
import { type Calm, makeCalm } from "./calm";
import type { BookScene, Place } from "./scene";

const saved = (b: Book) => `theuishop:book:${b.slug}`;
const ICONS = {
  back: "M12.500 4.500 7 10l5.500 5.500",
  on: "M7.500 4.500 13 10l-5.500 5.500",
  music: "M7.500 15.500V5.200l8-1.700v10.200M7.500 15.500a2.200 2.200 0 1 1-4.400 0 2.200 2.200 0 0 1 4.400 0Zm8-1.800a2.200 2.200 0 1 1-4.400 0 2.200 2.200 0 0 1 4.400 0Z",
  near: "M9 14.500a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11Zm4-1.500 3.500 3.500M9 6.800v4.400M6.800 9h4.400",
  grow: "M3.500 7.500v-4h4M16.500 7.500v-4h-4M3.500 12.500v4h4M16.500 12.500v4h-4",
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
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), scene = useRef<BookScene | null>(null), calm = useRef<Calm | null>(null), panel = useRef<HTMLDivElement>(null), strip = useRef<HTMLElement>(null), opener = useRef<HTMLButtonElement>(null);
  const playing = useRef(false);
  const [place, setPlace] = useState<Place>({ page: 0, spread: true, left: null, right: 0 });
  const [full, setFull] = useState(false), [music, setMusic] = useState(false), [contents, setContents] = useState(false), [quiet, setQuiet] = useState(false), [flat, setFlat] = useState(false), [near, setNear] = useState(false), [words, setWords] = useState<string[]>([]);
  const last = book.pages.length - 1;

  useEffect(() => {
    let gone = false;
    const el = canvas.current!, still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let start = 0;
    try { start = Number(localStorage.getItem(saved(book))) || 0; } catch {}
    void Promise.all([import("./scene"), document.fonts.ready]).then(([{ openBook }]) => {
      if (gone) return;
      try {
        scene.current = openBook(el, book, start, still, () => ({ top: window.innerWidth < 640 ? 62 : 84, bottom: window.innerWidth < 640 ? 132 : 92 }), (p) => {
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

  /* Keep the current section in sight where the strip has to scroll. */
  useEffect(() => {
    const on = strip.current?.querySelector<HTMLElement>("[aria-current]");
    if (on) strip.current!.scrollTo({ left: on.offsetLeft - (strip.current!.clientWidth - on.offsetWidth) / 2, behavior: "smooth" });
  }, [place.page]);

  const { left, right, page, spread } = place, seen = spread ? (right ?? left ?? 0) : page;
  const section = book.sections.filter((s) => s.page <= (spread ? (right ?? last) : page)).at(-1);
const shown = (spread ? [left, right] : [page]).filter((p): p is number => p !== null), folios = shown.map((p) => folio(book, p)), part = folios[folios.length - 1].part;
  const where = `${part ? `Part ${part}, ` : ""}${folios.every((f) => !/^(Cover|Back)$/.test(f.text)) ? `page${folios.length > 1 ? "s" : ""} ${folios.map((f) => f.text).join(" and ")}` : folios.map((f) => (f.text === "Cover" ? "cover" : f.text === "Back" ? "back cover" : `page ${f.text}`)).join(" and ")}`, jumps = book.sections.filter((x) => x.jump);

  return (
    <section ref={root} data-reader="" aria-label={book.title} className={cn("book relative h-[calc(100svh-64px)] min-h-[420px] overflow-hidden", full && "book-is-full")}>
      <h1 className="sr-only">{book.title}</h1>
      {flat ? <Flat book={book} words={words} /> : <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full touch-none" />}
      <span aria-hidden className="book-light pointer-events-none absolute inset-0" />
      <p role="status" className="sr-only">{`${where}, ${section?.title}`}</p>
      {words.length > 0 && <div className="sr-only">{(spread ? [left, right] : [page]).map((p) => p !== null && words[p] && <p key={p}>{words[p]}</p>)}</div>}

      {jumps.length > 0 && !flat && (
        <nav ref={strip} aria-label="Jump to a section" className={cn("book-bar absolute inset-x-2 top-2.5 z-10 mx-auto flex w-fit max-w-[calc(100%-16px)] snap-x gap-0.5 overflow-x-auto rounded-[22px] p-1.5 text-ink transition-[opacity,translate] duration-500 [scrollbar-width:none] sm:top-4", quiet && "pointer-events-none -translate-y-6 opacity-0")}>
          {jumps.map((x) => (
            <button
              key={x.page}
              aria-current={x === section ? "true" : undefined}
              onClick={() => scene.current?.go(x.page)}
              className={cn("min-h-11 shrink-0 snap-center whitespace-nowrap rounded-2xl px-3.5 text-center text-[14px] font-medium leading-[1.2] tracking-[-0.02em] transition-colors hover:bg-ink/[.07] lg:max-w-[172px] lg:whitespace-normal lg:text-balance", x === section && "!bg-lime")}
            >
              {x.title}
            </button>
          ))}
        </nav>
      )}

      <div className={cn("book-bar absolute inset-x-2 bottom-3 z-10 mx-auto flex w-fit max-w-full items-center gap-0.5 rounded-full p-1.5 text-ink transition-[opacity,translate] duration-500 sm:bottom-5 sm:gap-1", quiet && "pointer-events-none translate-y-6 opacity-0", flat && "hidden")}>
        <button ref={opener} aria-expanded={contents} aria-controls="book-contents" onClick={() => setContents((v) => !v)} className={cn("h-11 shrink-0 rounded-full px-4 text-[15px] font-medium tracking-[-0.02em] transition-colors hover:bg-ink/[.07] sm:px-5", contents && "!bg-ink text-white")}>
          Contents
        </button>
        <Tool icon="back" label="Previous page" disabled={seen === 0} onClick={() => scene.current?.prev()} />
        <span className="relative hidden sm:block">
          <input
            type="range" min={0} max={last} value={seen} aria-label="Go to page" aria-valuetext={where}
            onChange={(e) => scene.current?.go(Number(e.target.value))}
            className="shop-range block w-[150px] lg:w-[240px]" style={{ ["--fill" as string]: `${(seen / last) * 100}%` }}
          />
          {/* Where each part of the book begins. */}
          {book.sections.map((x) => x.part && x.page > 0 && <i key={x.page} aria-hidden className="pointer-events-none absolute -bottom-2 h-[5px] w-[2px] -translate-x-1/2 rounded-full bg-ink/40" style={{ left: `calc(10px + (100% - 20px) * ${x.page / last})` }} />)}
        </span>
        <Folio pages={shown} book={book} part={part} className={near ? "max-sm:hidden" : undefined} />
        <Tool icon="on" label="Next page" disabled={spread ? right === null : page === last} onClick={() => scene.current?.next()} />
        <Tool icon="near" label={near ? "Zoom out" : "Zoom in"} aria-pressed={near} on={near} onClick={() => scene.current?.zoom(!near)} />
        <Tool icon="music" label={music ? "Turn music off" : "Turn music on"} aria-pressed={music} on={music} onClick={() => tune(!music)} />
        <Tool icon={full ? "shrink" : "grow"} label={full ? "Leave full screen" : "Full screen"} aria-pressed={full} onClick={() => grow(!full)} />
      </div>

      <div ref={panel} id="book-contents" role="dialog" aria-label="Contents" inert={!contents} className={cn("book-panel absolute bottom-[84px] left-1/2 z-10 max-h-[calc(100%-110px)] w-[min(440px,calc(100%-24px))] -translate-x-1/2 overflow-y-auto rounded-[28px] p-3 transition-[opacity,scale,translate] duration-300 sm:bottom-[96px]", !contents && "pointer-events-none translate-y-4 scale-[.97] opacity-0")}>
        <ul>
          {book.sections.map((s) => (
            <li key={s.page} className={s.part ? "mt-2 first:mt-0" : undefined}>
              <button
                aria-current={s === section ? "true" : undefined}
                onClick={() => {
                  setContents(false);
                  scene.current?.go(s.page);
                }}
                className={cn("flex w-full items-baseline justify-between gap-6 rounded-2xl px-4 py-2 text-left tracking-[-0.03em] transition-colors hover:bg-ink/[.07]", s.part === false || (s.part === undefined && book.sections.some((x) => x.part)) ? "text-[16px] font-medium" : "text-[19px] font-bold", s === section && "!bg-lime")}
              >
                {s.title}
                {s.part ? book.parts && <span className="shrink-0 text-[14px] font-medium opacity-60">Part {folio(book, s.page).part}</span> : s.page > 0 && <span className="text-[15px] font-medium tabular-nums opacity-60">{folio(book, s.page).text}</span>}
              </button>
            </li>
          ))}
        </ul>
        {book.credit && <p className="mx-4 mb-2 mt-3 border-t border-line pt-3 text-[14px] leading-5 text-muted">{book.credit}</p>}
      </div>

      {/* The same words as ordinary text, for screen readers and search engines. */}
      {!flat && <div className="sr-only"><Words book={book} /></div>}
    </section>
  );
}

/** The page numbers as a tiny open book: two leaves in the colours of the real ones, with the numbers printed on them. */
function Folio({ book, pages, part, className }: { book: Book; pages: number[]; part: number; className?: string }) {
  return (
    <span aria-hidden className={cn("folio absolute -top-[58px] left-1/2 flex -translate-x-1/2 items-center gap-2.5 sm:static sm:mx-1.5 sm:translate-x-0", className)}>
      {part > 0 && <span className="hidden whitespace-nowrap text-[14px] font-medium tracking-[-0.02em] text-ink/60 lg:block">Part {part}</span>}
      <span className="flex justify-center sm:w-[108px]">
        {pages.map((p) => {
          const paper = book.pages[p].paper, [r, g, b] = [1, 3, 5].map((i) => parseInt(paper.slice(i, i + 2), 16)), dark = r * 0.3 + g * 0.59 + b * 0.11 < 120, { text } = folio(book, p);
          return (
            <span key={p % 2} className={cn("leaf", p % 2 ? "leaf-left" : "leaf-right", text.length > 3 && "leaf-word")} style={{ background: paper, color: dark ? "#fff" : "#16171b" }}>
              <span key={text} className="leaf-number">{text}</span>
            </span>
          );
        })}
      </span>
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
