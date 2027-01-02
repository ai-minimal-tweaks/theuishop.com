/**
 * Draws one character as vector line art and keeps it posed. Limbs are strokes
 * laid over wider black strokes, which gives an even ink line at any size and
 * knees that bend cleanly. Nothing here knows about React or the page.
 */
import { bend, BONE, clamp, type Point, type Pose, STAND } from "./rig";
import type { Look, Prop, Tone } from "./cast";

const INK = "#16171b";
const PAPER = "#ffffff";
const LINE = 3.3;
const NS = "http://www.w3.org/2000/svg";
const NODE = "#0a5fe8";

type Attrs = Record<string, string | number>;
const make = (tag: string, attrs: Attrs, into?: Element) => {
  const n = document.createElementNS(NS, tag) as SVGElement;
  for (const k in attrs) n.setAttribute(k, String(attrs[k]));
  into?.appendChild(n);
  return n;
};
const f = (n: number) => n.toFixed(1);
const fill = (t: Tone) => (t === "black" ? INK : PAPER);
const other = (t: Tone) => (t === "black" ? PAPER : INK);
const mid = (a: Point, b: Point, k: number): Point => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

/** A line through the points that rounds its corners, so joints read as soft. */
const curve = (p: Point[]) => {
  let d = `M${f(p[0].x)} ${f(p[0].y)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1], b = p[i], c = p[i + 1], la = Math.hypot(a.x - b.x, a.y - b.y) || 1, lc = Math.hypot(c.x - b.x, c.y - b.y) || 1, q = Math.min(15, la * 0.5), r = Math.min(15, lc * 0.5);
    d += `L${f(b.x + ((a.x - b.x) / la) * q)} ${f(b.y + ((a.y - b.y) / la) * q)}Q${f(b.x)} ${f(b.y)} ${f(b.x + ((c.x - b.x) / lc) * r)} ${f(b.y + ((c.y - b.y) / lc) * r)}`;
  }
  const e = p[p.length - 1];
  return `${d}L${f(e.x)} ${f(e.y)}`;
};
/** A point beside the line from a to b, `d` units to its left. */
const beside = (a: Point, b: Point, q: Point, d: number): Point => {
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: q.x + ((b.y - a.y) / l) * d, y: q.y - ((b.x - a.x) / l) * d };
};

/** A limb: an ink line with a filled line on top of it. */
class Tube {
  private a: SVGElement;
  private b: SVGElement;
  constructor(into: Element, private width: number, colour: string, private cap = "round") {
    this.a = make("path", { fill: "none", stroke: INK, "stroke-width": width + LINE * 2, "stroke-linecap": cap, "stroke-linejoin": "round" }, into);
    this.b = make("path", { fill: "none", stroke: colour, "stroke-width": width, "stroke-linecap": cap, "stroke-linejoin": "round" }, into);
  }
  /** `open` extends the fill past the end, so the tube runs into whatever it joins. */
  set(points: Point[], open = 0) {
    const d = curve(points);
    const n = points.length, e = points[n - 1], o = points[n - 2], r = Math.hypot(e.x - o.x, e.y - o.y) || 1;
    // A cut end gets its own line: the ink runs a little past the cloth.
    this.a.setAttribute("d", this.cap === "butt" ? `${d}L${f(e.x + ((e.x - o.x) / r) * LINE)} ${f(e.y + ((e.y - o.y) / r) * LINE)}` : d);
    if (!open) return this.b.setAttribute("d", d);
    const [p, q] = points, l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    this.b.setAttribute("d", `M${f(p.x - ((q.x - p.x) / l) * open)} ${f(p.y - ((q.y - p.y) / l) * open)}${d.replace("M", "L")}`);
  }
}

/* A shoe, measured from the ankle. Its front part bends at the ball of the foot. */
const fold = (x: number, y: number, deg: number) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return `${f(8 + (x - 8) * c - (y - 9) * s)} ${f(9 + (x - 8) * s + (y - 9) * c)}`; };
const shoe = (toe: number) => `M-8-6C-9 2-9 6-8 9H8L${fold(17, 9, toe)}C${fold(20, 9, toe)} ${fold(21, 5, toe)} ${fold(17, 2, toe)} ${fold(12, -1, toe * 0.6)} 8-3 6-8Z`;
const sole = (toe: number) => `M-8.6 9H8L${fold(18.4, 9, toe)}`;

/* ---------------------------------- hair ---------------------------------- */

/** Drawn round a head about 23 in radius, facing +x. `back` sits behind the face, `front` over it. */
const HAIR: Record<Look["hair"], { back?: string; front: string; lines?: string }> = {
  bob: { back: "M-21-10C-27 6-27 20-23 28-14 32-4 30 0 26L2-4Z", front: "M-20 6C-27-12-18-30 2-30 20-30 28-18 25-5 20-9 17-12 15-17 8-9-4-6-9-7-9 4-12 18-15 29-23 27-25 16-20 6Z", lines: "M-15-14C-11-22-3-25 5-25M-19 12C-20 18-19 22-18 25" },
  curls: { front: "M-17 9C-25 10-30 1-25-5-32-11-28-22-20-22-20-31-8-35-2-30 4-37 17-34 18-26 27-26 31-16 25-10 21-7 16-9 15-13 10-8 3-9 1-13-3-8-9-8-11-10-10-2-12 4-17 9Z", lines: "M-20-10C-18-15-13-16-10-13M-4-22C0-26 6-25 8-21M14-20C17-22 20-20 20-17" },
  bun: { back: "M-20-24C-32-24-35-38-25-43-15-47-5-38-9-28Z", front: "M-17 8C-25-8-18-28 2-28 17-28 25-19 24-7 14-9 6-14 3-19-2-10-8-5-13-3-12 2-14 6-17 8Z", lines: "M-26-37C-21-40-15-37-14-32M-12-8C-8-15-4-20 1-22M-16-3C-16-10-12-18-6-23M12-16C9-19 7-21 5-23" },
  crop: { front: "M-17 7C-24-6-21-25-6-28-4-32 2-29 5-30 16-31 25-22 24-9 20-10 17-13 16-17 8-13-2-13-8-14-9-7-11-2-12 2-14 1-16 3-17 7Z", lines: "M-13-15C-11-20-7-23-3-24M4-25L7-20M12-25L14-20M-17-4L-13-5" },
  long: { back: "M-20-12C-31 10-30 38-36 54-26 60-12 58-4 52-4 40 0 28 1 12Z", front: "M-18 8C-27-10-17-31 3-30 19-29 27-19 25-5 16-10 10-16 8-22 3-11-5-5-12-3-12 10-16 26-15 40-24 34-24 18-18 8Z", lines: "M-25 20C-26 32-28 42-30 49M-17 24C-18 36-19 44-20 52M-14-12C-10-20-4-24 3-25" },
  sweep: { front: "M-17 7C-24-8-20-24-8-28-2-38 20-37 27-26 24-25 25-22 24-13 18-18 10-20 2-19-3-15-8-13-11-13-10-6-11-1-12 3-14 2-16 4-17 7Z", lines: "M-8-22C0-31 11-32 19-28M-13-15C-13-19-11-22-8-24" },
  cap: { back: "M-19-6C-23 2-21 9-16 12L-8 2Z", front: "M-21-5C-25-22-12-33 3-32 17-31 24-22 24-10L38-7C40-3 36-1 31-2L-21-4Z", lines: "M3-32C0-24 0-14 2-4M-21-5H24" },
  waves: { back: "M-19-10C-29-4-25 6-29 12-27 22-16 24-11 20L-4 0Z", front: "M-17 9C-29 2-24-8-26-14-24-28-8-34 4-30 17-33 29-21 24-7 19-8 17-12 17-16 10-10 4-13 1-16-2-9-9-8-11-9-11-1-12 5-17 9Z", lines: "M-20-9C-16-13-18-18-13-22M-6-22C-2-27 5-26 9-23M-22 10C-19 13-20 16-17 18" },
};

/* --------------------------------- person --------------------------------- */

export class Person {
  readonly root = make("g", {});
  readonly pose: Pose = { ...STAND };
  private ink = make("g", { "stroke-linecap": "round", "stroke-linejoin": "round" }, this.root);
  private farArm: { skin?: Tube; sleeve: Tube; hand: SVGElement; seam?: SVGElement };
  private nearArm: { skin?: Tube; sleeve: Tube; hand: SVGElement; seam?: SVGElement };
  private farLeg: { skin: Tube; cloth?: Tube; shoe: SVGElement; upper: SVGElement; sole: SVGElement; toe: number; seam?: SVGElement };
  private nearLeg: { skin: Tube; cloth?: Tube; shoe: SVGElement; upper: SVGElement; sole: SVGElement; toe: number; seam?: SVGElement };
  private torso: SVGElement;
  private detail: SVGElement;
  private folds: SVGElement;
  private skirt?: SVGElement;
  private pleats?: SVGElement;
  private neck: Tube;
  private head: SVGElement;
  private eyes: SVGElement;
  private mouth: SVGElement;
  private brows: SVGElement;
  private scarf?: SVGElement;
  private bag?: SVGElement;
  private strap?: SVGElement;
  private heldFar: SVGElement;
  private heldNear: SVGElement;
  private lap: SVGElement;
  private underfoot: SVGElement;
  private bones: SVGElement;
  private nodes: SVGElement[] = [];
  private stick: SVGElement;
  private blink = 0;
  private nextBlink = 1 + Math.random() * 3;
  prop: Prop | null = null;
  /** Which way the head faces against the body: 1 the same way, -1 over the shoulder. */
  glance = 1;
  readonly height: number;

  constructor(readonly look: Look) {
    const { look: L, ink } = this, kid = (L.size ?? 1) < 0.9;
    this.height = 205 * (L.size ?? 1) + (kid ? 14 : 0);
    const arm = (far: boolean) => {
      const g = make("g", {}, ink), skin = L.sleeves === "short" ? new Tube(g, 7, PAPER) : undefined, hand = make("g", {}, g);
      make("path", { d: "M-5-4C0-7 7-6 9-2 11 1 9 6 4 6-1 7-6 5-6 1Z", fill: PAPER, stroke: INK, "stroke-width": LINE * 0.92 }, hand);
      make("path", { d: "M1-5C2-9 6-10 7-7", fill: "none", stroke: INK, "stroke-width": LINE * 0.8 }, hand);
      const sleeve = new Tube(g, L.sleeves === "short" ? 13 : 11.5, fill(L.top), L.sleeves === "short" ? "butt" : "round");
      const seam = !far && L.top === "black" ? make("path", { fill: "none", stroke: PAPER, "stroke-width": 1.9 }, g) : undefined;
      return { skin, sleeve, hand, seam };
    };
    const leg = (far: boolean) => {
      const g = make("g", {}, ink), skin = new Tube(g, 6.5, L.on === "socks" ? L.colour : PAPER, "butt");
      const g2 = make("g", {}, g), cloth = L.bottom === "trousers" ? new Tube(g, 16, fill(L.bottomTone), "butt") : undefined;
      const upper = make("path", { d: shoe(0), fill: L.on === "shoes" ? L.colour : fill(L.shoes), stroke: INK, "stroke-width": LINE }, g2);
      const under = make("path", { d: sole(0), stroke: INK, "stroke-width": LINE + 1.2, "stroke-linejoin": "round", fill: "none" }, g2);
      make("path", { d: "M5-3L10 0M3 0L7 3", stroke: L.on === "shoes" ? INK : other(L.shoes), "stroke-width": 2, fill: "none" }, g2);
      const seam = !far && cloth && L.bottomTone === "black" ? make("path", { fill: "none", stroke: PAPER, "stroke-width": 1.9 }, g) : undefined;
      return { skin, cloth, shoe: g2, upper, sole: under, toe: 0, seam };
    };
    this.underfoot = make("g", {}, ink);
    this.farArm = arm(true);
    this.heldFar = make("g", {}, ink);
    this.farLeg = leg(true);
    this.nearLeg = leg(false);
    this.neck = new Tube(ink, 8.5, PAPER, "butt");
    this.torso = make("path", { fill: fill(L.top), stroke: INK, "stroke-width": LINE }, ink);
    this.detail = make("path", { fill: L.detail === "buttons" ? other(L.top) : "none", stroke: other(L.top), "stroke-width": L.detail === "checks" ? 1.5 : 2.3 }, ink);
    this.folds = make("path", { fill: "none", stroke: other(L.top), "stroke-width": 2.1 }, ink);
    if (L.bottom === "skirt") {
      this.skirt = make("path", { fill: fill(L.bottomTone), stroke: INK, "stroke-width": LINE }, ink);
      this.pleats = make("path", { fill: "none", stroke: other(L.bottomTone), "stroke-width": 2 }, ink);
    }

    /* Head */
    const H = HAIR[L.hair];
    this.head = make("g", {}, ink);
    const big = make("g", kid ? { transform: "scale(1.16)" } : {}, this.head);
    const hair = { fill: L.on === "cap" && L.hair === "cap" ? L.colour : fill(L.hairTone), stroke: INK, "stroke-width": LINE };
    if (H.back) make("path", { d: H.back, ...hair, fill: fill(L.hairTone) }, big);
    make("path", { d: "M-16-12C-20 4-15 17-4 22 8 27 20 21 22 9 23 4 24 0 24-6 24-20 12-27 2-27-9-27-14-21-16-12Z", fill: PAPER, stroke: INK, "stroke-width": LINE }, big);
    make("path", { d: "M-10-1C-17-5-22 1-19 7-17 12-11 11-9 8", fill: PAPER, stroke: INK, "stroke-width": LINE * 0.92 }, big);
    if (L.beard) make("path", { d: "M-11 7C-12 20-2 27 9 25 20 23 24 14 23 6 20 11 17 10 13 9 9 11 6 15 1 14-5 13-7 9-11 7Z", fill: INK }, big);
    this.eyes = make("g", {}, big);
    for (const x of [6, 17.5]) make("ellipse", { cx: x, cy: 0, rx: 2.3, ry: 2.9, fill: INK }, this.eyes);
    this.brows = make("path", { d: "M2-8C4-10 7-10 9-9M15-9C17-10 20-10 21-8", fill: "none", stroke: INK, "stroke-width": 2.3 }, big);
    make("path", { d: "M12.5 1.5C15 4 15.5 6.5 12 7", fill: "none", stroke: INK, "stroke-width": 2.1 }, big);
    if (L.glasses) make("path", { d: "M-1 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M13-1c1-1 2-1 2 0M15 0a5.6 7 0 1 0 11 0a5.6 7 0 1 0-11 0M-1-1L-12-3", fill: "none", stroke: INK, "stroke-width": 2.2 }, big);
    this.mouth = make("path", { fill: L.beard ? PAPER : INK, stroke: L.beard ? PAPER : INK, "stroke-width": 2.3 }, big);
    make("path", { d: H.front, ...hair }, big);
    if (H.lines) make("path", { d: H.lines, fill: "none", stroke: L.on === "cap" && L.hair === "cap" ? INK : other(L.hairTone), "stroke-width": 2.1 }, big);

    this.lap = make("g", {}, ink);
    if (L.on === "bag") {
      this.strap = make("path", { fill: "none", stroke: INK, "stroke-width": 3 }, ink);
      this.bag = make("g", {}, ink);
      make("path", { d: "M-15-2H15L18 28C18 32 15 33 12 33H-12C-15 33-18 32-18 28Z", fill: L.colour, stroke: INK, "stroke-width": LINE }, this.bag);
      make("path", { d: "M-15 8C-6 13 6 13 15 8", fill: "none", stroke: INK, "stroke-width": 2.3 }, this.bag);
    }
    this.heldNear = make("g", {}, ink);
    this.nearArm = arm(false);
    if (L.on === "scarf") this.scarf = make("g", {}, ink);

    /* The skeleton shown while the character is pointed at */
    this.bones = make("g", { class: "bones", "pointer-events": "none" }, this.root);
    this.stick = make("path", { fill: "none", stroke: NODE, "stroke-width": 1.6 }, this.bones);
    for (let i = 0; i < 13; i++) this.nodes.push(make("rect", { width: 7, height: 7, x: -3.5, y: -3.5, fill: PAPER, stroke: NODE, "stroke-width": 1.6 }, this.bones));
  }

  /** Puts something in their hands, or takes it away. */
  hold(prop: Prop | null, label = "") {
    if (prop === this.prop) return;
    this.prop = prop;
    for (const g of [this.heldFar, this.heldNear, this.lap, this.underfoot]) g.replaceChildren();
    const s = { stroke: INK, "stroke-width": LINE };
    if (prop === "laptop") {
      make("path", { d: "M14 0L24-31C25-34 28-35 31-34L55-27C57-26 58-24 57-22L48 6Z", fill: PAPER, ...s }, this.lap);
      make("path", { d: "M-16 1L47 6", fill: "none", ...s, "stroke-width": 6 }, this.lap);
      make("circle", { cx: 38, cy: -15, r: 3, fill: INK }, this.lap);
    }
    if (prop === "book") {
      make("path", { d: "M-3 3L-18-20C-12-25-3-24 1-19 6-25 16-26 22-21L20 4C14-1 5-1 1 5Z", fill: PAPER, ...s }, this.lap);
      make("path", { d: "M1-19V5M7-16L16-17M7-10L16-11", fill: "none", ...s, "stroke-width": 2 }, this.lap);
    }
    if (prop === "mug") {
      make("path", { d: "M-5-13H11L9 7C9 9-3 9-3 7Z", fill: INK, ...s }, this.heldFar);
      make("path", { d: "M11-8C19-9 18 3 10 2", fill: "none", ...s }, this.heldFar);
      make("path", { class: "steam", d: "M0-19C-4-25 4-28 0-34M7-19C3-25 11-28 7-34", fill: "none", stroke: INK, "stroke-width": 2.2 }, this.heldFar);
    }
    if (prop === "pencil") {
      make("path", { d: "M-22-26L-13-33 17 10 21 23 8 17Z", fill: this.look.colour, ...s }, this.heldFar);
      make("path", { d: "M8 17L17 10 21 23Z", fill: PAPER, ...s }, this.heldFar);
      make("path", { d: "M18 18L21 23 16 21Z", fill: INK, ...s }, this.heldFar);
    }
    if (prop === "megaphone") {
      make("path", { d: "M-2-7L34-23C38-24 41-22 41-18V16C41 20 38 21 34 20L-2 6Z", fill: this.look.colour, ...s }, this.heldFar);
      make("path", { d: "M41-9C46-8 46 6 41 7M-2-7V6", fill: "none", ...s }, this.heldFar);
    }
    if (prop === "skateboard") {
      make("path", { d: "M-50-1C-45 5-41 6-36 6H36C41 6 45 5 50-1", fill: "none", stroke: INK, "stroke-width": 8 }, this.underfoot);
      make("path", { d: "M-46 2C-43 5-40 6-36 6H36C40 6 43 5 46 2", fill: "none", stroke: this.look.colour, "stroke-width": 3 }, this.underfoot);
      for (const x of [-28, 28]) make("circle", { cx: x, cy: 13, r: 6, fill: PAPER, ...s }, this.underfoot);
    }
    if (prop === "board") {
      const w = Math.max(104, label.length * 23 + 34);
      make("rect", { x: -w / 2, y: -64, width: w, height: 64, rx: 7, fill: PAPER, ...s }, this.heldFar);
      if (label) {
        const t = make("text", { x: 0, y: -18, "text-anchor": "middle", "font-size": 40, "font-weight": 700, "letter-spacing": -1.6, fill: INK, style: "font-family:var(--font-shop)" }, this.heldFar);
        t.textContent = label;
      } else {
        make("path", { d: `M${-w / 2 + 12}-14L${-w / 2 + 34}-40 ${-w / 2 + 50}-23 ${-w / 2 + 62}-34 ${w / 2 - 12}-14Z`, fill: this.look.colour, ...s, "stroke-width": 2.4 }, this.heldFar);
        make("circle", { cx: w / 2 - 24, cy: -46, r: 6, fill: INK }, this.heldFar);
      }
    }
  }

  /** Redraws from `this.pose`. `dt` drives blinking and cloth. */
  draw(dt: number, sway = 0) {
    const p = this.pose, L = this.look, set = (n: Element | undefined, k: string, v: string) => n?.setAttribute(k, v);
    const H = { x: p.hx, y: p.hy }, ux = Math.sin(p.lean), uy = -Math.cos(p.lean), vx = -uy, vy = ux;
    const at = (u: number, v: number): Point => ({ x: H.x + ux * u + vx * v, y: H.y + uy * u + vy * v });
    const S = at(BONE.back, 0), sa = at(BONE.back - 9, -5 + p.chest), sb = at(BONE.back - 9, 8 - p.chest);

    /* Legs */
    const hips = [at(1, -3 + p.hips), at(1, 5 - p.hips)], feet = [{ x: p.ax, y: p.ay }, { x: p.bx, y: p.by }], knees: Point[] = [];
    [this.nearLeg, this.farLeg].forEach((g, i) => {
      const [k, e] = bend(hips[i], feet[i], BONE.thigh, BONE.shin, 1);
      knees.push(k);
      feet[i] = e;
      const hem = mid(k, e, g.cloth ? 0.86 : 0);
      g.skin.set([g.cloth ? hem : hips[i], ...(g.cloth ? [] : [k]), e]);
      g.cloth?.set([hips[i], k, hem]);
      set(g.shoe, "transform", `translate(${f(e.x)} ${f(e.y)}) rotate(${f(i ? p.bt : p.at)})`);
      const toe = i ? p.be : p.ae;
      if (Math.abs(toe - g.toe) > 0.4) {
        g.toe = toe;
        set(g.upper, "d", shoe(toe));
        set(g.sole, "d", sole(toe));
      }
      if (g.seam) {
        // A white crease keeps one black leg apart from the other.
        const a = beside(hips[i], k, mid(hips[i], k, 0.34), 7.2), b = beside(hips[i], k, k, 7), c = beside(k, e, mid(k, e, 0.8), 7);
        set(g.seam, "d", `M${f(a.x)} ${f(a.y)}Q${f(b.x)} ${f(b.y)} ${f(c.x)} ${f(c.y)}`);
      }
    });

    /* Body */
    const P = (u: number, v: number) => { const q = at(u, v); return `${f(q.x)} ${f(q.y)}`; }, k = BONE.back, hem = L.bottom === "skirt" ? 2 : -5;
    set(this.torso, "d", `M${P(hem, -14)}C${P(16, -12)} ${P(30, -16)} ${P(k - 12, -16.5)}C${P(k - 4, -15)} ${P(k + 1, -9)} ${P(k + 3, -6)}L${P(k + 3, 6)}C${P(k, 11)} ${P(k - 5, 15)} ${P(k - 13, 15.5)}C${P(30, 17)} ${P(16, 14)} ${P(hem, 14.5)}C${P(hem - 3, 5)} ${P(hem - 3, -5)} ${P(hem, -14)}Z`);
    let d = "";
    if (L.detail === "stripes") for (const u of [6, 15, 24, 33, 42]) d += `M${P(u, -11.5 - u * 0.05)}Q${P(u - 2.5, 0)} ${P(u, 12 + u * 0.03)}`;
    if (L.detail === "checks") {
      for (const u of [4, 13, 22, 31, 40]) d += `M${P(u, -12)}L${P(u, 12.5)}`;
      for (const v of [-7, 1, 9]) d += `M${P(0, v)}L${P(46, v)}`;
    }
    if (L.detail === "collar") d = `M${P(k + 2, -5)}L${P(k - 9, 2)} ${P(k - 3, 8)} ${P(k - 11, 12)} ${P(k + 1, 8)}M${P(k - 9, 6)}L${P(-2, 7)}`;
    if (L.detail === "pocket") d = `M${P(36, 2)}L${P(36, 12)} ${P(25, 12)} ${P(23, 7)} ${P(25, 2)}Z`;
    if (L.detail === "buttons") for (const u of [8, 20, 32, 44]) { const q = at(u, 8); d += `M${f(q.x - 1)} ${f(q.y)}a1 1 0 1 0 2 0a1 1 0 1 0-2 0`; }
    set(this.detail, "d", d);
    set(this.folds, "d", L.detail === "stripes" || L.detail === "checks" ? "" : `M${P(7, -12)}Q${P(9, -6)} ${P(5, -3)}M${P(16, 13)}Q${P(14, 8)} ${P(17, 5)}`);
    if (this.skirt) {
      const [a, b] = knees, lo = Math.min(a.x, b.x) - 12 - sway * 2, hi = Math.max(a.x, b.x) + 11 - sway, y = Math.max(a.y, b.y) + 13, seated = p.hy > -50;
      if (seated) set(this.skirt, "d", `M${P(6, -14)}L${P(5, 14)}C${f(hi - 6)} ${f(H.y - 14)} ${f(hi + 2)} ${f(H.y - 8)} ${f(hi + 3)} ${f(y - 2)}L${f(hi - 18)} ${f(y)}C${f(hi - 20)} ${f(H.y + 12)} ${f(H.x + 4)} ${f(H.y + 11)} ${P(-10, -14)}Z`);
      else set(this.skirt, "d", `M${P(5, -13.5)}L${P(5, 14)}C${f(H.x + 20)} ${f(H.y + 16)} ${f(hi + 1)} ${f(y - 18)} ${f(hi)} ${f(y)}Q${f((lo + hi) / 2)} ${f(y + 5)} ${f(lo)} ${f(y)}C${f(lo - 1)} ${f(y - 18)} ${f(H.x - 20)} ${f(H.y + 14)} ${P(5, -13.5)}Z`);
      set(this.pleats, "d", seated ? "" : `M${f(H.x - 4)} ${f(H.y + 15)}L${f(lo + (hi - lo) * 0.33)} ${f(y - 5)}M${f(H.x + 7)} ${f(H.y + 20)}L${f(lo + (hi - lo) * 0.68)} ${f(y - 6)}`);
    }

    /* Neck and head */
    const a = p.lean * 0.45 + p.tilt, C = { x: S.x + Math.sin(a) * BONE.neck + 2, y: S.y - Math.cos(a) * BONE.neck };
    this.neck.set([at(k - 4, 0), mid(S, C, 0.6)]);
    set(this.head, "transform", `translate(${f(C.x)} ${f(C.y)}) rotate(${f((a * 180) / Math.PI)})${this.glance === 1 ? "" : ` scale(${this.glance.toFixed(2)} 1)`}`);
    this.nextBlink -= dt;
    if (this.nextBlink < 0) { this.nextBlink = 1.6 + Math.random() * 3.6; this.blink = 1; }
    this.blink = Math.max(0, this.blink - dt * 7);
    const lid = 1 - 0.92 * Math.sin(this.blink * Math.PI);
    set(this.eyes, "transform", `translate(${f(p.lx * 2.6)} ${f(1 + p.ly * 2.4)}) scale(1 ${lid.toFixed(2)})`);
    set(this.brows, "transform", `translate(${f(p.lx * 1.4)} ${f(p.ly - p.mouth * 2.4)})`);
    const m = clamp(p.mouth);
    set(this.mouth, "d", m < 0.15 ? "M7 13.5C10 16.5 14 16.5 17 13.5" : `M6 12.5C10 ${f(13.5)} 14 ${f(13.5)} 18 12.5C17 ${f(13 + 9 * m)} 8 ${f(13 + 9 * m)} 6 12.5Z`);
    if (this.scarf) {
      if (!this.scarf.childNodes.length) {
        make("path", { d: "M-14-2C-6 5 8 5 15-2L16 7C8 15-7 15-15 7Z", fill: L.colour, stroke: INK, "stroke-width": LINE }, this.scarf);
        make("path", { class: "tail", d: "", fill: L.colour, stroke: INK, "stroke-width": LINE }, this.scarf);
      }
      set(this.scarf, "transform", `translate(${f(S.x)} ${f(S.y - 3)}) rotate(${f((p.lean * 180) / Math.PI)})`);
      const w = -sway * 9;
      set(this.scarf.lastElementChild!, "d", `M-9 8C${f(-12 + w * 0.5)} 18 ${f(-13 + w)} 26 ${f(-15 + w)} 36L${f(-3 + w)} 38C${f(-2 + w * 0.7)} 28 0 20 1 11Z`);
    }

    /* Arms */
    const hands = [{ x: sa.x + p.px, y: sa.y + p.py }, { x: sb.x + p.qx, y: sb.y + p.qy }], elbows: Point[] = [];
    [this.nearArm, this.farArm].forEach((g, i) => {
      const from = i ? sb : sa, [e, h] = bend(from, hands[i], BONE.upper, BONE.fore, -(i ? p.qe : p.pe));
      elbows.push(e);
      hands[i] = h;
      if (g.skin) {
        g.skin.set([from, e, h]);
        g.sleeve.set([from, mid(from, e, 0.66)], i ? 0 : 6);
      } else g.sleeve.set([from, e, mid(e, h, 0.9)], i ? 0 : 5);
      if (g.seam) {
        const a = beside(from, e, mid(from, e, 0.2), -6.6), b = beside(from, e, e, -6.2), c = beside(e, h, mid(e, h, 0.82), -6.2);
        set(g.seam, "d", `M${f(a.x)} ${f(a.y)}Q${f(b.x)} ${f(b.y)} ${f(c.x)} ${f(c.y)}`);
      }
      set(g.hand, "transform", `translate(${f(h.x)} ${f(h.y)}) rotate(${f((Math.atan2(h.y - e.y, h.x - e.x) * 180) / Math.PI)})`);
    });
    if (this.bag) {
      const q = at(-12, -17 - sway * 2);
      set(this.bag, "transform", `translate(${f(q.x)} ${f(q.y)}) rotate(${f(sway * 7)})`);
      set(this.strap, "d", `M${f(q.x - 9)} ${f(q.y)}L${P(k - 1, 4)}L${f(q.x + 10)} ${f(q.y)}`);
    }
    if (this.prop) {
      const over = { x: (hands[0].x + hands[1].x) / 2, y: (hands[0].y + hands[1].y) / 2 };
      const two = this.prop === "board";
      set(this.heldFar, "transform", two ? `translate(${f(over.x)} ${f(over.y - 2)}) rotate(${f(sway * 2)})` : `translate(${f(hands[1].x)} ${f(hands[1].y)})${this.prop === "pencil" ? " rotate(-62) scale(.86)" : ""}`);
      set(this.lap, "transform", this.prop === "laptop" ? `translate(${f(knees[0].x - 26)} ${f(knees[0].y - 12)})` : `translate(${f(over.x + 3)} ${f(over.y - 3)}) rotate(8)`);
      set(this.underfoot, "transform", `translate(${f((feet[0].x + feet[1].x) / 2)} 3)`);
    }

    /* Skeleton */
    const J = [C, S, H, sa, elbows[0], hands[0], elbows[1], hands[1], knees[0], feet[0], knees[1], feet[1], sb];
    J.forEach((q, i) => set(this.nodes[i], "transform", `translate(${f(q.x)} ${f(q.y)})`));
    const run = (...i: number[]) => i.map((n, j) => `${j ? "L" : "M"}${f(J[n].x)} ${f(J[n].y)}`).join("");
    set(this.stick, "d", run(0, 1, 2) + run(1, 3, 4, 5) + run(1, 12, 6, 7) + run(2, 8, 9) + run(2, 10, 11));
  }
}
