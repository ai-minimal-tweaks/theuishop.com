/**
 * A wire-bound book in 3D, seen from straight above against a red studio wall.
 * Turning a page bends it the way paper bends: this file works out the line it
 * follows, and paper.ts lays a fine sheet over that line and folds it. Pages are
 * printed by paint.ts, sharp ones only near the reader, and pages that are only a
 * picture are kept moving by living.ts.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Book } from "@/lib/books";
import { onTick } from "../people/Troupe";
import { makePress, type Press } from "./living";
import { HOLES, load, paintDraft, paintPage, SHEET } from "./paint";
import { asPaper, makeStock, mesh, paperShadow, type Sheet, STRIPS } from "./paper";

const H = 4, GAP = 0.15, FOV = 20, FAN = 0.0011, ROWS = 3;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Lifts with care, passes over, and is laid down gently. */
const ease = (x: number) => { const s = x * x * (3 - 2 * x); return s * 0.55 + (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2) * 0.45; };

/** A soft patch of shade, for where the book nearly touches the wall. */
function shade() {
  const c = document.createElement("canvas"), x = c.getContext("2d")!;
  c.width = c.height = 128;
  x.shadowColor = "#1a0003";
  x.shadowBlur = 22;
  x.shadowOffsetX = 200;
  x.fillRect(26 - 200, 26, 76, 76);
  return new THREE.CanvasTexture(c);
}

export type Place = { page: number; spread: boolean; left: number | null; right: number | null };
export type BookScene = { go: (page: number) => void; zoom: (yes: boolean) => void; next: () => void; prev: () => void; /** Let pictures move, or hold them still. */ lively: (yes: boolean) => void; dispose: () => void };

/** `bow` is the angle of each strip and `haste` how fast it is changing. `lead` is the corner being pulled: 1 for the lower one, -1 for the upper. */
type Leaf = Sheet & { bow: Float32Array; haste: Float32Array; still: boolean; lead: number; crumple: number; level: number; t: number; drawn: number; from: number; to: number; at: number; wait: number; faces: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial]; sheets: THREE.Mesh[]; shadow: THREE.Material };

