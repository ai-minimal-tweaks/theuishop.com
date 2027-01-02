"use client";
/**
 * A stretch of floor with people on it. Put it inside a positioned box, along
 * the edge they should stand on. They walk, rest, look at the pointer, show
 * their skeleton when pointed at, and can be picked up and dropped.
 *
 *   <Troupe className="bottom-full" cast={[{ who: "mira", at: 0.2, does: "type", with: "laptop" }]} />
 */
import { useEffect, useRef } from "react";
import { cn } from "../ui";
import { CAST, type Look, type Prop, type Who } from "./cast";
import { Person } from "./Person";
import { EASY, Gait } from "./gait";
import { act, type Act, clamp, follow, type Pose, STAND } from "./rig";

export type Part = {
  who: Who;
  /** Where they start, as a share of the floor's width. */
  at: number;
  /** What they do when still. Walkers pick something from this list each time they stop. */
  does?: Act | Act[];
  with?: Prop;
  label?: string;
  /** Walk between these two shares of the floor. */
  stroll?: [number, number];
  /** Walk the same way for ever, leaving one side and coming back on the other. */
  cross?: boolean;
  face?: 1 | -1;
  pace?: number;
  /** Only on floors at least this many pixels wide. */
  from?: number;
};

const NS = "http://www.w3.org/2000/svg";
const SEATED: Act[] = ["sit", "type", "read"];
/** Acts that place the feet themselves. In all the others they are on the floor, and move by stepping. */
const FREE: Act[] = [...SEATED, "cheer", "ride", "dangle"];
/** Seconds to turn round on the spot. */
const TURN = 0.46;

/* One clock for everyone on the page. */
const clock = new Set<(dt: number, now: number) => void>();
let raf = 0, last = 0;
function tick(now: number) {
  const dt = Math.min(0.05, (now - (last || now)) / 1000);
  last = now;
  clock.forEach((fn) => fn(dt, now / 1000));
  raf = clock.size ? requestAnimationFrame(tick) : 0;
}
export function onTick(fn: (dt: number, now: number) => void) {
  clock.add(fn);
  if (!raf) {
    last = 0;
    raf = requestAnimationFrame(tick);
  }
  return () => void clock.delete(fn);
}

class Actor {
  readonly g = document.createElementNS(NS, "g");
  readonly person: Person;
  private frame = document.createElementNS(NS, "g");
  private now: Act;
  private since = Math.random() * 4;
  private x = 0;
  private y = 0;
  private vx = 0;
  private vy = 0;
  /** Which way they are facing, and how far into a turn towards it they are (1: done). */
  private side: number;
  private turned = 1;
  private goal: number | null = null;
  private rest = 0.6 + Math.random() * 2.5;
  private gait: Gait;
  /** What they would look like standing still; the walk is laid over this. */
  private soft: Pose = { ...STAND };
  private gaze = { x: 0, y: 0, tilt: 0, w: 0 };
  private speed = 0;
  private sway = 0;
  private cheer = 0;
  private held: { dx: number; dy: number; x: number; y: number } | null = null;
  private falling = false;
  private size: number;
  over = false;
  width = 1;
  scale = 1;
  eye: { x: number; y: number } | null = null;

  constructor(readonly part: Part, still: boolean) {
    const look = CAST[part.who] as Look;
    this.person = new Person(look);
    this.size = look.size ?? 1;
    this.gait = new Gait(this.size < 0.9 ? 1.2 : 1);
    this.person.hold(part.with ?? null, part.label);
    this.now = this.choose();
    this.side = part.face ?? 1;
    Object.assign(this.person.pose, act(this.now, this.since));
    Object.assign(this.soft, this.person.pose);
    this.gait.adopt(this.soft);
    const hit = document.createElementNS(NS, "rect");
    const seat = SEATED.includes(this.now), h = seat ? 165 : this.person.height + 6;
    for (const [k, v] of Object.entries({ x: -38, y: seat ? -125 : -h, width: 80, height: h, fill: "transparent" })) hit.setAttribute(k, String(v));
    // The same frame Figma puts round a selected layer.
    this.frame.setAttribute("class", "person-frame");
    const top = seat ? -125 : -h;
    this.frame.innerHTML = `<rect x="-40" y="${top - 2}" width="84" height="${h + 4}" fill="none" stroke="#0a5fe8" stroke-width="2"/>${[[-40, top - 2], [44, top - 2], [-40, top + h + 2], [44, top + h + 2]].map(([x, y]) => `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" fill="#fff" stroke="#0a5fe8" stroke-width="2"/>`).join("")}`;
    this.g.append(this.person.root, this.frame, hit);
    this.g.setAttribute("class", "person");
    if (still) this.since = 1.1;
  }

