/**
 * The parts of the component model every page needs: types, labels and small
 * helpers. Nothing here pulls in the validator, which is large and only needed
 * where outside data comes in (see schema.ts).
 */
import type { ComponentDefinition, ComponentDefinitionInput, ExportFormat, PropControl, PropValue, PropValues, SourcePlatform, SpacingValue, TypographyValue } from "./schema";

export type { CategoryId, ComponentDefinition, ComponentDefinitionInput, ControlType, DeclarativeNode, ExportFormat, PropControl, PropValue, PropValues, Render, SourcePlatform, SpacingValue, TypographyValue } from "./schema";

export const SCHEMA_VERSION = "1.0" as const;

export const CATEGORIES = [
  { id: "text", label: "Text & Typography" },
  { id: "backgrounds", label: "Backgrounds & Effects" },
  { id: "cards", label: "Cards & Containers" },
  { id: "navigation", label: "Navigation" },
  { id: "buttons", label: "Buttons & Interactions" },
  { id: "layouts", label: "Layouts" },
  { id: "forms", label: "Forms & Inputs" },
  { id: "3d", label: "3D & Advanced" },
] as const;

export const SOURCE_LABELS: Record<SourcePlatform, string> = {
  theuishop: "The UI Shop",
  "claude-code": "Claude Code",
  "figma-make": "Figma Make",
  react: "React",
  html: "HTML/CSS",
  json: "JSON",
  custom: "Custom",
};

/**
 * Fills in the defaults of a definition that ships with the site. It does not
 * validate: registry/validate.ts runs the full schema over the same data when
 * the site is built, so visitors never pay for it.
 */
export function defineComponent(input: ComponentDefinitionInput): ComponentDefinition {
  const r = input.render;
  return {
    ...input,
    version: input.version ?? "1.0.0",
    description: input.description ?? "",
    tags: input.tags ?? [],
    source: { ...input.source, platform: ((input.source.platform as string) === "figmassets" ? "theuishop" : input.source.platform) as SourcePlatform },
    preview: { width: input.preview?.width ?? 640, height: input.preview?.height ?? 400, background: input.preview?.background ?? "#0b0b0f", padding: input.preview?.padding ?? 24 },
    dependencies: (input.dependencies ?? []).map((d) => ({ ...d, version: d.version ?? "latest" })),
    export: { formats: input.export?.formats ?? (["json"] satisfies ExportFormat[]) },
    render: r.kind === "sandbox" ? { ...r, html: r.html ?? "", css: r.css ?? "", js: r.js ?? "", tailwind: r.tailwind ?? false } : r,
    popularity: input.popularity ?? 0,
  } as ComponentDefinition;
}

export function getDefaults(def: Pick<ComponentDefinition, "props">): PropValues {
  const out: PropValues = {};
  for (const [key, ctrl] of Object.entries(def.props)) out[key] = structuredClone(ctrl.default) as PropValue;
  return out;
}

/** Values stored in the definition (`value` fields) fall back to defaults. */
export function getStoredValues(def: Pick<ComponentDefinition, "props">): PropValues {
  const out: PropValues = {};
  for (const [key, ctrl] of Object.entries(def.props))
    out[key] = structuredClone((ctrl.value ?? ctrl.default) as PropValue) as PropValue;
  return out;
}

/** Clamp & coerce arbitrary values against the control definitions. */
export function sanitizeValues(def: Pick<ComponentDefinition, "props">, values: Record<string, unknown>): PropValues {
  const out = getDefaults(def);
  for (const [key, ctrl] of Object.entries(def.props)) {
    const v = values?.[key];
    if (v === undefined) continue;
    switch (ctrl.type) {
      case "slider":
      case "number": {
        const n = typeof v === "number" ? v : Number(v);
        if (Number.isFinite(n)) {
          const min = ctrl.min ?? -Infinity;
          const max = ctrl.max ?? Infinity;
          out[key] = Math.min(max, Math.max(min, n));
        }
        break;
      }
      case "toggle":
        out[key] = Boolean(v);
        break;
      case "select":
      case "segmented":
        if (typeof v === "string" && ctrl.options.some((o) => o.value === v)) out[key] = v;
        break;
      case "color":
      case "text":
      case "textarea":
        if (typeof v === "string") out[key] = v.slice(0, ctrl.type === "textarea" ? 4000 : 400);
        break;
      case "spacing": {
        const s = v as Partial<SpacingValue> | null;
        if (s && typeof s === "object" && [s.top, s.right, s.bottom, s.left].every(Number.isFinite)) out[key] = { top: s.top!, right: s.right!, bottom: s.bottom!, left: s.left! };
        break;
      }
      case "typography": {
        const s = v as Partial<TypographyValue> | null;
        if (s && typeof s === "object" && typeof s.family === "string" && [s.size, s.weight, s.tracking, s.lineHeight].every(Number.isFinite)) out[key] = { family: s.family, size: s.size!, weight: s.weight!, tracking: s.tracking!, lineHeight: s.lineHeight! };
        break;
      }
    }
  }
  return out;
}

/** Produce a definition whose `value` fields carry the given configuration. */
export function withValues(def: ComponentDefinition, values: PropValues): ComponentDefinition {
  const props: ComponentDefinition["props"] = {};
  for (const [key, ctrl] of Object.entries(def.props)) {
    props[key] = { ...ctrl, value: values[key] ?? ctrl.default } as PropControl;
  }
  return { ...def, props };
}

export function categoryLabel(id: string) {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}
