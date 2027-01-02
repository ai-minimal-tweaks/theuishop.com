"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { actions, peek, toast, useHydrated, useStore } from "@/lib/store";
import { useComponents } from "@/lib/registry";
import { downloadBlob } from "@/lib/export/download";
import { getDefaults, sanitizeValues, type ComponentDefinition } from "@/lib/model";
import { ComponentCard, formatLine, LiveThumbnail, SHELF_ITEM, SHELF_ROW } from "./ComponentCard";
import { GridSkeleton } from "./Skeletons";
import { Troupe } from "../people/Troupe";
import { Button } from "../ui";

const slide = { type: "spring", stiffness: 380, damping: 36 } as const;

function BagRow({ def, tuned }: { def: ComponentDefinition; tuned: boolean }) {
  const [hover, setHover] = useState(false);
  const quiet = "min-h-11 rounded-full px-3 text-[15px] font-medium text-muted transition-colors hover:text-fg";
  return (
    <motion.li layout initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -40 }} transition={slide} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} className="flex items-center gap-4 border-b border-line py-5 md:gap-6">
      <Link href={`/components/${def.id}`} aria-label={`Open ${def.name}`} className="w-28 shrink-0 overflow-hidden rounded-2xl border border-line sm:w-44">
        <LiveThumbnail def={def} active={hover} className="aspect-[16/11] w-full" />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/components/${def.id}`} className="block truncate text-xl font-bold tracking-[-0.04em] hover:text-accent md:text-2xl">
          {def.name}
        </Link>
        <p className="mt-1 text-[15px] text-muted">{formatLine(def)}{tuned && ", altered by you"}</p>
        <div className="-ml-3 mt-1 flex flex-wrap">
          <button
            className={quiet}
            onClick={() => {
              actions.toggle("bag", def.id);
              if (!peek().saved.includes(def.id)) actions.toggle("saved", def.id);
              toast("Saved for later");
            }}
          >
            Save for later
          </button>
          <button
            className={quiet}
            aria-label={`Take ${def.name} out of the bag`}
            onClick={() => {
              actions.toggle("bag", def.id);
              toast("Put back on the shelf");
            }}
          >
            Remove
          </button>
        </div>
      </div>
    </motion.li>
  );
}

export function BagPage() {
  const bag = useStore((s) => s.bag);
  const saved = useStore((s) => s.saved);
  const recent = useStore((s) => s.recent);
  const configs = useStore((s) => s.configs);
  const hydrated = useHydrated();
  const all = useComponents();
  const [packing, setPacking] = useState(false);

  // The sections only exist once the lists have been read, which is after the browser has looked for the anchor.
  useEffect(() => {
    if (hydrated && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [hydrated]);
  if (!hydrated) return <GridSkeleton />;

  const find = (ids: string[]) => ids.map((id) => all.find((d) => d.id === id)).filter((d) => d !== undefined);
  const packed = find(bag), kept = find(saved), recentDefs = find(recent.slice(0, 8).map((r) => r.id));
  const waiting = kept.filter((d) => !bag.includes(d.id));

  const checkout = async () => {
    setPacking(true);
    try {
      const { exportBag } = await import("@/lib/export");
      const blob = await exportBag(packed.map((def) => ({ def, values: configs[def.id] ? sanitizeValues(def, configs[def.id]) : getDefaults(def) })));
      downloadBlob(blob, "the-ui-shop-bag.zip");
      toast("All packed", { tone: "success", description: "the-ui-shop-bag.zip is on its way to your downloads." });
    } catch (e) {
      toast("The bag split", { tone: "error", description: (e as Error).message });
    } finally {
      setPacking(false);
    }
  };
  const title = "display text-[34px] sm:text-[44px]";

  return (
    <div className="flex-1">
      <section className="mx-auto w-full max-w-[1280px] px-4 pb-16 pt-10 md:px-8 md:pt-16">
        <h1 className="display text-[15vw] sm:text-7xl md:text-[92px]">Your bag</h1>
        {packed.length ? (
          <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px] lg:gap-16">
            <div>
              <h2 className="text-[20px] font-bold tracking-[-0.04em]">Ready to download</h2>
              <ul className="mt-3 border-t border-line">
                <AnimatePresence initial={false}>
                  {packed.map((d) => (
                    <BagRow key={d.id} def={d} tuned={Boolean(configs[d.id])} />
                  ))}
                </AnimatePresence>
              </ul>
            </div>
            <aside data-pick="Your order" className="relative mt-[100px] h-fit rounded-3xl bg-lime p-7 text-ink lg:sticky lg:top-[140px] lg:mt-0">
              <Troupe className="top-0" height={116} cast={[{ who: "noor", at: 0.78, does: ["stand", "wave", "look"], stroll: [0.55, 0.88], face: -1 }]} />
              <p className="display text-4xl">
                {packed.length} thing{packed.length === 1 ? "" : "s"}, ready to go
              </p>
              <p className="mt-4 text-[17px] leading-7">One ZIP with a folder for each component: every format it comes in, your settings, and a short README.</p>
              <button onClick={checkout} disabled={packing} className="pill pill-ink mt-7 w-full px-6 py-4 text-[17px] disabled:opacity-60">
                {packing ? "Packing your bag" : "Download everything"}
              </button>
            </aside>
          </div>
        ) : (
          <div className="relative mt-[130px] rounded-3xl bg-sky p-7 text-ink md:mt-10 md:p-12">
            <Troupe
              className="top-0"
              cast={[
                { who: "noor", at: 0.8, does: ["look", "think", "stand"], stroll: [0.6, 0.92], face: -1 },
                { who: "kit", at: 0.5, does: ["stand", "wave"], stroll: [0.45, 0.7], from: 900 },
              ]}
            />
            <p className="display max-w-xl text-4xl md:text-6xl">It’s feeling a little light</p>
            <p className="mt-5 max-w-md text-[17px] leading-8">Press the plus on any component and it lands in here. When you are done, download the lot in one go.</p>
            <Link href="/components" className="pill mt-8 px-7 py-3.5 text-[17px]">
              Go and fill it
            </Link>
          </div>
        )}
      </section>

      <section id="saved" className="mx-auto w-full max-w-[1280px] scroll-mt-20 px-4 pb-20 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-line pt-10">
          <h2 className={title}>Saved for later</h2>
          {waiting.length > 1 && (
            <button
              className="pill pill-line px-5 text-[16px]"
              onClick={() => {
                waiting.forEach((d) => actions.toggle("bag", d.id));
                toast("All in the bag", { tone: "success" });
              }}
            >
              Add them all to the bag
            </button>
          )}
        </div>
        {kept.length ? (
          <div className="mt-8 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence initial={false} mode="popLayout">
              {kept.map((d, i) => (
                <motion.div key={d.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.86 }} transition={slide}>
                  <ComponentCard def={d} index={i} />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <p className="mt-4 max-w-md text-[18px] leading-7 text-muted">Nothing yet. Press the heart on any component to keep it here until you make up your mind.</p>
        )}
      </section>

      {recentDefs.length > 0 && (
        <section id="recent" className="mx-auto w-full max-w-[1280px] scroll-mt-20 px-4 pb-10 md:px-8">
          <div className="mb-8 flex items-end justify-between gap-4 border-t border-line pt-10">
            <h2 className={title}>Recently viewed</h2>
            <Button variant="ghost" onClick={actions.clearRecent}>
              Clear
            </Button>
          </div>
          <div className={SHELF_ROW}>
            {recentDefs.map((d, i) => (
              <div key={d.id} className={SHELF_ITEM}>
                <ComponentCard def={d} index={i} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
