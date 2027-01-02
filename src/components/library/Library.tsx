"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { useComponents } from "@/lib/registry";
import { CATEGORIES, SOURCE_LABELS, type ComponentDefinition, type SourcePlatform } from "@/lib/model";
import { ComponentCard } from "./ComponentCard";
import { Troupe } from "../people/Troupe";
import { Button, cn, EmptyState } from "../ui";

type Sort = "picks" | "newest" | "name";

const selectCls =
  "shop-select h-11 cursor-pointer rounded-full border border-line-strong bg-white pl-4 pr-10 text-[14px] font-semibold text-fg outline-none transition-colors hover:border-ink focus-visible:border-accent";

/** One aisle of the shop. */
function Aisle({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title ? undefined : "Results"} className="pb-6 md:pb-10">
      {title && <h2 className="display mb-5 text-[28px] md:mb-7 md:text-[36px]">{title}</h2>}
      <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 xl:grid-cols-3 min-[1700px]:grid-cols-4">{children}</div>
    </section>
  );
}

export function Library() {
  return <Shop params={useSearchParams()} />;
}

/** The unfiltered shop. Sent as HTML, so it is readable before any script has run. */
export function LibraryStill() {
  return <Shop params={NONE} />;
}
const NONE = new URLSearchParams();

function Shop({ params }: { params: Pick<URLSearchParams, "get" | "toString"> }) {
  const router = useRouter();
  const all = useComponents();
  const [q, setQ] = useState(params.get("q") ?? "");
  const category = params.get("category") ?? "all";
  const source = (params.get("source") ?? "all") as SourcePlatform | "all";
  const kind = params.get("kind") ?? "all";
  const [sort, setSort] = useState<Sort>((params.get("sort") as Sort) ?? "picks");

  // Cards already there when the page opens stay put; ones that arrive later make an entrance.
  const [touched, setTouched] = useState(false);

  const setParam = (key: string, value: string) => {
    setTouched(true);
    const p = new URLSearchParams(params.toString());
    if (value === "all" || !value) p.delete(key);
    else p.set(key, value);
    router.replace(`/components${p.toString() ? `?${p}` : ""}`, { scroll: false });
  };

  const results = useMemo(() => {
    const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return all
      .filter((d) => category === "all" || d.category === category)
      .filter((d) => source === "all" || d.source.platform === source)
      .filter((d) => kind === "all" || d.render.kind === kind)
      .filter((d) => {
        if (!terms.length) return true;
        const hay = [d.name, d.description, d.category, d.subcategory ?? "", d.source.platform, ...d.tags].join(" ").toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .sort((a, b) =>
        sort === "picks" ? b.popularity - a.popularity : sort === "newest" ? (b.createdAt ?? "").localeCompare(a.createdAt ?? "") : a.name.localeCompare(b.name),
      );
  }, [all, q, category, source, kind, sort]);

  // With no search and every category shown, group products into aisles.
  const grouped = !q.trim() && category === "all";
  const sections = useMemo(() => {
    if (!grouped) return [];
    return CATEGORIES.map((c) => ({ ...c, items: results.filter((d) => d.category === c.id) })).filter((s) => s.items.length);
  }, [grouped, results]);

  const filtersActive = q || category !== "all" || source !== "all" || kind !== "all";
  const clear = () => {
    setQ("");
    router.replace("/components", { scroll: false });
  };
  const activeLabel = category === "all" ? "All components" : (CATEGORIES.find((c) => c.id === category)?.label ?? category);

  const renderCards = (items: ComponentDefinition[]) => items.map((d, i) => <ComponentCard key={d.id} def={d} index={i} enter={touched} eager={i < 3 && d.category === results[0]?.category} />);

  return (
    <div className="mx-auto flex w-full max-w-[1800px] flex-1 flex-col pb-20">
      <div className="relative px-4 pb-7 pt-12 text-center md:px-8 md:pb-10 md:pt-20">
        <Troupe
          className="bottom-0"
          cast={[
            { who: "ida", at: 0.08, does: ["look", "think", "point"], stroll: [0.05, 0.2], from: 1000 },
            { who: "ravi", at: 0.9, does: ["stand", "look"], stroll: [0.8, 0.95], face: -1, from: 1000 },
          ]}
        />
        <h1 className="display text-[13vw] sm:text-6xl md:text-[84px]">{activeLabel}</h1>
        <p className="mx-auto mt-4 max-w-xl text-balance text-[17px] leading-7 text-muted">
          Animated components for React, HTML and Tailwind websites. Open one to preview it, change its settings and copy the code.
        </p>
      </div>

      <p role="status" className="sr-only">
        {results.length ? `Showing ${activeLabel}${q.trim() ? ` matching ${q.trim()}` : ""}` : "No components match"}
      </p>

      {/* Filters */}
      <div className="z-30 bg-paper md:sticky md:top-16">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 md:px-8">
          <div className="relative w-full min-w-[200px] sm:w-auto sm:flex-1">
            <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
            <input
              value={q}
              onChange={(e) => {
                setTouched(true);
                setQ(e.target.value);
              }}
              placeholder="Search by name, tag or effect"
              aria-label="Search components"
              className="h-11 w-full rounded-full border border-line-strong bg-white pl-11 pr-10 text-[15px] text-fg outline-none placeholder:text-subtle hover:border-ink focus:border-accent"
            />
            {q && (
              <button aria-label="Clear search" onClick={() => setQ("")} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-subtle hover:bg-mist hover:text-fg">
                <X size={15} />
              </button>
            )}
          </div>
          <div className="-mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:w-auto sm:px-0">
            <select aria-label="Category" className={cn(selectCls, "shrink-0 lg:hidden")} value={category} onChange={(e) => setParam("category", e.target.value)}>
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <select aria-label="Component type" className={cn(selectCls, "shrink-0")} value={kind} onChange={(e) => setParam("kind", e.target.value)}>
              <option value="all">All types</option>
              <option value="registered">Code-backed</option>
              <option value="declarative">Declarative</option>
              <option value="sandbox">Sandboxed</option>
            </select>
            <select aria-label="Source platform" className={cn(selectCls, "shrink-0")} value={source} onChange={(e) => setParam("source", e.target.value)}>
              <option value="all">All sources</option>
              {Object.entries(SOURCE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select aria-label="Sort" className={cn(selectCls, "shrink-0")} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="picks">Our picks first</option>
              <option value="newest">Newest first</option>
              <option value="name">A to Z</option>
            </select>
            {filtersActive && (
              <button onClick={clear} className="h-11 shrink-0 px-3 text-sm font-semibold text-accent underline-offset-4 hover:underline">
                Clear all
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex gap-8 px-4 pt-8 md:px-8">
        {/* Aisle list */}
        <aside className="hidden w-[212px] shrink-0 lg:block">
          <nav aria-label="Categories" className="sticky top-[158px] -ml-3">
            {[{ id: "all", label: "All components" }, ...CATEGORIES].map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setParam("category", c.id)}
                  aria-current={active}
                  className={cn("flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] transition-colors", active ? "bg-ink font-bold text-paper" : "text-muted hover:bg-mist hover:text-fg")}
                >
                  <span className="truncate">{c.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          {results.length === 0 ? (
            <EmptyState title="No components match your search" description="Try a shorter word, or clear the filters." action={<Button onClick={clear}>Clear filters</Button>} />
          ) : grouped ? (
            <div className="space-y-8 md:space-y-12">
              {sections.map((s) => (
                <Aisle key={s.id} title={s.label}>
                  {renderCards(s.items)}
                </Aisle>
              ))}
            </div>
          ) : (
            <Aisle key={category} title={q.trim() ? `Results for “${q.trim()}”` : undefined}>
              {renderCards(results)}
            </Aisle>
          )}
        </div>
      </div>
    </div>
  );
}