  private choose(): Act {
    const d = this.part.does ?? "stand";
    return Array.isArray(d) ? d[Math.floor(Math.random() * d.length)] : d;
  }
  place(width: number, scale: number) {
    const was = this.width;
    this.width = width;
    this.scale = scale * this.size;
    this.x = was > 1 ? (this.x / was) * width : this.part.at * width;
    this.goal = null;
  }
  /** Something nice happened nearby. */
  rejoice(seconds: number) {
    if (!SEATED.includes(this.now)) this.cheer = Math.max(this.cheer, seconds);
  }
  grab(x: number, y: number) {
    this.held = { dx: this.x - x, dy: this.y - y, x, y };
  }
  move(x: number, y: number) {
    if (this.held) Object.assign(this.held, { x, y });
  }
  drop() {
    if (!this.held) return;
    this.held = null;
    this.falling = true;
  }

  /** Face the other way. Returns true once they do. */
  private facing(side: number) {
    if (side && side !== this.side && this.turned >= 1) {
      this.side = side;
      this.turned = 0;
    }
    return this.turned >= 1;
  }
  /** Where they would like to be going, and how fast, in pixels a second. */
  private stroll(dt: number) {
    const part = this.part, [a, b] = part.cross ? [-0.1, 1.1] : (part.stroll ?? [part.at, part.at]);
    if ((part.stroll || part.cross) && this.goal === null) {
      this.rest -= dt;
      if (part.cross) this.goal = this.side > 0 ? b * this.width : a * this.width;
      else if (this.rest < 0 && this.gait.still) {
        // Somewhere else on their patch, far enough to be worth the walk.
        const lo = a * this.width, hi = b * this.width, to = lo + Math.random() * (hi - lo);
        this.goal = Math.abs(to - this.x) < 90 ? (this.x - lo > hi - this.x ? lo : hi) : to;
      }
    }
    if (this.goal === null) return 0;
    const gap = this.goal - this.x, far = (part.cross ? gap * this.side : Math.abs(gap)) / this.scale;
    if (far < 1.5) {
      if (part.cross) this.x = this.side > 0 ? a * this.width : b * this.width;
      else {
        this.now = this.choose();
        this.since = 0;
      }
      this.goal = null;
      this.rest = 2.5 + Math.random() * 4.5;
      return part.cross ? this.speed : 0;
    }
    if (!this.facing(Math.sign(gap))) return 0;
    // Short legs are quicker for their size. Everyone slows down over the last step.
    const cruise = (EASY * clamp(part.pace ?? 1, 0.7, 1.2)) / Math.sqrt(this.size);
    return part.cross ? cruise : Math.min(cruise, Math.sqrt(2 * 190 * far) + 8);
  }

