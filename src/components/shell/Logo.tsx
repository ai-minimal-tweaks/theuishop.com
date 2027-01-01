import Link from "next/link";
import { useId } from "react";

/** Geometry of the mark, shared with the home page. */
export const MARK = {
  u: "M22.5 48a8 8 0 0 1 8-8H44a8 8 0 0 1 8 8v29.7a9.6 9.6 0 0 0 19.2 0V46.6a6.2 6.2 0 0 1 6.2-6.2h16.8a4.4 4.4 0 0 1 4.4 4.4V84c0 21-14.6 35-36 35C37 119 22.5 104 22.5 83Z",
  heel: "M66 119c12-1 17-2.6 23-2.6h9.6V84Z",
  i: "M105 40.4h17a6 6 0 0 1 6 6v64.7a6 6 0 0 1-6 6h-17a6 6 0 0 1-6-6V46.4a6 6 0 0 1 6-6Z",
  cordBack: "M30.5-6C33 20 52 43.5 78 45.6",
  cordFront: "M119-6c-1.4 24-9.5 32.6-20 38.6-8 4.6-12.8 8-13 18.6",
  spark: "M0-11C1.3-3 3-1.3 11 0 3 1.3 1.3 3 0 11-1.3 3-3 1.3-11 0-3-1.3-1.3-3 0-11Z",
} as const;

/**
 * The UI Shop mark: the letters UI cut as a shop tag, hanging on a cord.
 * Drawn in flat colour. The tag sways now and then, and swings when hovered.
 */
export function LogoMark({ size = 36, animated = true, className = "" }: { size?: number; animated?: boolean; className?: string }) {
  const id = useId().replace(/[^\w-]/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 150 150" className={`shop-logo ${animated ? "shop-logo-anim" : ""} ${className}`} style={{ overflow: "visible" }} aria-hidden>
      <clipPath id={`${id}c`}>
        <path d="M75 2c56 0 73 17 73 73s-17 73-73 73S2 131 2 75 19 2 75 2Z" />
      </clipPath>
      <g clipPath={`url(#${id}c)`}>
        <rect width="150" height="150" fill="#c1dbfe" />
        <g className="tag">
          <path d={MARK.cordBack} fill="none" stroke="#fff" strokeWidth="6.6" strokeLinecap="round" />
          <path d={MARK.heel} fill="#0139af" />
          <path d={MARK.u} fill="#0a5fe8" />
          <path d={MARK.i} fill="#0a5fe8" />
          <path d="M98.8 42v73" stroke="#c1dbfe" strokeWidth="3" />
          <circle cx="86" cy="51.4" r="5.6" fill="#0139af" />
          <path d={MARK.cordFront} fill="none" stroke="#fff" strokeWidth="6.6" strokeLinecap="round" />
        </g>
      </g>
      <style>{`
        .shop-logo .tag { transform-box: view-box; transform-origin: 75px -30px; }
        .shop-logo-anim .tag { animation: shop-sway 7s ease-in-out infinite; }
        .group:hover .shop-logo-anim .tag, .shop-logo-anim:hover .tag { animation: shop-swing 1.5s ease-out; }
        @keyframes shop-sway { 0%, 60%, 100% { transform: rotate(0) } 68% { transform: rotate(5deg) } 77% { transform: rotate(-3.4deg) } 85% { transform: rotate(1.8deg) } 92% { transform: rotate(-.7deg) } }
        @keyframes shop-swing { 0% { transform: rotate(0) } 16% { transform: rotate(13deg) } 36% { transform: rotate(-9deg) } 56% { transform: rotate(5deg) } 76% { transform: rotate(-2.4deg) } 100% { transform: rotate(0) } }
        @media (prefers-reduced-motion: reduce) { .shop-logo * { animation: none !important } }
      `}</style>
    </svg>
  );
}

export function Logo({ href = "/", compact = false, size = 36 }: { href?: string; compact?: boolean; size?: number }) {
  return (
    <Link href={href} className="group flex shrink-0 items-center gap-2.5" aria-label="The UI Shop home">
      <LogoMark size={size} />
      {!compact && <span className="whitespace-nowrap text-[17px] font-bold tracking-[-0.04em] text-fg">The UI Shop</span>}
    </Link>
  );
}
