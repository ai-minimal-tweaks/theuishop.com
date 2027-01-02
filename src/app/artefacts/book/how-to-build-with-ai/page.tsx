import type { Metadata } from "next";
import { BookReader } from "@/components/book/BookReader";
import { SHORTCUT as book } from "@/lib/books/shortcut";

export const metadata: Metadata = { title: book.title, description: book.description };

export default function Page() {
  return <BookReader book={book} />;
}
