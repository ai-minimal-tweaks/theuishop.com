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
import { act, type Act, clamp, follow, type Pose, STRIDE, walk } from "./rig";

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
  private face: number;
  private turn: number;
  private goal: number | null = null;
  private rest = 0.6 + Math.random() * 2.5;
  private phase = Math.random();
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
    this.person.hold(part.with ?? null, part.label);
    this.now = this.choose();
    this.face = this.turn = part.face ?? 1;
    Object.assign(this.person.pose, act(this.now, this.since));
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

  step(dt: number, t: number) {
    const P = this.person, part = this.part, k = this.scale;
    this.since += dt;
    let want: Pose, rate = 11;
    const hands = P.prop && P.prop !== "laptop" && P.prop !== "book";
    if (this.held) {
      // Carried: hang from the pointer, legs kicking, and trail a little behind it.
      const tx = this.held.x + this.held.dx, ty = this.held.y + this.held.dy, px = this.x;
      this.x += (tx - this.x) * (1 - Math.exp(-16 * dt));
      this.y += (Math.min(0, ty) - this.y) * (1 - Math.exp(-16 * dt));
      this.vx += ((this.x - px) / Math.max(dt, 0.004) - this.vx) * 0.2;
      this.vy = 0;
      this.sway += (clamp(-this.vx / 700, -1, 1) - this.sway) * 0.15;
      want = act("dangle", t);
      rate = 15;
    } else if (this.falling) {
      this.vy += 2400 * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= Math.exp(-1.5 * dt);
      want = act("dangle", t);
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
      want = act("cheer", t + part.at * 7);
      this.speed = 0;
      rate = 18;
    } else if (this.over && !hands && !SEATED.includes(this.now)) {
      want = act("wave", t);
      this.speed = 0;
    } else {
      const [a, b] = part.cross ? [-0.1, 1.1] : (part.stroll ?? [part.at, part.at]);
      if ((part.stroll || part.cross) && this.goal === null) {
        this.rest -= dt;
        if (part.cross) this.goal = this.face > 0 ? b * this.width : a * this.width;
        else if (this.rest < 0) {
          // Somewhere else on their patch, far enough to be worth the walk.
          const lo = a * this.width, hi = b * this.width, to = lo + Math.random() * (hi - lo);
          this.goal = Math.abs(to - this.x) < 90 ? (this.x - lo > hi - this.x ? lo : hi) : to;
        }
      }
      const gap = this.goal === null ? 0 : this.goal - this.x, far = Math.abs(gap), cruise = 62 * (part.pace ?? 1) * (k / 0.8);
      const target = this.goal === null || this.over ? 0 : Math.min(cruise, far * 1.9 + 10);
      this.speed += (target - this.speed) * (1 - Math.exp(-5 * dt));
      if (this.goal !== null) {
        if (!this.over) this.turn = Math.sign(gap) || this.turn;
        this.x += Math.sign(gap) * Math.min(far, this.speed * dt);
        this.phase += (this.speed * dt) / (STRIDE * k);
        if (far < 3) {
          if (part.cross) this.x = this.face > 0 ? a * this.width : b * this.width;
          this.goal = null;
          this.now = this.choose();
          this.since = 0;
          this.rest = 2.5 + Math.random() * 4.5;
        }
      }
      const going = clamp(this.speed / (cruise * 0.55)), idle = act(this.now, this.since);
      if (going > 0.02) {
        want = walk(this.phase);
        rate = 34;
        const carry = P.prop === "board" ? act("carry", t) : P.prop === "mug" ? act("sip", 0) : null;
        if (carry) Object.assign(want, { px: P.prop === "board" ? carry.px : want.px, py: P.prop === "board" ? carry.py : want.py, qx: carry.qx, qy: carry.qy, qe: carry.qe });
        if (going < 1) for (const key in want) want[key as keyof Pose] = idle[key as keyof Pose] + (want[key as keyof Pose] - idle[key as keyof Pose]) * going;
      } else want = idle;
      this.sway += ((going > 0.1 ? 0.35 + 0.3 * Math.sin(this.phase * 4 * Math.PI) : 0.08 * Math.sin(t * 1.3)) - this.sway) * 0.14;
    }
    this.face += (this.turn - this.face) * (1 - Math.exp(-13 * dt));
    if (this.eye && !this.held) {
      const dx = (this.eye.x - this.x) * Math.sign(this.turn), dy = this.eye.y - (this.y - P.height * k * 0.88), d = Math.hypot(dx, dy);
      if (d < 420) {
        const w = clamp((420 - d) / 200);
        want.lx += (clamp(dx / 90, -1, 1) - want.lx) * w;
        want.ly += (clamp(dy / 90, -1, 1) - want.ly) * w;
        want.tilt += clamp(dy / 900, -0.14, 0.14) * w;
      }
    }
    follow(P.pose, want, rate, dt);
    this.show(dt);
  }
  show(dt: number) {
    this.person.draw(dt, this.sway);
    const flip = Math.abs(this.face) < 0.12 ? 0.12 * Math.sign(this.face || 1) : this.face, lean = this.held ? clamp(this.vx / 60, -26, 26) : 0;
    this.g.setAttribute("transform", `translate(${this.x.toFixed(1)} ${this.y.toFixed(1)}) rotate(${lean.toFixed(1)} 0 ${(-150 * this.scale).toFixed(0)}) scale(${(this.scale * flip).toFixed(3)} ${this.scale.toFixed(3)})`);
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
