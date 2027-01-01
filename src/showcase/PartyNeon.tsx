"use client";
import { useEffect, useRef } from "react";

export type PartyNeonProps = {
  text?: string;
  colors?: string;
  size?: number;
  thickness?: number;
  spacing?: number;
  glow?: number;
  flicker?: number;
  poppers?: boolean;
  confetti?: number;
  streamers?: boolean;
  bricks?: boolean;
  wall?: string;
};

/* engine:start */
/** Builds the sign inside `root`. No dependencies; returns update() and destroy(). */
function mountPartyNeon(root: HTMLElement, initial: Required<PartyNeonProps>) {
  type Ctx = CanvasRenderingContext2D;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let o = initial;
  const TAU = Math.PI * 2;
  const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);

  /* ---------------------------- tube alphabet ---------------------------- */
  // One bent glass tube per letter: [width, path]. Capitals run from y 0 to 100, small letters from 40.
  const ring = "M0 70A29 30 0 1 1 58 70A29 30 0 1 1 0 70";
  const TUBES: Record<string, [number, string]> = {
    A: [72, "M0 100L36 0L72 100M14 64H58"], B: [62, "M34 47A26.5 26.5 0 0 1 34 100H0V0H31A23.5 23.5 0 0 1 31 47H0"], C: [76, "M74 20A42 50 0 1 0 74 80"], D: [72, "M0 0V100H24A48 50 0 0 0 24 0Z"],
    E: [54, "M54 0H0V100H54M0 48H44"], F: [52, "M52 0H0V100M0 48H42"], G: [80, "M74 19A42 50 0 1 0 80 60V54H48"], H: [68, "M0 0V100M68 0V100M0 48H68"], I: [6, "M3 0V100"], J: [48, "M48 0V70A24 30 0 0 1 0 72"],
    K: [62, "M0 0V100M60 0L0 58M22 38L62 100"], L: [50, "M0 0V100H50"], M: [86, "M0 100V0L43 62L86 0V100"], N: [70, "M0 100V0L70 100V0"], O: [84, "M0 50A42 50 0 1 1 84 50A42 50 0 1 1 0 50"], P: [60, "M0 100V0H32A28 28 0 0 1 32 56H0"],
    Q: [86, "M0 50A42 50 0 1 1 84 50A42 50 0 1 1 0 50M56 70L86 106"], R: [62, "M0 100V0H32A28 28 0 0 1 32 56H0M30 56L62 100"], S: [58, "M55 18C49 4 40 0 30 0C12 0 3 11 3 25C3 42 16 46 30 50C46 54 58 60 58 76C58 91 46 100 29 100C15 100 4 93 0 80"],
    T: [66, "M0 0H66M33 0V100"], U: [68, "M0 0V66A34 34 0 0 0 68 66V0"], V: [72, "M0 0L36 100L72 0"], W: [108, "M0 0L27 100L54 18L81 100L108 0"], X: [66, "M0 0L66 100M66 0L0 100"], Y: [66, "M0 0L33 48L66 0M33 48V100"], Z: [62, "M0 0H62L0 100H62"],
    a: [58, ring + "M58 42V100"], b: [58, "M0 0V100" + ring], c: [50, "M51 50A29 30 0 1 0 51 90"], d: [58, ring + "M58 0V100"], e: [58, "M1 69H58A29 30 0 1 0 50 91"], f: [34, "M36 3C22 -4 13 5 13 20V100M0 42H32"],
    g: [58, ring + "M58 42V104A28 27 0 0 1 4 116"], h: [54, "M0 0V100M0 68A27 28 0 0 1 54 68V100"], i: [6, "M3 42V100M3 17V18"], j: [16, "M14 42V110C14 123 8 129 -4 127M14 17V18"], k: [46, "M0 0V100M43 42L0 80M17 65L46 100"], l: [6, "M3 0V100"],
    m: [88, "M0 42V100M0 64A22 24 0 0 1 44 64V100M44 64A22 24 0 0 1 88 64V100"], n: [54, "M0 42V100M0 68A27 28 0 0 1 54 68V100"], o: [58, ring], p: [58, "M0 42V132" + ring], q: [58, ring + "M58 42V132"], r: [32, "M0 42V100M0 70C0 52 14 39 32 42"],
    s: [44, "M41 51C37 43 30 40 22 40C10 40 3 46 3 54C3 65 12 67 22 69.5C33 72 43 75 43 86C43 95 33 100 22 100C11 100 3 96 0 88"], t: [33, "M13 12V83C13 96 21 102 33 98M0 42H31"], u: [54, "M0 42V72A27 28 0 0 0 54 72V42M54 72V100"], v: [52, "M0 42L26 100L52 42"],
    w: [80, "M0 42L20 100L40 52L60 100L80 42"], x: [48, "M0 42L48 100M48 42L0 100"], y: [54, "M0 42L28 98M54 42L25 108C19 123 12 129 0 127"], z: [46, "M0 42H46L0 100H46"],
    "0": [74, "M0 50A37 50 0 1 1 74 50A37 50 0 1 1 0 50"], "1": [26, "M0 22L24 0V100"], "2": [62, "M2 27C4 9 16 0 31 0C47 0 59 10 59 27C59 44 46 56 32 70L0 100H62"], "3": [60, "M4 14C10 4 20 0 30 0C45 0 55 10 55 24C55 39 44 47 28 47C46 47 60 56 60 73C60 90 46 100 29 100C16 100 5 94 0 82"],
    "4": [64, "M48 100V0L0 70H64"], "5": [59, "M54 0H10L4 46C12 40 20 37 30 37C47 37 59 49 59 68C59 87 46 100 28 100C15 100 5 94 0 84"], "6": [62, "M48 0C22 8 1 34 1 67A30.5 33 0 1 0 62 67A30.5 33 0 1 0 1 67"], "7": [60, "M0 0H60L22 100"],
    "8": [60, "M6 23.5A24 23.5 0 1 1 54 23.5A24 23.5 0 1 1 6 23.5M0 73.5A30 26.5 0 1 1 60 73.5A30 26.5 0 1 1 0 73.5"], "9": [62, "M14 100C40 92 61 66 61 33A30.5 33 0 1 0 0 33A30.5 33 0 1 0 61 33"],
    "!": [6, "M3 0V68M3 97V98"], "?": [52, "M0 22C2 8 12 0 26 0C41 0 52 10 52 25C52 46 26 44 26 70M26 97V98"], ".": [6, "M3 97V98"], ",": [10, "M8 95L2 112"], "'": [6, "M4 0L2 22"], "-": [36, "M0 56H36"], "+": [44, "M0 56H44M22 34V78"], "&": [74, "M72 100L18 30C10 18 18 0 34 0C50 0 56 18 44 30L16 52C-6 72 6 100 30 100C50 100 64 84 70 58"],
    ":": [6, "M3 52V53M3 97V98"], "/": [44, "M44 0L0 100"], "#": [66, "M22 6L12 94M54 6L44 94M4 34H66M0 66H62"], "*": [40, "M20 8V48M2 18L38 38M38 18L2 38"], "♥": [80, "M40 96C-16 52 0 12 22 12C34 12 40 24 40 32C40 24 46 12 58 12C80 12 96 52 40 96Z"],
  };

  /* ------------------------------- stage ------------------------------- */
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y";
  canvas.setAttribute("role", "img");
  root.appendChild(canvas);
  const ctx = canvas.getContext("2d")!;
  type Letter = { x: number; y: number; w: number; path: Path2D; color: string; lit: HTMLCanvasElement; wall: HTMLCanvasElement; ox: number; oy: number; on: number; burst: number; next: number; dip: number; cool: number; word: number };
  let W = 0, H = 0, dpr = 1, unit = 1;
  let letters: Letter[] = [];
  let base: HTMLCanvasElement | null = null;
  const sheet = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const hex = (c: string) => { const m = /^#?([0-9a-f]{6})/i.exec(c.trim()); const n = parseInt(m ? m[1] : "ff2fa0", 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mix = (c: string, to: number, k: number) => `rgb(${hex(c).map((v) => Math.round(v + (to - v) * k)).join(",")})`;
  const tint = (c: string, a: number) => `rgba(${hex(c).join(",")},${a})`;

  /** The bare wall, as daylight would show it. Light from the tubes is multiplied into this. */
  const masonry = () => {
    const c = sheet(W, H), g = c.getContext("2d")!;
    let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    g.fillStyle = "#8d8d93"; g.fillRect(0, 0, W, H);
    if (o.bricks) {
      const bh = Math.max(16 * dpr, H / 15), bw = bh * 2.7, gap = bh * 0.13;
      for (let row = -1; row * bh < H; row++) for (let i = -1; i * bw < W + bw; i++) {
        const x = i * bw + (row % 2 ? bw / 2 : 0), y = row * bh, v = 150 + r() * 70, w = (r() - 0.5) * 20;
        g.fillStyle = `rgb(${v + 22 + w},${v},${v - 8})`; g.beginPath(); g.roundRect(x + gap / 2, y + gap / 2, bw - gap, bh - gap, bh * 0.1); g.fill();
        g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(x + gap, y + gap / 2, bw - gap * 2, bh * 0.05);
        g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(x + gap, y + bh - gap / 2 - bh * 0.07, bw - gap * 2, bh * 0.07);
        for (let k = 0; k < 9; k++) { g.fillStyle = `rgba(0,0,0,${r() * 0.22})`; const s = bh * (0.02 + r() * 0.09); g.beginPath(); g.ellipse(x + r() * bw, y + r() * bh, s * 1.6, s, 0, 0, TAU); g.fill(); }
      }
    }
    const grain = sheet(160, 160), gg = grain.getContext("2d")!, d = gg.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 26; }
    gg.putImageData(d, 0, 0); g.fillStyle = g.createPattern(grain, "repeat")!; g.fillRect(0, 0, W, H);
    return c;
  };

  const build = () => {
    if (!W) return;
    const rows = (o.text || " ").split("\n").slice(0, 4);
    const gap = 20 + o.spacing * 100, lead = 168;
    const palette = o.colors.split("\n").map((c) => c.trim()).filter((c) => /^#[0-9a-f]{6}/i.test(c)); if (!palette.length) palette.push("#ff2fa0");
    ctx.font = "300 130px ui-sans-serif,system-ui,sans-serif";
    const size = (ch: string) => (ch === " " ? 34 : TUBES[ch]?.[0] ?? ctx.measureText(ch).width);
    const widths = rows.map((r) => Array.from(r).reduce((n, ch) => n + size(ch) + gap, -gap));
    const low = /[gjpqy,]/.test(rows[rows.length - 1]) ? 30 : 0;
    const wide = Math.max(60, ...widths), tall = (rows.length - 1) * lead + 100 + low;
    unit = Math.min((W * 0.84 * o.size) / wide, (H * 0.66 * o.size) / tall);
    const th = Math.max(3.2, o.thickness * 100);
    const wallpaper = masonry();
    base = sheet(W, H);
    const b = base.getContext("2d")!;
    // Ambient: a dark room, a little lighter in the middle.
    b.fillStyle = o.wall; b.fillRect(0, 0, W, H);
    b.globalCompositeOperation = "multiply"; b.drawImage(wallpaper, 0, 0); b.globalCompositeOperation = "source-over";
    const dark = b.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H * 0.46, Math.hypot(W, H) * 0.56); dark.addColorStop(0, "rgba(0,0,0,.1)"); dark.addColorStop(1, "rgba(0,0,0,.72)"); b.fillStyle = dark; b.fillRect(0, 0, W, H);

    const old = letters; letters = [];
    let n = 0;
    rows.forEach((row, ri) => {
      let x = W / 2 - (widths[ri] * unit) / 2; const y = H / 2 - ((tall - 0) * unit) / 2 + ri * lead * unit;
      for (const ch of Array.from(row)) {
        const w = size(ch);
        if (ch !== " ") {
          const color = palette[(palette.length > rows.length || rows.length === 1 ? n : ri) % palette.length];
          const tube = TUBES[ch];
          const path = new Path2D(tube ? tube[1] : "");
          const stroke = (g: Ctx) => (tube ? g.stroke(path) : g.strokeText(ch, 0, 100));
          const pad = 190 * unit; // room for the halo
          const cw = w * unit + pad * 2, chh = 135 * unit + pad * 2;
          const pen = (g: Ctx) => { g.setTransform(unit, 0, 0, unit, pad, pad); g.lineCap = g.lineJoin = "round"; g.font = ctx.font; };
          const lit = sheet(cw, chh), g = lit.getContext("2d")!; pen(g);
          // Light scattered in the air around the tube, then the tube: saturated rim, pale gas, white-hot core.
          g.strokeStyle = color; g.shadowColor = color;
          ([[150, 0.3], [70, 0.42], [30, 0.6], [12, 0.8]] as const).forEach(([blur, a]) => { g.globalAlpha = a * o.glow; g.shadowBlur = Math.min(blur * unit, 240); g.lineWidth = th * 0.8; stroke(g); });
          g.globalAlpha = 1; g.shadowBlur = 0;
          g.strokeStyle = color; g.lineWidth = th; stroke(g);
          g.strokeStyle = mix(color, 255, 0.45); g.lineWidth = th * 0.72; stroke(g);
          g.strokeStyle = mix(color, 255, 0.86); g.lineWidth = th * 0.42; stroke(g);
          // The same light falling on the bricks behind, a little lower because the sign stands off the wall.
          const pool = sheet(cw, chh), q = pool.getContext("2d")!; pen(q);
          // Only the shadow is kept: the stroke itself is drawn far outside the sheet.
          const far = cw * 3; q.translate(-far / unit, 0); q.shadowOffsetX = far; q.shadowOffsetY = 10 * unit;
          q.strokeStyle = color; q.shadowColor = color;
          ([[230, 1], [120, 0.9], [52, 0.75], [20, 0.5]] as const).forEach(([blur, a]) => { q.globalAlpha = Math.min(1, a * o.glow); q.shadowBlur = Math.min(blur * unit, 250); q.lineWidth = th * 2.2; stroke(q); });
          q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = "source-atop";
          const px = Math.round(x - pad), py = Math.round(y - pad);
          const keep = sheet(cw, chh), kg = keep.getContext("2d")!; kg.drawImage(pool, 0, 0); kg.globalCompositeOperation = "multiply"; kg.drawImage(wallpaper, -px, -py); kg.globalCompositeOperation = "destination-in"; kg.drawImage(pool, 0, 0);
          // Cold glass: always there, hidden by the light when the letter is on.
          b.save(); b.setTransform(unit, 0, 0, unit, x, y); b.lineCap = b.lineJoin = "round"; b.font = ctx.font;
          b.shadowColor = "rgba(0,0,0,.75)"; b.shadowBlur = 9 * unit; b.shadowOffsetY = 8 * unit; b.strokeStyle = mix(color, 20, 0.72); b.lineWidth = th; stroke(b);
          b.shadowColor = "transparent"; b.strokeStyle = mix(color, 190, 0.62); b.globalAlpha = 0.34; b.lineWidth = th * 0.66; stroke(b);
          b.globalAlpha = 0.6; b.strokeStyle = "#fff"; b.lineWidth = th * 0.13; b.translate(-th * 0.17, -th * 0.2); stroke(b); b.restore();
          const was = old[letters.length];
          letters.push({ x, y, w: w * unit, path, color, lit, wall: keep, ox: px, oy: py, on: was ? was.on : 0, burst: 0, next: rnd(1, 7), dip: 0, cool: 0, word: ri });
        }
        n++; x += (w + gap) * unit;
      }
    });
    canvas.setAttribute("aria-label", `Neon sign: ${o.text.replace(/\n/g, " ")}`);
  };

  /* ------------------------------- party ------------------------------- */
  type Bit = { x: number; y: number; vx: number; vy: number; s: number; a: number; va: number; f: number; vf: number; kind: number; color: string; life: number; drag: number };
  type Ribbon = { pts: number[]; vx: number; vy: number; color: string; life: number; ph: number };
  type Popper = { x: number; y: number; a: number; t: number; color: string; fired: boolean; scale: number };
  const bits: Bit[] = [], ribbons: Ribbon[] = [], poppers: Popper[] = [];
  const FESTIVE = ["#ff4fa3", "#ffd23f", "#2fd6ff", "#7dff8a", "#ff7a3d", "#b58bff", "#ffffff"];
  const shade = () => FESTIVE[Math.floor(Math.random() * FESTIVE.length)];
  const fire = (x: number, y: number, a: number, k: number) => {
    const n = Math.round(46 * o.confetti * k);
    for (let i = 0; i < n && bits.length < 900; i++) {
      const d = a + rnd(-0.42, 0.42) * rnd(0.3, 1), v = rnd(5, 21) * unit * 62 * (0.7 + k * 0.3) * 0.62;
      bits.push({ x, y, vx: Math.cos(d) * v, vy: Math.sin(d) * v, s: rnd(3.4, 7.6) * unit * 1.25, a: rnd(0, TAU), va: rnd(-9, 9), f: rnd(0, TAU), vf: rnd(6, 17), kind: Math.floor(rnd(0, 4)), color: shade(), life: rnd(2.6, 4.6), drag: rnd(1.5, 2.6) });
    }
    if (o.streamers) for (let i = 0; i < 3 && ribbons.length < 30; i++) {
      const d = a + rnd(-0.34, 0.34), v = rnd(620, 1050) * unit;
      ribbons.push({ pts: Array.from({ length: 34 }, () => [x, y]).flat(), vx: Math.cos(d) * v, vy: Math.sin(d) * v, color: shade(), life: rnd(2.6, 3.8), ph: rnd(0, TAU) });
    }
  };
  const pop = (L: Letter, big = false) => {
    L.burst = 1;
    if (!o.poppers || still.matches) return;
    const side = (L.x + L.w / 2 - W / 2) / (W / 2);
    const a = -Math.PI / 2 + clamp(side * 0.55, -0.55, 0.55) + rnd(-0.1, 0.1);
    poppers.push({ x: L.x + L.w / 2, y: L.y + 148 * unit, a, t: 0, color: L.color, fired: false, scale: (big ? 1.35 : 1) * clamp(unit, 0.35, 2.4) });
    if (poppers.length > 7) poppers.shift();
    wake();
  };
  /** A point on a streamer, pushed sideways so the paper hangs in loose curls. */
  const curlAt = (r: Ribbon, k: number) => { const n = Math.min(r.pts.length - 2, k + 2), m = Math.max(0, k - 2), dx = r.pts[n] - r.pts[m], dy = r.pts[n + 1] - r.pts[m + 1], d = Math.hypot(dx, dy) || 1, w = Math.sin(k * 0.44 + r.ph + time * 4) * 10 * unit * Math.min(1, k / 10); return [r.pts[k] - (dy / d) * w, r.pts[k + 1] + (dx / d) * w]; };
  const drawPopper = (p: Popper) => {
    const up = clamp(p.t / 0.13, 0, 1), after = p.t - 0.17, out = clamp((p.t - 0.85) / 0.3, 0, 1);
    const kick = after > 0 ? Math.exp(-after * 9) * Math.cos(after * 30) : 0;
    const s = p.scale * (0.3 + 0.7 * up) * (1 - out);
    if (s <= 0.01) return;
    ctx.save(); ctx.translate(p.x, p.y + (1 - up) * 60 * p.scale + kick * 20 * p.scale); ctx.rotate(p.a + Math.PI / 2 + (after < 0 ? Math.sin(p.t * 90) * 0.07 : kick * 0.08)); ctx.scale(s * (after < 0 ? 1.06 : 1), s * (after < 0 ? 0.94 : 1 + kick * 0.1));
    ctx.beginPath(); ctx.moveTo(-5, 62); ctx.quadraticCurveTo(0, 70, 5, 62); ctx.lineTo(29, -10); ctx.lineTo(-29, -10); ctx.closePath();
    const g = ctx.createLinearGradient(-29, 0, 29, 0); g.addColorStop(0, mix(p.color, 0, 0.45)); g.addColorStop(0.35, mix(p.color, 255, 0.25)); g.addColorStop(1, mix(p.color, 0, 0.55)); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip(); ctx.strokeStyle = "rgba(255,236,170,.9)"; ctx.lineWidth = 6; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-34, 8 + i * 17); ctx.lineTo(34, -8 + i * 17); ctx.stroke(); } ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, -10, 29, 8.5, 0, 0, TAU); ctx.fillStyle = after > 0 ? "#1a0d12" : mix(p.color, 255, 0.6); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = "#ffe9a8"; ctx.stroke();
    if (after > 0 && after < 0.16) { const k = 1 - after / 0.16; ctx.globalCompositeOperation = "lighter"; const f = ctx.createRadialGradient(0, -20, 0, 0, -20, 110); f.addColorStop(0, `rgba(255,240,200,${k})`); f.addColorStop(0.3, tint(p.color, 0.5 * k)); f.addColorStop(1, tint(p.color, 0)); ctx.fillStyle = f; ctx.fillRect(-120, -140, 240, 240); }
    ctx.restore();
  };

  /* ------------------------------- frame ------------------------------- */
  let raf = 0, last = 0, time = 0, seen = true, hover = -1, greeted = false;
  const level = (L: Letter, i: number, dt: number) => {
    // Striking: each letter stutters on in turn, then hums.
    const since = time - 0.25 - i * 0.07;
    if (still.matches) return 1;
    if (since < 0) return 0;
    if (since < 0.5) return Math.sin(since * 61 + i * 3) > 0.1 - since * 2 ? 0.55 + since * 0.9 : 0.06;
    L.next -= dt;
    if (L.next < 0) { L.dip = o.flicker > 0 && Math.random() < o.flicker ? rnd(0.08, 0.34) : 0; L.next = rnd(2, 11); }
    if (L.dip > 0) { L.dip -= dt; return Math.sin(time * 97 + i) > 0 ? 0.42 : 0.95; }
    return 0.965 + 0.035 * Math.sin(time * 41 + i * 2.1) * Math.min(1, o.flicker * 2);
  };
  const draw = (dt: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    if (base) ctx.drawImage(base, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    let sum = 0;
    letters.forEach((L, i) => {
      L.on = level(L, i, dt); L.burst *= Math.exp(-3.4 * dt); L.cool -= dt; sum += L.on;
      ctx.globalAlpha = clamp(L.on * 0.95 + L.burst * 0.4, 0, 1); ctx.drawImage(L.wall, L.ox, L.oy);
    });
    letters.forEach((L) => {
      ctx.globalAlpha = clamp(L.on, 0, 1); ctx.drawImage(L.lit, L.ox, L.oy);
      if (L.burst > 0.02) { ctx.globalAlpha = L.burst * 0.75; ctx.drawImage(L.lit, L.ox, L.oy); }
    });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    const lamp = letters.length ? sum / letters.length : 1;

    for (let i = poppers.length - 1; i >= 0; i--) {
      const p = poppers[i]; p.t += dt;
      if (!p.fired && p.t > 0.17) { p.fired = true; fire(p.x + Math.cos(p.a) * 14 * p.scale, p.y + Math.sin(p.a) * 14 * p.scale, p.a, p.scale / clamp(unit, 0.35, 2.4)); }
      if (p.t > 1.2) poppers.splice(i, 1);
    }
    const grav = 560 * unit;
    for (let i = ribbons.length - 1; i >= 0; i--) {
      const r = ribbons[i]; r.life -= dt; if (r.life <= 0 || r.pts[1] > H + 300 * unit) { ribbons.splice(i, 1); continue; }
      const slow = Math.exp(-1.7 * dt); r.vx *= slow; r.vy = r.vy * slow + grav * 0.6 * dt;
      r.pts[0] += r.vx * dt + Math.sin(time * 9 + r.ph) * 34 * unit * dt; r.pts[1] += r.vy * dt;
      for (let k = 2; k < r.pts.length; k += 2) { // a rope: each point trails the one ahead
        const dx = r.pts[k] - r.pts[k - 2], dy = r.pts[k + 1] - r.pts[k - 1], d = Math.hypot(dx, dy) || 1, max = 7.5 * unit;
        r.pts[k + 1] += 30 * unit * dt; if (d > max) { r.pts[k] -= (dx * (d - max)) / d; r.pts[k + 1] -= (dy * (d - max)) / d; }
      }
      ctx.globalAlpha = Math.min(1, r.life * 1.6); ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (const [w, c, off] of [[4.2, mix(r.color, 0, 0.42), 1.2], [3.2, r.color, 0], [0.9, "rgba(255,255,255,.7)", -1]] as const) {
        ctx.beginPath(); for (let k = 0; k < r.pts.length; k += 2) { const c1 = curlAt(r, k), c0 = curlAt(r, Math.max(0, k - 2)), y0 = off * unit; if (!k) ctx.moveTo(c1[0], c1[1] + y0); else ctx.quadraticCurveTo(c0[0], c0[1] + y0, (c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2 + y0); }
        ctx.lineWidth = w * unit; ctx.strokeStyle = c; ctx.stroke();
      }
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.life -= dt; if (b.life <= 0 || b.y > H + 20) { bits.splice(i, 1); continue; }
      const slow = Math.exp(-b.drag * dt); b.vx = b.vx * slow + Math.sin(time * 3 + b.f) * 46 * unit * dt; b.vy = b.vy * slow + grav * 0.72 * dt;
      b.x += b.vx * dt + Math.cos(b.f) * 22 * unit * dt; b.y += b.vy * dt; b.a += b.va * dt; b.f += b.vf * dt;
      const turn = Math.cos(b.f), shine = Math.pow(Math.max(0, Math.sin(b.f)), 12);
      ctx.setTransform(Math.cos(b.a), Math.sin(b.a), -Math.sin(b.a) * turn, Math.cos(b.a) * turn, b.x, b.y);
      ctx.globalAlpha = Math.min(1, b.life * 2) * (0.5 + 0.5 * lamp); ctx.fillStyle = turn > 0 ? b.color : mix(b.color, 0, 0.35);
      ctx.beginPath(); if (b.kind === 0) ctx.arc(0, 0, b.s * 0.62, 0, TAU); else if (b.kind === 1) { ctx.moveTo(0, -b.s); ctx.lineTo(b.s * 0.9, b.s * 0.7); ctx.lineTo(-b.s * 0.9, b.s * 0.7); } else ctx.rect(-b.s, -b.s * 0.5, b.s * 2, b.s);
      ctx.fill(); if (shine > 0.3) { ctx.globalAlpha *= shine; ctx.fillStyle = "#fff"; ctx.fill(); }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    poppers.forEach(drawPopper);
  };
  const frame = (now: number) => {
    raf = 0; const dt = Math.min(0.034, (now - (last || now)) / 1000); last = now; time += dt;
    draw(dt); if (!still.matches) wake();
  };
  function wake() { if (!raf && seen && !document.hidden) raf = requestAnimationFrame(frame); }

  const which = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H, m = 12 * unit;
    return letters.findIndex((L) => x > L.x - m && x < L.x + L.w + m && y > L.y - m * 2 && y < L.y + 118 * unit);
  };
  const touchOff = (i: number, big = false) => {
    const L = letters[i]; if (!L || L.cool > 0) return; L.cool = 0.55; pop(L, big);
    // First touch of a word sets its neighbours off as well, one after the other.
    if (!greeted) { greeted = true; letters.forEach((n, k) => { if (k !== i && Math.abs(k - i) % 3 === 0) setTimeout(() => { if (alive) pop(n); }, 90 * Math.abs(k - i)); }); }
  };
  let alive = true;
  const onMove = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; const i = which(e); canvas.style.cursor = i >= 0 ? "pointer" : ""; if (i !== hover) { hover = i; if (i >= 0) touchOff(i); } };
  const onLeave = () => { hover = -1; greeted = false; };
  const onClick = (e: MouseEvent) => { const i = which(e as PointerEvent); if (i >= 0) { letters[i].cool = 0; touchOff(i, true); } };
  canvas.addEventListener("pointermove", onMove); canvas.addEventListener("pointerleave", onLeave); canvas.addEventListener("click", onClick);

  const fit = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1); const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (!w || (w === W && h === H)) return; W = canvas.width = w; H = canvas.height = h; bits.length = ribbons.length = poppers.length = 0; build(); draw(0); wake();
  };
  const ro = new ResizeObserver(fit); ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; wake(); }); io.observe(canvas);
  const onShow = () => { last = 0; wake(); }; document.addEventListener("visibilitychange", onShow); still.addEventListener("change", onShow);
  fit();
  return {
    update(n: Required<PartyNeonProps>) {
      const redo = (["text", "colors", "size", "thickness", "spacing", "glow", "bricks", "wall"] as const).some((k) => n[k] !== o[k]);
      o = n; if (redo) build(); if (still.matches) draw(0); wake();
    },
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", onShow); still.removeEventListener("change", onShow); canvas.remove(); },
  };
}
/* engine:end */

export default function PartyNeon({
  text = "Party\ntonight",
  colors = "#ff2f92\n#27d3ff",
  size = 1,
  thickness = 0.075,
  spacing = 0.05,
  glow = 1,
  flicker = 0.35,
  poppers = true,
  confetti = 1,
  streamers = true,
  bricks = true,
  wall = "#3a3340",
}: PartyNeonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof mountPartyNeon> | null>(null);

  useEffect(() => {
    const options = { text, colors, size, thickness, spacing, glow, flicker, poppers, confetti, streamers, bricks, wall };
    if (engine.current) engine.current.update(options);
    else if (ref.current) engine.current = mountPartyNeon(ref.current, options);
  }, [text, colors, size, thickness, spacing, glow, flicker, poppers, confetti, streamers, bricks, wall]);

  useEffect(
    () => () => {
      engine.current?.destroy();
      engine.current = null;
    },
    [],
  );

  return <div ref={ref} style={{ position: "relative", width: "100%", height: "100%", minHeight: 240, overflow: "hidden", background: "#08070a" }} />;
}
