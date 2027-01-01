/** What each component can be taken home as. Small enough for every card to import. */
import { SHOWCASE_NAMES } from "@/showcase/sources.generated";
import type { ComponentDefinition, ExportFormat } from "../model";

/** Components with a hand-written HTML version in templates.ts, which is typed to match this list. */
export const HTML_KEYS = ["BlurText", "SplitText", "Typewriter", "ScrambleText", "Particles", "Starfield", "SpotlightCard", "TiltedCard", "HoloCard", "MagneticButton", "ToggleSwitch", "WardrobeRail", "ZeroGravity", "KoiPond", "LiquidShowcase", "PartyNeon", "HorizonGlyphs", "GlassCarousel", "Carousel3D"] as const;
export type HtmlKey = (typeof HTML_KEYS)[number];
export const STATIC_MARKUP_COMPONENTS = new Set(["GradientText", "Aurora", "Beams", "MeshGradient", "ShimmerButton", "OrbitLoader"]);
export const FILL_STATIC = new Set(["Aurora", "Beams", "MeshGradient"]);

/** Which exporters truly work for this component (never advertise more). */
export function supportedFormats(def: ComponentDefinition): ExportFormat[] {
  const r = def.render;
  const out: ExportFormat[] = ["json"];
  if (r.kind === "declarative") out.push("react", "html", "tailwind");
  if (r.kind === "registered") {
    if (SHOWCASE_NAMES.has(r.componentKey)) out.push("react");
    if ((HTML_KEYS as readonly string[]).includes(r.componentKey) || STATIC_MARKUP_COMPONENTS.has(r.componentKey)) out.push("html");
  }
  if (r.kind === "sandbox") {
    if (r.runtime === "react") out.push("react");
    if (r.runtime === "html") out.push("html");
  }
  out.push("zip");
  return out;
}

export function availableFormats(def: ComponentDefinition): ExportFormat[] {
  const declared = new Set<ExportFormat>([...def.export.formats, "json", "zip"]);
  return supportedFormats(def).filter((f) => declared.has(f));
}

export const FORMAT_LABEL: Record<ExportFormat, string> = { json: "JSON", react: "React", html: "HTML/CSS", tailwind: "Tailwind", zip: "ZIP" };
