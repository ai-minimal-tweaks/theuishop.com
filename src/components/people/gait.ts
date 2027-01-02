/**
 * Walking. The feet lead and the body follows: a foot that is on the ground stays
 * exactly where it was put while the body travels over it, and the other one swings
 * through to where the next step will be needed. Starting, stopping and turning are
 * made of steps too. Everything above the hips is a counterweight to the legs.
 *
 * Timing and angles are those of an easy adult walk: each foot is down for 62% of a
 * cycle, lands on its heel, rolls flat, and leaves from the ball of the foot with the
 * toes still down. Near leg and far arm go forward together.
 */
import { ANKLE, BONE, clamp, type Pose } from "./rig";

const { sin, cos, PI, sqrt, abs, max, min } = Math;
const TAU = PI * 2;
/** An unhurried pace, in units a second, and how far one cycle of both legs goes at it. */
export const EASY = 118;
const STRIDE = 141;
/** Share of a cycle a foot spends on the ground, and how far ahead of the hips it lands (shares of a stride). */
const DOWN = 0.615, AHEAD = 0.258;
const HEEL = -18, PUSH = 57;
/** The sole, measured from the ankle: back of the heel, ball, tip of the toes. */
const BACK = -8, BALL = 8, TIP = 18, SOLE = 9;
/** Each leg walks its own line, under its own hip. */
const HIP = [-3, 5];
const LEG = BONE.thigh + BONE.shin - 0.7;

const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Leaves and arrives without a jolt, as a swinging leg does. */
const glide = (k: number) => k * k * k * (10 - 15 * k + 6 * k * k) * 0.55 + smooth(0, 1, k) * 0.45;
const rad = (d: number) => (d * PI) / 180;

/** Where an ankle is, how the foot tilts (degrees, toes down is positive), and how the toes bend against it. */
type Foot = { x: number; y: number; t: number; toe: number };
/** A foot touching the ground at `at`, rolled back on its heel or up on its ball. */
const planted = (at: number, t: number): Foot => {
  const c = cos(rad(t)), s = sin(rad(t)), p = t < 0 ? BACK : BALL;
  return { x: at + p - p * c + SOLE * s, y: -p * s - SOLE * c, t, toe: t > 0 ? -t : 0 };
};
/** Lowest point of a foot in the air, below its ankle. */
const depth = (f: Foot) => {
  const c = cos(rad(f.t)), s = sin(rad(f.t)), h = rad(f.t + f.toe), ball = BALL * s + SOLE * c;
  return max(BACK * s + SOLE * c, ball, ball + (TIP - BALL) * sin(h));
};

export class Gait {
  /** Near foot, then far foot. `at` is its footprint, measured from under the hips. */
  private feet = [-7, 8].map((at) => ({ at, now: planted(at, 0), from: null as Foot | null, age: 0 }));
  private phase = 0;
  private going = false;
  private stride = STRIDE;
  private high = -ANKLE + LEG;
  /** How much of the body is walking, 0 to 1. */
  weight = 0;
  /** Nothing left to do: both feet are home. */
  still = true;

  /** `quick`: short legs take more steps. */
  constructor(private quick = 1) {}

  /** Cloth and bags swing with this. */
  get sway() { return this.weight * (0.3 + 0.34 * sin(this.phase * 2 * TAU - 0.6)); }

  /** Take the feet as they are, after something else has been moving them. */
  adopt(p: Pose) {
    this.feet.forEach((f, i) => {
      f.at = i ? p.bx : p.ax;
      f.now = planted(f.at, 0);
      f.from = null;
    });
    this.going = false;
    this.weight = 0;
  }

  /** `speed` in units a second. When it is 0 the feet walk themselves home, to `home`. */
  step(dt: number, speed: number, home: [number, number]) {
    if (speed > 1) this.walk(dt, speed);
    else this.close(dt, home);
    this.weight += ((this.going ? 1 : 0) - this.weight) * (1 - Math.exp(-(this.going ? 7 : 6) * dt));
    if (!this.going && this.weight < 0.004) this.weight = 0;
  }

  private walk(dt: number, speed: number) {
    const { feet } = this;
    if (!this.going) {
      // Set off with whichever foot is further back.
      this.going = true;
      const up = feet.findIndex((f) => f.from), first = up >= 0 ? up : feet[0].at - HIP[0] <= feet[1].at - HIP[1] ? 0 : 1;
      this.phase = DOWN + 0.001 - first * 0.5;
      feet.forEach((f) => (f.from = null));
    }
    this.still = false;
    const S = (this.stride = clamp((STRIDE * sqrt(speed / EASY)) / this.quick, 46, 158));
    this.phase += (speed * dt) / S;
    feet.forEach((f, i) => {
      const u = (((this.phase + i * 0.5) % 1) + 1) % 1;
      f.at -= speed * dt;
      if (u < DOWN) {
        if (f.from) {
          f.from = null;
          f.at = (AHEAD - u) * S + HIP[i];
        }
        const k = u / DOWN;
        f.now = planted(f.at, k < 0.14 ? HEEL * (1 - smooth(0, 0.14, k)) * (f.at > HIP[i] ? 1 : 0) : PUSH * Math.pow(clamp((k - 0.55) / 0.45), 1.7));
        return;
      }
      if (!f.from) f.from = { ...f.now };
      else f.from.x -= speed * dt;
      const k = (u - DOWN) / (1 - DOWN), a = f.from, z = planted((AHEAD + (1 - k) * (1 - DOWN)) * S + HIP[i], HEEL), e = glide(k);
      f.now = {
        x: a.x + (z.x - a.x) * e,
        y: a.y + (z.y - a.y) * e - 13.5 * clamp(S / STRIDE, 0.5, 1.1) * sin(PI * Math.pow(k, 0.62)) * (1 - 0.45 * k),
        t: a.t * (1 - smooth(0.02, 0.6, k)) + HEEL * smooth(0.5, 0.94, k),
        toe: a.toe * (1 - smooth(0, 0.35, k)),
      };
      this.clear(f.now, k);
    });
  }

