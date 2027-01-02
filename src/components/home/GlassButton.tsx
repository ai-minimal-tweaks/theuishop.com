"use client";
/**
 * A button made of liquid glass: it bends what passes behind it, catches the
 * light where the pointer is and leans towards it. Its label leaves an echo, a
 * few ghosts of itself that slide back into place.
 */
import Link from "next/link";
import { type CSSProperties, type PointerEvent } from "react";
import { cn } from "../ui";

const GHOSTS = [1, 2, 3, 4, 5, 6, 7];

export function GlassButton({ href, children, tint, delay, className }: { href: string; children: string; tint: "cobalt" | "clear" | "lime"; /** Seconds before it appears. */ delay: number; className?: string }) {
  const light = (e: PointerEvent<HTMLAnchorElement>) => {
    const el = e.currentTarget, r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    el.style.setProperty("--lx", `${((x - 0.5) * 7).toFixed(1)}px`);
    el.style.setProperty("--ly", `${((y - 0.5) * 7).toFixed(1)}px`);
  };
  return (
    <span className={cn("focus-in inline-block", className)} style={{ "--d": `${delay}s` } as CSSProperties}>
      <Link
        href={href}
        className={`glass glass-${tint}`}
        onPointerEnter={(e) => {
          // The ghosts trail off on the side the pointer came from.
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty("--from", e.clientX < r.left + r.width / 2 ? "-1" : "1");
          light(e);
        }}
        onPointerMove={light}
        onPointerLeave={(e) => ["--lx", "--ly"].forEach((v) => e.currentTarget.style.setProperty(v, "0px"))}
      >
        <span className="echo" style={{ "--d": `${delay + 0.5}s` } as CSSProperties}>
          {children}
          {GHOSTS.map((i) => (
            <span key={i} aria-hidden className="ghost" style={{ "--i": i } as CSSProperties}>
              {children}
            </span>
          ))}
        </span>
      </Link>
    </span>
  );
}

/** The ripple in the glass. Browsers that cannot bend a backdrop use a plain blur instead. */
export const Glass = () => (
  <svg aria-hidden className="absolute h-0 w-0">
    <filter id="liquid" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.011 0.017" numOctaves="2" seed="7" result="n" />
      <feGaussianBlur in="n" stdDeviation="3" result="m" />
      <feDisplacementMap in="SourceGraphic" in2="m" scale="58" xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </svg>
);
