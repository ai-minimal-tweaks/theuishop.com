"use client";
import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { cn } from "../ui";

/**
 * Text that arrives a word at a time, each one rising out of a blur. It waits
 * for the nearest `<Scene>` to come into view. All of it is in the HTML.
 */
export function Words({ text, delay = 0, step = 0.13, from = 0, className }: { text: string; /** Seconds before the first word. */ delay?: number; step?: number; /** Words already shown before this run, so lines follow on from each other. */ from?: number; className?: string }) {
  return (
    <span className={className} style={{ "--d": `${delay}s`, "--s": `${step}s` } as CSSProperties}>
      {text.split(" ").map((w, i) => (
        <span key={i}>
          {i > 0 && " "}
          <span className="word" style={{ "--i": from + i } as CSSProperties}>
            {w}
          </span>
        </span>
      ))}
    </span>
  );
}

/* One observer for every scene on the page. */
let io: IntersectionObserver | undefined;
const watch = (n: Element) => {
  io ??= new IntersectionObserver(
    (all) =>
      all.forEach((e) => {
        // Tall scenes may never show a fixed share of themselves, so a share of the window counts too.
        if (e.isIntersecting && (e.intersectionRatio > 0.28 || e.intersectionRect.height > window.innerHeight * 0.34)) {
          e.target.setAttribute("data-seen", "");
          io!.unobserve(e.target);
        }
      }),
    { threshold: [0.05, 0.15, 0.28, 0.5, 0.75] },
  );
  io.observe(n);
  return () => io!.unobserve(n);
};

/** A stretch of page whose contents make their entrance once it is properly in view. */
export function Scene({ children, className, now, ...rest }: { children: ReactNode; className?: string; /** Do not wait: for what is on screen when the page opens. */ now?: boolean } & React.HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => (now || !ref.current ? undefined : watch(ref.current)), [now]);
  return (
    <section ref={ref} data-scene="" data-seen={now ? "" : undefined} suppressHydrationWarning className={cn(className)} {...rest}>
      {children}
    </section>
  );
}

/** A little speech bubble that pops up beside a card. */
export function Tag({ name, colour, ink = "#fff", delay, className }: { name: string; colour: string; ink?: string; delay: number; className?: string }) {
  return (
    <span aria-hidden className={cn("tag", className)} style={{ "--d": `${delay}s`, background: colour, color: ink, "--tail": colour } as CSSProperties}>
      {name}
    </span>
  );
}
