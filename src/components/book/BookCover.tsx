"use client";
/** The front of a book, for shelves and links. Printed by the same press as the pages. */
import { useEffect, useRef } from "react";
import type { Book } from "@/lib/books";
import { cn } from "../ui";

export function BookCover({ book, className }: { book: Book; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let gone = false;
    const el = ref.current!, sheet = document.createElement("canvas");
    void Promise.all([import("./paint"), document.fonts.ready]).then(async ([{ paintPage }]) => {
      await paintPage(book, 0, sheet, 900);
      if (gone) return;
      el.width = sheet.width;
      el.height = sheet.height;
      el.getContext("2d")!.drawImage(sheet, 0, 0);
      el.style.opacity = "1";
    });
    return () => void (gone = true);
  }, [book]);
  return (
    <span className={cn("book-cover block", className)}>
      <canvas ref={ref} aria-hidden className="block h-auto w-full transition-opacity duration-500" style={{ opacity: 0, aspectRatio: book.ratio ?? 0.75 }} />
    </span>
  );
}
