"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { TexturePass } from "three/examples/jsm/postprocessing/TexturePass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Person, buildDog, ease as atEase, faceOf, vec, type HandPose, type PersonSpec } from "./people";

export type CheeringCrowdProps = {
  heading?: string;
  note?: string;
  textColor?: string;
  background?: string;
  palette?: string;
  cheer?: string;
  energy?: number;
  zoom?: number;
  pushIn?: boolean;
  lookAtPointer?: boolean;
  livelyIdle?: boolean;
  dog?: boolean;
};

/** Builds the crowd inside `root`. Needs three.js; returns update() and destroy(). */
function mountCheeringCrowd(root: HTMLElement, initial: Required<CheeringCrowdProps>) {
  type Vec = [number, number, number];
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let o = initial;
  const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
  const smooth = (x: number) => { const t = clamp(x, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
  const ramp = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ease = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));

  /* ---------- the cast ---------- */
  // Hands are given in chest space: x outward from the middle, y up from the shoulders, z forward.
  type Hand = { p: Vec; f: Vec; n: Vec; c: number[]; s: number; e: Vec };
  type Look = { smile: number; open: number; round: number; blink: number; wink: number; brow: number; blush: number; happy: number; gx: number; gy: number };
  type Pose = { hands: [Hand, Hand]; x: number; y: number; duck: number; lean: number; bow: number; turn: number; hip: number; yaw: number; nod: number; tilt: number; look: Look; feet: number };
  // Finger curls: thumb, index, middle, ring, little.
  const OPEN = [0.05, 0.06, 0.03, 0.06, 0.1], FIST = [0.95, 1.25, 1.28, 1.28, 1.25], POINT = [0.8, 0.0, 1.25, 1.28, 1.25], PEACE = [1, 0.02, 0.02, 1.28, 1.25], SOFT = [0.25, 0.3, 0.36, 0.42, 0.48];
  const hand = (p: Vec, f: Vec, n: Vec, c = SOFT, s = 0.12, e: Vec = [0.7, -0.6, -0.4]): Hand => ({ p, f, n, c, s, e });
  const HANG = hand([0.17, -1.08, 0.08], [0.05, -1, 0.12], [-1, 0, 0.1], SOFT, 0.06, [0.6, 0, -0.8]);
  const HIP = hand([0.02, -0.68, 0.17], [-0.75, -0.55, 0.35], [-0.3, 0.3, -0.9], SOFT, 0.1, [1, -0.1, -0.35]);
  const UP = hand([0.16, 1.2, 0.1], [0.04, 1, 0.02], [0, 0, 1], OPEN, 0.22, [1, 0.1, -0.25]);
  const POINTING = hand([0.24, 1.02, 0.14], [-0.05, 1, 0.1], [-0.4, 0, 1], POINT, 0.06, [1, -0.1, -0.2]);
  const WAVE = hand([0.42, 0.72, 0.2], [0.12, 1, 0.05], [0, 0, 1], OPEN, 0.26, [0.9, -0.6, -0.2]);
  const PUMP = hand([0.2, 0.5, 0.24], [0, 1, 0.1], [-0.5, 0, 1], FIST, 0.02, [1, -0.6, 0]);
  const CROSS = hand([-0.36, -0.42, 0.42], [-0.9, 0.25, 0.1], [0, 0, -1], SOFT, 0.05, [0.8, -0.7, 0.35]);
  const face = (l: Partial<Look> = {}): Look => ({ smile: 0.8, open: 0.25, round: 0, blink: 0, wink: 0, brow: 0.1, blush: 0.25, happy: 0.1, gx: 0, gy: 0, ...l });
  const stand = (p: Partial<Pose> & { hands: [Hand, Hand] }): Pose => ({ x: 0, y: 0, duck: 0, lean: 0, bow: 0, turn: 0, hip: 0, yaw: 0, nod: 0, tilt: 0, feet: 0, look: face(), ...p });

  type Actor = { name: string; does: string; x: number; z: number; rise: number; spec: PersonSpec; rest: Pose; act: (t: number) => Pose };
  const sin = Math.sin, PI = Math.PI;
  const CAST: Actor[] = [
    {
      name: "Theo", does: "waves hello", x: -1.52, z: -0.78, rise: 0.27,
      spec: { height: 1.75, heads: 5.25, build: 1.02, skin: "#dd9f78", hair: "#5a2e1a", style: "quiff", eyes: "#5d8a4e", glasses: "#2a2430", top: { color: "#b5543f", second: "#2f5d4c", trim: "#f0dcc0", cloth: "plaid", neck: "shirt", sleeve: 0.97 }, bottom: { kind: "trousers", color: "#2f5f8f", cloth: "denim" }, shoes: "#8f3c2c" },
      rest: stand({ hands: [POINTING, HANG], tilt: 0.06, look: face({ open: 0.5 }) }),
      act: (t) => { const w = sin(t * 11); return stand({ hands: [hand([0.44 + 0.14 * w, 0.92, 0.26], [0.42 * w + 0.05, 1, 0.06], [0, 0, 1], OPEN, 0.3, [1, -0.5, -0.1]), HIP], lean: -0.09, hip: 0.05, tilt: 0.12 + 0.03 * w, yaw: 0.05, y: 0.02 * Math.abs(w), look: face({ smile: 1, open: 0.85, brow: 0.75, happy: 0.3 }) }); },
    },
    {
      name: "Nia", does: "twirls", x: -1.14, z: -0.06, rise: 0,
      spec: { height: 1.62, heads: 5.05, female: 1, build: 0.94, skin: "#eeb08c", hair: "#b9571a", style: "afro", eyes: "#4f8f58", lash: 1, nose: 0.84, jaw: 0.9, lips: 1.1, top: { color: "#e8467a", trim: "#fff3ea", neck: "round", sleeve: 0.24 }, bottom: { kind: "dress", color: "#e8467a", length: 0.26 }, shoes: "#fff3ea" },
      rest: stand({ hands: [CROSS, { ...CROSS, p: [-0.34, -0.36, 0.36], f: [-0.9, 0.1, 0.15] }], tilt: -0.1, hip: 0.05, look: face({ open: 0.4 }) }),
      act: (t) => { const s = sin(t * 5.2); return stand({ hands: [hand([0.62, -0.1 + 0.08 * s, 0.05], [0.85, 0.35, 0], [0, -0.6, 1], OPEN, 0.18, [0.4, -0.9, -0.2]), hand([-0.1, 1.18, 0.08], [-0.5, 0.85, 0], [0, 0.2, 1], SOFT, 0.14, [1, 0.1, 0])], y: 0.07 + 0.03 * s, tilt: 0.1, look: face({ smile: 1, open: 0.6, happy: 0.9, blink: 1, blush: 0.55, brow: 0.4 }) }); },
    },
    {
      name: "Marco", does: "tips his hat", x: -0.8, z: -0.84, rise: 0.27,
      spec: { height: 1.74, heads: 5.25, build: 1.02, belly: 0.012, skin: "#cf8f62", hair: "#33201a", style: "short", eyes: "#6b4526", nose: 1.1, hat: { kind: "bucket", color: "#f4e8d2", trim: "#c9803a" }, top: { color: "#f0d07a", neck: "crew", sleeve: 0.36 }, bottom: { kind: "dungarees", color: "#4c75a3", cloth: "denim" }, shoes: "#8a5a34" },
      rest: stand({ hands: [{ ...HANG }, WAVE], tilt: 0.04, look: face({ open: 0.55 }) }),
      act: (t) => { const k = smooth(t / 0.55), b = sin(Math.max(0, t - 0.55) * 2.4); return stand({ hands: [hand([0.12, 0.3 + 0.5 * k, 0.42 - 0.06 * k], [-0.6, 0.55, 0.1], [-0.5, -0.5, -0.6], [0.5, 0.45, 0.5, 0.55, 0.6], 0.08, [1, -0.2, 0.1]), hand([-0.2, -0.45, 0.4], [-0.9, 0.2, 0], [0, 0, -1], SOFT, 0.05, [0.8, -0.8, 0.2])], bow: 0.16 + 0.12 * b, nod: 0.1 + 0.06 * b, tilt: 0.1, look: face({ smile: 1, open: 0.15, happy: 0.45, brow: 0.6 }) }); },
    },
    {
      name: "Omar", does: "laughs out loud", x: -0.02, z: -0.76, rise: 0.27,
      spec: { height: 1.79, heads: 5.3, build: 1.1, belly: 0.01, skin: "#875537", hair: "#1d120c", style: "short", beard: "#1d120c", moustache: "#1d120c", eyes: "#5a361f", nose: 1.16, hat: { kind: "beanie", color: "#d9654a", trim: "#f6d9a8" }, top: { color: "#e3e8ee", cloth: "flannel", neck: "hood", sleeve: 0.97, loose: 1.25 }, bottom: { kind: "trousers", color: "#3f7d8c" }, shoes: "#2b2b33" },
      rest: stand({ hands: [hand([-0.02, -0.4, 0.44], [-0.4, 0.9, 0.1], [-0.6, 0, 0.6], [0.0, 1.25, 1.28, 1.28, 1.25], 0.04, [0.8, -0.8, -0.2]), HANG], look: face({ open: 0.45 }) }),
      act: (t) => { const h = Math.abs(sin(t * 9.5)), s = sin(t * 2.1); return stand({ hands: [hand([-0.16, -0.6, 0.45], [-0.95, 0.1, 0], [0, 0.1, -1], SOFT, 0.1, [0.9, -0.6, -0.1]), hand([-0.24, -0.46 + 0.03 * h, 0.43], [-0.95, 0.15, 0], [0, 0.1, -1], SOFT, 0.1, [0.9, -0.7, -0.1])], bow: -0.17 + 0.06 * s + 0.03 * h, y: 0.035 * h, nod: -0.26 + 0.07 * h, tilt: 0.1 * s, look: face({ smile: 1, open: 1, happy: 1, blink: 1, brow: 0.7, blush: 0.4 }) }); },
    },
    {
      name: "Bruno", does: "flexes", x: 0.78, z: -0.82, rise: 0.27,
      spec: { height: 1.83, heads: 5.35, build: 1.28, belly: 0.016, jaw: 1.16, skin: "#ecb18c", hair: "#1d1a22", style: "side", eyes: "#3f78a8", glasses: "#2b2b33", nose: 1.08, top: { color: "#7aa63c", second: "#3f6420", trim: "#e6f0b8", cloth: "plaid", neck: "shirt", sleeve: 0.38 }, bottom: { kind: "trousers", color: "#5a4a86" }, shoes: "#e9e4d8" },
      rest: stand({ hands: [{ ...POINTING, p: [0.02, 1.08, 0.12] }, HIP], look: face({ smile: 0.6, open: 0.05, brow: 0.3 }) }),
      act: (t) => { const p = 0.5 + 0.5 * sin(t * 4.6); return stand({ hands: [hand([0.36 - 0.07 * p, 0.46 + 0.05 * p, 0.2], [-0.5, 0.8, 0.05], [-0.8, -0.5, 0.1], FIST, 0.02, [1, 0.12, -0.1]), hand([0.36 - 0.07 * p, 0.46 + 0.05 * p, 0.2], [-0.5, 0.8, 0.05], [-0.8, -0.5, 0.1], FIST, 0.02, [1, 0.12, -0.1])], y: 0.03 * p, turn: 0.22 * sin(t * 1.5), yaw: 0.35 * sin(t * 1.5 + 0.3), nod: -0.08, look: face({ smile: 0.75, open: 0, wink: 0, brow: -0.25 + 0.9 * p, happy: 0.35 }) }); },
    },
    {
      name: "Rosa", does: "dances", x: 0.36, z: -0.08, rise: 0,
      spec: { height: 1.6, heads: 5.05, female: 1, build: 1, skin: "#bf7a50", hair: "#35190e", style: "curls", eyes: "#6b4326", lash: 1, nose: 0.92, lips: 1.15, top: { color: "#ee622b", trim: "#fff1dc", neck: "round", sleeve: 0.34 }, bottom: { kind: "trousers", color: "#8a3f6b" }, shoes: "#f2c14e" },
      rest: stand({ hands: [HIP, PUMP], hip: -0.05, tilt: -0.1, look: face({ open: 0.7 }) }),
      act: (t) => { const b = t * 7.4, s = sin(b), c = sin(b * 0.5); const roll = (k: number) => hand([0.05 + 0.1 * k, -0.1 + 0.34 * k * Math.sign(1), 0.42], [-0.3, 0.8, 0.35], [-0.8, 0, 0.3], FIST, 0.02, [1, -0.7, -0.1]); return stand({ hands: [roll(s), roll(-s)], hip: 0.13 * c, lean: -0.1 * c, y: 0.045 * Math.abs(s), duck: 0.05 * Math.abs(c), turn: 0.2 * c, tilt: 0.14 * c, yaw: -0.12 * c, look: face({ smile: 1, open: 0.55, happy: 0.45, brow: 0.5 + 0.3 * s }) }); },
    },
    {
      name: "Mei", does: "makes a heart", x: 1.16, z: -0.04, rise: 0,
      spec: { height: 1.57, heads: 5, female: 1, build: 0.9, skin: "#efc09c", hair: "#1a151d", style: "bob", eyes: "#553623", lash: 0.7, nose: 0.78, jaw: 0.92, hat: { kind: "band", color: "#ef5b4c" }, top: { color: "#6fbcb8", cloth: "knit", neck: "crew", sleeve: 0.97 }, bottom: { kind: "skirt", color: "#f6c945", length: 0.24 }, shoes: "#ef5b4c" },
      rest: stand({ hands: [HANG, HIP], hip: 0.05, tilt: 0.09, look: face({ open: 0.5 }) }),
      act: (t) => { const s = sin(t * 3.2); const arc = hand([-0.13, -0.13 + 0.02 * s, 0.56], [-0.3, 0.95, 0.05], [-1, 0, 0.12], [0.0, 0.72, 0.76, 0.8, 0.84], 0.03, [1, -0.55, 0]); return stand({ hands: [arc, arc], lean: 0.1 * s, hip: -0.05 * s, tilt: 0.13 * s, y: 0.02 + 0.02 * s, look: face({ smile: 1, open: 0.2, happy: 0.95, blink: 1, blush: 0.9, brow: 0.5 }) }); },
    },
    {
      name: "Sam", does: "leaps up", x: 1.56, z: -0.78, rise: 0.27,
      spec: { height: 1.77, heads: 5.25, build: 1, skin: "#a06440", hair: "#1a100c", style: "short", eyes: "#5e3b22", glasses: "#5b2f1f", hat: { kind: "cap", color: "#f2ac26" }, top: { color: "#2f6e5a", trim: "#f0b53a", cloth: "knit", neck: "crew", sleeve: 0.97 }, bottom: { kind: "trousers", color: "#33405e", cloth: "denim" }, shoes: "#f0ece2" },
      rest: stand({ hands: [WAVE, HANG], tilt: -0.05, look: face({ open: 0.6 }) }),
      act: (t) => { const u = (t * 1.35) % 1; const air = Math.max(0, 4 * (u - 0.22) * (1 - u)) * 1.64; const dip = u < 0.22 ? sin((u / 0.22) * PI) : 0; return stand({ hands: [hand([0.12, 0.3 + 0.88 * clamp(air * 1.6 + 0.2 - dip, 0, 1), 0.16], [0.1, 1, 0.05], [0, 0, 1], OPEN, 0.28, [1, -0.1, -0.2]), hand([0.12, 0.3 + 0.88 * clamp(air * 1.6 + 0.2 - dip, 0, 1), 0.16], [0.1, 1, 0.05], [0, 0, 1], OPEN, 0.28, [1, -0.1, -0.2])], y: 0.62 * air, feet: 0.62 * air, duck: 0.2 * dip, nod: -0.12 * air, look: face({ smile: 1, open: 0.5 + 0.5 * air, brow: 0.3 + 0.7 * air, happy: 0.4 }) }); },
    },
    {
      name: "Pip", does: "goes shy", x: -1.62, z: 0.62, rise: 0,
      spec: { height: 1.1, heads: 3.95, skin: "#b87249", hair: "#5e2513", style: "messy", eyes: "#6b4026", glasses: "#b8472f", nose: 0.82, top: { color: "#f47ba6", trim: "#ffffff", neck: "crew", sleeve: 0.36 }, bottom: { kind: "shorts", color: "#4b6fb0", cloth: "denim" }, shoes: "#ffd23f" },
      rest: stand({ hands: [HANG, WAVE], look: face({ open: 0.75 }) }),
      act: (t) => { const s = sin(t * 2.2), peek = ramp(0.5, 0.9, sin(t * 1.9 - 0.6)); const cover = (k: number) => hand([-0.17, 0.5 - 0.2 * peek * k, 0.5], [-0.02, 1, -0.12], [-0.05, 0, -1], [0.3, 0.04, 0.03, 0.05, 0.08], 0.1 + 0.22 * peek, [0.8, -0.9, 0]); return stand({ hands: [cover(1), cover(0.35)], turn: 0.14 * s, lean: 0.07 * s, hip: 0.05 * s, nod: 0.16, tilt: 0.12 * s, duck: 0.05, look: face({ smile: 0.7, open: 0, blush: 1, brow: 0.55, happy: 0.35, blink: 0.75 - 0.75 * peek }) }); },
    },
    {
      name: "Leo", does: "peekaboos", x: -0.68, z: 0.66, rise: 0,
      spec: { height: 1.06, heads: 3.9, skin: "#ecb48c", hair: "#4d2c18", style: "short", eyes: "#4f8fa8", nose: 0.78, hat: { kind: "cap", color: "#3b5a8c" }, top: { color: "#f6bd32", second: "#ffffff", trim: "#d8412f", neck: "crew", sleeve: 0.36 }, bottom: { kind: "trousers", color: "#a5302b" }, shoes: "#3b4a63" },
      rest: stand({ hands: [PUMP, PUMP], look: face({ open: 0.6 }) }),
      act: (t) => { const u = (t * 0.62) % 1; const low = ramp(0.02, 0.16, u) * (1 - ramp(0.42, 0.52, u)); const pop = ramp(0.42, 0.52, u) * (1 - ramp(0.86, 1, u)); return stand({ hands: [hand([0.18, 0.05 + 0.5 * pop, 0.3], [0.15, 1, 0], [0, 0, 1], OPEN, 0.3, [1, -0.7, 0]), hand([0.18, 0.05 + 0.5 * pop, 0.3], [0.15, 1, 0], [0, 0, 1], OPEN, 0.3, [1, -0.7, 0])], y: -1.75 * low + 0.12 * pop, tilt: 0.16 * pop * sin(t * 9), look: face({ smile: 1, open: 0.2 + 0.8 * pop, brow: 0.2 + 0.8 * pop, happy: 0.3 }) }); },
    },
    {
      name: "June", does: "winks", x: 0.74, z: 0.64, rise: 0,
      spec: { height: 1.2, heads: 4.15, female: 0.3, skin: "#efbd98", hair: "#a04c20", style: "plaits", ribbon: "#3fa37c", eyes: "#3f957b", lash: 0.8, nose: 0.78, jaw: 0.93, top: { color: "#fff6ea", second: "#e0574a", cloth: "stripes", neck: "crew", sleeve: 0.36 }, bottom: { kind: "dungarees", color: "#6fa3d8", cloth: "denim" }, shoes: "#e0574a" },
      rest: stand({ hands: [HIP, HANG], hip: 0.06, tilt: 0.1, look: face({ open: 0.3 }) }),
      act: (t) => { const w = ramp(0.1, 0.3, (t * 0.75) % 1) * (1 - ramp(0.7, 0.85, (t * 0.75) % 1)); return stand({ hands: [hand([0.25, 0.14, 0.42], [-0.1, 1, 0.05], [0.1, 0, 1], PEACE, 0.42, [0.9, -0.9, 0]), HIP], hip: 0.09, lean: -0.08, tilt: 0.17 + 0.03 * sin(t * 4), look: face({ smile: 1, open: 0.12, wink: w, brow: 0.35, happy: 0.25, blush: 0.5 }) }); },
    },
    {
      name: "Walt", does: "gasps", x: -0.38, z: 0, rise: 0,
      spec: { height: 1.63, heads: 5, build: 1.06, belly: 0.034, age: 1, skin: "#e6a580", hair: "#e9e5dc", style: "short", beard: "#efebe2", moustache: "#efebe2", eyes: "#4a80a8", glasses: "#a87f45", nose: 1.24, top: { color: "#c2402b", trim: "#f6c04a", cloth: "knit", neck: "crew", sleeve: 0.97 }, bottom: { kind: "trousers", color: "#a78358" }, shoes: "#5b3a22" },
      rest: stand({ hands: [CROSS, { ...CROSS, p: [-0.34, -0.36, 0.36], f: [-0.9, 0.1, 0.15] }], look: face({ open: 0.2 }) }),
      act: (t) => { const j = Math.exp(-t * 5) * sin(t * 30), s = sin(t * 2.6); const cheek = hand([-0.04, 0.27, 0.26], [-0.12, 1, -0.1], [-1, 0, -0.35], [0.2, 0.06, 0.05, 0.08, 0.12], 0.14, [1, -0.8, 0.1]); return stand({ hands: [cheek, cheek], bow: -0.12 + 0.03 * s, y: 0.06 * Math.abs(j), nod: -0.06, tilt: 0.09 * s, look: face({ smile: 0, open: 0.75, round: 1, brow: 1.15, blush: 0.4, happy: 0 }) }); },
    },
    {
      name: "Zoe", does: "claps along", x: 1.56, z: 0.6, rise: 0,
      spec: { height: 1, heads: 3.8, female: 0.3, skin: "#85502f", hair: "#17100c", style: "buns", ribbon: "#ffd23f", eyes: "#5a341c", lash: 0.9, nose: 0.82, jaw: 0.92, top: { color: "#f3efff", trim: "#4b55c4", neck: "crew", sleeve: 0.34 }, bottom: { kind: "skirt", color: "#4b55c4", length: 0.2 }, legs: "#f3efff", shoes: "#e0574a" },
      rest: stand({ hands: [UP, HANG], tilt: 0.07, look: face({ open: 0.6 }) }),
      act: (t) => { const c = Math.abs(sin(t * 8)); const palm = hand([-0.36 + 0.26 * c, 0.02, 0.52], [-0.1, 0.9, 0.4], [-1, 0, 0], OPEN, 0.1, [1, -0.6, 0]); return stand({ hands: [palm, palm], y: 0.07 * c, tilt: 0.14 * sin(t * 4), hip: 0.05 * sin(t * 4), look: face({ smile: 1, open: 0.8, happy: 0.45, blush: 0.6, brow: 0.6 }) }); },
    },
  ];
  const DOG = CAST.length, DOG_AT = vec(0.06, 0, 0.74);

  /* ---------- stage ---------- */
  const el = (tag: string, css: string, parent: HTMLElement) => { const n = document.createElement(tag); n.style.cssText = css; parent.appendChild(n); return n; };
  const stage = el("div", "position:absolute;inset:0;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none;outline-offset:-4px", root);
  const copy = el("div", "position:absolute;left:0;right:0;top:0;z-index:1;text-align:center;pointer-events:none;padding:3% 6% 0;font-family:ui-sans-serif,system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif", stage);
  const heading = el("h2", "margin:0 auto;font-weight:800;letter-spacing:-.04em;line-height:1.02;text-wrap:balance;max-width:16em", copy);
  const note = el("p", "margin:.7em auto 0;font-weight:500;line-height:1.4;max-width:32em;text-wrap:balance", copy);
  const said = el("div", "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap", stage); said.setAttribute("aria-live", "polite");
  stage.tabIndex = 0; stage.setAttribute("role", "group"); stage.setAttribute("aria-label", "A crowd of cheering people. Use the left and right arrow keys to greet each one.");
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" }); } catch { return { update() {}, destroy() { stage.remove(); } }; }
  const canvas = renderer.domElement; canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"; stage.prepend(canvas);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 0.5, 40);

  // A photographer's set: a big soft key from the left, a cooler fill, two strips behind for the edges.
  const key = new THREE.DirectionalLight("#fff1df", 2.15); key.position.set(-3.1, 4.9, 5.6); key.target.position.set(0, 1.05, 0); key.castShadow = true; key.shadow.mapSize.set(3072, 3072); Object.assign(key.shadow.camera, { left: -3.1, right: 3.1, top: 2.5, bottom: -2.1, near: 1, far: 15 }); key.shadow.radius = 5; key.shadow.normalBias = 0.03; key.shadow.bias = -0.0002;
  const rimL = new THREE.DirectionalLight("#ffe7c9", 1.5), rimR = new THREE.DirectionalLight("#d8e8ff", 1.7); rimL.position.set(-4, 3.6, -3.4); rimR.position.set(4.2, 3.2, -3); scene.add(key, key.target, rimL, rimR);
  const pm = new THREE.PMREMGenerator(renderer); let env: THREE.WebGLRenderTarget | null = null;
  const wallM = new THREE.MeshStandardMaterial({ roughness: 1 }), wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), wallM), floorM = new THREE.MeshStandardMaterial({ roughness: 0.55 }), floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 12).rotateX(-Math.PI / 2), floorM); wall.position.set(0, 4, -2.1); wall.receiveShadow = floor.receiveShadow = true; scene.add(wall, floor);
  const riserM = new THREE.MeshStandardMaterial({ roughness: 0.8 }), riser = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.27, 0.7), riserM); riser.position.set(0, 0.135, -0.8); riser.castShadow = riser.receiveShadow = true; scene.add(riser);
  const dress = () => {
    const bg = new THREE.Color(o.background); wallM.color.copy(bg); floorM.color.copy(bg); riserM.color.copy(bg).multiplyScalar(0.85); scene.background = bg;
    const set = new THREE.Scene(), card = (w: number, h: number, x: number, y: number, z: number, c: THREE.ColorRepresentation, k: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); set.add(m); };
    set.background = bg.clone().multiplyScalar(0.34).lerp(new THREE.Color("#8f9498"), 0.35); card(7, 5, -7, 6, 7, "#fff3e2", 5.2); card(3, 7, 9, 2, 5, "#dbe8ff", 3.4); card(1.6, 8, -8, 3, -7, "#ffffff", 4.5); card(1.6, 8, 8, 3, -7, "#ffffff", 4.5); card(12, 5, 0, 11, 1, "#ffffff", 1.5); card(16, 16, 0, -6, 0, bg, 0.45);
    env?.dispose(); env = pm.fromScene(set, 0.03); scene.environment = env.texture; scene.environmentIntensity = 0.8; set.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  };
  // Only the scene itself is multisampled, in a compact HDR format. Everything after it works on plain buffers.
  const film = new THREE.WebGLRenderTarget(4, 4, { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) }), composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  const ao = new GTAOPass(scene, camera, 4, 4); ao.updateGtaoMaterial({ radius: 0.16, distanceExponent: 1.4, thickness: 1, scale: 1.25, samples: 10, screenSpaceRadius: false }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 }); ao.blendIntensity = 0.9;
  const full = ao.setSize.bind(ao); ao.setSize = (w, h) => full(Math.ceil(w / 2.4), Math.ceil(h / 2.4)); // contact shading is soft anyway
  ao.setGBuffer(film.depthTexture!, undefined as never); composer.addPass(new TexturePass(film.texture)); composer.addPass(ao);
  const render = (dt: number) => { renderer.setRenderTarget(film); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); composer.render(dt); };
  composer.addPass(new OutputPass());

  /* ---------- people ---------- */
  const folk: (Person | null)[] = CAST.map(() => null); let dog: ReturnType<typeof buildDog> | null = null, gone = false;
  const paint = (hex: string) => { const c = new THREE.Color(hex); if (o.palette === "soft") return c.lerp(new THREE.Color("#f1ece4"), 0.42); if (o.palette === "warm") { const h = { h: 0, s: 0, l: 0 }; c.getHSL(h); return c.lerp(new THREE.Color("#c9612b"), 0.42); } return c; };
  const tint = () => folk.forEach((p, i) => p?.setColors(paint(CAST[i].spec.top.color).getHex() === new THREE.Color(CAST[i].spec.top.color).getHex() ? "#ffffff" : ratio(CAST[i].spec.top.color), ratio(CAST[i].spec.bottom.color)));
  /** Clothes carry their own colour, so the palette is applied as a tint on top of it. */
  const ratio = (hex: string) => { const a = new THREE.Color(hex), b = paint(hex); return new THREE.Color(Math.min(3, b.r / Math.max(a.r, 0.02)), Math.min(3, b.g / Math.max(a.g, 0.02)), Math.min(3, b.b / Math.max(a.b, 0.02))); };
  const hearts = Array.from({ length: 4 }, () => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-0.95, 0.15, -0.55, 0.75, 0, 0.32); s.bezierCurveTo(0.55, 0.75, 0.95, 0.15, 0, -0.5); const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.1, bevelSegments: 6, curveSegments: 20 }); g.center(); const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: "#f0394f", roughness: 0.25, clearcoat: 1 })); m.castShadow = true; m.visible = false; scene.add(m); return m; });
  // One at a time, back row first, giving the page a breath in between.
  const breathe = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const assemble = async () => {
    await breathe(); const order = CAST.map((_, i) => i).sort((a, b) => CAST[a].z - CAST[b].z);
    for (const i of order) { const p = new Person({ detail: 1.35, ...CAST[i].spec }, i + 2); await p.build(breathe); if (gone) { p.dispose(); return; } p.root.position.set(CAST[i].x, CAST[i].rise, CAST[i].z); p.root.visible = true; await renderer.compileAsync(p.root, camera, scene); if (gone) { p.dispose(); return; } p.root.visible = false; scene.add(p.root); folk[i] = p; actors[i].born = time; tint(); dirty = true; }
    dog = buildDog(); dog.root.position.copy(DOG_AT); scene.add(dog.root); actors[DOG].born = time; dirty = true;
  };

  /* ---------- state ---------- */
  const actors = [...CAST, null].map((_, i) => ({ w: 0, on: false, since: 9, hold: 0, cheer: 0, spin: 0, blinkAt: 1 + ((i * 1.7) % 3.5), blink: 0, gx: 0, gy: 0, born: -1, pos: [vec(), vec()], vel: [vec(), vec()], seen: false }));
  let W = 0, H = 0, time = 0, last = -1, raf = 0, onScreen = true, active = -1, idle = 0, pick = 0, push = 0, camX = 0, camTo = 0, room = 0, dirty = true, ratioK = 1, slow = 16, frames = 0;
  const pointer = { x: 0, y: 0, on: false }, near = { x: 0, y: 0 }; let mouse: number[] | null = null;
  const mixV = (a: Vec, b: Vec, k: number): Vec => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const mixHand = (a: Hand, b: Hand, k: number): Hand => ({ p: mixV(a.p, b.p, k), f: mixV(a.f, b.f, k), n: mixV(a.n, b.n, k), c: a.c.map((v, i) => v + (b.c[i] - v) * k), s: a.s + (b.s - a.s) * k, e: mixV(a.e, b.e, k) });
  const mixPose = (a: Pose, b: Pose, k: number): Pose => { if (k <= 0) return a; const m = (x: number, y: number) => x + (y - x) * k, look = {} as Look; for (const q of Object.keys(a.look) as (keyof Look)[]) look[q] = m(a.look[q], b.look[q]); return { hands: [mixHand(a.hands[0], b.hands[0], k), mixHand(a.hands[1], b.hands[1], k)], x: m(a.x, b.x), y: m(a.y, b.y), duck: m(a.duck, b.duck), lean: m(a.lean, b.lean), bow: m(a.bow, b.bow), turn: m(a.turn, b.turn), hip: m(a.hip, b.hip), yaw: m(a.yaw, b.yaw), nod: m(a.nod, b.nod), tilt: m(a.tilt, b.tilt), feet: m(a.feet, b.feet), look }; };
  const react = (i: number) => { if (i === active) return; active = i; if (i < 0) return; const a = actors[i]; if (a.w < 0.35) a.since = 0; a.hold = 1.1; said.textContent = i === DOG ? "Biscuit the dog spins and barks" : `${CAST[i].name} ${CAST[i].does}`; };
  const arrive = (i: number) => { const a = actors[i]; return a.born < 0 ? 0 : still.matches ? 1 : smooth((time - a.born) / 0.7); };

  const pose = (i: number, dt: number) => {
    const c = CAST[i], a = actors[i], P = folk[i]; if (!P) return; const z = P.size, U = (z.arm + z.fore) / 1.25, energy = still.matches ? 0 : o.energy, t = time * (0.85 + 0.15 * energy) + i * 2.17;
    // Three layers, each blended over the last: resting, cheering, reacting.
    const rest = c.rest, hold = (h: Hand, k: number): Hand => ({ ...h, p: [h.p[0] + 0.018 * energy * sin(t * 1.5 + k), h.p[1] + 0.022 * energy * sin(t * 1.9 + k * 2), h.p[2]], f: [h.f[0] + 0.07 * energy * sin(t * 2.3 + k), h.f[1], h.f[2]] });
    const sway = sin(t * 1.35), hop = Math.abs(sin(t * 2.9));
    const lively: Pose = { ...rest, hands: [hold(rest.hands[0], 0), hold(rest.hands[1], 2)], hip: rest.hip + 0.018 * sway * energy, lean: rest.lean - 0.016 * sway * energy, tilt: rest.tilt + 0.035 * sin(t * 0.9 + 1) * energy, y: 0.006 * sin(t * 2.1) * energy };
    const up = (k: number, side: number): Hand => { const w = sin(t * 5.2 + k * 1.7); return { ...UP, p: [0.2 + 0.12 * ((i * 0.37 + k * 0.5) % 1) + 0.05 * w * energy, 1.1 - 0.16 * ((i * 0.61 + k * 0.3) % 1), 0.1 + 0.06 * k], f: [0.05 + 0.2 * w * energy, 1, 0.04], s: 0.24 + 0.05 * side * w }; };
    const party = stand({ hands: [up(0, 1), up(1, -1)], y: 0.045 * hop * energy, hip: 0.03 * sin(t * 2.9) * energy, lean: -0.03 * sin(t * 2.9) * energy, tilt: 0.07 * sin(t * 2.9 + 0.4) * energy, nod: -0.05, look: face({ smile: 1, open: 0.78 + 0.18 * hop, brow: 0.6, happy: 0.42, blush: 0.35 }) });
    const p = mixPose(mixPose(lively, party, smooth(a.cheer)), c.act(a.since * (0.7 + 0.3 * Math.max(0.4, energy))), smooth(a.w));
    a.blinkAt -= dt; if (a.blinkAt < 0) { a.blinkAt = 1.8 + ((i * 1.37 + time) % 3.4); a.blink = 1; } a.blink = Math.max(0, a.blink - dt * 6.5); const lid = a.blink > 0 ? sin(a.blink * PI) : 0;
    if (c.name === "Nia") { if (a.on) a.spin += dt * 6.4 * smooth(a.w); else { const goal = Math.ceil((a.spin - 0.02) / (PI * 2)) * PI * 2; a.spin = a.spin > goal - 0.004 ? goal : a.spin + Math.max(0.25, Math.min(6.4, (goal - a.spin) * 4.2)) * dt; if (a.spin >= goal) a.spin = 0; } }
    const grow = arrive(i); P.root.visible = grow > 0; P.root.position.set(c.x + p.x * U, c.rise - (1 - grow) * 2.2, c.z); P.root.rotation.y = a.spin;
    const B = atEase(P), head = vec(0, z.chin + z.head * 0.5, 0).add(P.root.position); const wantX = o.lookAtPointer && pointer.on ? clamp((pointer.x - head.x) * 1.15, -1, 1) : 0.3 * sin(t * 0.37), wantY = o.lookAtPointer && pointer.on ? clamp((pointer.y - head.y) * 1.2, -1, 1) : 0.1 * sin(t * 0.53); a.gx = ease(a.gx, wantX, 7, dt); a.gy = ease(a.gy, wantY, 7, dt);
    const calm = 1 - 0.6 * smooth(a.w), L = p.look; B.hips.set(p.hip * U * 1.2, (p.y - p.duck) * U * 1.25 - 0.006 * z.h, 0); B.bow = p.bow; B.turn = p.turn; B.lean = p.lean; B.headYaw = p.turn + p.yaw + a.gx * 0.34 * calm; B.headNod = p.bow * 0.35 + p.nod - a.gy * 0.18 * calm; B.headTilt = p.lean * 0.5 + p.tilt;
    for (const k of [0, 1] as const) {
      const q = k ? 1 : -1, h = p.hands[k], goal = vec(q * h.p[0] * U, h.p[1] * U, h.p[2] * U); if (!a.seen) { a.pos[k].copy(goal); } const n = Math.max(1, Math.ceil(dt / 0.008)), d = dt / n; for (let s = 0; s < n; s++) { a.vel[k].addScaledVector(goal.clone().sub(a.pos[k]).multiplyScalar(620).addScaledVector(a.vel[k], -40), d); a.pos[k].addScaledVector(a.vel[k], d); } if (dt === 0 || still.matches) a.pos[k].copy(goal);
      // Keep wrists clear of the chest: these bodies have real volume.
      const at = a.pos[k].clone(), body = z.sh + at.y < z.chin && Math.abs(q * z.shX + at.x) < z.shX * 1.1; if (body) at.z = Math.max(at.z, 0.098 * z.h + (c.spec.belly ?? 0) * z.h);
      const H: HandPose = { at, fingers: vec(h.f[0] * q, h.f[1], h.f[2]), palm: vec(h.n[0] * q, h.n[1], h.n[2]), curl: h.c, spread: h.s, pole: vec(h.e[0] * q, h.e[1], h.e[2]) }; B.hands[k] = H; B.feet[k].y += p.feet * U * 1.1 + Math.max(0, p.y) * 0.25 * U * (1 - Math.min(1, p.feet * 9)); B.toes[k] = Math.min(0.5, Math.max(0, p.y) * 1.1);
    }
    a.seen = true; const shut = Math.max(L.blink, lid); B.face = faceOf({ smile: clamp(0.35 + L.smile * 0.65, 0, 1) * (1 - L.round), open: clamp(L.open * 0.82, 0, 1), round: L.round, blinkL: Math.max(shut, L.wink, L.happy * 0.28), blinkR: Math.max(shut, L.happy * 0.28), brow: L.brow, blush: L.blush, gazeX: a.gx * 0.9, gazeY: a.gy * 0.8 });
    P.apply(B, dt);
    if (c.name === "Marco" && P.head.hat) { const k = smooth((a.w - 0.45) / 0.55) * smooth((a.since - 0.2) / 0.5); P.head.hat.position.set(-0.22 * k, 0.3 * k, 0.16 * k); P.head.hat.rotation.set(0.35 * k, 0, 0.4 * k); }
    if (c.name === "Mei") hearts.forEach((m, k) => { const u = (a.since * 0.55 + k / 4) % 1, on = a.w > 0.02 && a.since * 0.55 + k / 4 >= 0.3 + k * 0.25; m.visible = on; if (!on) return; m.scale.setScalar(sin(u * PI) ** 0.6 * 0.085 * smooth(a.w)); m.position.set(head.x + 0.17 * sin(k * 2.4 + u * 3), head.y + 0.28 + u * 0.55, head.z + 0.12); m.rotation.set(0, 0.5 * sin(time * 3 + k), 0.25 * sin(time * 2 + k * 2)); });
  };
  const poseDog = (dt: number) => {
    if (!dog) return; const a = actors[DOG], t = time + 4, w = smooth(a.w), c = smooth(a.cheer), grow = arrive(DOG); dog.root.visible = o.dog && grow > 0; if (!dog.root.visible) return;
    if (a.on) a.spin += dt * 7 * w; else { const goal = Math.ceil((a.spin - 0.02) / (PI * 2)) * PI * 2; a.spin = a.spin > goal - 0.01 ? 0 : a.spin + Math.max(0.4, (goal - a.spin) * 4) * dt; }
    const hop = Math.abs(sin(t * 6.5)) * (0.05 * c + 0.1 * w), bark = w * Math.pow(Math.max(0, sin(a.since * 11)), 2); dog.root.position.set(DOG_AT.x, hop - (1 - grow) * 1.2, DOG_AT.z); dog.root.rotation.y = a.spin; dog.root.scale.set(1, 1 + 0.03 * sin(t * 6.5) * (c + w), 1);
    const wx = o.lookAtPointer && pointer.on ? clamp((pointer.x - DOG_AT.x) * 1.1, -1, 1) : 0.4 * sin(t * 0.6), wy = o.lookAtPointer && pointer.on ? clamp((pointer.y - 0.5) * 0.9, -0.5, 1) : 0.1; a.gx = ease(a.gx, wx, 6, dt); a.gy = ease(a.gy, wy, 6, dt); dog.head.rotation.set(-a.gy * 0.42 - 0.22 * bark, a.gx * 0.62, 0.16 * sin(t * 1.1) + 0.1 * c * sin(t * 6)); dog.jaw.position.y = -0.012 - 0.014 * bark - 0.005 * sin(t * 9); dog.ears.forEach((e, k) => { e.rotation.z = (k ? 1 : -1) * (0.2 + 2.2 * hop + 0.05 * sin(t * 2)); }); dog.tail.rotation.set(0, 0, sin(t * (9 + 9 * (c + w))) * 0.65);
    a.blinkAt -= dt; if (a.blinkAt < 0) { a.blinkAt = 2.6; a.blink = 1; } a.blink = Math.max(0, a.blink - dt * 7); dog.eyes.forEach((e) => e.scale.set(1, 1 - 0.9 * sin(a.blink * PI), 1));
  };

  /* ---------- camera ---------- */
  const view = () => {
    const aspect = W / Math.max(1, H), half = Math.tan((camera.fov * PI) / 360), across = 2.6 + 0.9 * ramp(0.6, 1.05, aspect) + 1 * ramp(0.88, 1.08, aspect), span = Math.max(2.72, across / Math.max(aspect, 0.3)) / ((o.zoom / 100) * (1 + 0.06 * push)), dist = span / 2 / half, mid = 0.05 + span * 0.5 + (aspect < 0.9 ? -0.2 : 0.1) * (span - 2.72); room = Math.max(0, 1.95 - (span * aspect) / 2);
    camera.position.set(camX + near.x * 0.34, mid + 0.18 + near.y * 0.1, dist); camera.lookAt(camX + near.x * 0.05, mid, 0); camera.updateMatrixWorld();
  };
  const ray = new THREE.Raycaster();
  /** The point under the pointer, on an upright plane at depth z. */
  const under = (nx: number, ny: number, z: number) => { ray.setFromCamera(new THREE.Vector2(nx, ny), camera); const d = ray.ray.direction, p = ray.ray.origin; return p.clone().addScaledVector(d, (z - p.z) / d.z); };
  const follow = (nx: number, ny: number) => { const q = under(nx, ny, 0.9); pointer.x = q.x; pointer.y = q.y; pointer.on = true; };
  const find = (nx: number, ny: number) => {
    let best = -1, depth = -9, close = 0.16, nearest = -1;
    const test = (i: number, x: number, z: number, wide: number, top: number, low: number) => { const q = under(nx, ny, z), grown = i === active ? 0.04 : 0; if (z > depth && Math.abs(q.x - x) < wide + grown && q.y < top + grown && q.y > low - 0.1) { best = i; depth = z; } const gap = Math.max(Math.abs(q.x - x) - wide, q.y - top, 0); if (gap < close) { close = gap; nearest = i; } };
    CAST.forEach((c, i) => folk[i] && test(i, c.x, c.z, 0.13 * c.spec.height + 0.02, c.spec.height * 1.04 + c.rise, c.rise)); if (o.dog && dog) test(DOG, DOG_AT.x, DOG_AT.z, 0.17, 0.64, 0); return best < 0 ? nearest : best;
  };

  const step = (dt: number) => {
    const calm = still.matches, ready = dog !== null, born = actors[DOG].born, age = born < 0 ? 0 : time - born, cycle = 11.5, at0 = 0.9, u = age < at0 ? -1 : (age - at0) % cycle, cheering = ready && (o.cheer === "always" ? age > at0 : o.cheer === "now and then" ? u >= 0 && u < 5.4 : false);
    push = calm || !o.pushIn ? 0 : ease(push, cheering ? 1 : 0, 0.7, dt); near.x = ease(near.x, pointer.on ? clamp((pointer.x - camX) / 2, -1, 1) : 0, 2.5, dt); near.y = ease(near.y, pointer.on ? clamp((pointer.y - 1.1) / 1.5, -1, 1) : 0, 2.5, dt); camX = ease(camX, camTo, 5, dt); view(); camTo = clamp(camTo, -room, room);
    actors.forEach((a, i) => { const lag = ((i * 7) % 14) / 14, want = cheering && (o.cheer === "always" ? age - at0 : u) > lag * 0.75 ? 1 : 0; a.cheer = calm ? (o.cheer === "always" ? 1 : 0) : clamp(a.cheer + (want ? dt / 0.72 : -dt / 0.9), 0, 1); a.on = i === active; a.hold = a.on ? Math.max(a.hold, 0.35) : a.hold - dt; const go = a.on || a.hold > 0; a.since += dt; if (calm) { a.w = go ? 1 : 0; a.since = 0.9; } else a.w = clamp(a.w + (go ? dt / 0.42 : -dt / 0.5), 0, 1); });
    CAST.forEach((_, i) => pose(i, dt)); poseDog(dt);
  };
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame); if (last < 0) last = now; const gap = now - last, dt = Math.min(0.05, gap / 1000); last = now; if (!onScreen || !W) return;
    if (still.matches) { time += dt; if (dirty) { dirty = false; step(0.01); render(dt); } return; }
    time += dt; if (dog && gap > 4 && gap < 160) { slow += (gap - slow) * 0.05; if (++frames > 60 && slow > 21 && ratioK > 0.5) { ratioK = Math.max(0.5, ratioK - 0.17); frames = 0; slow = 16; layout(true); } }
    if (dog && o.livelyIdle && !pointer.on && active < 0) { idle += dt; if (idle > 3.1) { idle = 0; pick = (pick + 5) % (CAST.length + (o.dog ? 1 : 0)); const a = actors[pick]; if (Math.abs((pick === DOG ? DOG_AT.x : CAST[pick].x) - camX) < 2) { a.since = 0; a.hold = 2.2; } } }
    step(dt); if (mouse) { follow(mouse[0], mouse[1]); react(find(mouse[0], mouse[1])); } render(dt);
  };

  /* ---------- pointer and keys ---------- */
  let drag: { id: number; x: number; cam: number; moved: boolean } | null = null;
  const spot = (e: PointerEvent) => { const r = stage.getBoundingClientRect(); return [((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, 1 - ((e.clientY - r.top) / Math.max(1, r.height)) * 2]; };
  const onMove = (e: PointerEvent) => { const [nx, ny] = spot(e); if (drag && drag.id === e.pointerId && room > 0) { const dx = nx - drag.x; if (Math.abs(dx) > 0.04) drag.moved = true; if (drag.moved) camTo = clamp(drag.cam - dx * Math.tan((camera.fov * PI) / 360) * camera.aspect * camera.position.z, -room, room); } if (e.pointerType !== "mouse" && !drag) return; follow(nx, ny); if (e.pointerType === "mouse") { mouse = [nx, ny]; if (room > 0 && !drag) camTo = clamp(nx * 1.25, -1, 1) * room; react(find(nx, ny)); stage.style.cursor = active >= 0 ? "pointer" : ""; } idle = 0; dirty = true; };
  const onDown = (e: PointerEvent) => { const [nx] = spot(e); drag = { id: e.pointerId, x: nx, cam: camTo, moved: false }; };
  const onUp = (e: PointerEvent) => { if (e.pointerType !== "mouse" && drag && !drag.moved && e.type === "pointerup") { const [nx, ny] = spot(e); follow(nx, ny); const i = find(nx, ny); active = -1; if (i >= 0) { react(i); actors[i].since = 0; actors[i].hold = 2.6; active = -1; } setTimeout(() => { pointer.on = false; }, 2200); dirty = true; } drag = null; };
  const onLeave = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; drag = null; mouse = null; pointer.on = false; active = -1; idle = 0; dirty = true; };
  const onKey = (e: KeyboardEvent) => { const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!by) return; e.preventDefault(); const r = [...CAST.map((c, i) => [c.x, i]), ...(o.dog ? [[DOG_AT.x, DOG]] : [])].sort((a, b) => a[0] - b[0]).map((v) => v[1]), n = r.indexOf(active); mouse = null; pointer.on = false; react(r[n < 0 ? (by > 0 ? 0 : r.length - 1) : (n + by + r.length) % r.length]); camTo = active === DOG ? DOG_AT.x : CAST[active].x; dirty = true; };
  const onBlur = () => { active = -1; dirty = true; };
  const layout = (force = false) => {
    const w = root.clientWidth, h = root.clientHeight; copy.style.color = o.textColor; heading.textContent = o.heading; note.textContent = o.note; heading.style.display = o.heading ? "" : "none"; note.style.display = o.note ? "" : "none"; heading.style.fontSize = `${clamp(Math.min(w * 0.056, h * 0.095), 24, 78)}px`; note.style.fontSize = `${clamp(w * 0.0155, 14, 21)}px`; if (!w || !h) return; dirty = true; if (!force && w === W && h === H) return;
    W = w; H = h; const d = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(3.7e6 / (w * h)))) * ratioK; renderer.setPixelRatio(d); renderer.setSize(w, h, false); composer.setPixelRatio(d); composer.setSize(w, h); film.setSize(Math.round(w * d), Math.round(h * d)); camera.aspect = w / h; camera.updateProjectionMatrix(); view();
  };
  if (getComputedStyle(root).position === "static") root.style.position = "relative";
  const ro = new ResizeObserver(() => layout()), io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; last = -1; }); dress(); layout(); ro.observe(root); io.observe(root);
  stage.addEventListener("pointermove", onMove); stage.addEventListener("pointerdown", onDown); stage.addEventListener("pointerup", onUp); stage.addEventListener("pointercancel", onUp); stage.addEventListener("pointerleave", onLeave); stage.addEventListener("keydown", onKey); stage.addEventListener("blur", onBlur);
  raf = requestAnimationFrame(frame); assemble();

  return {
    update(n: Required<CheeringCrowdProps>) { const was = o; o = n; if (n.background !== was.background) dress(); if (n.palette !== was.palette) tint(); layout(); dirty = true; },
    destroy() { gone = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); folk.forEach((p) => p?.dispose()); dog?.mats.forEach((m) => m.dispose()); scene.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const k of Array.isArray(m.material) ? m.material : [m.material]) k.dispose(); } }); env?.dispose(); pm.dispose(); ao.dispose(); film.dispose(); composer.dispose(); key.shadow.dispose(); renderer.dispose(); renderer.forceContextLoss(); stage.remove(); },
  };
}


export default function CheeringCrowd({
  heading = "The whole gang is here",
  note = "Say hello to each of them.",
  textColor = "#ffffff",
  background = "#2c8a5f",
  palette = "bright",
  cheer = "now and then",
  energy = 1,
  zoom = 100,
  pushIn = true,
  lookAtPointer = true,
  livelyIdle = true,
  dog = true,
}: CheeringCrowdProps) {
  const ref = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof mountCheeringCrowd> | null>(null);

  useEffect(() => {
    const options = { heading, note, textColor, background, palette, cheer, energy, zoom, pushIn, lookAtPointer, livelyIdle, dog };
    if (engine.current) engine.current.update(options);
    else if (ref.current) engine.current = mountCheeringCrowd(ref.current, options);
  }, [heading, note, textColor, background, palette, cheer, energy, zoom, pushIn, lookAtPointer, livelyIdle, dog]);

  useEffect(
    () => () => {
      engine.current?.destroy();
      engine.current = null;
    },
    [],
  );

  return <div ref={ref} style={{ position: "relative", width: "100%", height: "100%", minHeight: 260, overflow: "hidden" }} />;
}
