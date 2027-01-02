import type { Prop, Who } from "@/components/people/cast";
import type { Act } from "@/components/people/rig";

/*
 * A book is a list of pages. Page 0 is the front cover; after that, odd pages
 * are on the left and even pages on the right. There must be an even number.
 * Pages that are laid out here are measured on a sheet 900 wide and 1200 tall.
 * Pages that are pictures can have any shape, as long as all of them share it.
 */
export type Block =
  | { title: string }
  | { lead: string }
  | { p: string }
  | { head: string }
  | { small: string }
  | { list: string[]; numbered?: boolean }
  /** Something to type into an AI tool. */
  | { prompt: string; label?: string }
  | { rows: [left: string, right: string][] }
  | { gap: number }
  /** Everything after this sits at the foot of the page. */
  | { foot: true };

export type Art =
  | { kind: "person"; who: Who; does: Act; with?: Prop; x: number; y: number; h: number; flip?: boolean }
  | { kind: "poster"; id: string; x: number; y: number; w: number; h: number; r?: number; turn?: number }
  | { kind: "block"; colour: string; x: number; y: number; w: number; h: number; r?: number; turn?: number }
  | { kind: "ring"; colour: string; x: number; y: number; r: number; line: number }
  | { kind: "mark"; what: "cursor" | "star" | "heart" | "tag"; colour: string; x: number; y: number; size: number; turn?: number }
  | { kind: "line"; points: [number, number][]; line: number; colour?: string }
  | { kind: "word"; text: string; x: number; y: number; size: number; turn?: number; colour?: string };

/*
 * How a picture moves. Places are fractions of the page from its top left corner.
 * Sizes and distances are fractions of its width.
 */
/** A movement that runs through an area of the picture. */
export type Current = {
  /** sway: rooted at the foot of the area. hang: held at its top. fold: a mirrored pattern, left to right; mirror: on both axes. */
  kind: "sway" | "hang" | "drift" | "water" | "rings" | "mirror" | "fold" | "twirl" | "boil" | "glint" | "blink";
  by: number;
  /** Left, top, right, bottom. The whole page unless given. */
  area?: [number, number, number, number];
  at?: [x: number, y: number];
  scale?: number;
  speed?: number;
};
/** A patch of the picture that moves as one thing. */
export type Pin = {
  at: [x: number, y: number];
  /** Half its width and height. Movement fades out between here and `soft` times as far. */
  r: [number, number];
  soft?: number;
  /** Degrees clockwise that the patch itself leans. */
  tilt?: number;
  turn?: number;
  hinge?: [x: number, y: number];
  move?: [x: number, y: number];
  swell?: [x: number, y: number];
  /** Seconds for one round, and how far into it to begin (0 to 1). */
  every: number;
  late?: number;
  way?: "swing" | "hop" | "tick" | "flap";
};
export type Live = { currents?: Current[]; pins?: Pin[] };

export type Page = {
  paper: string;
  ink?: string;
  blocks?: Block[];
  art?: Art[];
  /** A finished picture of the page, used instead of everything above. */
  image?: string;
  /** Movement for a page that is only a picture. */
  live?: Live;
  /** Do not print a page number. */
  plain?: boolean;
};

export type Book = {
  slug: string;
  title: string;
  description: string;
  /** Where each part begins. */
  sections: { page: number; title: string; /** A new part of the book, rather than a chapter in one. */ part?: boolean; /** Give it a large preview in the contents, made of these pages: its picture, then two more. */ peek?: [number, number, number] }[];
  /** Who made it, if it was not us. */
  credit?: string;
  /** Width over height of a page. 0.75 unless given. */
  ratio?: number;
  /** One picture with a small version of every page, shown while pages fly past. */
  drafts?: { src: string; across: number; w: number; h: number };
  /** Address of a list with the words on each page, for screen readers. Needed when the pages are pictures. */
  words?: string;
  /** Colour of the wire that holds the pages. */
  wire: string;
  pages: Page[];
};
