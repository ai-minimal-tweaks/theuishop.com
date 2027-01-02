"use client";
/**
 * Search. The button in the navigation is the same object as the window: it
 * lifts off, grows to the middle of the page, and shrinks back when closed.
 * Its height follows the results, so nothing ever jumps.
 */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Search, X } from "lucide-react";
import { useComponents } from "@/lib/registry";
import { categoryLabel } from "@/lib/model";
import { POSTER_IDS } from "@/showcase/sources.generated";
import { PAGES, OPEN_COMMAND_EVENT as EVENT } from "./nav";
import { cn } from "../ui";
import { useFocusTrap } from "@/hooks/useFocusTrap";

type Box = { left: number; top: number; width: number; height: number };
const GROW = { type: "spring", stiffness: 300, damping: 31, mass: 0.9 } as const;
const HEAD = 68;

/** Where the button is right now, so the window can start and end there. */
function origin(): Box {
  const b = [...document.querySelectorAll<HTMLElement>("[data-search-trigger]")].map((n) => n.getBoundingClientRect()).find((r) => r.width > 0 && r.bottom > 0);
  return b ? { left: b.left, top: b.top, width: b.width, height: b.height } : { left: window.innerWidth / 2 - 105, top: 12, width: 210, height: 40 };
}
function target(): Box {
  const phone = window.innerWidth < 640, width = phone ? window.innerWidth - 16 : Math.min(680, window.innerWidth - 48);
  return { left: (window.innerWidth - width) / 2, top: phone ? 8 : Math.max(24, window.innerHeight * 0.13), width, height: HEAD };
}

