import { CATEGORIES } from "@/lib/schema";

export const NAV = [
  { href: "/explore", label: "Gallery" },
  { href: "/create", label: "Create" },
  { href: "/docs", label: "Docs" },
];

/** Pages the search palette can jump to. */
export const PAGES = [{ href: "/components", label: "All components" }, ...NAV, { href: "/saved", label: "Your bag" }, { href: "/profile", label: "Profile" }];

export const OPEN_COMMAND_EVENT = "shop:open-command";
export const openCommandPalette = () => window.dispatchEvent(new Event(OPEN_COMMAND_EVENT));

/** Three shop colours, dealt out so neighbouring categories never match. */
export type Tone = "lime" | "ink" | "sky";
const ORDER: Tone[] = ["lime", "sky", "ink"];
export const toneOf = (category: string): Tone => ORDER[Math.max(0, CATEGORIES.findIndex((c) => c.id === category)) % ORDER.length];
export const TONE_CLASS: Record<Tone, string> = {
  lime: "bg-lime text-ink",
  sky: "bg-sky text-ink",
  ink: "on-ink bg-ink text-fg",
};
