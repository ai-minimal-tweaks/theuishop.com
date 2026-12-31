import Link from "next/link";
import { useId } from "react";

/** Geometry of the mark, shared with the 3D and scroll-assembled versions. */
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
 * The tag sways now and then, swings when hovered and throws off sparks.
 */
export function LogoMark({ size = 36, animated = true, className = "" }: { size?: number; animated?: boolean; className?: string }) {
  const id = useId().replace(/[^\w-]/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 150 150" className={`shop-logo ${animated ? "shop-logo-anim" : ""} ${className}`} style={{ overflow: "visible" }} aria-hidden>
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b7bff" />
          <stop offset=".45" stopColor="#0f65f0" />
          <stop offset="1" stopColor="#0650d2" />
        </linearGradient>
        <clipPath id={`${id}c`}>
          <path d="M75 2c56 0 73 17 73 73s-17 73-73 73S2 131 2 75 19 2 75 2Z" />
        </clipPath>
        <filter id={`${id}s`} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#0a3f9e" floodOpacity=".34" />
        </filter>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <rect width="150" height="150" fill="#c5e0fd" />
        <g className="tag">
          <path d={MARK.cordBack} fill="none" stroke="#a9c6ea" strokeWidth="7" strokeLinecap="round" transform="translate(1.5 2.5)" />
          <path d={MARK.cordBack} fill="none" stroke="#fff" strokeWidth="6.6" strokeLinecap="round" />
          <g filter={`url(#${id}s)`}>
            <path d={MARK.heel} fill="#0139af" />
            <path d={MARK.u} fill={`url(#${id}f)`} />
            <path d={MARK.i} fill={`url(#${id}f)`} />
          </g>
          {/* Seam between the letters, and light along the top edges */}
          <path d="M98.8 46v65" stroke="#0139af" strokeWidth="1.5" />
          <g fill="none" stroke="#8dbdff" strokeWidth="2.2" strokeLinecap="round" opacity=".9">
            <path d="M25.6 48.6a5.4 5.4 0 0 1 5.4-5.4h12.4" />
            <path d="M74.4 47a3.6 3.6 0 0 1 3.4-3.6h4.6" />
            <path d="M102 47a3.6 3.6 0 0 1 3.6-3.6H121" />
            <path d="M54 86.4c4.4 4.8 10.6 4.8 15 0" />
          </g>
          <circle cx="86" cy="51.4" r="6.6" fill="#0139af" />
          <circle cx="86" cy="51.4" r="4.8" fill="#072a72" />
          <path d="M80.4 55.4a6.8 6.8 0 0 0 11.2 0" fill="none" stroke="#6ea9ff" strokeWidth="1.4" strokeLinecap="round" />
          <path d={MARK.cordFront} fill="none" stroke="#0a3f9e" strokeOpacity=".22" strokeWidth="7" strokeLinecap="round" transform="translate(1 2.6)" />
          <path d={MARK.cordFront} fill="none" stroke="#fff" strokeWidth="6.6" strokeLinecap="round" />
        </g>
      </g>
      <g transform="translate(137 17)">
        <path className="spark s1" d={MARK.spark} transform="scale(1.45)" fill="#d7ff81" stroke="#16171b" strokeWidth="1.8" strokeLinejoin="round" />
      </g>
      <g transform="translate(13 128)">
        <path className="spark s2" d={MARK.spark} fill="#d7ff81" stroke="#16171b" strokeWidth="2.2" strokeLinejoin="round" />
      </g>
      <style>{`
        .shop-logo .tag { transform-box: view-box; transform-origin: 75px -30px; }
        .shop-logo .spark { transform-box: fill-box; transform-origin: center; scale: 0; }
        .shop-logo .s1 { scale: 1; }
        .shop-logo-anim .tag { animation: shop-sway 7s ease-in-out infinite; }
        .shop-logo-anim .s1 { animation: shop-twinkle 7s ease-in-out infinite; }
        .group:hover .shop-logo-anim .tag, .shop-logo-anim:hover .tag { animation: shop-swing 1.5s ease-out; }
        .group:hover .shop-logo-anim .spark, .shop-logo-anim:hover .spark { animation: shop-spark .9s cubic-bezier(.3,1.5,.5,1) both; }
        .group:hover .shop-logo-anim .s2, .shop-logo-anim:hover .s2 { animation-delay: .14s; }
        @keyframes shop-sway { 0%, 60%, 100% { transform: rotate(0) } 68% { transform: rotate(5deg) } 77% { transform: rotate(-3.4deg) } 85% { transform: rotate(1.8deg) } 92% { transform: rotate(-.7deg) } }
        @keyframes shop-swing { 0% { transform: rotate(0) } 16% { transform: rotate(13deg) } 36% { transform: rotate(-9deg) } 56% { transform: rotate(5deg) } 76% { transform: rotate(-2.4deg) } 100% { transform: rotate(0) } }
        @keyframes shop-twinkle { 0%, 62%, 100% { scale: 1; rotate: 0deg } 72% { scale: .35; rotate: 45deg } 82% { scale: 1.2; rotate: 90deg } 90% { scale: 1; rotate: 90deg } }
        @keyframes shop-spark { 0% { scale: 0; rotate: -90deg } 100% { scale: 1; rotate: 0deg } }
        @media (prefers-reduced-motion: reduce) { .shop-logo * { animation: none !important } }
      `}</style>
    </svg>
  );
}

export function Logo({ href = "/", compact = false, size = 36 }: { href?: string; compact?: boolean; size?: number }) {
  return (
    <Link href={href} className="group flex shrink-0 items-center gap-2.5" aria-label="The UI Shop home">
      <LogoMark size={size} />
      {!compact && <span className="whitespace-nowrap text-[17px] font-bold tracking-[-0.035em] text-fg">The UI Shop</span>}
    </Link>
  );
}
