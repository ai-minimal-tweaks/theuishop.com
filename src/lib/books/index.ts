import { SHORTCUT } from "./shortcut";
import type { Book } from "./types";

export const BOOKS: Book[] = [SHORTCUT];
const ROMAN = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii"];

/** What is printed on a page, or would be: "16", "ii", "Cover" or "Back". */
export function folio(b: Book, page: number): { part: number; text: string } {
  if (!b.parts) return { part: 0, text: page === 0 ? "Cover" : page === b.pages.length - 1 ? "Back" : String(page) };
  const i = b.parts.findLastIndex((p) => p.page <= page), p = b.parts[i], end = (b.parts[i + 1]?.page ?? b.pages.length) - 1, n = page - p.zero;
  return { part: i + 1, text: page === p.page ? "Cover" : page === end ? "Back" : n < 2 ? ROMAN[page - p.page] : String(n) };
}

export const bookPath = (b: Book) => `/artefacts/book/${b.slug}`;
export type { Art, Block, Book, Page } from "./types";