export function CommandPalette() {
  const [boxes, setBoxes] = useState<{ from: Box; to: Box } | null>(null);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [tall, setTall] = useState(320);
  const router = useRouter();
  const all = useComponents();
  const still = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const open = boxes !== null;
  useFocusTrap(panel, open);

  useEffect(() => {
    const show = () => {
      opener.current = document.activeElement as HTMLElement | null;
      setQ("");
      setActive(0);
      setBoxes({ from: origin(), to: target() });
    };
    const onKey = (e: KeyboardEvent) => {
      const typing = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setBoxes((b) => (b ? null : { from: origin(), to: target() }));
      } else if (e.key === "Escape") setBoxes(null);
      else if (e.key === "/" && !typing) {
        e.preventDefault();
        show();
      }
    };
    const onSize = () => setBoxes((b) => b && { from: origin(), to: target() });
    window.addEventListener("keydown", onKey);
    window.addEventListener(EVENT, show);
    window.addEventListener("resize", onSize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(EVENT, show);
      window.removeEventListener("resize", onSize);
    };
  }, []);

  // The button hides while its other self is out, and the page holds still.
  useEffect(() => {
    if (!open) return;
    document.documentElement.classList.add("search-open");
    const ro = new ResizeObserver(([e]) => setTall(e.contentRect.height));
    if (list.current) ro.observe(list.current);
    return () => ro.disconnect();
  }, [open]);

  const results = useMemo(() => {
    const s = q.toLowerCase().trim();
    const comps = (s ? all.filter((c) => [c.name, c.description, c.category, c.subcategory ?? "", ...c.tags].join(" ").toLowerCase().includes(s)) : [...all].sort((a, b) => b.popularity - a.popularity))
      .sort((a, b) => (s ? Number(b.name.toLowerCase().includes(s)) - Number(a.name.toLowerCase().includes(s)) : 0))
      .slice(0, s ? 6 : 4)
      .map((c) => ({ id: c.id, label: c.name, sub: categoryLabel(c.category), href: `/components/${c.id}`, poster: POSTER_IDS.has(c.id) ? `/posters/${c.id}.webp` : null, background: c.preview.background }));
    const pages = PAGES.filter((n) => s && n.label.toLowerCase().includes(s)).map((n) => ({ id: n.href, label: n.label, sub: "Page", href: n.href, poster: null, background: "var(--mist)" }));
    return [...comps, ...pages];
  }, [q, all]);

  const close = () => setBoxes(null);
  const go = (href: string) => {
    close();
    router.push(href);
  };
  const room = boxes ? (typeof window === "undefined" ? 600 : window.innerHeight - boxes.to.top - 16) : 600;
  const height = Math.min(HEAD + tall, room);

  return (
    <AnimatePresence
      onExitComplete={() => {
        document.documentElement.classList.remove("search-open");
        opener.current?.focus?.({ preventScroll: true });
      }}
    >
      {boxes && (
        <div className="fixed inset-0 z-[90]">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="absolute inset-0 bg-white/75 backdrop-blur-md" onMouseDown={close} />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label="Search"
            initial={still ? { ...boxes.to, height, opacity: 0, borderRadius: 28 } : { ...boxes.from, opacity: 1, borderRadius: boxes.from.height / 2 }}
            animate={{ ...boxes.to, height, opacity: 1, borderRadius: 28 }}
            exit={still ? { opacity: 0 } : { ...boxes.from, borderRadius: boxes.from.height / 2, transition: { type: "spring", stiffness: 380, damping: 38 } }}
            transition={still ? { duration: 0.1 } : GROW}
            className="absolute overflow-hidden border border-line-strong bg-white"
          >
            <motion.div className="flex items-center gap-3 pr-3" initial={{ height: boxes.from.height, paddingLeft: boxes.from.width > 60 ? 16 : 12 }} animate={{ height: HEAD, paddingLeft: 22 }} exit={{ height: boxes.from.height, paddingLeft: boxes.from.width > 60 ? 16 : 12 }} transition={GROW}>
              <Search size={20} className="shrink-0" />
              <input
                autoFocus
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActive((a) => Math.min(a + 1, results.length - 1));
                  }
                  if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActive((a) => Math.max(a - 1, 0));
                  }
                  if (e.key === "Enter" && results[active]) go(results[active].href);
                }}
                placeholder="Search the shop"
                aria-label="Search components and pages"
                role="combobox"
                aria-expanded
                aria-controls="search-results"
                aria-activedescendant={results[active] ? `search-${active}` : undefined}
                className="h-full min-w-0 flex-1 bg-transparent text-[20px] font-medium tracking-[-0.03em] !outline-none placeholder:text-subtle"
              />
              <motion.button initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.4, transition: { duration: 0.1 } }} transition={{ delay: 0.12 }} onClick={close} aria-label="Close search" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-mist hover:text-fg">
                <X size={20} />
              </motion.button>
            </motion.div>

            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ delay: 0.1, duration: 0.25 }} className="overflow-y-auto overscroll-contain" style={{ width: boxes.to.width - 2, maxHeight: room - HEAD }}>
              <div ref={list} className="px-3 pb-3">
                {!q.trim() && <p className="px-3 pb-1.5 pt-1 text-[15px] text-muted">A few to start with</p>}
                {results.length === 0 && <p className="px-3 py-9 text-[17px] text-muted">Nothing on the shelves for “{q}”. Try a simpler word.</p>}
                <ul id="search-results" role="listbox">
                  {results.map((r, i) => (
                    <motion.li key={r.id} id={`search-${i}`} role="option" aria-selected={i === active} layout={still ? false : "position"} initial={still ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 + i * 0.035, type: "spring", stiffness: 380, damping: 32, layout: { delay: 0, type: "spring", stiffness: 420, damping: 36 } }}>
                      <button tabIndex={-1} onPointerMove={() => i !== active && setActive(i)} onClick={() => go(r.href)} className="relative flex w-full items-center gap-4 rounded-2xl p-2.5 text-left">
                        {i === active && <motion.span layoutId="search-row" className="absolute inset-0 rounded-2xl bg-mist" transition={{ type: "spring", stiffness: 520, damping: 42 }} />}
                        <span className="relative h-[46px] w-[66px] shrink-0 overflow-hidden rounded-lg border border-line" style={{ background: r.background }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {r.poster && <img src={r.poster} alt="" className={cn("h-full w-full object-cover transition-transform duration-500", i === active && "scale-110")} />}
                        </span>
                        <span className="relative min-w-0 flex-1">
                          <span className="block truncate text-[17px] font-bold tracking-[-0.03em]">{r.label}</span>
                          <span className="block truncate text-[14px] text-muted">{r.sub}</span>
                        </span>
                      </button>
                    </motion.li>
                  ))}
                </ul>
                {!q.trim() && (
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-3 pb-1 pt-3">
                    {PAGES.map((p) => (
                      <button key={p.href} onClick={() => go(p.href)} className="py-1.5 text-[15px] font-medium text-muted transition-colors hover:text-accent">
                        {p.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
