/**
 * The skeleton shared by every character, and the poses it can take.
 *
 * Units: a grown-up is about 200 tall. The origin is the ground under the hips,
 * x points the way the character faces and y points down, so up is negative.
 * Hands and feet are targets; knees and elbows are worked out from them.
 */
export type Point = { x: number; y: number };

export type Pose = {
  /** Hips, and how far the back leans forward (radians). */
  hx: number; hy: number; lean: number;
  /** Near foot (a), far foot (b): ankle position and tilt in degrees. */
  ax: number; ay: number; at: number; bx: number; by: number; bt: number;
  /** Near and far hands, measured from their shoulder. */
  px: number; py: number; qx: number; qy: number;
  /** Which way each elbow bends: -1 back, 1 forward. */
  pe: number; qe: number;
  /** Head tilt, where the eyes look (-1 to 1), and how wide the mouth is open (0 to 1). */
  tilt: number; lx: number; ly: number; mouth: number;
};

export const BONE = { thigh: 45, shin: 44, back: 55, upper: 33, fore: 32, neck: 27 };
/** Ankle height when a foot is flat on the ground. */
export const ANKLE = -9;

const { sin, cos, PI, max, min } = Math;
export const clamp = (x: number, a = 0, b = 1) => min(b, max(a, x));
const ease = (x: number) => x * x * (3 - 2 * x);

export const STAND: Pose = { hx: 0, hy: -97.4, lean: 0.03, ax: -7, ay: ANKLE, at: 0, bx: 8, by: ANKLE, bt: 0, px: -3, py: 62, qx: 6, qy: 61, pe: -1, qe: -1, tilt: 0, lx: 0, ly: 0, mouth: 0 };

/** Two-bone reach. Returns the middle joint and the end, which stops short if the target is too far. */
export function bend(from: Point, to: Point, a: number, b: number, side: number): [Point, Point] {
  let dx = to.x - from.x, dy = to.y - from.y;
  const d = Math.hypot(dx, dy) || 1, l = clamp(d, Math.abs(a - b) + 1, a + b - 0.4);
  dx /= d;
  dy /= d;
  const along = (a * a - b * b + l * l) / (2 * l), out = Math.sqrt(max(0, a * a - along * along)) * side;
  return [{ x: from.x + dx * along + dy * out, y: from.y + dy * along - dx * out }, { x: from.x + dx * l, y: from.y + dy * l }];
}

/* ------------------------------- walking ------------------------------- */

/** How far the body travels in one full cycle of both legs. */
export const STRIDE = 118;
const PLANTED = 0.6;
const REACH = STRIDE * PLANTED;

function foot(u: number) {
  u -= Math.floor(u);
  if (u < PLANTED) {
    // On the ground: heel first, then flat, then up on the toes.
    const k = u / PLANTED;
    return { x: REACH * (0.5 - k), y: ANKLE - 11 * ease(clamp((k - 0.68) / 0.32)), t: k < 0.16 ? -20 * (1 - k / 0.16) : 46 * ease(clamp((k - 0.66) / 0.34)) };
  }
  const k = (u - PLANTED) / (1 - PLANTED);
  return { x: REACH * (-0.5 + ease(k)), y: ANKLE - 11 * (1 - k) - 15 * sin(PI * k), t: 46 - 66 * ease(k) };
}

/** `phase` counts whole cycles, so the feet never slide however fast the character goes. */
export function walk(phase: number, swing = 1): Pose {
  const a = foot(phase), b = foot(phase + 0.5), s = sin(phase * 2 * PI + 0.4);
  return { ...STAND, hy: -94 + 2.4 * cos(phase * 4 * PI + 0.5), lean: 0.07, ax: a.x, ay: a.y, at: a.t, bx: b.x + 3, by: b.y, bt: b.t, px: -25 * s * swing, py: 56 - 5 * Math.abs(s), qx: 4 + 25 * s * swing, qy: 56 - 5 * Math.abs(s), tilt: 0.02 * cos(phase * 4 * PI) };
}

/* ------------------------------ everything else ------------------------------ */

export type Act = "stand" | "wave" | "cheer" | "look" | "sip" | "point" | "sit" | "type" | "read" | "carry" | "ride" | "dangle" | "draw" | "call" | "think";

