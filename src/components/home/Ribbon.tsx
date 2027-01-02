"use client";
/**
 * The hero's ribbon: a long strip of component pictures that flies through the
 * page as you scroll. It rises from the bottom left behind the headline, turns
 * at the right edge, sweeps back in front of it, and climbs away to the top right.
 *
 * Drawn with plain WebGL. Pictures are bent to follow the path, so each one is
 * a strip of thin slices. What passes behind the headline is copied to a second
 * canvas underneath it. Numbers come from .reanimate/hero/spec.md.
 *
 * It takes one screen of scrolling. By then the last picture is in the middle of
 * the near pass, and it leaves the ribbon to become the next section's first card.
 */
import { useRouter } from "next/navigation";
import { type RefObject, useEffect, useRef } from "react";
import { onTick } from "../people/Troupe";
import { baton, type Hand, LAST } from "./baton";

const IDS = ["koi-pond", "party-neon", "corner-shop", "glass-carousel", "interactive-orb", "zero-gravity", "horizon-glyphs", "wardrobe-rail", "cheering-crowd", "liquid-showcase", LAST];
const COUNT = IDS.length;
/** Sizes the headline's blur may take, in pixels. */
const SMEARS = [1, 2, 3, 5, 8, 12, 18, 27, 44];
const ASPECT = 800 / 550;
const SLICES = 12;

/* The path: where the middle of the strip is (shares of the window, y measured from its centre),
   how tall a picture is there, how square-on it faces us, and how much it belongs to the near pass. */
type Node = [x: number, y: number, tall: number, facing: number, near: number];
const PATH: Node[] = [
  [0.1, 1.0, 0.135, 1, 0], [0.155, 0.56, 0.137, 1, 0], [0.235, 0.27, 0.142, 1, 0], [0.34, 0.145, 0.142, 1, 0], [0.47, 0.078, 0.14, 1, 0], [0.62, 0.037, 0.138, 1, 0], [0.76, 0.016, 0.14, 0.95, 0], [0.87, 0.012, 0.15, 0.75, 0],
  [0.95, 0.018, 0.17, 0.5, 0], [1.04, 0.025, 0.2, 0.35, 0.2], [1.075, 0.022, 0.235, 0.3, 0.5], [1.04, 0.012, 0.265, 0.4, 0.85],
  [0.91, 0.002, 0.282, 0.75, 1], [0.7, -0.012, 0.29, 1, 1], [0.5, -0.012, 0.295, 1, 1], [0.3, 0, 0.29, 1, 1], [0.1, 0.013, 0.28, 0.8, 1], [-0.05, 0.018, 0.26, 0.5, 0.9],
  [-0.15, 0, 0.22, 0.35, 0.5], [-0.18, -0.05, 0.19, 0.3, 0.2], [-0.13, -0.085, 0.165, 0.4, 0], [-0.03, -0.1, 0.147, 0.8, 0], [0.15, -0.16, 0.14, 1, 0], [0.4, -0.245, 0.14, 1, 0], [0.65, -0.33, 0.14, 1, 0], [0.9, -0.415, 0.14, 1, 0], [1.15, -0.5, 0.14, 1, 0], [1.5, -0.62, 0.14, 1, 0],
];
const TURN_1 = 10, TURN_2 = 19;

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** How close the near pass comes, by how far the head of the strip has travelled. */
const CLOSE: [number, number][] = [[13, 1.15], [20, 1.45], [25, 1.55], [28, 1.35], [32, 1.05], [42, 0.96]];
const closeness = (s: number) => {
  if (s <= CLOSE[0][0]) return CLOSE[0][1];
  for (let i = 1; i < CLOSE.length; i++) if (s < CLOSE[i][0]) { const [a, u] = CLOSE[i - 1], [b, v] = CLOSE[i]; return u + (v - u) * smooth(a, b, s); }
  return CLOSE[CLOSE.length - 1][1];
};

const VERT = `#version 300 es
in vec2 p; in vec2 t; uniform vec2 size; out vec2 uv;
void main(){ uv = t; gl_Position = vec4(p.x / size.x * 2. - 1., 1. - p.y / size.y * 2., 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D pic; uniform float shown; out vec4 o;
void main(){
  vec2 q = (abs(uv - .5) - .5) * vec2(${ASPECT.toFixed(4)}, 1.) + .05;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .05;
  float a = 1. - smoothstep(-fwidth(d), fwidth(d) * .4, d);
  vec3 c = mix(vec3(.84, .85, .87), texture(pic, uv).rgb, shown);
  o = vec4(c * a, a);
}`;

