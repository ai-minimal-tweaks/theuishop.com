"use client";
/** Page numbers, for anything on the site that has pages or steps. */
import { useEffect, useRef, useState } from "react";
import { cn } from "./index";

/** "12 of 174", or "12–13 of 174" when two pages are in view. */
export function PageNumber({ page, to, of, label, className }: { page: number; to?: number; of: number; /** Said before the number, as in "Step 2 of 5". */ label?: string; className?: string }) {
  return (
    <span className={cn("whitespace-nowrap tabular-nums tracking-[-0.02em]", className)}>
      {label && `${label} `}
      <span className="font-semibold">{to && to !== page ? `${page}–${to}` : page}</span>
      <span className="opacity-60"> of {of}</span>
    </span>
  );
}

const Step = ({ back, label, ...rest }: { back?: boolean; label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button aria-label={label} title={label} {...rest} className="grid h-11 w-11 shrink-0 place-items-center rounded-full transition-[background-color,scale,opacity] duration-200 hover:bg-ink/[.07] active:scale-90 disabled:opacity-30">
    <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden>
      <path d={back ? "M12.500 4.500 7 10l5.500 5.500" : "M7.500 4.500 13 10l-5.500 5.500"} fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </button>
);

/** Previous, the page number, next. Pages count from 1. Press the number to type another one. */
export function Pager({ page, to, of, onPage, onPrev, onNext, className }: { page: number; to?: number; of: number; onPage: (page: number) => void; onPrev?: () => void; onNext?: () => void; className?: string }) {
  const [typing, setTyping] = useState(false), field = useRef<HTMLInputElement>(null), button = useRef<HTMLButtonElement>(null), back = useRef(false), last = to ?? page;
  useEffect(() => {
    if (typing) field.current?.select();
    else if (back.current) button.current?.focus();
    back.current = false;
  }, [typing]);
  const done = (go: boolean) => {
    const n = Math.round(Number(field.current?.value));
    if (go && n) onPage(Math.min(of, Math.max(1, n)));
    back.current = true;
    setTyping(false);
  };
  return (
    <span role="group" aria-label="Pages" className={cn("flex items-center text-[15px]", className)}>
      <Step back label="Previous page" disabled={page <= 1} onClick={onPrev ?? (() => onPage(page - 1))} />
      {typing ? (
        <form
          onSubmit={(e) => { e.preventDefault(); done(true); }}
          className="flex h-11 min-w-[124px] items-center justify-center gap-1.5 tabular-nums tracking-[-0.02em]"
        >
          <input
            ref={field} type="text" inputMode="numeric" defaultValue={page} aria-label={`Page, 1 to ${of}`} maxLength={String(of).length}
            onBlur={() => setTyping(false)}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") done(false); }}
            className="h-8 w-[52px] rounded-lg border border-ink/25 bg-paper text-center font-semibold outline-none focus:border-accent"
          />
          <span className="opacity-60">of {of}</span>
        </form>
      ) : (
        <button ref={button} onClick={() => setTyping(true)} title="Go to a page" aria-label={`Page ${to && to !== page ? `${page} to ${to}` : page} of ${of}. Go to another page`} className="h-11 min-w-[124px] rounded-full px-2 transition-colors hover:bg-ink/[.07]">
          <PageNumber page={page} to={to} of={of} />
        </button>
      )}
      <Step label="Next page" disabled={last >= of} onClick={onNext ?? (() => onPage(last + 1))} />
    </span>
  );
}