  /** Keep the sole just off the floor while the foot is travelling. */
  private clear(f: Foot, k: number) {
    f.y = min(f.y, -depth(f) - 1.6 * sin(PI * clamp(k)));
  }

  private close(dt: number, home: [number, number]) {
    const { feet } = this;
    // A foot caught in mid-air goes home from there.
    if (this.going) feet.forEach((f) => { if (f.from) { f.from = { ...f.now }; f.age = 0; } });
    this.going = false;
    const busy = feet.findIndex((f) => f.from), off = feet.map((f, i) => abs(f.at - home[i]) + abs(f.now.t) * 0.2), next = busy >= 0 ? busy : off[0] > off[1] ? 0 : 1;
    feet.forEach((f, i) => {
      if (i !== next || (busy < 0 && off[i] < 2.5)) {
        // Standing, or waiting its turn: settle flat, without sliding.
        if (!f.from) f.now = planted(f.at, f.now.t * Math.exp(-14 * dt));
        return;
      }
      if (!f.from) f.age = 0;
      f.from ??= { ...f.now };
      f.age += dt / 0.36;
      const k = clamp(f.age), e = glide(k), a = f.from;
      f.now = { x: a.x + (home[i] - a.x) * e, y: a.y + (ANKLE - a.y) * e - 7 * sin(PI * k), t: a.t * (1 - e), toe: a.toe * (1 - e) };
      this.clear(f.now, k);
      if (k >= 1) {
        f.at = home[i];
        f.now = planted(f.at, 0);
        f.from = null;
        f.age = 0;
      }
    });
    this.still = feet.every((f, i) => !f.from && abs(f.at - home[i]) < 2.5 && abs(f.now.t) < 1);
  }

  /** Lays the walk over a standing pose. The feet always belong to the gait; the rest joins in by weight. */
  write(p: Pose, dt: number) {
    const w = this.weight, a = this.phase * TAU, big = this.stride / STRIDE, mix = (from: number, to: number) => from + (to - from) * w, [near, far] = this.feet;
    p.ax = near.now.x; p.ay = near.now.y; p.at = near.now.t; p.ae = near.now.toe;
    p.bx = far.now.x; p.by = far.now.y; p.bt = far.now.t; p.be = far.now.toe;
    // The hips turn with the leading leg, the shoulders against it.
    p.hips = mix(0, 4.4 * big * cos(a));
    p.chest = mix(0, -4 * big * cos(a - 0.15));
    p.hx = mix(p.hx, 0.9 * sin(2 * a));
    p.lean = mix(p.lean, 0.045 + 0.012 * cos(2 * a - 0.5));
    p.tilt = mix(p.tilt, 0.015 - p.lean * 0.45 + 0.012 * cos(2 * a - 1.1));
    // The body rides over each leg in turn as over a stilt: highest when it is upright, lowest as the weight changes legs.
    const over = (f: Foot, hip: number, leg: number) => sqrt(max(900, leg * leg - (f.x - p.hx - hip) ** 2)) - f.y, legs = [[near.now, HIP[0] + p.hips], [far.now, HIP[1] - p.hips]] as const;
    const [h1, h2] = legs.map(([f, hip]) => min(97.2, over(f, hip, LEG - 0.5))), soft = -Math.log(Math.exp(-h1 * 0.9) + Math.exp(-h2 * 0.9)) / 0.9 + 0.35;
    this.high += (mix(-p.hy, soft) - this.high) * (1 - Math.exp(-34 * dt));
    for (const [f, hip] of legs) this.high = min(this.high, over(f, hip, LEG));
    p.hy = -this.high;
    // Arms hang from the shoulder and swing like pendulums; the forearm follows late and folds on the way forward.
    const arm = (q: number): [number, number] => {
      const up = rad(-2 - 19 * big * cos(q - 0.12)), fold = rad(12 + 10 * big * (1 - cos(q - 0.55)));
      return [BONE.upper * sin(up) + BONE.fore * sin(up + fold), BONE.upper * cos(up) + BONE.fore * cos(up + fold)];
    };
    const [px, py] = arm(a), [qx, qy] = arm(a + PI);
    p.px = mix(p.px, px); p.py = mix(p.py, py); p.pe = mix(p.pe, 1);
    p.qx = mix(p.qx, qx); p.qy = mix(p.qy, qy); p.qe = mix(p.qe, 1);
    p.mouth = mix(p.mouth, 0);
  }

  /** Lifts a foot for a moment, to turn on the spot: first one, then the other. `k` runs 0 to 1. */
  pivot(p: Pose, k: number) {
    const lift = (x: number) => 6 * sin(PI * clamp(x));
    p.ay -= lift(k / 0.58);
    p.by -= lift((k - 0.42) / 0.58);
    p.hy += 1.6 * sin(PI * k);
  }
}
