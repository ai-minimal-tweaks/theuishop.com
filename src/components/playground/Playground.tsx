"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import type { ComponentDefinition, PropValue, PropValues } from "@/lib/model";
import { categoryLabel, getDefaults, getStoredValues, sanitizeValues, SOURCE_LABELS } from "@/lib/model";
import { actions, toast, useHydrated, useStore } from "@/lib/store";
import { availableFormats, FORMAT_LABEL } from "@/lib/export/formats";
import { isBuiltin, useComponents } from "@/lib/registry";
import { ControlsPanel } from "./ControlsPanel";
import { PreviewStage } from "./PreviewStage";
import { ExportPanel } from "./ExportPanel";
import { BagButton, ComponentCard, HeartButton, SHELF_ITEM, SHELF_ROW, SourceBadge } from "../library/ComponentCard";
import { Button, cn, Segmented } from "../ui";
import { useMediaQuery } from "@/hooks/useMediaQuery";

export function Playground({ def }: { def: ComponentDefinition }) {
  const hydrated = useHydrated();
  const stored = useStore((s) => s.configs[def.id]);
  const [values, setValues] = useState<PropValues>(() => getStoredValues(def));
  const [leftTab, setLeftTab] = useState<"controls" | "info">("controls");
  const [mobileTab, setMobileTab] = useState<"controls" | "export" | "info">("controls");
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const loadedFor = useRef<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const router = useRouter();
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  // Restore the last configuration for this component once local state is available.
  useEffect(() => {
    if (!hydrated || loadedFor.current === def.id) return;
    loadedFor.current = def.id;
    setValues(stored ? sanitizeValues(def, stored) : getStoredValues(def));
    actions.visit(def.id);
  }, [hydrated, def, stored]);

  const update = useCallback(
    (key: string, v: PropValue) => {
      setValues((prev) => {
        const next = { ...prev, [key]: v };
        clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => actions.saveConfig(def.id, next), 300);
        return next;
      });
    },
    [def.id],
  );

  const reset = useCallback(() => {
    setValues(getDefaults(def));
    actions.clearConfig(def.id);
    toast("Reset to defaults");
  }, [def]);

  const onSandboxError = useCallback((m: string) => setSandboxError(m), []);

  const info = <InfoPanel def={def} onDeleted={() => router.push("/components")} />;
  const controls = <ControlsPanel def={def} values={values} onChange={update} onReset={reset} />;

  return (
    <>
    <div className="flex min-h-[calc(100dvh-64px)] flex-col lg:h-[calc(100dvh-64px)] lg:min-h-[620px]">
      <title>{`${def.name} playground · The UI Shop`}</title>
      {/* Header */}
      <div className="flex items-center gap-4 border-b border-line px-4 py-3 md:px-6">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] text-muted">
            <Link href="/components" className="hover:text-fg hover:underline">Components</Link>
            <span aria-hidden> / </span>
            <Link href={`/components?category=${def.category}`} className="hover:text-fg hover:underline">{categoryLabel(def.category)}</Link>
          </p>
          <h1 className="mt-0.5 truncate text-2xl font-bold leading-tight tracking-[-0.04em] md:text-[28px]">{def.name}</h1>
        </div>
        <Link href={`/components/${def.id}/docs`} className="hidden h-10 items-center rounded-full px-4 text-sm font-bold text-muted hover:bg-mist hover:text-fg sm:inline-flex">
          Read the docs
        </Link>
        <HeartButton id={def.id} name={def.name} className="border border-line-strong" />
        <BagButton id={def.id} full className="h-10" />
      </div>

      {sandboxError && (
        <div className="flex items-start gap-2 border-b border-warning/20 bg-warning/[.06] px-5 py-2 text-xs text-warning">
          <AlertTriangle size={14} className="mt-px shrink-0" />
          <span className="min-w-0 flex-1 font-mono">Sandbox: {sandboxError}</span>
          <button onClick={() => setSandboxError(null)} className="text-warning/70 hover:text-warning">
            Dismiss
          </button>
        </div>
      )}

      {/* Desktop: three panels */}
      {isDesktop ? (
      <div className="grid min-h-0 flex-1 lg:grid lg:grid-cols-[300px_minmax(0,1fr)_380px] 2xl:grid-cols-[320px_minmax(0,1fr)_420px]">
        <aside aria-label="Controls" className="flex min-h-0 flex-col border-r border-line bg-panel">
          <div className="border-b border-line p-2">
            <Segmented
              className="flex w-full"
              size="sm"
              value={leftTab}
              onChange={setLeftTab}
              options={[
                { value: "controls", label: "Controls" },
                { value: "info", label: "About" },
              ]}
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">{leftTab === "controls" ? controls : info}</div>
        </aside>
        <div className="min-h-0 min-w-0">
          <PreviewStage def={def} values={values} onSandboxError={onSandboxError} />
        </div>
        <aside aria-label="Code" className="flex min-h-0 flex-col border-l border-line bg-panel">
          <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
            <h2 className="text-[15px] font-bold">Get the code</h2>
          </div>
          <div className="min-h-0 flex-1">
            <ExportPanel def={def} values={values} />
          </div>
        </aside>
      </div>

      ) : (
      /* Mobile / tablet: stacked */
      <div className="flex flex-1 flex-col">
        <div className="h-[56vh] min-h-[380px] border-b border-line">
          <PreviewStage def={def} values={values} onSandboxError={onSandboxError} />
        </div>
        <div className="sticky top-16 z-10 border-b border-line bg-bg/90 p-2 backdrop-blur">
          <Segmented
            className="flex w-full"
            value={mobileTab}
            onChange={setMobileTab}
            options={[
              { value: "controls", label: "Controls" },
              { value: "export", label: "Code" },
              { value: "info", label: "About" },
            ]}
          />
        </div>
        <div className={cn("bg-panel", mobileTab === "export" && "h-[80vh]")}>{mobileTab === "controls" ? controls : mobileTab === "export" ? <ExportPanel def={def} values={values} /> : info}</div>
      </div>
      )}
    </div>
    <Related def={def} />
    </>
  );
}

