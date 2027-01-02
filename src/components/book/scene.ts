/**
 * A wire-bound book in 3D. Every leaf is a sheet of thin strips that bends as it
 * turns: the outer edge leads on the way up and trails on the way down, the way
 * paper does. Pages are printed by paint.ts, sharp ones only near the reader.
 */
import * as THREE from "three";
import type { Book } from "@/lib/books";
import { onTick } from "../people/Troupe";
import { makeDesk } from "./desk";
import { HOLES, load, paintDraft, paintPage, SHEET } from "./paint";

const H = 4, GAP = 0.15, SX = 34, SY = 14, FOV = 26, TILT = -0.1;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Lifts with care, passes over, and is laid down gently. */
const ease = (x: number) => { const s = x * x * (3 - 2 * x); return s * 0.55 + (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2) * 0.45; };

/** Creases in paper, as a normal map: a few dozen folds of all lengths, each a shallow ridge, over a gentle swell. */
function creases() {
  const w = 288, h = 394, high = new Float32Array(w * h), out = new Uint8Array(w * h * 4);
  let seed = 11;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 34; n++) {
    const big = n < 9, a = dice() * Math.PI, cx = dice() * w, cy = dice() * h, nx = Math.cos(a), ny = Math.sin(a), reach = (big ? 190 : 62) * (0.5 + dice()), wide = (big ? 15 : 6) * (0.6 + dice()), lift = (big ? 3.4 : 1.25) * (dice() < 0.5 ? -1 : 1), sway = (dice() - 0.5) * 0.004;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = x - cx, dy = y - cy, along = (-dx * ny + dy * nx) / reach;
        if (along > 1 || along < -1) continue;
        const d = Math.abs(dx * nx + dy * ny + sway * (along * reach) ** 2);
        if (d < wide * 4) high[y * w + x] += lift * Math.exp(-d / wide) * (1 - along * along);
      }
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x, gx = high[y * w + Math.min(w - 1, x + 1)] - high[y * w + Math.max(0, x - 1)], gy = high[Math.min(h - 1, y + 1) * w + x] - high[Math.max(0, y - 1) * w + x], l = Math.hypot(gx, gy, 2);
      out.set([127.5 - (gx / l) * 127.5, 127.5 - (gy / l) * 127.5, 127.5 + (2 / l) * 127.5, 255], i * 4);
    }
  const t = new THREE.DataTexture(out, w, h);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export type Place = { page: number; spread: boolean; left: number | null; right: number | null };
export type BookScene = { go: (page: number) => void; zoom: (yes: boolean) => void; next: () => void; prev: () => void; dispose: () => void };

/** `bow` is the angle of each strip and `haste` how fast it is changing. */
type Leaf = { bow: Float32Array; haste: Float32Array; still: boolean; grain: [number, number, number]; geo: THREE.BufferGeometry; pos: Float32Array; t: number; drawn: number; from: number; to: number; at: number; wait: number; faces: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial]; sheets: THREE.Mesh[] };

