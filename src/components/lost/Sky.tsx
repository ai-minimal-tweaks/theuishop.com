/** A summer afternoon the way anime paints it: deep blue overhead, towering white clouds, a small town far below. */

const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const round = (x: number, y: number, r: number) => `M${(x - r).toFixed(0)} ${y.toFixed(0)}a${r.toFixed(0)} ${r.toFixed(0)} 0 1 0 ${(2 * r).toFixed(0)} 0a${r.toFixed(0)} ${r.toFixed(0)} 0 1 0 ${(-2 * r).toFixed(0)} 0`;

type Puff = { x: number; y: number; r: number };

/** Stacks puffs into a heap: wide and low at the bottom, a few tall heads on top. */
function pile(seed: number, width: number, height: number, heads: [number, number][]): Puff[] {
  const r = dice(seed), out: Puff[] = [];
  for (const [at, tall] of heads) {
    const top = height * tall;
    for (let y = top; y > 0; y -= height * 0.085) {
      const u = y / top, half = width * 0.16 * tall * (1.15 - 0.72 * u * u);
      for (let k = -1; k <= 1; k++) out.push({ x: (at - 0.5) * width + k * half * 0.72 + (r() - 0.5) * half * 0.5, y: -y + (r() - 0.5) * 16, r: height * (0.15 - 0.055 * u) * (0.8 + r() * 0.45) + 6 });
    }
  }
  for (let x = -width / 2; x < width / 2; x += height * 0.13) out.push({ x, y: -r() * height * 0.07, r: height * (0.09 + r() * 0.07) + 8 });
  return out.sort((p, q) => p.y - q.y);
}

/** Three flat tones, the way a cel is painted: cool shade, body, and the edge the sun catches. */
function Cloud({ x, y, puffs, className }: { x: number; y: number; puffs: Puff[]; className?: string }) {
  const rows = 5;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={className}>
        {Array.from({ length: rows }, (_, b) => {
          const row = puffs.slice(Math.floor((b * puffs.length) / rows), Math.floor(((b + 1) * puffs.length) / rows));
          return (
            <g key={b}>
              <path d={row.map((p) => round(p.x, p.y, p.r)).join("")} fill="#b4d2fa" />
              <path d={row.map((p) => round(p.x - p.r * 0.13, p.y - p.r * 0.15, p.r * 0.88)).join("")} fill="#e3effe" />
              <path d={row.map((p) => round(p.x - p.r * 0.26, p.y - p.r * 0.3, p.r * 0.64)).join("")} fill="#ffffff" />
            </g>
          );
        })}
      </g>
    </g>
  );
}

const TOWER = pile(11, 900, 500, [[0.3, 0.62], [0.52, 1], [0.74, 0.7]]);
const SIDE = pile(31, 760, 420, [[0.3, 0.55], [0.62, 0.9]]);
const BANK = pile(29, 900, 190, [[0.16, 0.7], [0.42, 0.95], [0.72, 0.6]]);

/** Rooftops along the bottom, one path per layer. */
const roofs = (seed: number, base: number, size: number) => {
  const r = dice(seed);
  let d = `M-20 900V${base}`, x = -20;
  while (x < 1640) {
    const w = size * (0.7 + r() * 0.9), h = size * (0.25 + r() * 0.7);
    d += r() > 0.45 ? `V${(base - h).toFixed(0)}l${(w / 2).toFixed(0)} ${(-h * 0.45).toFixed(0)}l${(w / 2).toFixed(0)} ${(h * 0.45).toFixed(0)}V${base}` : `V${(base - h * 1.5).toFixed(0)}h${w.toFixed(0)}V${base}`;
    x += w;
    d += `h${(size * 0.2).toFixed(0)}`;
    x += size * 0.2;
  }
  return `${d}V900Z`;
};
const FAR = roofs(17, 726, 44);
const NEAR = roofs(43, 792, 74);

export function Sky() {
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden className="absolute inset-x-0 bottom-0 top-[310px] h-[calc(100%-310px)] w-full lg:top-0 lg:h-full">
      <defs>
        <linearGradient id="lost-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a49c4" />
          <stop offset=".34" stopColor="#1f74ee" />
          <stop offset=".66" stopColor="#6db2fb" />
          <stop offset="1" stopColor="#d9efff" />
        </linearGradient>
        <linearGradient id="lost-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe0ff" stopOpacity="0" />
          <stop offset="1" stopColor="#d3ebff" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#lost-sky)" />
      <Cloud x={1480} y={720} puffs={SIDE} className="lost-drift lost-drift-slow" />
      <Cloud x={900} y={730} puffs={TOWER} className="lost-drift lost-drift-slow" />
      <Cloud x={190} y={740} puffs={BANK} className="lost-drift" />
      <path className="hidden lg:block" d="M1180 150c60-16 150-14 230-2M1290 176c50-8 120-6 190 4M560 92c60-14 120-12 190 0" stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none" opacity=".55" />
      <rect y="560" width="1600" height="200" fill="url(#lost-haze)" />
      <path d="M0 716C180 668 320 690 470 706S760 660 940 694s340-34 660 4V900H0Z" fill="#7fb6dd" />
      <path d={FAR} fill="#5c97cf" />
      <path d="M0 772c260-30 480-18 760-6s520-24 840 2V900H0Z" fill="#3f8f86" />
      <path d={NEAR} fill="#2c5fa6" />
      {/* Power lines: no anime town is complete without them. */}
      <g stroke="#1b2f63" fill="none" strokeWidth="3">
        <path d="M118 900V470M78 506h80M86 540h64" strokeWidth="7" />
        <path d="M-20 470C30 510 50 512 78 506M158 506c240 92 560 104 900 30M150 540c250 88 560 100 910 32M-20 508c40 34 70 38 106 32" opacity=".75" />
      </g>
    </svg>
  );
}