export function Ribbon({ stage, lines }: { /** The element whose scroll drives the ribbon. */ stage: RefObject<HTMLElement | null>; /** The two halves of the headline, and what fades with them. */ lines: RefObject<HTMLElement | null>[] }) {
  const far = useRef<HTMLCanvasElement>(null), near = useRef<HTMLCanvasElement>(null);
  const refs = useRef(lines);
  const router = useRouter();
  const open = useRef((id: string) => router.push(`/components/${id}`));

  useEffect(() => {
    const wrap = stage.current!, back = far.current!, front = near.current!, flat = back.getContext("2d")!, still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const [top, bottom, aside] = refs.current.map((r) => r.current!), blurs = [...wrap.querySelectorAll("feGaussianBlur")];
    const gl = front.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "high-performance" });
    if (!gl) return;

    /* ---- program ---- */
    const shader = (kind: number, src: string) => { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const at = (n: string) => gl.getUniformLocation(prog, n), uSize = at("size"), uShown = at("shown");
    const strip = new Float32Array((SLICES + 1) * 2 * 4), buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, strip.byteLength, gl.DYNAMIC_DRAW);
    for (const [name, offset] of [["p", 0], ["t", 8]] as const) { const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 16, offset); }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    /* ---- pictures, one at a time so no frame has to take two ---- */
    const pics = IDS.map(() => ({ tex: gl.createTexture()!, ready: false, shown: 0 }));
    let gone = false, dirty = true;
    pics.forEach((p) => { gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([214, 217, 222, 255])); });
    const fetchPic = async (i: number) => {
      const img = new Image();
      img.src = `/posters/${IDS[i]}.webp`;
      await img.decode().catch(() => null);
      if (gone || !img.naturalWidth) return;
      gl.bindTexture(gl.TEXTURE_2D, pics[i].tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      pics[i].ready = dirty = true;
    };
    void (async () => { for (let i = 0; i < IDS.length && !gone; i++) await fetchPic(i); })();

    /* ---- the path in pixels, measured out in picture widths ---- */
    let W = 1, H = 1, unit = 1, path: number[][] = [], total = 1, turn1 = 0, turn2 = 0, reach = 1, rest = 0, density = 1;
    const measure = () => {
      // A page kept in the background by the router has no size.
      if (!front.clientWidth || !front.clientHeight) return;
      W = front.clientWidth;
      H = front.clientHeight;
      unit = Math.min(H, W * 1.15);
      // Tall windows pull the strip towards the middle, but it still has to come from under the edge.
      const fit = clamp(unit / H, 0.62, 1);
      density = Math.min(window.devicePixelRatio || 1, W < 768 ? 2 : 1.75);
      for (const c of [back, front]) { c.width = Math.round(W * density); c.height = Math.round(H * density); }
      gl.viewport(0, 0, front.width, front.height);
      gl.uniform2f(uSize, W, H);
      path = [];
      let s = 0;
      const FINE = 16;
      for (let i = 0; i < PATH.length - 1; i++) {
        if (i === TURN_1) turn1 = s;
        if (i === TURN_2) turn2 = s;
        const a = PATH[Math.max(0, i - 1)], b = PATH[i], c = PATH[i + 1], d = PATH[Math.min(PATH.length - 1, i + 2)];
        for (let k = 0; k < FINE; k++) {
          const u = k / FINE, v = b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u));
          const p = [v[0] * W, H / 2 + v[1] * H * (i < 2 ? 1 : fit), v[2] * unit, v[3], clamp(v[4]), s], q = path[path.length - 1];
          if (q) p[5] = s += Math.hypot(p[0] - q[0], p[1] - q[1]) / (p[2] * ASPECT * 1.045 * p[3]);
          path.push(p);
        }
      }
      total = s;
      // At rest the first picture has just climbed into view; at the end the last one is in the middle of the near pass.
      rest = path.find((p) => p[1] < H * (W < 768 ? 0.84 : 0.79))![5];
      reach = path.find((p) => p[5] > turn1 && p[0] < W * 0.56)![5] + COUNT - 0.5;
      dirty = true;
    };
    const point = (s: number, close: number) => {
      let lo = 0, hi = path.length - 2;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (path[m][5] <= s) lo = m; else hi = m - 1; }
      const a = path[lo], b = path[lo + 1], u = clamp((s - a[5]) / (b[5] - a[5] || 1)), z = 1 + (close - 1) * (a[4] + (b[4] - a[4]) * u);
      let nx = -(b[1] - a[1]), ny = b[0] - a[0];
      const long = Math.hypot(nx, ny) || 1, face = smooth(0.5, 0.9, a[3]);
      // "Up" for a picture is square to the path, except in the turns, where it stays upright.
      if (ny < 0) { nx = -nx; ny = -ny; }
      nx = (nx / long) * face;
      ny = 1 + (ny / long - 1) * face;
      const n = Math.hypot(nx, ny), tall = (a[2] + (b[2] - a[2]) * u) * z;
      return { x: W / 2 + (a[0] + (b[0] - a[0]) * u - W / 2) * z, y: H / 2 + (a[1] + (b[1] - a[1]) * u - H / 2) * z, nx: (nx / n) * tall * 0.5, ny: (ny / n) * tall * 0.5 };
    };

    /* ---- drawing ---- */
    let boxes: { i: number; q: number[] }[] = [], backClear = true;
    const draw = (i: number, head: number, close: number) => {
      const s0 = head - i - 1, pic = pics[i % pics.length];
      if (s0 > total - 0.1 || s0 + 1 < 0) return;
      const ends = [point(clamp(s0, 0, total), close), point(clamp(s0 + 1, 0, total), close)], flip = ends[1].x < ends[0].x;
      let seen = false;
      for (let c = 0; c <= SLICES; c++) {
        const u = c / SLICES, p = point(clamp(s0 + 0.022 + u * 0.956, 0, total), close), o = c * 8, t = flip ? 1 - u : u;
        strip.set([p.x - p.nx, p.y - p.ny, t, 0, p.x + p.nx, p.y + p.ny, t, 1], o);
        const r = Math.abs(p.ny) + Math.abs(p.nx);
        if (p.x > -r && p.x < W + r && p.y > -r && p.y < H + r) seen = true;
      }
      if (!seen) return;
      const e = SLICES * 8;
      boxes.push({ i: i % IDS.length, q: [strip[0], strip[1], strip[e], strip[e + 1], strip[e + 4], strip[e + 5], strip[4], strip[5]] });
      gl.bindTexture(gl.TEXTURE_2D, pic.tex);
      gl.uniform1f(uShown, pic.shown);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, strip);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SLICES + 1) * 2);
    };
    /* When pictures pass the note, it gets a sheet of frosted glass to stand on. */
    const note = aside.querySelector<HTMLElement>("[data-note]");
    let plate = false;
    const shield = () => {
      if (!note) return;
      const x0 = note.offsetLeft - note.offsetWidth / 2 - 20, x1 = x0 + note.offsetWidth + 40, mid = note.offsetTop, tall = note.offsetHeight / 2 + 20, crossed = boxes.some(({ q }) => Math.min(q[0], q[2], q[4], q[6]) < x1 && Math.max(q[0], q[2], q[4], q[6]) > x0 && Math.min(q[1], q[3], q[5], q[7]) < mid + tall && Math.max(q[1], q[3], q[5], q[7]) > mid - tall);
      if (crossed !== plate) note.toggleAttribute("data-plate", (plate = crossed));
    };
    const paint = (head: number) => {
      const close = closeness(head), order = Array.from({ length: COUNT }, (_, i) => i), middle = (i: number) => head - i - 0.5;
      boxes = [];
      gl.clearColor(0, 0, 0, 0);
      const behind = order.filter((i) => middle(i) < turn1 && middle(i) > -1);
      if (behind.length || !backClear) {
        gl.clear(gl.COLOR_BUFFER_BIT);
        behind.reverse().forEach((i) => draw(i, head, close));
        flat.clearRect(0, 0, back.width, back.height);
        if (behind.length) flat.drawImage(front, 0, 0);
        backClear = !behind.length;
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      const mine = baton.taken ? order.slice(0, -1) : order;
      mine.filter((i) => middle(i) >= turn2).forEach((i) => draw(i, head, close));
      mine.filter((i) => middle(i) >= turn1 && middle(i) < turn2).reverse().forEach((i) => draw(i, head, close));
      shield();
    };

    /* ---- the headline: pulled apart by the scroll, smeared by its own speed ---- */
    let lastShift = 0, smear = 0, smeared = -1;
    const pull = (head: number, dt: number) => {
      const done = (head - rest) / (reach - rest), shift = W * (0.1 * Math.min(done, 0.52) + Math.pow(clamp((done - 0.52) / 0.4), 1.7) * 1.05), speed = dt ? Math.abs(shift - lastShift) / dt : 0;
      lastShift = shift;
      top.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0)`;
      bottom.style.transform = `translate3d(${(-shift).toFixed(1)}px, 0, 0)`;
      const fade = 1 - smooth(0.4, 0.6, done);
      aside.style.opacity = fade.toFixed(3);
      aside.style.visibility = fade < 0.02 ? "hidden" : "";
      smear += (Math.min(W * 0.034, 44, speed * 0.036) - smear) * (dt ? 1 - Math.exp(-14 * dt) : 1);
      // A handful of sizes only: every new one costs the browser a fresh surface. Words that have left are not drawn at all.
      const out = shift > W * 1.02, s = out || smear < 0.5 ? 0 : SMEARS.find((v) => v >= smear) ?? SMEARS[SMEARS.length - 1];
      top.style.visibility = bottom.style.visibility = out ? "hidden" : "";
      if (s === smeared) return;
      smeared = s;
      blurs.forEach((b) => b.setAttribute("stdDeviation", `${s} 0`));
      top.style.filter = bottom.style.filter = s ? "url(#smear)" : "";
    };

    let head = 0, age = 0, held = false, stop: (() => void) | undefined;
    const goal = () => { const r = wrap.getBoundingClientRect(); return rest + clamp((64 - r.top) / Math.max(1, r.height - front.clientHeight), 0, 1.35) * (reach - rest); };
    const step = (dt: number) => {
      if (!path.length) return;
      age += dt;
      // On arrival the strip climbs into place from under the edge; at rest it sways a little.
      const to = goal() + Math.sin(age * 0.8) * 0.16 * (1 - smooth(rest, rest + 3, goal())), was = head;
      head += (to - head) * (1 - Math.exp(-(age < 1.6 ? 3.2 : 9) * dt));
      pics.forEach((p) => { if (p.ready && p.shown < 1) { p.shown = Math.min(1, p.shown + dt * 3.5); dirty = true; } });
      if (Math.abs(head - was) > 0.0004 || dirty || held !== baton.taken) { dirty = false; held = baton.taken; paint(head); }
      pull(Math.max(rest, head), dt);
    };
    measure();
    head = goal() > rest + 0.5 || still ? goal() : rest - 3.5;
    /** Where the last picture is right now. Once the deck has it, it hangs back near the middle, and lets the others go on without it. */
    const last = (): Hand | null => {
      const r = front.getBoundingClientRect(), brake = reach - COUNT - 1, run = head - COUNT - brake, s = brake + (run > 0 ? 1.4 * (1 - Math.exp(-run / 1.4)) : run);
      if (!path.length || !r.width || s < -1) return null;
      const close = closeness(head), [a, m, b] = [s + 0.022, s + 0.5, s + 0.978].map((v) => point(clamp(v, 0, total), close)), flip = b.x < a.x ? -1 : 1;
      return { x: r.left + m.x, y: r.top + m.y, w: Math.hypot(b.x - a.x, b.y - a.y), h: Math.hypot(m.nx, m.ny) * 2, r: (Math.atan2((b.y - a.y) * flip, (b.x - a.x) * flip) * 180) / Math.PI };
    };
    if (!still) baton.spot = last;
    const ro = new ResizeObserver(() => { measure(); if (still && path.length) paint(head); });
    ro.observe(front);
    const io = new IntersectionObserver(([e]) => {
      stop?.();
      stop = e.isIntersecting ? onTick(still ? () => { if (pics.some((p) => p.ready && !p.shown)) { pics.forEach((p) => (p.shown = p.ready ? 1 : 0)); paint(head); } } : step) : undefined;
    });
    io.observe(wrap);

    /* ---- pictures can be opened ---- */
    const under = (e: PointerEvent | MouseEvent) => {
      if ((e.target as Element).closest("a, button")) return;
      const r = front.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      for (let b = boxes.length - 1; b >= 0; b--) {
        const q = boxes[b].q;
        let side = 0, inside = true;
        for (let k = 0; k < 4 && inside; k++) { const j = (k + 1) % 4, c = (q[j * 2] - q[k * 2]) * (y - q[k * 2 + 1]) - (q[j * 2 + 1] - q[k * 2 + 1]) * (x - q[k * 2]); if (side && c * side < 0) inside = false; side = side || c; }
        if (inside) return IDS[boxes[b].i];
      }
    };
    const host = front.parentElement!;
    const hover = (e: PointerEvent) => (host.style.cursor = under(e) ? "pointer" : "");
    const press = (e: MouseEvent) => { const id = under(e); if (id) open.current(id); };
    host.addEventListener("pointermove", hover, { passive: true });
    host.addEventListener("click", press);
    return () => {
      gone = true;
      if (baton.spot === last) Object.assign(baton, { spot: null, taken: false });
      stop?.();
      io.disconnect();
      ro.disconnect();
      host.removeEventListener("pointermove", hover);
      host.removeEventListener("click", press);
      pics.forEach((p) => gl.deleteTexture(p.tex));
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [stage]);

  return (
    <>
      <canvas ref={far} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
      <canvas ref={near} aria-hidden className="pointer-events-none absolute inset-0 z-20 h-full w-full" />
      <svg aria-hidden className="absolute h-0 w-0">
        <filter id="smear" x="-30%" width="160%" y="-5%" height="110%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="0 0" />
        </filter>
      </svg>
    </>
  );
}
