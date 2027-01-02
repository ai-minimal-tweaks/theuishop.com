"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useComponents } from "@/lib/registry";
import { useStore } from "@/lib/store";
import { CATEGORIES, categoryLabel, type ComponentDefinition } from "@/lib/model";
import { HeartButton, LiveThumbnail } from "./ComponentCard";
import { Troupe } from "../people/Troupe";

/* --------------------------------- Frames --------------------------------- */

/** A piece on the wall with its label underneath. It plays when pointed at. */
function GalleryFrame({ def, note = true }: { def: ComponentDefinition; note?: boolean }) {
  const [hover, setHover] = useState(false);
  return (
    <figure className="relative" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <Link href={`/components/${def.id}`} data-pick={def.name} className="block overflow-hidden rounded-3xl border border-line" aria-label={`Open ${def.name}`}>
        <LiveThumbnail def={def} active={hover} className="aspect-[16/11] w-full" />
      </Link>
      <HeartButton id={def.id} name={def.name} className="absolute right-4 top-4 z-20" />
      <figcaption className="px-0.5 pt-4">
        <p className="text-[20px] font-bold leading-tight tracking-[-0.04em]">{def.name}</p>
        <p className="mt-1 text-[16px] leading-6 text-muted">{note ? def.description : categoryLabel(def.category)}</p>
      </figcaption>
    </figure>
  );
}

/* -------------------------------- The wall -------------------------------- */

/** Two long rows of pictures that slide past each other as the page moves. */
function Wall({ pieces }: { pieces: ComponentDefinition[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const p = useSpring(scrollYProgress, { stiffness: 90, damping: 28 });
  const left = useTransform(p, [0, 1], ["2%", "-34%"]);
  const right = useTransform(p, [0, 1], ["-34%", "2%"]);
  const half = Math.ceil(pieces.length / 2);
  return (
    <div ref={ref} className="space-y-4 overflow-hidden md:space-y-5">
      {[pieces.slice(0, half), pieces.slice(half)].map((row, i) => (
        <motion.ul key={i} style={still ? undefined : { x: i ? right : left }} className="flex w-max gap-4 px-4 md:gap-5">
          {row.map((d) => (
            <li key={d.id}>
              <Link href={`/components/${d.id}`} aria-label={`Open ${d.name}`} data-pick={d.name} className="group relative block w-[64vw] max-w-[430px] overflow-hidden rounded-3xl border border-line sm:w-[40vw]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/posters/${d.id}.webp`} alt="" width={800} height={547} className="aspect-[16/11] w-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 translate-y-full bg-cobalt px-5 py-3 text-[17px] font-medium text-white transition-transform duration-300 group-hover:translate-y-0 group-focus-visible:translate-y-0">{d.name}</span>
              </Link>
            </li>
          ))}
        </motion.ul>
      ))}
    </div>
  );
}

/* --------------------------------- Rooms --------------------------------- */

function Room({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="settle px-4 md:px-8">
      <div className="mx-auto w-full max-w-[1280px]">
        <div className="mb-10 text-center md:mb-14">
          <h2 className="display text-[38px] sm:text-[48px] lg:text-[60px]">{title}</h2>
          {note && <p className="mx-auto mt-4 max-w-xl text-[18px] leading-7 text-muted md:text-[20px] md:leading-8">{note}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}

export function ExplorePage() {
  const all = useComponents();
  const recent = useStore((s) => s.recent);
  const find = (id: string) => all.find((d) => d.id === id);
  const wall = ["koi-pond", "party-neon", "cheering-crowd", "glass-carousel", "corner-shop", "wardrobe-rail", "horizon-glyphs", "zero-gravity", "glass-card", "liquid-showcase", "particles", "interactive-orb"].map(find).filter((d) => d !== undefined);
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
    <div className="space-y-24 pb-10 md:space-y-36">
      <div>
        <div className="px-4 pb-[130px] pt-14 text-center md:pb-[190px] md:pt-20">
          <h1 className="display text-[19vw] sm:text-[110px] lg:text-[150px]">Gallery</h1>
          <p className="mx-auto mt-4 max-w-[540px] text-balance text-[19px] leading-7 text-muted md:text-[22px] md:leading-8">Our picks, the newest components and every category, all with live previews.</p>
        </div>
        <div className="relative">
          <Troupe
            className="top-0"
            height={162}
            cast={[
              { who: "noor", at: 0.14, does: ["look", "think"], stroll: [0.05, 0.3] },
              { who: "theo", at: 0.4, does: ["point", "look"], stroll: [0.3, 0.52], from: 900 },
              { who: "mira", at: 0.64, does: "sip", with: "mug", face: -1, from: 700 },
              { who: "kit", at: 0.84, does: ["look", "wave"], stroll: [0.7, 0.96], pace: 1.6, face: -1 },
            ]}
          />
          <Wall pieces={wall} />
        </div>
      </div>

      <Room title="Our picks" note="The components we recommend looking at first.">
        <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {picks.map((d) => (
            <GalleryFrame key={d.id} def={d} />
          ))}
        </div>
      </Room>

      <Room title="Newest components" note="The latest additions to the library.">
        <div className="grid gap-x-5 gap-y-10 md:grid-cols-3">
          {newest.map((d) => (
            <GalleryFrame key={d.id} def={d} />
          ))}
        </div>
      </Room>

      {recentDefs.length > 0 && (
        <Room title="Recently viewed" note="Components you have opened in this browser.">
          <div className="grid gap-x-5 gap-y-10 md:grid-cols-3">
            {recentDefs.map((d) => (
              <GalleryFrame key={d.id} def={d} />
            ))}
          </div>
        </Room>
      )}

      <Room title="Browse by category" note="Open a category to see all of its components.">
        <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {wings.map((c) => (
            <div key={c.id}>
              <GalleryFrame def={c.hero} note={false} />
              <Link href={`/components?category=${c.id}`} className="mt-2 inline-block py-1 text-[16px] font-medium text-accent underline-offset-4 hover:underline">
                More in {c.label}
              </Link>
            </div>
          ))}
        </div>
      </Room>
    </div>
  );
}