export function openBook(canvas: HTMLCanvasElement, book: Book, start: number, still: boolean, room: () => { top: number; bottom: number }, onMove: (p: Place) => void, onTurn: () => void, onZoom: (yes: boolean) => void): BookScene {
  const total = book.pages.length, count = total / 2, W = H * (book.ratio ?? 0.75), THICK = Math.min(0.011, 0.34 / count);
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFShadowMap;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 60), body = new THREE.Group();
  scene.add(body, new THREE.HemisphereLight(0xffffff, 0xd9c6b0, 0.72));
  // Daylight from a window at the top left, low enough to rake across the paper.
  const sun = new THREE.DirectionalLight(0xfff3e2, 2.05);
  sun.position.set(-6.4, 6.2, 9.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 2048 : 4096, small ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 30 });
  sun.shadow.radius = 4;
  sun.shadow.normalBias = 0.02;
  body.add(sun, sun.target);
  // A cooler glow from the laptop's side, which keeps the shadows from going dead.
  const fill = new THREE.DirectionalLight(0xcfdfff, 0.26);
  fill.position.set(7, -3, 6);
  body.add(fill, fill.target);

  /* ---- printing ---- */
  let dirty = true;
  const sharpest = gl.capabilities.getMaxAnisotropy();
  const sheet = (page: number, width: number) => {
    const c = document.createElement("canvas");
    return paintPage(book, page, c, width).then(() => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = sharpest;
      // The back of a leaf is read from the other side.
      if (page % 2) {
        t.wrapS = THREE.RepeatWrapping;
        t.repeat.x = -1;
        t.offset.x = 1;
      }
      return t;
    });
  };
  const blank = (colour: string) => {
    const v = new THREE.Color(colour).getRGB(new THREE.Color(), THREE.SRGBColorSpace), t = new THREE.DataTexture(new Uint8Array([v.r * 255, v.g * 255, v.b * 255, 255]), 1, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };

  /* ---- leaves ---- */
  const index: number[] = [], uv: number[] = [];
  for (let y = 0; y <= SY; y++)
    for (let x = 0; x <= SX; x++) {
      uv.push(x / SX, y / SY);
      if (x < SX && y < SY) {
        const a = y * (SX + 1) + x, b = a + SX + 1;
        index.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
  const relief = creases();
  const leaves: Leaf[] = Array.from({ length: count }, (_, i) => {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array((SX + 1) * (SY + 1) * 3);
    geo.setIndex(index);
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const sheets: THREE.Mesh[] = [], faces = [0, 1].map((k) => {
      const m = new THREE.MeshStandardMaterial({ normalMap: relief, normalScale: new THREE.Vector2(0.05, 0.05), roughness: 0.62, envMapIntensity: 0.7, map: blank(book.pages[i * 2 + k].paper), side: k ? THREE.BackSide : THREE.FrontSide, alphaTest: 0.5 });
      m.alphaToCoverage = true;
      const mesh = new THREE.Mesh(geo, m);
      sheets.push(mesh);
      mesh.castShadow = !k;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      body.add(mesh);
      return m;
    }) as Leaf["faces"];
    faces[0].shadowSide = THREE.DoubleSide;
    return { bow: new Float32Array((SX + 1) * 3), haste: new Float32Array((SX + 1) * 3), still: true, grain: [(i * 0.618) % 1, (i * 0.414 + 0.2) % 1, (i * 0.732 + 0.5) % 1], geo, pos, t: 0, drawn: -1, from: 0, to: 0, at: 1, wait: 0, faces, sheets };
  });

  /*
   * How a sheet moves. Three lines across it (bottom, middle, top) are each a
   * chain of short strips. The hand leads from the lower corner; every strip
   * follows the one before it a little late, more so towards the free edge, so
   * the sheet arches, drags through the air and settles. Shallow waves and one
   * soft crease run across it while it is off the pile, and relax as it lands.
   */
  const ROWS = 3, rest = (leaf: Leaf) => { leaf.bow.fill(Math.PI * leaf.t); leaf.haste.fill(0); leaf.still = true; };
  const aim = (t: number, s: number, low: number) => {
    // The lower corner is ahead on the way over, and the last to let go.
    const u = clamp(t + Math.sin(Math.PI * t) * 0.13 * low), up = Math.sin(Math.PI * u), early = Math.cos(Math.PI * u);
    const roll = up * (early * (1.15 * s + 0.5 * s * s * (0.6 + low)) - 0.34 * (1 - s)), corner = Math.exp(-(Math.pow(1 - s, 2) * 26 + Math.pow(1 - low, 2) * 2.2)) * 0.95 * up * Math.max(0, early);
    return clamp(Math.PI * u + roll + corner, 0, Math.PI);
  };
  const flex = (leaf: Leaf, dt: number) => {
    const n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n;
    let moving = false;
    for (let k = 0; k < n; k++)
      for (let r = 0; r < ROWS; r++)
        for (let x = 0; x <= SX; x++) {
          const i = r * (SX + 1) + x, s = x / SX, stiff = 1500 - 1180 * Math.pow(s, 0.8), goal = aim(leaf.t, s, 1 - r);
          // Pulled towards the shape the hand asks for, and held together by its neighbours.
          const side = x ? leaf.bow[i - 1] : goal, next = x < SX ? leaf.bow[i + 1] : leaf.bow[i];
          leaf.haste[i] += (stiff * (goal - leaf.bow[i]) + 900 * (side + next - 2 * leaf.bow[i]) - 2 * 0.62 * Math.sqrt(stiff) * leaf.haste[i]) * h;
          leaf.bow[i] += leaf.haste[i] * h;
          if (leaf.bow[i] < 0 || leaf.bow[i] > Math.PI) { leaf.bow[i] = clamp(leaf.bow[i], 0, Math.PI); leaf.haste[i] *= -0.18; }
          if (Math.abs(goal - leaf.bow[i]) > 0.0015 || Math.abs(leaf.haste[i]) > 0.01) moving = true;
        }
    leaf.still = !moving;
  };
  const bend = (leaf: Leaf, i: number, fine: boolean) => {
    const t = leaf.t, up = Math.sin(Math.PI * t), z = (count - 1 - i) * THICK * (1 - t) + i * THICK * t, lively = fine ? Math.pow(up, 0.7) : 0, [p1, p2, p3] = leaf.grain;
    for (let y = 0; y <= SY; y++) {
      const v = y / SY, k0 = 2 * (v - 0.5) * (v - 1), k1 = 4 * v * (1 - v), k2 = 2 * v * (v - 0.5), N = SX + 1, a0 = clamp(leaf.bow[0] * k0 + leaf.bow[N] * k1 + leaf.bow[N * 2] * k2, 0, Math.PI);
      let px = GAP * Math.cos(a0), pz = z + GAP * 0.5 * Math.sin(a0);
      for (let x = 0; x <= SX; x++) {
        const s = x / SX, a = clamp(leaf.bow[x] * k0 + leaf.bow[N + x] * k1 + leaf.bow[N * 2 + x] * k2, 0, Math.PI), o = (y * (SX + 1) + x) * 3;
        let d = 0;
        if (lively > 0.01) {
          // Held flat by the wire, free at the edge.
          const hold = Math.min(1, s * 3.2), line = (s - (p3 * 0.16 + 0.36)) * 0.83 - (v - 0.06) * 0.56;
          d = lively * hold * (0.03 * Math.sin(6.3 * (1.15 * s + 0.75 * v) + p1 * 6.3) + 0.021 * Math.sin(6.3 * (2.3 * s - 1.7 * v) + p2 * 6.3 + t * 3) + 0.009 * Math.sin(6.3 * (3.4 * s + 3.1 * v) + p3 * 6.3) * (0.4 + s) + 0.05 * Math.exp(-Math.abs(line) / 0.042) * (1.05 - v) * s - 0.028 * Math.exp(-Math.pow((line - 0.12) / 0.05, 2)) * (1 - v) + 0.026 * Math.exp(-Math.abs(s - 0.13 - v * 0.05) / 0.03) * up);
        }
        leaf.pos[o] = px - Math.sin(a) * d;
        leaf.pos[o + 1] = (v - 0.5) * H;
        leaf.pos[o + 2] = pz + Math.cos(a) * d;
        px += (Math.cos(a) * W) / SX;
        pz += (Math.sin(a) * W) / SX;
      }
    }
    leaf.geo.attributes.position.needsUpdate = true;
    leaf.geo.computeVertexNormals();
    // The creases deepen while the sheet is handled, and all but vanish when it lies flat.
    const depth = 0.05 + 0.62 * lively;
    for (const m of leaf.faces) m.normalScale.set(depth, depth);
    leaf.drawn = t;
  };

  const desk = makeDesk(body, scene, gl, () => (dirty = true));

  /* ---- the wire ---- */
  const hole = GAP + (HOLES.inset / SHEET.w) * W, wire = new THREE.InstancedMesh(new THREE.TorusGeometry(hole, 0.027, 12, 44), new THREE.MeshPhysicalMaterial({ color: book.wire, roughness: 0.24, clearcoat: 0.9, clearcoatRoughness: 0.12, envMap: desk.room, envMapIntensity: 0.75 }), HOLES.count);
  const m4 = new THREE.Matrix4(), flat = new THREE.Matrix4().makeRotationZ(-0.1).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  for (let i = 0; i < HOLES.count; i++) wire.setMatrixAt(i, m4.makeTranslation(0, H / 2 - ((i + 0.5) * H) / HOLES.count, count * THICK * 0.5).multiply(flat));
  wire.castShadow = wire.receiveShadow = true;
  wire.frustumCulled = false;
  body.add(wire);

  /* ---- where we are ---- */
  const turnedFor = (p: number) => Math.ceil(p / 2);
  let page = clamp(start, 0, total - 1), spread = true, gone = false, width = 1, height = 1;
  const place = (): Place => {
    const k = turnedFor(page);
    return { page, spread, left: k ? k * 2 - 1 : null, right: k < count ? k * 2 : null };
  };
  leaves.forEach((l, i) => {
    l.t = l.from = l.to = i < turnedFor(page) ? 1 : 0;
    rest(l);
    bend(l, i, false);
  });

  /* ---- sharp pages near the reader, drafts of the rest ---- */
  const sharp = new Map<number, THREE.Texture>(), draft = new Map<number, THREE.Texture>();
  let detail = 0, printing = false;
  const put = (p: number, t: THREE.Texture) => {
    const m = leaves[p >> 1].faces[p % 2];
    if (m.map && !draft.has(p) && m.map !== t && !sharp.has(p)) m.map.dispose();
    m.map = t;
    dirty = true;
  };
  const wanted = () => {
    const k = turnedFor(page), near = [2 * k, 2 * k - 1, 2 * k + 1, 2 * k + 2, 2 * k - 2, 2 * k - 3];
    return near.filter((p) => p >= 0 && p < total);
  };
  const dress = (c: HTMLCanvasElement, p: number) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    if (p % 2) {
      t.wrapS = THREE.RepeatWrapping;
      t.repeat.x = -1;
      t.offset.x = 1;
    }
    return t;
  };
  const allDrafts = async () => {
    const all = await load(book.drafts!.src);
    for (let p = 0; all && p < total && !gone; p++) {
      const c = document.createElement("canvas");
      paintDraft(book, p, all, c);
      const t = dress(c, p);
      if (!sharp.has(p)) put(p, t);
      draft.set(p, t);
      if (p % 12 === 11) await new Promise((r) => setTimeout(r, 0));
    }
  };
  const print = async () => {
    if (printing) return;
    printing = true;
    for (;;) {
      const size = detail, list = wanted(), next = list.find((p) => !sharp.has(p));
      if (gone) break;
      if (next !== undefined) {
        const t = await sheet(next, size);
        if (gone || size !== detail) {
          t.dispose();
          if (gone) break;
          continue;
        }
        put(next, t);
        sharp.set(next, t);
        // Let go of pages that are far behind.
        for (const [p, old] of sharp) {
          if (sharp.size <= 9) break;
          if (wanted().includes(p)) continue;
          put(p, draft.get(p) ?? blank(book.pages[p].paper));
          sharp.delete(p);
          old.dispose();
        }
      } else {
        if (book.drafts) {
          if (!draft.size) await allDrafts();
          break;
        }
        const rough = Array.from({ length: total }, (_, p) => p).find((p) => !draft.has(p));
        if (rough === undefined) break;
        const t = await sheet(rough, 225);
        if (gone) break;
        if (!sharp.has(rough)) put(rough, t);
        draft.set(rough, t);
      }
      await new Promise((r) => setTimeout(r, 12));
    }
    printing = false;
  };

  /* ---- the view ---- */
  const look = { x: 0, far: 10, y: 0, px: 0, py: 0, flat: 0 }, want = { ...look }, pan = { x: 0, y: 0 };
  let close = 1;
  let age = 0;
  const frame = () => {
    const k = turnedFor(page), middle = GAP + W / 2, half = Math.tan((FOV * Math.PI) / 360), { top, bottom } = room(), free = (height - top - bottom) / height, wide = spread ? (GAP + W) * 2 + 1.1 : W + GAP + 0.3, shut = k === 0 || k === count;
    want.far = Math.max((H * (spread ? 1.1 : 1.04)) / 2 / half / free, wide / 2 / half / camera.aspect) * (shut ? (spread ? 1.26 : 1.1) : 1) + 0.4;
    want.x = spread ? (k === 0 ? middle : k === count ? -middle : 0) : page % 2 ? -middle - 0.02 : middle + 0.02;
    want.y = (((top - bottom) / 2 / height) * 2 * half) * want.far;
    want.flat = close > 1 ? 1 : 0;
    if (close > 1) {
      // Closer, and free to move about, but never off the paper.
      want.far /= close;
      const seeX = half * want.far * camera.aspect, seeY = half * want.far, edge = GAP + W + 0.25, l = spread ? (k === 0 ? 0 : -edge) : page % 2 ? -edge : 0, r = spread ? (k === count ? 0 : edge) : page % 2 ? 0 : edge;
      want.x = clamp(want.x + pan.x, Math.min(l + seeX, (l + r) / 2), Math.max(r - seeX, (l + r) / 2));
      want.y = clamp(pan.y, Math.min(-H / 2 - 0.5 + seeY, 0), Math.max(H / 2 + 0.25 - seeY, 0));
      pan.y = want.y;
    }
  };
  /** Where reading begins: the left page of a pair, or on a phone the outer side of the page, where its text is. */
  const side = () => (spread ? (turnedFor(page) > 0 && turnedFor(page) < count ? -(GAP + W / 2) : 0) : page % 2 ? -W : W);
  const zoom = (to: number) => {
    const was = close > 1;
    close = to < 1.12 ? 1 : Math.min(to, 3.4);
    if (close === 1) pan.x = pan.y = 0;
    else if (!was && !pan.x && !pan.y) {
      // Start at the top of the page that is read first.
      pan.y = H;
      pan.x = side();
    }
    frame();
    dirty = true;
    if (was !== close > 1) onZoom(close > 1);
  };
  const measure = () => {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    gl.setPixelRatio(dpr);
    gl.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    spread = width / height > 1.02;
    desk.arrange(spread);
    frame();
    const px = (W / (2 * Math.tan((FOV * Math.PI) / 360) * want.far)) * height * dpr, next = clamp(Math.ceil((px * 1.15) / 128) * 128, 640, width < 768 ? 1024 : 1536);
    if (next !== detail) {
      // A new size: print again, keeping the old sheets up until the new ones are ready.
      detail = next;
      for (const [p, old] of sharp) { put(p, draft.get(p) ?? blank(book.pages[p].paper)); old.dispose(); }
      sharp.clear();
    }
    dirty = true;
    void print();
    onMove(place());
  };

  /* ---- turning ---- */
  const LONG = still ? 0.01 : 1.15;
  const send = (i: number, to: 0 | 1, wait: number, slip = false) => Object.assign(leaves[i], { from: slip ? to : leaves[i].t, to, at: 0, wait: slip ? wait + LONG * 0.5 : wait });
  const go = (to: number) => {
    const p = clamp(Math.round(to), 0, total - 1), before = turnedFor(page), after = turnedFor(p);
    if (p === page && leaves.every((l, i) => l.to === (i < after ? 1 : 0) && (l.at < 1 || l.t === l.to))) return;
    page = p;
    if (close > 1) Object.assign(pan, { x: side(), y: H });
    const many = Math.abs(after - before), each = many > 1 ? Math.min(0.09, 0.8 / many) : 0;
    const fly = Math.ceil(many / 22), slip = (i: number) => many > 22 && i % fly !== 0 && i !== after && i !== after - 1 && i !== before && i !== before - 1;
    let n = 0;
    if (after >= before) for (let i = 0; i < count; i++) { if (i < after && (leaves[i].to === 0 || leaves[i].t < 1)) send(i, 1, n++ * each, slip(i)); else if (i >= after && leaves[i].t > 0) send(i, 0, 0); }
    else for (let i = count - 1; i >= 0; i--) { if (i >= after && (leaves[i].to === 1 || leaves[i].t > 0)) send(i, 0, n++ * each, slip(i)); else if (i < after && leaves[i].t < 1) send(i, 1, 0); }
    if (n) onTurn();
    frame();
    void print();
    onMove(place());
  };
  const next = () => go(spread ? Math.min(total - 1, turnedFor(page) * 2 + 2) : page + 1);
  const prev = () => go(spread ? Math.max(0, turnedFor(page) * 2 - 2) : page - 1);

  /* ---- hands ---- */
  const hand = { down: false, moved: false, x: 0, y: 0, leaf: -1, side: 1, last: 0, speed: 0, when: 0 };
  let peel = -1;
  const spine = () => {
    const v = new THREE.Vector3(0, 0, 0).applyMatrix4(body.matrixWorld).project(camera);
    return ((v.x + 1) / 2) * width;
  };
  const at = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const fingers = new Map<number, [number, number]>();
  let pinch = 0, pinchFrom = 1;
  const apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const perPixel = () => (2 * Math.tan((FOV * Math.PI) / 360) * look.far) / height;
  const down = (e: PointerEvent) => {
    if (e.button) return;
    const [x, y] = at(e);
    fingers.set(e.pointerId, [x, y]);
    if (fingers.size === 2) {
      if (hand.leaf >= 0) send(hand.leaf, leaves[hand.leaf].to as 0 | 1, 0);
      Object.assign(hand, { down: false, leaf: -1 });
      pinch = apart();
      pinchFrom = close;
      return;
    }
    Object.assign(hand, { down: true, moved: false, x, y, last: x, speed: 0, when: e.timeStamp, leaf: -1, side: spread ? (x > spine() ? 1 : -1) : x > width * 0.4 ? 1 : -1 });
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const [x, y] = at(e);
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [x, y]);
    if (fingers.size === 2 && pinch) return zoom((pinchFrom * apart()) / pinch);
    if (e.pointerType === "mouse") {
      want.px = x / width - 0.5;
      want.py = y / height - 0.5;
    }
    if (hand.down && close > 1) {
      if (Math.abs(x - hand.x) + Math.abs(y - hand.y) > 5) hand.moved = true;
      const k = perPixel(), base = pan.x;
      pan.x -= (x - hand.last) * k;
      pan.y += (y - hand.y) * k;
      hand.last = x;
      hand.y = y;
      const was = want.x;
      frame();
      if (want.x === was) pan.x = base;
      dirty = true;
      return;
    }
    if (!hand.down) {
      if (close > 1) return void (canvas.style.cursor = "grab");
      if (!spread || e.pointerType !== "mouse") return;
      const s = (x - spine()) / (width / 2), k = turnedFor(page);
      peel = s > 0.25 && k < count ? k : s < -0.25 && k > 0 ? k - 1 : -1;
      canvas.style.cursor = peel >= 0 ? "pointer" : "";
      return;
    }
    const dx = x - hand.x;
    hand.speed = hand.speed * 0.6 + ((x - hand.last) / Math.max(1, e.timeStamp - hand.when)) * 0.4;
    hand.last = x;
    hand.when = e.timeStamp;
    if (!hand.moved && Math.abs(dx) > 7) {
      hand.moved = true;
      if (spread) {
        const k = turnedFor(page), i = dx < 0 ? k : k - 1;
        hand.leaf = i >= 0 && i < count ? i : -1;
        if (hand.leaf >= 0) { leaves[hand.leaf].at = 1; onTurn(); }
      }
    }
    if (hand.leaf >= 0) {
      const l = leaves[hand.leaf], span = Math.min(width * 0.62, height * 1.25);
      l.t = clamp(hand.leaf === turnedFor(page) ? -dx / span : 1 - dx / span, 0.001, 0.999);
      dirty = true;
    }
  };
  const release = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    if (fingers.size < 2) pinch = 0;
    if (!hand.down) return;
    hand.down = false;
    if (close > 1) return;
    const dx = hand.last - hand.x;
    if (!hand.moved) return hand.side > 0 ? next() : prev();
    if (hand.leaf >= 0) {
      const l = leaves[hand.leaf], forward = hand.leaf === turnedFor(page), far = forward ? l.t > 0.34 || hand.speed < -0.45 : l.t < 0.66 || hand.speed > 0.45;
      if (far) (forward ? next : prev)();
      else send(hand.leaf, forward ? 0 : 1, 0);
      hand.leaf = -1;
    } else if (!spread && (Math.abs(dx) > 42 || Math.abs(hand.speed) > 0.35)) (dx < 0 ? next : prev)();
  };
  // Pinching on a trackpad arrives as a wheel with the control key held.
  const wheel = (e: WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      zoom(close * Math.exp(-e.deltaY * 0.012));
    } else if (close > 1) {
      e.preventDefault();
      const k = perPixel();
      pan.x += e.deltaX * k;
      pan.y -= e.deltaY * k;
      frame();
      dirty = true;
    }
  };
  const away = () => { peel = -1; want.px = want.py = 0; };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("pointerleave", away);
  canvas.addEventListener("wheel", wheel, { passive: false });

  /* ---- every frame ---- */
  measure();
  Object.assign(look, want);
  const step = (dt: number) => {
    if (!canvas.clientWidth) return;
    age += dt;
    let busy = age < 2 || dirty;
    dirty = false;
    const flying = leaves.reduce((n, l) => n + (l.at < 1 || !l.still ? 1 : 0), 0), fine = flying < 4;
    leaves.forEach((l, i) => {
      if (l.at < 1) {
        busy = true;
        if (l.wait > 0) l.wait -= dt;
        else {
          l.at = Math.min(1, l.at + dt / LONG);
          l.t = l.from + (l.to - l.from) * ease(l.at);
        }
      } else if (hand.leaf !== i) {
        // A page lifts a little when you reach for it.
        const rest = i === peel && !still && !hand.down ? (l.to ? 0.968 : 0.032) : l.to, d = rest - l.t;
        if (Math.abs(d) > 0.0004) { l.t += d * (1 - Math.exp(-9 * dt)); busy = true; } else l.t = rest;
      }
      if (l.t !== l.drawn || !l.still) {
        busy = true;
        // A few sheets at a time move like paper. A whole flurry of them only needs to bend.
        if (fine && !still) flex(l, dt);
        else {
          for (let r = 0; r < ROWS; r++) for (let x = 0; x <= SX; x++) l.bow[r * (SX + 1) + x] = aim(l.t, x / SX, 1 - r);
          l.haste.fill(0);
          l.still = true;
        }
        if (l.still && (l.t === 0 || l.t === 1)) rest(l);
        bend(l, i, fine && !still);
      }
      // Sheets deep inside a stack cannot be seen.
      const k = turnedFor(page), shown = !l.still || l.t !== l.to || l.at < 1 || Math.abs(i - k + 0.5) < 3 || i === 0 || i === count - 1 || i % 7 === 0;
      if (l.sheets[0].visible !== shown) { l.sheets[0].visible = l.sheets[1].visible = shown; dirty = true; }
    });
    const f = 1 - Math.exp(-(still ? 60 : 4.6) * dt);
    for (const k of ["x", "far", "y", "px", "py", "flat"] as const) {
      const d = want[k] - look[k];
      if (Math.abs(d) > 0.0006) { look[k] += d * f; busy = true; } else look[k] = want[k];
    }
    if (!busy) return;
    const come = still ? 1 : 1 - Math.pow(1 - clamp(age / 1.5), 4);
    const lean = 1 - look.flat;
    body.rotation.set((TILT + look.py * -0.07) * lean - (1 - come) * 0.75, look.px * 0.13 * lean, (1 - come) * -0.16);
    body.position.z = (1 - come) * -5;
    camera.position.set(look.x, look.y, look.far);
    camera.lookAt(look.x, look.y, 0);
    gl.render(scene, camera);
  };
  const stop = onTick(step);
  const size = new ResizeObserver(measure);
  size.observe(canvas);

  return {
    go, next, prev,
    zoom: (yes) => zoom(yes ? (spread ? 2 : 1.34) : 1),
    dispose() {
      gone = true;
      stop();
      size.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", release);
      canvas.removeEventListener("pointercancel", release);
      canvas.removeEventListener("pointerleave", away);
      canvas.removeEventListener("wheel", wheel);
      sharp.forEach((t) => t.dispose());
      draft.forEach((t) => t.dispose());
      leaves.forEach((l) => { l.geo.dispose(); l.faces.forEach((m) => { m.map?.dispose(); m.dispose(); }); });
      desk.dispose();
      relief.dispose();
      wire.geometry.dispose();
      wire.dispose();
      gl.dispose();
    },
  };
}