/** `t` is seconds since the act began. */
export function act(name: Act, t: number): Pose {
  const breath = sin(t * 1.9), base: Pose = { ...STAND, hy: -97.4 + 0.4 * breath, py: 62 + 0.5 * breath, tilt: 0.02 * sin(t * 0.8) };
  // Sitting on a ledge at y = 0, legs hanging over it.
  const kick = sin(t * 2.1), seat: Pose = { ...base, hx: -8, hy: -9, lean: 0.06, ax: 36 + 5 * kick, ay: 32 - Math.abs(kick) * 2, at: 8 + 9 * kick, bx: 42 - 5 * kick, by: 32 - Math.abs(kick) * 2, bt: 8 - 9 * kick, px: 20, py: 42, qx: 30, qy: 38 };
  switch (name) {
    case "wave":
      return { ...base, qx: 26 + 13 * sin(t * 9), qy: -52, qe: 1, tilt: -0.07, mouth: 0.75 };
    case "cheer": {
      const j = Math.abs(sin(t * 5.4)), up = 24 * j;
      return { ...base, hy: -90 - up, ay: ANKLE - up * 1.1, by: ANKLE - up * 1.1, ax: -13, bx: 15, at: 34 * j, bt: 34 * j, px: -22 - 4 * j, py: -56, qx: 27 + 4 * j, qy: -56, pe: -1, qe: 1, tilt: -0.1, mouth: 1 };
    }
    case "look":
      return { ...base, lean: -0.05, px: -14, py: 40, qx: 14, qy: 22, pe: -1, tilt: -0.16, ly: -0.8, lx: 0.5 };
    case "sip": {
      const s = ease(clamp(sin(t * 1.1) * 2.4 - 0.6));
      return { ...base, qx: 30 - 7 * s, qy: 20 - 31 * s, tilt: -0.14 * s };
    }
    case "point":
      return { ...base, qx: 61, qy: -12 + 2 * sin(t * 4), lean: 0.07, mouth: 0.4 };
    case "think":
      return { ...base, qx: 19, qy: -9, px: 16, py: 38, tilt: 0.1, ly: -0.5, lx: 0.8 };
    case "sit":
      return seat;
    case "type":
      return { ...seat, lean: 0.16, px: 34, py: 31 + 1.6 * sin(t * 17), qx: 31, qy: 29 + 1.6 * sin(t * 15 + 1), tilt: 0.16, ly: 0.7 };
    case "read":
      return { ...seat, lean: 0.02, px: 33, py: 24, qx: 30, qy: 21, tilt: 0.2, ly: 0.9, lx: 0.2 };
    case "carry":
      return { ...base, px: -15, py: -61, qx: 27, qy: -59, pe: -1, qe: 1, tilt: 0.02 };
    case "ride": {
      const s = sin(t * 2.6);
      return { ...base, hx: -3, hy: -79 + 3 * s, lean: 0.22, ax: -27, ay: ANKLE, bx: 25, by: ANKLE, px: -46, py: 12 + 7 * s, qx: 47, qy: 8 - 7 * s, tilt: -0.12, mouth: 0.6 };
    }
    case "dangle": {
      const s = sin(t * 11), c = cos(t * 11);
      return { ...base, hy: -98, lean: 0.05 * s, ax: -9 + 13 * s, ay: -16 - 6 * c, at: 28 + 18 * s, bx: 9 - 13 * s, by: -16 + 6 * c, bt: 28 - 18 * s, px: -44, py: -28 + 9 * c, qx: 46, qy: -28 - 9 * c, qe: 1, mouth: 1, tilt: 0.05 * c };
    }
    case "draw":
      return { ...base, lean: 0.1, qx: 46 + 9 * sin(t * 5.3), qy: -6 + 15 * sin(t * 2.3), px: 10, py: 50, tilt: 0.02 };
    case "call":
      return { ...base, lean: -0.03, qx: 27, qy: -14, mouth: 0.5 + 0.5 * Math.abs(sin(t * 7)), tilt: -0.1 };
    default:
      return { ...base, hx: 1.6 * sin(t * 0.55), ly: 0.2 * sin(t * 0.7) };
  }
}

/** Moves `now` towards `to`, smoothly and at the same speed whatever the frame rate. */
export function follow(now: Pose, to: Pose, rate: number, dt: number) {
  const k = 1 - Math.exp(-rate * dt);
  for (const key in now) now[key as keyof Pose] += (to[key as keyof Pose] - now[key as keyof Pose]) * k;
}