/** Same aisle first, then our picks from the rest of the shop. */
function Related({ def }: { def: ComponentDefinition }) {
  const all = useComponents();
  const items = all
    .filter((d) => d.id !== def.id)
    .sort((a, b) => Number(b.category === def.category) - Number(a.category === def.category) || b.popularity - a.popularity)
    .slice(0, 4);
  return (
    <section className="border-t border-line bg-mist px-4 py-14 md:px-8 md:py-20">
      <div className="mx-auto max-w-[1600px]">
        <h2 className="display mb-8 text-4xl md:text-5xl">Related components</h2>
        <div className={SHELF_ROW}>
          {items.map((d, i) => (
            <div key={d.id} className={SHELF_ITEM}>
              <ComponentCard def={d} index={i} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function InfoPanel({ def, onDeleted }: { def: ComponentDefinition; onDeleted: () => void }) {
  const builtin = isBuiltin(def.id);
  return (
    <div className="space-y-5 p-4 text-sm">
      <p className="leading-6 text-muted">{def.description || "No description provided."}</p>
      <dl className="grid grid-cols-[96px_1fr] gap-y-2.5 text-xs">
        <dt className="text-subtle">Source</dt>
        <dd><SourceBadge platform={def.source.platform} /></dd>
        <dt className="text-subtle">Type</dt>
        <dd className="text-muted capitalize">{def.render.kind === "registered" ? "Code-backed (trusted)" : def.render.kind === "declarative" ? "Declarative JSON" : `Sandboxed ${def.render.runtime}`}</dd>
        <dt className="text-subtle">Platform</dt>
        <dd className="text-muted">{SOURCE_LABELS[def.source.platform]}</dd>
        {def.source.author && (
          <>
            <dt className="text-subtle">Maker</dt>
            <dd className="text-muted">{def.source.author}</dd>
          </>
        )}
        <dt className="text-subtle">Exports</dt>
        <dd className="text-muted">{availableFormats(def).map((f) => FORMAT_LABEL[f]).join(", ")}</dd>
        <dt className="text-subtle">Version</dt>
        <dd className="text-muted">{def.version}</dd>
        <dt className="text-subtle">Dependencies</dt>
        <dd className="space-y-0.5 font-mono text-[11px] text-muted">
          {def.dependencies.length ? def.dependencies.map((d) => <div key={d.name}>{d.name}@{d.version}</div>) : "none"}
        </dd>
      </dl>
      {def.tags.length > 0 && (
        <p className="text-xs leading-5 text-subtle">
          Tagged{" "}
          {def.tags.map((t, i) => (
            <span key={t}>
              {i > 0 && ", "}
              <Link href={`/components?q=${encodeURIComponent(t)}`} className="text-muted underline-offset-2 hover:text-fg hover:underline">
                {t}
              </Link>
            </span>
          ))}
        </p>
      )}
      <Link href={`/components/${def.id}/docs`} className="flex items-center gap-2 text-xs text-accent hover:underline">
        Read the full documentation
      </Link>
      {!builtin && (
        <Button
          size="sm"
          variant="danger"
          className="w-full"
          onClick={() => {
            if (!confirm(`Delete “${def.name}” from your library? This cannot be undone.`)) return;
            actions.deleteUserComponent(def.id);
            toast("Component deleted");
            onDeleted();
          }}
        >
          <Trash2 size={13} /> Delete from library
        </Button>
      )}
    </div>
  );
}