  step(dt: number, t: number) {
    const P = this.person, part = this.part, k = this.scale, { soft, gait } = this;
    this.since += dt;
    const hands = P.prop && P.prop !== "laptop" && P.prop !== "book";
    let doing: Act = this.now, when = this.since, rate = 11, want = 0;
    if (this.held) {
      // Carried: hang from the pointer, legs kicking, and trail a little behind it.
      const tx = this.held.x + this.held.dx, ty = this.held.y + this.held.dy, px = this.x;
      this.x += (tx - this.x) * (1 - Math.exp(-16 * dt));
      this.y += (Math.min(0, ty) - this.y) * (1 - Math.exp(-16 * dt));
      this.vx += ((this.x - px) / Math.max(dt, 0.004) - this.vx) * 0.2;
      this.vy = 0;
      this.sway += (clamp(-this.vx / 700, -1, 1) - this.sway) * 0.15;
      [doing, when, rate] = ["dangle", t, 15];
    } else if (this.falling) {
      this.vy += 2400 * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= Math.exp(-1.5 * dt);
      [doing, when] = ["dangle", t];
      if (this.y >= 0) {
        this.y = 0;
        if (this.vy > 420) this.vy *= -0.24;
        else {
          this.falling = false;
          this.vy = this.vx = 0;
          this.cheer = SEATED.includes(this.now) ? 0 : 1.1;
          this.goal = null;
          this.rest = 1.4;
        }
      }
    } else if (this.cheer > 0) {
      this.cheer -= dt;
      [doing, when, rate] = ["cheer", t + part.at * 7, 18];
    } else if (this.over && !hands && !SEATED.includes(this.now)) [doing, when] = ["wave", t];
    else if (!this.over) want = this.stroll(dt);

    const free = FREE.includes(doing);
    if (free) {
      // The legs are doing something else. They carry on from wherever the walk left them.
      if (gait.weight) Object.assign(soft, P.pose);
      this.speed = 0;
      follow(soft, act(doing, when), rate, dt);
      gait.adopt(soft);
      Object.assign(P.pose, soft);
      if (!this.held) this.sway += (0.08 * Math.sin(t * 1.3) - this.sway) * 0.14;
    } else {
      // Speed builds over the first step and is lost over the last.
      this.speed = want > this.speed ? Math.min(want, this.speed + 230 * dt) : Math.max(want, this.speed - 300 * dt);
      const goal = this.goal;
      if (this.speed > 1 && goal !== null) this.x += this.side * (part.cross ? this.speed * dt * k : Math.min(Math.abs(goal - this.x), this.speed * dt * k));
      const idle = act(doing, when);
      follow(soft, idle, rate, dt);
      Object.assign(P.pose, soft);
      gait.step(dt, this.speed, [idle.ax, idle.bx]);
      gait.write(P.pose, dt);
      // Whatever they carry keeps its hand, or both.
      const load = P.prop === "board" ? act("carry", t) : P.prop === "mug" ? act("sip", 0) : null;
      if (load && gait.weight) {
        const w = gait.weight, hold = (key: "px" | "py" | "qx" | "qy" | "pe" | "qe") => (P.pose[key] += (load[key] - P.pose[key]) * w);
        if (P.prop === "board") { hold("px"); hold("py"); hold("pe"); }
        hold("qx"); hold("qy"); hold("qe");
      }
      this.sway += ((gait.weight > 0.05 ? gait.sway : 0.08 * Math.sin(t * 1.3)) - this.sway) * (1 - Math.exp(-12 * dt));
    }
    if (this.turned < 1) {
      this.turned = Math.min(1, this.turned + dt / TURN);
      if (!free) gait.pivot(P.pose, this.turned);
    }
    this.watch(dt);
    this.show(dt);
  }
  /** The eyes, and then the head, go to a pointer that comes near. */
  private watch(dt: number) {
    const g = this.gaze, p = this.person.pose, k = this.scale;
    let w = 0;
    if (this.eye && !this.held) {
      const dx = (this.eye.x - this.x) * this.side, dy = this.eye.y - (this.y - this.person.height * k * 0.88);
      w = clamp((420 - Math.hypot(dx, dy)) / 200);
      if (w) {
        const ease = 1 - Math.exp(-11 * dt);
        g.x += (clamp(dx / 90, -1, 1) - g.x) * ease;
        g.y += (clamp(dy / 90, -1, 1) - g.y) * ease;
        g.tilt += (clamp(dy / 900, -0.14, 0.14) - g.tilt) * ease;
      }
    }
    g.w += (w - g.w) * (1 - Math.exp(-8 * dt));
    p.lx += (g.x - p.lx) * g.w;
    p.ly += (g.y - p.ly) * g.w;
    p.tilt += g.tilt * g.w;
  }
  show(dt: number) {
    // The head goes first and the body comes after it. Seen from the front a person is not much narrower, so neither ever gets thin.
    const k = this.turned, round = (at: number, wide: number) => (k < at ? -1 : 1) * (1 - 0.34 * Math.max(0, Math.cos(clamp((k - at) / wide, -1, 1) * Math.PI * 0.5))), body = k < 1 ? round(0.56, 0.44) : 1;
    this.person.glance = k < 1 ? round(0.24, 0.24) / body : 1;
    this.person.draw(dt, this.sway);
    const face = this.side * body, lean = this.held ? clamp(this.vx / 60, -26, 26) : 0;
    this.g.setAttribute("transform", `translate(${this.x.toFixed(2)} ${this.y.toFixed(1)}) rotate(${lean.toFixed(1)} 0 ${(-150 * this.scale).toFixed(0)}) scale(${(this.scale * face).toFixed(3)} ${this.scale.toFixed(3)})`);
  }
}

