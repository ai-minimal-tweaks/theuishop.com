"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus } from "lucide-react";
import type { ComponentDefinition, ExportFormat, PropValues } from "@/lib/model";
import { SOURCE_LABELS, categoryLabel, getDefaults } from "@/lib/model";
import { actions, toast, useStore } from "@/lib/store";
import { availableFormats } from "@/lib/export/formats";
import { CANVAS_COMPONENTS, HEAVY_COMPONENTS } from "@/lib/registry/implementations";
import { POSTER_IDS } from "@/showcase/sources.generated";
import { ComponentRenderer, isFill } from "./ComponentRenderer";
import { takeTurn, whenCalm } from "./stage";
import { cn } from "../ui";
import { useMediaQuery } from "@/hooks/useMediaQuery";

/** A row of cards: swipeable on phones, a grid from there up. */
export const SHELF_ROW = "-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 pt-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:p-0 xl:grid-cols-4";
export const SHELF_ITEM = "w-[80vw] max-w-[330px] shrink-0 snap-center sm:w-auto sm:max-w-none";

/** Small pieces are shown closer up, and long openings are skipped, so every thumbnail reads at a glance. */
const THUMB: Record<string, { zoom?: number; values?: PropValues }> = {
  "magnetic-button": { zoom: 1.5 },
  "shimmer-button": { zoom: 2.1 },
  "toggle-switch": { zoom: 1.9 },
  "orbit-loader": { zoom: 1.9 },
  dock: { zoom: 1.6 },
  "animated-tabs": { zoom: 1.5 },
  "search-bar": { zoom: 1.6 },
  "newsletter-input": { zoom: 1.45 },
  "glass-card": { zoom: 1.35 },
  "spotlight-card": { zoom: 1.35 },
  // These draw on a canvas; a smaller stage means far fewer pixels for the same picture.
  "zero-gravity": { zoom: 1.6, values: { entrance: false } },
  "koi-pond": { zoom: 1.6 },
  "cheering-crowd": { zoom: 1.5 },
  "wardrobe-rail": { zoom: 1.35 },
  "glass-carousel": { zoom: 1.4 },
  "horizon-glyphs": { zoom: 1.6 },
  "party-neon": { zoom: 1.6 },
  "liquid-showcase": { zoom: 1.5 },
  "corner-shop": { zoom: 1.5 },
};

/**
 * Scaled-down render of a component. A still picture shows at once; the real
 * thing takes over when the page is at rest, or as soon as it is pointed at.
 * While hovered (or when `active`), it accepts pointer input and replays
 * its entrance animation so every preset shows itself off on hover.
 */
export function LiveThumbnail({
  def,
  values,
  className,
  active,
  eager,
}: {
  def: ComponentDefinition;
  values?: PropValues;
  className?: string;
  /** Controlled hover state; falls back to the thumbnail's own hover. */
  active?: boolean;
  /** Fetch the picture right away: for the first few cards on a page. */
  eager?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [woken, setWoken] = useState(false);
  const [box, setBox] = useState({ scale: 0.5, width: def.preview.width, height: def.preview.height });
  const [ownHover, setOwnHover] = useState(false);
  const [replay, setReplay] = useState(0);
  const hovered = active ?? ownHover;
  const fill = isFill(def);
  const key = def.render.kind === "registered" ? def.render.componentKey : "";
  const heavy = HEAVY_COMPONENTS.has(key);
  const canvas = CANVAS_COMPONENTS.has(key);
  const poster = !values && POSTER_IDS.has(def.id) ? `/posters/${def.id}.webp` : null;
  const touch = useMediaQuery("(hover: none)", false);
  const thumb = THUMB[def.id];
  const stageW = def.preview.width / (thumb?.zoom ?? 1);
  const stageH = def.preview.height / (thumb?.zoom ?? 1);
  const shown = useMemo(() => ({ ...getDefaults(def), ...thumb?.values, ...values }), [def, thumb, values]);

  // Replay entrance animations each time hover starts.
  const [wasHovered, setWasHovered] = useState(hovered);
  if (hovered !== wasHovered) {
    setWasHovered(hovered);
    if (hovered && !canvas) setReplay((r) => r + 1);
    if (!hovered) setWoken(false);
  }

  // A pointer that only passes by, or a page moving under it, wakes nothing.
  useEffect(() => (hovered ? whenCalm(() => setWoken(true), 80) : undefined), [hovered]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let leave: (() => void) | undefined;
    let cancel: (() => void) | undefined;
    const alone = !heavy || (touch && !poster);
    const io = new IntersectionObserver(
      ([e]) => {
        cancel?.();
        cancel = undefined;
        if (e.isIntersecting) {
          if (alone) leave ??= takeTurn({ canvas, start: () => setPlaying(true) });
        } else if (leave) {
          // Taking a scene down costs time too, so that also waits for a calm moment.
          cancel = whenCalm(() => {
            leave?.();
            leave = undefined;
            setPlaying(false);
          });
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      if (!width || !height) return;
      // Full-bleed pieces take the shape of the frame; the rest are fitted inside it.
      const scale = fill ? width / stageW : Math.min(width / stageW, height / stageH);
      setBox({ scale, width: fill ? stageW : width / scale, height: height / scale });
    });
    ro.observe(el);
    return () => {
      cancel?.();
      leave?.();
      io.disconnect();
      ro.disconnect();
    };
  }, [stageW, stageH, fill, canvas, heavy, touch, poster]);

  const live = playing || (hovered && woken);
  return (
    <div
      ref={ref}
      data-thumb={def.id}
      onMouseEnter={() => setOwnHover(true)}
      onMouseLeave={() => setOwnHover(false)}
      className={cn("relative overflow-hidden", className)}
      style={{ background: def.preview.background }}
    >
      {poster && (
        // Stays up while the scene builds, then clears out of the way.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={poster}
          alt=""
          width={720}
          height={495}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className={cn("pointer-events-none absolute inset-0 z-10 h-full w-full transition-opacity", fill ? "object-cover" : "object-contain", live ? "opacity-0 duration-500" : "opacity-100 duration-200")}
          style={{ transitionDelay: live ? (heavy ? "1400ms" : canvas ? "700ms" : "200ms") : undefined }}
        />
      )}
      {live ? (
        <div
          className={cn("absolute left-1/2 top-1/2", !hovered && "pointer-events-none")}
          style={{ width: box.width, height: box.height, transform: `translate(-50%,-50%) scale(${box.scale})` }}
          aria-hidden
          inert={!hovered}
        >
          <ComponentRenderer key={replay} def={def} values={shown} />
        </div>
      ) : (
        <div className="absolute inset-0 grid place-items-center">
          {poster ? null : heavy ? (
            <div className="on-ink flex flex-col items-center gap-2.5">
              <div className="h-16 w-16 rounded-full bg-lilac" />
              <span className="text-xs text-muted">Hover to wake it up</span>
            </div>
          ) : (
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#8a8a92]/30 border-t-[#8a8a92]" />
          )}
        </div>
      )}
    </div>
  );
}

export function SourceBadge({ platform }: { platform: ComponentDefinition["source"]["platform"] }) {
  return <span className="text-[11px] text-subtle">{SOURCE_LABELS[platform]}</span>;
}

/** Adds a component to the bag, to download with the rest. `full` spells the action out. */
export function BagButton({ id, full, className }: { id: string; full?: boolean; className?: string }) {
  const packed = useStore((s) => s.bag.includes(id));
  return (
    <button
      aria-label={packed ? "Take out of bag" : "Add to bag"}
      aria-pressed={packed}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const now = actions.toggle("bag", id);
        toast(now ? "In the bag" : "Put back on the shelf", { tone: now ? "success" : "default" });
      }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-full border font-medium text-ink transition-[transform,background-color,border-color] active:scale-90",
        full ? "h-9 px-4 text-sm" : "h-10 w-10",
        packed ? "border-lime bg-lime" : "border-line-strong bg-white hover:border-ink",
        className,
      )}
    >
      {packed ? <Check size={17} strokeWidth={2.4} /> : full ? null : <Plus size={18} strokeWidth={2.2} />}
      {full && (packed ? "In your bag" : "Add to bag")}
    </button>
  );
}