export function openBook(canvas: HTMLCanvasElement, book: Book, start: number, still: boolean, room: () => { top: number; bottom: number }, onMove: (p: Place) => void, onTurn: () => void, onZoom: (yes: boolean) => void): BookScene {
  const total = book.pages.length, count = total / 2, W = H * (book.ratio ?? 0.75), THICK = Math.min(0.011, 0.34 / count);
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.shadowMap.autoUpdate = false;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 60), body = new THREE.Group();
  const pmrem = new THREE.PMREMGenerator(gl), room3 = pmrem.fromScene(new RoomEnvironment(), 0.04);
  pmrem.dispose();
  scene.environment = room3.texture;
  scene.environmentIntensity = 0.2;
  scene.add(body, new THREE.HemisphereLight(0xffffff, 0xf4f0ee, 0.8));
  // One large lamp at the top left, low enough to rake across the paper.
  const sun = new THREE.DirectionalLight(0xfffaf4, 1.85);
  sun.position.set(-6.6, 5.6, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1536 : 2048, small ? 1536 : 2048);
  Object.assign(sun.shadow.camera, { left: -5.4, right: 5.4, top: 4.4, bottom: -4.4, near: 1, far: 30 });
  sun.shadow.radius = 6;
  sun.shadow.normalBias = 0.02;
  body.add(sun, sun.target);
  // Red light coming back off the bright side of the wall.
  const bounce = new THREE.DirectionalLight(0xffe6e2, 0.66);
  bounce.position.set(8, -3, 4);
  body.add(bounce, bounce.target);

  // The wall is drawn by the page behind this canvas. Here it only catches shadows.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.ShadowMaterial({ color: 0x1c0004, opacity: 0.5 })), dusk = shade();
  wall.position.z = -0.32;
  wall.receiveShadow = true;
  body.add(wall);
  const under = [-1, 1].map((side) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry((W * 128) / 76, (H * 128) / 76), new THREE.MeshBasicMaterial({ map: dusk, transparent: true, depthWrite: false, opacity: 0.75 }));
    m.position.set(side * (GAP + W / 2) + 0.05, -0.08, -0.3);
    body.add(m);
    return m;
  });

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
  const stock = makeStock(gl, W, H, small), press = makePress(gl);
  /** Lying flat, in a flurry, and in the hand. */
  const meshes = [mesh(1, 1), mesh(STRIPS, 10), small ? mesh(72, 96) : mesh(132, 176)];
  const leaves: Leaf[] = Array.from({ length: count }, (_, i) => {
    const spine = new THREE.DataTexture(new Float32Array((STRIPS + 1) * ROWS * 4), STRIPS + 1, ROWS, THREE.RGBAFormat, THREE.FloatType);
    const sheet: Sheet = { spine, leaf: new THREE.Vector4(0, 0, ((i * 0.618) % 1) * 2, ((i * 0.414 + 0.2) % 1) * 2), rest: new THREE.Vector4(0.05, 0, (count - 1 - i) * THICK, i * THICK) }, shadow = paperShadow(sheet, stock);
    const sheets: THREE.Mesh[] = [], faces = [0, 1].map((k) => {
      const m = new THREE.MeshStandardMaterial({ roughness: 0.86, map: blank(book.pages[i * 2 + k].paper), side: k ? THREE.BackSide : THREE.FrontSide, shadowSide: THREE.DoubleSide, alphaTest: 0.5 });
      m.alphaToCoverage = true;
      asPaper(m, sheet, stock);
      const one = new THREE.Mesh(meshes[0], m);
      sheets.push(one);
      one.customDepthMaterial = shadow;
      one.receiveShadow = true;
      one.frustumCulled = false;
      body.add(one);
      return m;
    }) as Leaf["faces"];
    return { ...sheet, bow: new Float32Array((STRIPS + 1) * ROWS), haste: new Float32Array((STRIPS + 1) * ROWS), still: true, lead: 1, crumple: 0, level: 0, t: 0, drawn: -1, from: 0, to: 0, at: 1, wait: 0, faces, sheets, shadow };
  });

  /*
   * How a sheet moves. Three lines across it (bottom, middle, top) are each a
   * chain of short strips. The hand leads from one corner; every strip follows
   * the one before it a little late, more so towards the free edge, so the sheet
   * arches, drags through the air and settles. It takes on folds while it is
   * handled, which change as it goes over and are pressed out again as it lands.
   */
  const rest = (leaf: Leaf) => { leaf.bow.fill(Math.PI * leaf.t); leaf.haste.fill(0); leaf.still = true; };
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
        for (let x = 0; x <= STRIPS; x++) {
          const i = r * (STRIPS + 1) + x, s = x / STRIPS, stiff = 1500 - 1180 * Math.pow(s, 0.8), goal = aim(leaf.t, s, (1 - r) * leaf.lead);
          // Pulled towards the shape the hand asks for, and held together by its neighbours.
          const side = x ? leaf.bow[i - 1] : goal, next = x < STRIPS ? leaf.bow[i + 1] : leaf.bow[i];
          leaf.haste[i] += (stiff * (goal - leaf.bow[i]) + 900 * (side + next - 2 * leaf.bow[i]) - 2 * 0.62 * Math.sqrt(stiff) * leaf.haste[i]) * h;
          leaf.bow[i] += leaf.haste[i] * h;
          if (leaf.bow[i] < 0 || leaf.bow[i] > Math.PI) { leaf.bow[i] = clamp(leaf.bow[i], 0, Math.PI); leaf.haste[i] *= -0.18; }
          if (Math.abs(goal - leaf.bow[i]) > 0.0015 || Math.abs(leaf.haste[i]) > 0.01) moving = true;
        }
    leaf.still = !moving;
  };
  const bend = (leaf: Leaf, i: number, level: number) => {
    const t = leaf.t, z = (count - 1 - i) * THICK * (1 - t) + i * THICK * t, out = GAP + FAN * (i * (1 - t) + (count - 1 - i) * t), step = W / STRIPS, d = leaf.spine.image.data as unknown as Float32Array;
    for (let r = 0; r < ROWS; r++) {
      const row = r * (STRIPS + 1), a0 = leaf.bow[row];
      let px = out * Math.cos(a0), pz = z + GAP * 0.5 * Math.sin(a0);
      for (let x = 0; x <= STRIPS; x++) {
        const a = leaf.bow[row + x], o = (row + x) * 4, mid = x < STRIPS ? (a + leaf.bow[row + x + 1]) / 2 : a;
        d[o] = px;
        d[o + 1] = pz;
        d[o + 2] = a;
        px += Math.cos(mid) * step;
        pz += Math.sin(mid) * step;
      }
    }
    leaf.spine.needsUpdate = true;
    leaf.leaf.x = level === 2 ? leaf.crumple : 0;
    leaf.leaf.y = t * t * (3 - 2 * t);
    leaf.rest.y = level === 2 ? leaf.crumple : 0;
    if (leaf.level !== level) {
      leaf.level = level;
      for (const m of leaf.sheets) m.geometry = meshes[level];
    }
    leaf.drawn = t;
  };

  /* ---- the wire ---- */
  const hole = GAP + (HOLES.inset / SHEET.w) * W, wire = new THREE.InstancedMesh(new THREE.TorusGeometry(hole, 0.027, 12, 44), new THREE.MeshPhysicalMaterial({ color: book.wire, roughness: 0.24, clearcoat: 0.9, clearcoatRoughness: 0.12, envMap: room3.texture, envMapIntensity: 0.8 }), HOLES.count);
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
    bend(l, i, 0);
  });

  /* ---- sharp pages near the reader, drafts of the rest ---- */
  const alive = new Map<number, Press & { on: number }>();
  let clock = 0, lively = !still, skip = false;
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
        const score = book.pages[next].live;
        if (score && !still) {
          const wide = (t.image as HTMLCanvasElement).width, p = { ...press.page(t, score, H / W, next % 2 === 1, small ? Math.min(wide, 900) : wide, sharpest), on: 0 };
          p.draw(clock, 0);
          alive.set(next, p);
          put(next, p.texture);
        } else put(next, t);
        sharp.set(next, t);
        // Let go of pages that are far behind.
        for (const [p, old] of sharp) {
          if (sharp.size <= 9) break;
          if (wanted().includes(p)) continue;
          put(p, draft.get(p) ?? blank(book.pages[p].paper));
          sharp.delete(p);
          old.dispose();
          alive.get(p)?.dispose();
          alive.delete(p);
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
  const look = { x: 0, far: 10, y: 0 }, want = { ...look }, pan = { x: 0, y: 0 };
  let close = 1;
  let age = 0;
  const frame = () => {
    const k = turnedFor(page), middle = GAP + W / 2, half = Math.tan((FOV * Math.PI) / 360), { top, bottom } = room(), free = (height - top - bottom) / height, wide = spread ? (GAP + W + FAN * count) * 2 + 0.16 : W + GAP + 0.14;
    // As large as the frame allows. The top sheet lies a little nearer than the wall.
    want.far = Math.max(H / 2 / half / free, wide / 2 / half / camera.aspect) + THICK * count;
    want.x = spread ? (k === 0 ? middle : k === count ? -middle : 0) : page % 2 ? -middle - 0.02 : middle + 0.02;
    want.y = (((top - bottom) / 2 / height) * 2 * half) * want.far;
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
    frame();
    const px = (W / (2 * Math.tan((FOV * Math.PI) / 360) * want.far)) * height * dpr, next = clamp(Math.ceil((px * 1.15) / 128) * 128, 640, width < 768 ? 1024 : 1536);
    if (next !== detail) {
      // A new size: print again, keeping the old sheets up until the new ones are ready.
      detail = next;
      for (const [p, old] of sharp) { put(p, draft.get(p) ?? blank(book.pages[p].paper)); old.dispose(); alive.get(p)?.dispose(); }
      sharp.clear();
      alive.clear();
    }
    dirty = true;
    void print();
    onMove(place());
  };

  /* ---- turning ---- */
  const LONG = still ? 0.01 : 1.25;
  let lead = 1;
  const send = (i: number, to: 0 | 1, wait: number, slip = false) => Object.assign(leaves[i], { from: slip ? to : leaves[i].t, to, at: 0, lead, wait: slip ? wait + LONG * 0.5 : wait });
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
    // The corner nearest the hand goes first.
    lead = clamp((y / height - 0.42) * 3, -1, 1);
    Object.assign(hand, { down: true, moved: false, x, y, last: x, speed: 0, when: e.timeStamp, leaf: -1, side: spread ? (x > spine() ? 1 : -1) : x > width * 0.4 ? 1 : -1 });
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const [x, y] = at(e);
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [x, y]);
    if (fingers.size === 2 && pinch) return zoom((pinchFrom * apart()) / pinch);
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
      canvas.style.cursor = (s > 0.1 && k < count) || (s < -0.1 && k > 0) ? "pointer" : "";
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
        if (hand.leaf >= 0) { Object.assign(leaves[hand.leaf], { at: 1, lead }); onTurn(); }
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
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("wheel", wheel, { passive: false });

  /* ---- every frame ---- */
  measure();
  Object.assign(look, want);
  const step = (dt: number) => {
    if (!canvas.clientWidth) return;
    age += dt;
    let busy = age < 1.4 || dirty, moved = age < 1.4;
    dirty = false;
    const flying = leaves.reduce((n, l) => n + (l.at < 1 || !l.still ? 1 : 0), 0), fine = flying < 4 && !still, k = turnedFor(page);
    leaves.forEach((l, i) => {
      if (l.at < 1) {
        if (l.wait > 0) l.wait -= dt;
        else {
          l.at = Math.min(1, l.at + dt / LONG);
          l.t = l.from + (l.to - l.from) * ease(l.at);
        }
      }
      const held = hand.leaf === i && hand.down, goal = fine && (l.at < 1 || held || l.t !== l.to) ? Math.pow(Math.sin(Math.PI * l.t), 0.6) : 0;
      l.crumple += (goal - l.crumple) * (1 - Math.exp(-(goal > l.crumple ? 9 : 6) * dt));
      if (l.crumple < 0.004 && !goal) l.crumple = 0;
      if (l.t !== l.drawn || !l.still || l.crumple || l.level) {
        busy = moved = true;
        // A few sheets at a time move like paper. A whole flurry of them only needs to bend.
        if (fine) flex(l, dt);
        else {
          for (let r = 0; r < ROWS; r++) for (let x = 0; x <= STRIPS; x++) l.bow[r * (STRIPS + 1) + x] = aim(l.t, x / STRIPS, 1 - r);
          l.haste.fill(0);
          l.still = true;
        }
        const down = l.still && (l.t === 0 || l.t === 1);
        if (down) rest(l);
        bend(l, i, down && !l.crumple ? 0 : fine || l.crumple ? 2 : 1);
      } else if (l.at < 1) busy = true;
      // Of the sheets deep in a stack only a sliver of the edge can be seen, and only one side of any that lie flat.
      const shown = l.level > 0 || l.t !== l.to || l.at < 1 || Math.abs(i - k + 0.5) < 3 || i === 0 || i === count - 1 || i % 3 === 0;
      l.sheets.forEach((m, side) => {
        const on = shown && (l.level > 0 || side === Math.round(l.t));
        if (m.visible !== on) { m.visible = on; busy = moved = true; }
        m.castShadow = side === 0 || !l.sheets[0].visible;
      });
    });
    under.forEach((m, side) => ((m.material as THREE.MeshBasicMaterial).opacity = 0.75 * (side ? 1 - leaves[count - 1].t : leaves[0].t)));

    // Pictures in view are alive. They wake slowly once their page is open.
    clock += dt;
    skip = small && !skip;
    for (const [p, a] of alive) {
      const l = leaves[p >> 1], open = spread ? p === 2 * k || p === 2 * k - 1 : p === page, turning = l.level === 2;
      if (!open && !turning) { if (a.on) a.draw(clock, (a.on = 0)); continue; }
      const goal = lively && open && age > 1.4 ? 1 : lively ? a.on : 0;
      if (!a.on && !goal) continue;
      a.on += clamp(goal - a.on, -dt * 1.6, dt * 0.8);
      if (skip) continue;
      a.draw(clock, a.on * a.on * (3 - 2 * a.on));
      busy = true;
    }

    const f = 1 - Math.exp(-(still ? 60 : 4.6) * dt);
    for (const k of ["x", "far", "y"] as const) {
      const d = want[k] - look[k];
      if (Math.abs(d) > 0.0006) { look[k] += d * f; busy = true; } else look[k] = want[k];
    }
    if (!busy) return;
    body.position.z = still ? 0 : -3 * Math.pow(1 - clamp(age / 1.3), 4);
    if (moved) gl.shadowMap.needsUpdate = true;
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
    lively: (yes) => void (lively = yes && !still),
    dispose() {
      gone = true;
      stop();
      size.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", release);
      canvas.removeEventListener("pointercancel", release);
      canvas.removeEventListener("wheel", wheel);
      sharp.forEach((t) => t.dispose());
      draft.forEach((t) => t.dispose());
      alive.forEach((a) => a.dispose());
      leaves.forEach((l) => { l.spine.dispose(); l.shadow.dispose(); l.faces.forEach((m) => { m.map?.dispose(); m.dispose(); }); });
      meshes.forEach((m) => m.dispose());
      stock.dispose();
      press.dispose();
      for (const m of [wall, ...under]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
      dusk.dispose();
      room3.dispose();
      wire.geometry.dispose();
      wire.dispose();
      gl.dispose();
    },
  };
}
