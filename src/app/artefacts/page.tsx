import type { Metadata } from "next";
import Link from "next/link";
import { BookCover } from "@/components/book/BookCover";
import { BOOKS, bookPath } from "@/lib/books";

export const metadata: Metadata = { title: "Artefacts", description: "Books and other things to read and use, collected by The UI Shop." };

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-[1280px] flex-1 px-4 pb-10 pt-12 md:px-8 md:pt-20">
      <h1 className="display text-[15vw] sm:text-7xl md:text-[110px]">Artefacts</h1>
      <p className="mt-4 max-w-[44ch] text-[18px] leading-7 text-muted md:text-[20px] md:leading-8">Books and other things to read and use, collected by The UI Shop.</p>
      <div className="mt-10 grid gap-5 md:mt-14 md:grid-cols-2">
        {BOOKS.map((b) => (
          <Link key={b.slug} href={bookPath(b)} data-pick={b.title} className="group grid min-h-[420px] md:last:odd:col-span-2 grid-cols-[1fr_auto] items-end gap-6 overflow-hidden rounded-3xl bg-sky p-7 text-ink md:min-h-[520px] md:p-9">
            <span>
              <span className="display block text-[40px] md:text-[56px]">{b.title}</span>
              <span className="mt-3 block max-w-[30ch] text-[17px] leading-6">{b.description}</span>
              {b.credit && <span className="mt-3 block max-w-[42ch] text-[14px] leading-5 opacity-70">{b.credit}</span>}
              <span className="pill pill-ink mt-6 px-5 text-[16px]">Read the book</span>
            </span>
            <BookCover book={b} className="w-[38vw] max-w-[300px] self-center md:mr-[6vw]" />
          </Link>
        ))}
      </div>
    </div>
  );
}
