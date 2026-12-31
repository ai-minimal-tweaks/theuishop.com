"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { useComponents } from "@/lib/registry";
import { CATEGORIES, SOURCE_LABELS, type ComponentDefinition, type SourcePlatform } from "@/lib/schema";
import { ComponentCard } from "./ComponentCard";
import { TONE_CLASS, toneOf } from "../shell/nav";
import { Button, cn, EmptyState } from "../ui";

type Sort = "picks" | "newest" | "name";

const selectCls =
  "shop-select h-11 cursor-pointer rounded-full border border-line-strong bg-white pl-4 pr-10 text-[14px] font-semibold text-fg outline-none transition-colors hover:border-ink focus-visible:border-accent";

/** One aisle of the shop: a solid block of colour with white products standing on it. */
function Aisle({ id, title, count, children }: { id: string; title: string; count: number; children: React.ReactNode }) {
  return (
    <section className={cn("rounded-[28px] px-4 pb-8 pt-7 md:px-7 md:pb-10 md:pt-9", TONE_CLASS[toneOf(id)])}>
      <div className="mb-6 flex items-baseline justify-between gap-4 md:mb-8">
        <h2 className="display text-[30px] md:text-[44px]">{title}</h2>
        <span className="text-[30px] font-bold tracking-[-0.045em] md:text-[44px]">{count}</span>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 min-[1700px]:grid-cols-4">{children}</div>
    </section>
  );
}

export function Library() {
  const params = useSearchParams();
  const router = useRouter();
  const all = useComponents();
  const [q, setQ] = useState(params.get("q") ?? "");
  const category = params.get("category") ?? "all";
  const source = (params.get("source") ?? "all") as SourcePlatform | "all";
  const kind = params.get("kind") ?? "all";
  const [sort, setSort] = useState<Sort>((params.get("sort") as Sort) ?? "picks");

  const setParam = (key: string, value: string) => {
    const p = new URLSearchParams(params.toString());
    if (value === "all" || !value) p.delete(key);
    else p.set(key, value);
    router.replace(`/components${p.toString() ? `?${p}` : ""}`, { scroll: false });
  };

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: all.length };
    all.forEach((d) => (c[d.category] = (c[d.category] ?? 0) + 1));
    return c;
  }, [all]);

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

  const renderCards = (items: ComponentDefinition[]) => items.map((d, i) => <ComponentCard key={d.id} def={d} index={i} />);

  return (
    <div className="mx-auto flex w-full max-w-[1800px] flex-1 flex-col pb-20">
      <div className="px-4 pb-6 pt-10 md:px-8 md:pt-14">
        <h1 className="display text-[13vw] sm:text-6xl md:text-[84px]">{activeLabel}</h1>
        <p className="mt-4 max-w-xl text-[17px] leading-7 text-muted">
          {results.length} component{results.length === 1 ? "" : "s"}, all switched on. Point at one to set it off, open it to change everything about it.
        </p>
      </div>

      {/* Filters */}
      <div className="sticky top-16 z-30 border-y border-line bg-paper">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 md:px-8">
          <div className="relative w-full min-w-[200px] sm:w-auto sm:flex-1">
            <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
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
                  {c.label} ({counts[c.id] ?? 0})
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
                  <span className="tabular-nums opacity-75">{counts[c.id] ?? 0}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          {results.length === 0 ? (
            <EmptyState title="Nothing on the shelf matches that" description="Try a shorter word, or clear the filters and have a wander." action={<Button onClick={clear}>Clear filters</Button>} />
          ) : grouped ? (
            <div className="space-y-6 md:space-y-8">
              {sections.map((s) => (
                <Aisle key={s.id} id={s.id} title={s.label} count={s.items.length}>
                  {renderCards(s.items)}
                </Aisle>
              ))}
            </div>
          ) : (
            <Aisle key={category} id={category} title={q.trim() ? `Results for “${q.trim()}”` : activeLabel} count={results.length}>
              {renderCards(results)}
            </Aisle>
          )}
        </div>
      </div>
    </div>
  );
}
