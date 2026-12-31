"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { useComponents } from "@/lib/registry";
import { useStore } from "@/lib/store";
import { CATEGORIES, categoryLabel, type ComponentDefinition } from "@/lib/schema";
import { LiveThumbnail } from "./ComponentCard";
import { cn } from "../ui";

/* --------------------------------- Frames --------------------------------- */

/** A framed piece with its label beside it on the wall. It plays when pointed at. */
function GalleryFrame({ def, big, index = 0, compact = false }: { def: ComponentDefinition; big?: boolean; index?: number; compact?: boolean }) {
  const [hover, setHover] = useState(false);
  return (
    <motion.figure
      initial={{ opacity: 0, y: 46, rotate: index % 2 ? 2.5 : -2.5 }}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ type: "spring", stiffness: 120, damping: 15, delay: (index % 3) * 0.07 }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <Link href={`/components/${def.id}`} className="block" aria-label={`Open ${def.name}`}>
        <div
          className={cn("border-ink bg-white transition-[transform,box-shadow] duration-300", big ? "border-[7px] md:border-[12px]" : "border-[5px] md:border-[9px]", hover ? "-translate-y-2 -rotate-1 shadow-[0_38px_44px_-26px_rgba(22,23,27,.6)]" : "shadow-[0_20px_30px_-20px_rgba(22,23,27,.5)]")}
        >
          <div className="p-[6%]">
            <LiveThumbnail def={def} active={hover} className="aspect-[16/11] w-full" />
          </div>
        </div>
      </Link>
      <figcaption className={cn("w-fit max-w-[92%] border border-line-strong bg-white", compact ? "mt-3 hidden px-3 py-2 sm:block" : "mt-5 px-4 py-3")}>
        <p className="text-[16px] font-bold leading-tight tracking-[-0.02em]">{def.name}</p>
        <p className="mt-0.5 text-[13.5px] text-muted">{categoryLabel(def.category)}</p>
        {!compact && <p className="mt-2 line-clamp-2 text-[13.5px] leading-snug text-muted">{def.description}</p>}
      </figcaption>
    </motion.figure>
  );
}

/* ---------------------------------- Doors ---------------------------------- */

function Door({ side, progress }: { side: "left" | "right"; progress: MotionValue<number> }) {
  const rotate = useTransform(progress, [0, 0.62], [0, side === "left" ? -104 : 104]);
  const shade = useTransform(progress, [0, 0.62], [0, 0.45]);
  return (
    <motion.div
      className="absolute top-0 h-full w-1/2 border-ink bg-cobalt [backface-visibility:hidden]"
      style={{ left: side === "left" ? 0 : "50%", transformOrigin: side === "left" ? "left center" : "right center", rotateY: rotate, [side === "left" ? "borderRightWidth" : "borderLeftWidth"]: 2 }}
    >
      {/* Raised panels, cut like the shop's slabs */}
      <div className="absolute inset-[7%_9%] grid grid-rows-[1fr_1.6fr] gap-[5%]">
        {[0, 1].map((i) => (
          <div key={i} className="rounded-[6px] border-2 border-ink bg-[#2b7bff] shadow-[inset_0_-10px_0_#0650d2,inset_0_-12px_0_#16171b]" />
        ))}
      </div>
      <div className="absolute bottom-[9%] h-24 w-4 rounded-full border-2 border-ink bg-lime shadow-[4px_5px_0_#16171b] md:w-5" style={{ [side === "left" ? "right" : "left"]: "2.5%" }} />
      <motion.div className="absolute inset-0 bg-ink" style={{ opacity: shade }} />
    </motion.div>
  );
}

