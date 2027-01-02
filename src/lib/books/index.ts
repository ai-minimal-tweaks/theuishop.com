import { SHORTCUT } from "./shortcut";
import type { Book } from "./types";

export const BOOKS: Book[] = [SHORTCUT];

export const bookPath = (b: Book) => `/artefacts/book/${b.slug}`;
export type { Art, Block, Book, Current, Live, Page, Pin } from "./types";
