/** Small flat drawings of things you find in a shop's interface. Each fills a 64 x 64 box. */
import type { ReactNode } from "react";

const L = "#16171b";
const line = { stroke: L, strokeWidth: 3.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const GLYPHS: Record<string, ReactNode> = {
  bag: <g {...line}><path d="M12 22h40l4 34H8Z" fill="#ff6b4a" /><path d="M22 28v-9a10 10 0 0 1 20 0v9" fill="none" /></g>,
  heart: <path {...line} d="M32 54C16 42 7 33 7 22a13 13 0 0 1 25-6 13 13 0 0 1 25 6c0 11-9 20-25 32Z" fill="#ff8fb0" />,
  tag: <g {...line}><path d="M30 7h23a4 4 0 0 1 4 4v23L34 57a4 4 0 0 1-6 0L7 36a4 4 0 0 1 0-6Z" fill="#ffc531" /><circle cx="45" cy="19" r="4" fill="#fff" /></g>,
  cursor: <path {...line} d="M13 8 54 27 35 34 27 54Z" fill="var(--glyph-blue, #0a5fe8)" />,
  toggle: <g {...line}><rect x="5" y="18" width="54" height="29" rx="14.5" fill="#d7ff81" /><circle cx="44" cy="32.500" r="9.500" fill="#fff" /></g>,
  slider: <g {...line}><path d="M6 21h52M6 43h52" fill="none" /><circle cx="40" cy="21" r="7.500" fill="#d7ff81" /><circle cx="22" cy="43" r="7.500" fill="#ff6b4a" /></g>,
  star: <path {...line} d="m32 6 8 17 18 2.500-13 12.500 3.500 18L32 47l-16.500 9L19 38 6 25.500 24 23Z" fill="#ffc531" />,
  check: <g {...line}><rect x="9" y="9" width="46" height="46" rx="13" fill="var(--glyph-blue, #0a5fe8)" /><path d="m21 33 8 8 15-17" stroke="var(--glyph-mark, #fff)" strokeWidth="5" fill="none" /></g>,
  basket: <g {...line}><path d="M7 26h50l-6 29H13Z" fill="#c1dbfe" /><path d="m17 26 9-17m21 17L38 9M24 35v11m8-11v11m8-11v11" fill="none" /></g>,
  receipt: <g {...line}><path d="M14 6h36v51l-6-5-6 5-6-5-6 5-6-5-6 5Z" fill="#fff" /><path d="M22 18h20M22 28h20M22 38h11" fill="none" /></g>,
  hanger: <g {...line}><path d="M32 24c0-6 7-5 7-11a7 7 0 0 0-14 0" fill="none" /><path d="M32 24 6 44c-3 3-1 7 3 7h46c4 0 6-4 3-7Z" fill="#ffd9e6" /></g>,
  swatch: <g {...line}><rect x="8" y="8" width="21" height="21" rx="6" fill="#0a5fe8" /><rect x="35" y="8" width="21" height="21" rx="6" fill="#d7ff81" /><rect x="8" y="35" width="21" height="21" rx="6" fill="#ffc531" /><rect x="35" y="35" width="21" height="21" rx="6" fill="#ff8fb0" /></g>,
};
export type GlyphName = keyof typeof GLYPHS;

export function Glyph({ name, className }: { name: GlyphName; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className} style={{ overflow: "visible" }}>
      {GLYPHS[name]}
    </svg>
  );
}