export function Troupe({ cast, height = 150, className, cheerWith }: { cast: Part[]; /** How tall a grown-up is, in pixels. Phones get three quarters of it. */ height?: number; className?: string; /** A selector: everyone cheers while the closest match is pointed at. */ cheerWith?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const parts = useRef(cast);

  useEffect(() => {
    const svg = ref.current!, still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let actors: Actor[] = [], stop: (() => void) | undefined, seen = false, drag: { a: Actor; id: number } | null = null, chosen: Actor | undefined;
    const here = (e: PointerEvent) => {
      const r = svg.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.bottom };
    };
    const build = () => {
      const w = svg.clientWidth, size = ((window.innerWidth < 640 ? 0.74 : 1) * height) / 205;
      if (!w) return;
      const want = parts.current.filter((p) => w >= (p.from ?? 0));
      if (want.length !== actors.length) {
        actors = want.map((p) => new Actor(p, still));
        svg.replaceChildren(...actors.map((a) => a.g));
      }
      for (const a of actors) {
        a.place(w, size);
        a.show(0);
      }
      svg.style.opacity = "1";
    };
    const run = () => {
      stop?.();
      stop = seen && !still ? onTick((dt, t) => actors.forEach((a) => a.step(dt, t))) : undefined;
    };
    const find = (e: Event) => actors.find((a) => a.g.contains(e.target as Node));
    const over = (e: PointerEvent) => {
      // On the way out, what matters is where the pointer is going.
      const at = e.type === "pointerout" ? (e.relatedTarget as Node | null) : (e.target as Node);
      const hit = e.pointerType === "mouse" ? actors.find((a) => at && a.g.contains(at)) : undefined;
      actors.forEach((a) => (a.over = a === hit));
      frame();
    };
    /** Like a layer in a design tool: framed while pointed at, and kept framed once clicked. */
    const frame = () => actors.forEach((a) => a.g.classList.toggle("is-picked", a.over || a === chosen || drag?.a === a));
    const elsewhere = (e: PointerEvent) => {
      const hit = find(e);
      if (chosen === hit) return;
      chosen = e.pointerType === "mouse" ? hit : undefined;
      frame();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const p = here(e);
      actors.forEach((a) => (a.eye = p));
      if (drag && e.pointerId === drag.id) drag.a.move(p.x, p.y);
    };
    const down = (e: PointerEvent) => {
      const a = find(e);
      if (!a) return;
      // A tap makes them jump. A mouse can lift them off the floor.
      if (e.pointerType !== "mouse" || still) return a.rejoice(1.2);
      e.preventDefault();
      const p = here(e);
      a.grab(p.x, p.y);
      drag = { a, id: e.pointerId };
      document.body.style.cursor = "grabbing";
    };
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.a.drop();
      drag = null;
      frame();
      document.body.style.cursor = "";
    };
    const party = cheerWith ? svg.closest(cheerWith) : null, joy = () => actors.forEach((a) => a.rejoice(1.6));
    build();
    const ro = new ResizeObserver(build), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { rootMargin: "160px" });
    ro.observe(svg);
    io.observe(svg);
    svg.addEventListener("pointerover", over);
    svg.addEventListener("pointerout", over);
    svg.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", elsewhere);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    party?.addEventListener("pointerenter", joy);
    return () => {
      stop?.();
      ro.disconnect();
      io.disconnect();
      svg.removeEventListener("pointerover", over);
      svg.removeEventListener("pointerout", over);
      svg.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", elsewhere);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      party?.removeEventListener("pointerenter", joy);
      document.body.style.cursor = "";
      svg.replaceChildren();
    };
  }, [height, cheerWith]);

  return <svg ref={ref} aria-hidden className={cn("troupe pointer-events-none absolute inset-x-0 z-20 h-px w-full overflow-visible transition-opacity duration-700", className)} style={{ opacity: 0 }} />;
}