/** Saves a component for later. The heart fills and gives a little leap. */
export function HeartButton({ id, name, className }: { id: string; name: string; className?: string }) {
  const saved = useStore((s) => s.saved.includes(id));
  return (
    <button
      aria-label={saved ? `Remove ${name} from saved` : `Save ${name}`}
      aria-pressed={saved}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const now = actions.toggle("saved", id);
        toast(now ? "Saved for later" : "No longer saved", { tone: now ? "success" : "default" });
      }}
      className={cn("heart grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-ink transition-transform duration-300 active:scale-90", saved && "heart-on", className)}
    >
      <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" aria-hidden>
        <path d="M12 20.5C6.4 16.4 2.8 13 2.8 8.8A4.9 4.9 0 0 1 12 6.4a4.9 4.9 0 0 1 9.2 2.4c0 4.2-3.6 7.6-9.2 11.7Z" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

const FORMAT_SHORT: Partial<Record<ExportFormat, string>> = { react: "React", html: "HTML", tailwind: "Tailwind" };
export const formatLine = (def: ComponentDefinition) =>
  availableFormats(def)
    .flatMap((f) => FORMAT_SHORT[f] ?? [])
    .join(", ") || "JSON";

/** "Loaders for React, HTML", or just "For React, HTML" when the kind would only repeat the name. */
function kindLine(def: ComponentDefinition) {
  const kind = def.subcategory || categoryLabel(def.category);
  const stem = (s: string) => s.toLowerCase().split(/\W+/).map((w) => w.replace(/s$/, ""));
  const repeats = stem(kind).some((w) => w && stem(def.name).includes(w));
  return `${repeats ? "For" : `${kind} for`} ${formatLine(def)}`;
}

/** A product on the shelf: live picture, name, aisle and what you can take it home as. */
export function ComponentCard({ def, index = 0, enter = false, eager = false }: { def: ComponentDefinition; index?: number; /** Rise into place; for cards that appear after the page has loaded. */ enter?: boolean; eager?: boolean }) {
  const router = useRouter();
  const [hover, setHover] = useState(false);
  const href = `/components/${def.id}`;
  return (
    <article
      style={enter ? { animationDelay: `${Math.min(index, 8) * 35}ms` } : undefined}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={() => router.push(href)}
      className={cn("group h-full min-w-0 cursor-pointer text-fg", enter && "card-in")}
    >
      <div data-pick={def.name} className="relative overflow-hidden rounded-2xl border border-line">
        <LiveThumbnail def={def} active={hover} eager={eager} className="aspect-[16/11] w-full" />
        <HeartButton id={def.id} name={def.name} className="absolute right-3 top-3 z-20" />
      </div>
      <div className="flex items-center gap-3 px-0.5 pt-3">
        <div className="min-w-0 flex-1">
          <Link href={href} onClick={(e) => e.stopPropagation()} className="block truncate text-[17px] font-bold tracking-[-0.03em]">
            {def.name}
          </Link>
          <p className="mt-0.5 truncate text-[14px] text-muted">{kindLine(def)}</p>
        </div>
        <BagButton id={def.id} />
      </div>
    </article>
  );
}
