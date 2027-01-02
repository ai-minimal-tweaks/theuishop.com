"use client";
import Link from "next/link";
import { useState } from "react";
import { actions, toast, useHydrated, useStore } from "@/lib/store";
import { useComponents } from "@/lib/registry";
import { downloadBlob } from "@/lib/export/download";
import { getDefaults, sanitizeValues, type ComponentDefinition } from "@/lib/model";
import { ComponentCard, formatLine, LiveThumbnail, SHELF_ITEM, SHELF_ROW } from "./ComponentCard";
import { GridSkeleton } from "./Skeletons";
import { Troupe } from "../people/Troupe";
import { Button } from "../ui";

function BagRow({ def, tuned }: { def: ComponentDefinition; tuned: boolean }) {
  const [hover, setHover] = useState(false);
  return (
    <li onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} className="flex items-center gap-4 border-b border-line py-5 md:gap-6">
      <Link href={`/components/${def.id}`} aria-label={`Open ${def.name}`} className="w-28 shrink-0 overflow-hidden rounded-xl border border-line-strong sm:w-44">
        <LiveThumbnail def={def} active={hover} className="aspect-[16/11] w-full" />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/components/${def.id}`} className="block truncate text-xl font-bold tracking-[-0.04em] hover:text-accent md:text-2xl">
          {def.name}
        </Link>
        <p className="mt-1 text-[15px] text-muted">{formatLine(def)}</p>
        {tuned && <p className="mt-1 text-[15px] text-muted">Altered by you</p>}
      </div>
      <button
        onClick={() => {
          actions.toggleSaved(def.id);
          toast("Put back on the shelf");
        }}
        aria-label={`Take ${def.name} out of the bag`}
        className="h-11 shrink-0 rounded-full px-3 text-[15px] font-semibold text-muted underline-offset-4 hover:text-fg hover:underline"
      >
        Remove
      </button>
    </li>
  );
}

export function SavedPage() {
  const saved = useStore((s) => s.saved);
  const recent = useStore((s) => s.recent);
  const configs = useStore((s) => s.configs);
  const hydrated = useHydrated();
  const all = useComponents();
  const [packing, setPacking] = useState(false);
  if (!hydrated) return <GridSkeleton />;

  const items = saved.map((id) => all.find((d) => d.id === id)).filter((d) => d !== undefined);
  const recentDefs = recent.slice(0, 8).map((r) => all.find((d) => d.id === r.id)).filter((d) => d !== undefined);

  const checkout = async () => {
    setPacking(true);
    try {
      const { exportBag } = await import("@/lib/export");
      const blob = await exportBag(items.map((def) => ({ def, values: configs[def.id] ? sanitizeValues(def, configs[def.id]) : getDefaults(def) })));
      downloadBlob(blob, "the-ui-shop-bag.zip");
      toast("All packed", { tone: "success", description: "the-ui-shop-bag.zip is on its way to your downloads." });
    } catch (e) {
      toast("The bag split", { tone: "error", description: (e as Error).message });
    } finally {
      setPacking(false);
    }
  };

  return (
    <div className="flex-1">
      <section className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-10 md:px-8 md:pt-16">
        <h1 className="display text-[15vw] sm:text-7xl md:text-[92px]">Your bag</h1>
        {items.length ? (
          <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_360px] lg:gap-16">
            <ul className="border-t border-line">
              {items.map((d) => (
                <BagRow key={d.id} def={d} tuned={Boolean(configs[d.id])} />
              ))}
            </ul>
            <aside data-pick="Your order" className="h-fit rounded-[28px] bg-lime p-7 text-ink lg:sticky lg:top-24">
              <p className="display text-4xl">
                {items.length} thing{items.length === 1 ? "" : "s"}, ready to go
              </p>
              <p className="mt-4 text-[16px] leading-7">One ZIP with a folder for each component: every format it comes in, your settings, and a short README.</p>
              <button onClick={checkout} disabled={packing} className="pill pill-line mt-7 w-full px-6 py-4 text-[17px] disabled:opacity-60">
                {packing ? "Packing your bag" : "Download everything"}
              </button>
            </aside>
          </div>
        ) : (
          <div className="relative mt-[130px] rounded-[28px] bg-sky p-7 text-ink md:mt-10 md:p-12">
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
      {recentDefs.length > 0 && (
        <section id="recent" className="scroll-mt-16 bg-mist px-4 py-16 md:px-8 md:py-24">
          <div className="mx-auto max-w-[1600px]">
            <div className="mb-8 flex items-end justify-between gap-4">
              <h2 className="display text-4xl md:text-6xl">Recently picked up</h2>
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
          </div>
        </section>
      )}
    </div>
  );
}