function DoorHero({ pieces }: { pieces: ComponentDefinition[] }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 });

  const titleOpacity = useTransform(progress, [0, 0.18], [1, 0]);
  const titleY = useTransform(progress, [0, 0.18], [0, -40]);
  const roomScale = useTransform(progress, [0, 0.75], [0.82, 1]);
  const roomBrightness = useTransform(progress, [0, 0.55], [0.35, 1]);
  const roomFilter = useTransform(roomBrightness, (b) => `brightness(${b})`);
  const lintel = useTransform(progress, [0.55, 0.85], [0, 1]);

  if (reduce)
    return (
      <section className="bg-mist px-4 py-16 md:px-8">
        <h1 className="display text-center text-6xl md:text-8xl">Gallery</h1>
        <div className="mx-auto mt-12 grid max-w-6xl gap-10 md:grid-cols-3">
          {pieces.map((d, i) => (
            <GalleryFrame key={d.id} def={d} index={i} />
          ))}
        </div>
      </section>
    );

  return (
    <section ref={ref} className="relative h-[260vh]" aria-label="Explore">
      <div className="sticky top-16 h-[calc(100dvh-64px)] overflow-hidden bg-ink [perspective:1600px]">
        {/* The gallery room behind the doors */}
        <motion.div className="absolute inset-0 flex flex-col items-center justify-center bg-mist px-4 md:px-10" style={{ scale: roomScale, filter: roomFilter }}>
          <motion.p style={{ opacity: lintel }} className="display mb-6 text-3xl md:mb-10 md:text-5xl">
            Come in, look around
          </motion.p>
          <div className="grid w-[56%] max-w-6xl items-end gap-4 sm:w-full sm:grid-cols-3 sm:gap-6 md:gap-12">
            {pieces.map((d, i) => (
              <div key={d.id} className={cn(i === 1 ? "md:-mb-6" : "md:mb-6")}>
                <GalleryFrame def={d} big={i === 1} index={i} compact />
              </div>
            ))}
          </div>
          {/* Floor line */}
          <div className="absolute inset-x-0 bottom-0 h-[14%] border-t-2 border-ink bg-stone" />
        </motion.div>

        {/* Door frame and doors */}
        <div className="pointer-events-none absolute inset-0 [transform-style:preserve-3d]">
          <Door side="left" progress={progress} />
          <Door side="right" progress={progress} />
        </div>

        {/* Title painted across both doors, split down the middle */}
        <motion.div style={{ opacity: titleOpacity, y: titleY }} className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <h1 className="display text-[24vw] leading-none text-white md:text-[17vw]">Gallery</h1>
          <p className="mt-4 rounded-full bg-ink px-5 py-2.5 text-base font-semibold text-white">Scroll to push the doors</p>
        </motion.div>
      </div>
    </section>
  );
}

/* --------------------------------- Rooms --------------------------------- */

function Room({ title, note, children, tone }: { title: string; note?: string; children: React.ReactNode; tone: string }) {
  return (
    <section className={cn("px-4 py-20 md:px-10 md:py-28", tone)}>
      <div className="mx-auto w-full max-w-[1320px]">
        <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5 }} className="mb-12 md:mb-16">
          <h2 className="display text-[44px] md:text-[76px]">{title}</h2>
          {note && <p className="mt-4 max-w-xl text-[17px] leading-8 text-muted">{note}</p>}
        </motion.div>
        {children}
      </div>
    </section>
  );
}

export function ExplorePage() {
  const all = useComponents();
  const recent = useStore((s) => s.recent);
  const find = (id: string) => all.find((d) => d.id === id);
  const featured = ["koi-pond", "cheering-crowd", "holo-card"].map(find).filter((d) => d !== undefined);
  const picks = useMemo(() => [...all].sort((a, b) => b.popularity - a.popularity).slice(0, 6), [all]);
  const newest = useMemo(() => [...all].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).slice(0, 3), [all]);
  const recentDefs = recent.slice(0, 3).map((r) => find(r.id)).filter((d) => d !== undefined);
  const wings = useMemo(
    () =>
      CATEGORIES.map((c) => {
        const items = all.filter((d) => d.category === c.id).sort((a, b) => b.popularity - a.popularity);
        return { ...c, items, hero: items[0] };
      }).filter((c) => c.hero),
    [all],
  );

  return (
    <div>
      <DoorHero pieces={featured} />

      <Room title="The good wall" note="Our own favourites, hung at eye level. Point at a frame and it comes to life." tone="bg-mist">
        <div className="grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {picks.map((d, i) => (
            <GalleryFrame key={d.id} def={d} index={i} />
          ))}
        </div>
      </Room>

      <Room title="Paint still wet" note="The newest pieces in the building. Mind your sleeves." tone="bg-lime">
        <div className="grid gap-x-10 gap-y-14 md:grid-cols-3">
          {newest.map((d, i) => (
            <GalleryFrame key={d.id} def={d} index={i} />
          ))}
        </div>
      </Room>

      {recentDefs.length > 0 && (
        <Room title="You stopped at these" note="We kept your place." tone="bg-paper">
          <div className="grid gap-x-10 gap-y-14 md:grid-cols-3">
            {recentDefs.map((d, i) => (
              <GalleryFrame key={d.id} def={d} index={i} />
            ))}
          </div>
        </Room>
      )}

      <Room title="Every wing" note="One room for each kind of component. Take your time." tone="bg-sky">
        <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
          {wings.map((c, i) => (
            <div key={c.id}>
              <GalleryFrame def={c.hero} index={i} compact />
              <Link href={`/components?category=${c.id}`} className="mt-4 inline-block text-[17px] font-bold tracking-[-0.02em] underline decoration-2 underline-offset-4 hover:text-cobalt-deep">
                {c.label} ({c.items.length})
              </Link>
            </div>
          ))}
        </div>
      </Room>
    </div>
  );
}
