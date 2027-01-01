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
  type Letter = { x: number; y: number; w: number; path: Path2D; color: string; lit: HTMLCanvasElement; wall: HTMLCanvasElement; ox: number; oy: number; on: number; burst: number; next: number; dip: number; cool: number; word: number; points: number[][]; ripple: number; gain: number; target: number };
  let W = 0, H = 0, dpr = 1, unit = 1;
  let letters: Letter[] = [];
  let base: HTMLCanvasElement | null = null;
  const sheet = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const hex = (c: string) => { const m = /^#?([0-9a-f]{6})/i.exec(c.trim()); const n = parseInt(m ? m[1] : "ff2fa0", 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mix = (c: string, to: number, k: number) => `rgb(${hex(c).map((v) => Math.round(v + (to - v) * k)).join(",")})`;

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

  /** Points along the tube, so sparks leave from the glass itself. */
  const trace = (d: string | undefined, w: number) => { if (!d) return Array.from({ length: 24 }, () => [Math.random() * w, 30 + Math.random() * 65]); const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); const l = p.getTotalLength(); return Array.from({ length: 36 }, (_, i) => { const q = p.getPointAtLength((i / 35) * l); return [q.x, q.y]; }); };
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
          letters.push({ x, y, w: w * unit, path, color, lit, wall: keep, ox: px, oy: py, on: was ? was.on : 0, burst: 0, next: rnd(1, 7), dip: 0, cool: 0, word: ri, points: trace(tube?.[1], w), ripple: -1, gain: 0, target: 0 });
        }
        n++; x += (w + gap) * unit;
      }
    });
    canvas.setAttribute("aria-label", `Neon sign: ${o.text.replace(/\n/g, " ")}`);
  };

  /* ------------------------------- party ------------------------------- */
  // Fine foil that lifts off the glass, hangs in the air and catches the light of the sign.
  type Fleck = { x: number; y: number; vx: number; vy: number; z: number; s: number; a: number; va: number; f: number; vf: number; foil: boolean; rgb: string; t: number; life: number; seed: number };
  const flecks: Fleck[] = [];
  const air = { x: 0, y: 0, vx: 0, vy: 0, on: 0 }, lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const rgbOf = (c: string, k: number) => hex(c).map((v) => Math.round(v + (255 - v) * k)).join(",");
  const release = (L: Letter, k: number) => {
    if (!o.poppers || still.matches) return;
    const n = Math.round(15 * o.confetti * k);
    for (let i = 0; i < n && flecks.length < 260; i++) {
      const p = L.points[Math.floor(Math.random() * L.points.length)], a = rnd(0, TAU), v = rnd(16, 74) * unit * (0.8 + k * 0.2), warm = Math.random();
      const z = Math.random() < 0.12 ? rnd(1.7, 2.6) : rnd(0.6, 1.25); // a few drift right past the lens, out of focus
      flecks.push({ x: L.x + p[0] * unit, y: L.y + p[1] * unit, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 34 * unit, z, s: rnd(0.9, 2.1) * unit * z, a: rnd(0, TAU), va: rnd(-3, 3), f: rnd(0, TAU), vf: rnd(2.5, 8), foil: Math.random() < 0.62, rgb: warm < 0.5 ? rgbOf(L.color, 0.45) : warm < 0.8 ? "255,226,170" : "255,255,255", t: -rnd(0, 0.16), life: rnd(1.5, 3.1), seed: rnd(0, 100) });
    }
    wake();
  };
  const drawFlecks = (dt: number, lamp: number) => {
    const reach = 120 * unit, grow = Math.exp(-4 * dt); air.vx *= grow; air.vy *= grow;
    ctx.globalCompositeOperation = "lighter";
    for (let i = flecks.length - 1; i >= 0; i--) {
      const p = flecks[i]; p.t += dt; if (p.t < 0) continue; if (p.t > p.life) { flecks.splice(i, 1); continue; }
      // Slow currents, plus whatever the pointer stirs up as it passes.
      const wind = Math.sin(p.y / (90 * unit) + time * 0.7 + p.seed) + Math.cos(p.x / (130 * unit) - time * 0.5), dx = p.x - air.x, dy = p.y - air.y, near = Math.exp(-(dx * dx + dy * dy) / (reach * reach)) * air.on, slow = Math.exp(-1.9 * dt);
      p.vx = p.vx * slow + (wind * 26 * unit + air.vx * near * 2.6) * dt; p.vy = p.vy * slow + (15 * unit + air.vy * near * 2.6) * dt; p.x += p.vx * p.z * dt; p.y += p.vy * p.z * dt; p.a += p.va * dt; p.f += p.vf * dt;
      const u = p.t / p.life, fade = Math.min(1, p.t / 0.18) * (1 - u) * (1 - u * 0.4), turn = Math.cos(p.f), glint = p.foil ? 0.18 + 0.82 * Math.pow(Math.abs(turn), 5) : 0.6 + 0.3 * Math.sin(p.f * 0.7), soft = p.z > 1.5, al = fade * glint * (0.35 + 0.65 * lamp);
      if (soft) { const R = p.s * 3.4, g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R); g.addColorStop(0, `rgba(${p.rgb},${al * 0.3})`); g.addColorStop(0.7, `rgba(${p.rgb},${al * 0.2})`); g.addColorStop(1, `rgba(${p.rgb},0)`); ctx.fillStyle = g; ctx.fillRect(p.x - R, p.y - R, R * 2, R * 2); continue; }
      const H2 = p.s * 5, g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, H2); g.addColorStop(0, `rgba(${p.rgb},${al * 0.42})`); g.addColorStop(1, `rgba(${p.rgb},0)`); ctx.fillStyle = g; ctx.fillRect(p.x - H2, p.y - H2, H2 * 2, H2 * 2);
      ctx.fillStyle = `rgba(${p.rgb},${al})`; if (p.foil) { ctx.setTransform(Math.cos(p.a), Math.sin(p.a), -Math.sin(p.a) * turn, Math.cos(p.a) * turn, p.x, p.y); ctx.fillRect(-p.s, -p.s * 0.62, p.s * 2, p.s * 1.24); ctx.setTransform(1, 0, 0, 1, 0, 0); } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 0.6, 0, TAU); ctx.fill(); }
    }
    ctx.globalCompositeOperation = "source-over";
  };

  /* ------------------------------- frame ------------------------------- */
  let raf = 0, last = 0, time = 0, seen = true, hover = -1;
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
    let sum = 0; const ease = 1 - Math.exp(-5 * dt); lean.x += (lean.tx - lean.x) * ease; lean.y += (lean.ty - lean.y) * ease;
    letters.forEach((L, i) => {
      if (L.ripple > 0 && (L.ripple -= dt) <= 0) { L.ripple = -1; L.target = Math.max(L.target, L.gain); }
      L.on = level(L, i, dt); L.target = i === hover ? Math.max(L.target, 0.7) : L.target * Math.exp(-2.1 * dt); L.burst += (L.target - L.burst) * (1 - Math.exp(-(L.target > L.burst ? 9 : 2.4) * dt)); L.cool -= dt; sum += L.on;
      ctx.globalAlpha = clamp(L.on * (0.84 + L.burst * 0.26), 0, 1); ctx.drawImage(L.wall, L.ox + lean.x, L.oy + lean.y);
    });
    letters.forEach((L) => {
      ctx.globalAlpha = clamp(L.on, 0, 1); ctx.drawImage(L.lit, L.ox, L.oy);
      if (L.burst > 0.02) { ctx.globalAlpha = L.burst * 0.3 * L.on; ctx.drawImage(L.lit, L.ox, L.oy); }
    });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    const lamp = letters.length ? sum / letters.length : 1;

    drawFlecks(dt, lamp);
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
  const touch = (i: number, k = 1) => {
    const L = letters[i]; if (!L || L.cool > 0) return; L.cool = 0.7; L.target = 1; release(L, k);
    // The light runs on into the letters either side, a little weaker each time.
    letters.forEach((n, q) => { const d = Math.abs(q - i); if (d && d < 5) { n.ripple = 0.07 * d; n.gain = 0.5 / d; } }); wake();
  };
  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H; if (air.on) { air.vx += (x - air.x) * 5; air.vy += (y - air.y) * 5; const v = Math.hypot(air.vx, air.vy), m = 900 * unit; if (v > m) { air.vx *= m / v; air.vy *= m / v; } } air.x = x; air.y = y; air.on = 1; lean.tx = (0.5 - x / W) * 16 * unit; lean.ty = (0.5 - y / H) * 10 * unit;
    if (e.pointerType !== "mouse") return; const i = which(e); canvas.style.cursor = i >= 0 ? "pointer" : ""; if (i !== hover) { hover = i; if (i >= 0) touch(i); }
  };
  const onLeave = () => { hover = -1; air.on = 0; lean.tx = lean.ty = 0; };
  const onClick = (e: MouseEvent) => { const i = which(e as PointerEvent); if (i >= 0) { letters[i].cool = 0; touch(i, 2.2); } };
  canvas.addEventListener("pointermove", onMove); canvas.addEventListener("pointerleave", onLeave); canvas.addEventListener("click", onClick);

  const fit = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1); const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (!w || (w === W && h === H)) return; W = canvas.width = w; H = canvas.height = h; flecks.length = 0; build(); draw(0); wake();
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
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", onShow); still.removeEventListener("change", onShow); canvas.remove(); },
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
  bricks = true,
  wall = "#3a3340",
}: PartyNeonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof mountPartyNeon> | null>(null);

  useEffect(() => {
    const options = { text, colors, size, thickness, spacing, glow, flicker, poppers, confetti, bricks, wall };
    if (engine.current) engine.current.update(options);
    else if (ref.current) engine.current = mountPartyNeon(ref.current, options);
  }, [text, colors, size, thickness, spacing, glow, flicker, poppers, confetti, bricks, wall]);

  useEffect(
    () => () => {
      engine.current?.destroy();
      engine.current = null;
    },
    [],
  );

  return <div ref={ref} style={{ position: "relative", width: "100%", height: "100%", minHeight: 240, overflow: "hidden", background: "#08070a" }} />;
}
