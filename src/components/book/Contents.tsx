"use client";
/**
 * The contents, as the book itself: a tall panel for each main section, made of
 * its opening picture. The one you point at opens out and deals its next pages.
 */
import { useState } from "react";
import type { Book } from "@/lib/books";
import { cn } from "../ui";

type Section = Book["sections"][number];

export function Contents({ book, here, onPick }: { book: Book; here?: Section; onPick: (page: number) => void }) {
  const main = book.sections.filter((s) => s.peek), rest = book.sections.filter((s) => !s.peek);
  // The panel for where the reader is, or the last one before it.
  const now = main.filter((s) => s.page <= (here?.page ?? 0)).at(-1) ?? main[0];
  const [open, setOpen] = useState(now);
  return (
    <div className="flex min-h-full flex-col gap-3 p-3 pt-[68px] sm:p-4 sm:pt-[72px] lg:h-full">
      <ul className="grid gap-2.5 sm:grid-cols-2 lg:flex lg:min-h-[340px] lg:flex-1 lg:gap-3">
        {main.map((s, i) => {
          const [art, ...pages] = s.peek!.map((p) => book.pages[p].image), paper = book.pages[s.page].paper, on = s === open;
          return (
            <li key={s.page} data-open={on || undefined} className="peek" style={{ ["--n" as string]: i, ["--paper" as string]: paper }}>
              <button
                aria-current={s === here ? "true" : undefined}
                aria-label={`${s.title}, page ${s.page + 1}`}
                onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(s)}
                onFocus={() => setOpen(s)}
                onClick={() => onPick(s.page)}
                className="absolute inset-0 text-left text-ink"
              >
                {/* eslint-disable @next/next/no-img-element */}
                <span className="peek-art"><img src={art} alt="" /></span>
                <span className="peek-head">
                  <span className="peek-title">{s.title}</span>
                  <span className="mt-2 block text-[15px] tabular-nums tracking-[-0.02em]">Page {s.page + 1}</span>
                </span>
                <span aria-hidden className="peek-pages">{pages.map((src) => <img key={src} src={src} alt="" />)}</span>
                {/* eslint-enable @next/next/no-img-element */}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-0 px-1 text-paper">
        {rest.map((s) => (
          <button key={s.page} onClick={() => onPick(s.page)} aria-current={s === here ? "true" : undefined} className={cn("min-h-11 rounded-full px-3 text-left text-[15px] tracking-[-0.02em] transition-colors hover:bg-paper/15 max-sm:w-full", s === here && "bg-paper/15")}>
            {s.title} <span className="ml-1 tabular-nums opacity-70">{s.page + 1}</span>
          </button>
        ))}
        {book.credit && <p className="w-full px-3 pb-1 pt-1 text-[13px] leading-5 opacity-75">{book.credit}</p>}
      </div>
    </div>
  );
}
