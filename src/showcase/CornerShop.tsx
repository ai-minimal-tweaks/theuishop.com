"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

export type CornerShopProps = {
  heading?: string;
  note?: string;
  shopName?: string;
  shopNameHindi?: string;
  packets?: string;
  jars?: string;
  time?: "morning" | "golden" | "evening";
  wall?: string;
  shutters?: string;
  wet?: number;
  parallax?: number;
  kids?: boolean;
  entrance?: boolean;
};

type V3 = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/* ========================================================================== *
 *  Goods: every packet and jar is read from a line of text and drawn here.
 * ========================================================================== */

type Goods = { name: string; kind: string; price: string; note: string; color: string; art: string; jar: boolean };
const parseGoods = (text: string, jar: boolean): Goods[] =>
  text.split("\n").map((l) => l.split("|").map((c) => c.trim())).filter((c) => c[0]).slice(0, 9)
    .map(([name, kind = "", price = "", note = "", color = "", art = ""]) => ({ name, kind, price, note, color: /^#[0-9a-f]{6}$/i.test(color) ? color : "#d8452e", art, jar }));

const shade = (hex: string, k: number) => { const c = new THREE.Color(hex); return `#${(k > 0 ? c.lerp(new THREE.Color("#ffffff"), k) : c.lerp(new THREE.Color("#000000"), -k)).getHexString()}`; };

/** Flat, poster-like pictures for the front of a packet, around (0, 0) and about 200 across. */
function picture(c: CanvasRenderingContext2D, art: string) {
  const fill = (color: string, draw: () => void, line = "") => { c.beginPath(); draw(); c.fillStyle = color; c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = 5; c.stroke(); } };
  const shine = (x: number, y: number, rx: number, ry: number, a = -0.5) => fill("rgba(255,255,255,.6)", () => c.ellipse(x, y, rx, ry, a, 0, TAU));
  c.lineJoin = c.lineCap = "round";
  if (art === "chilli") {
    for (const [r, s] of [[-0.35, 1], [0.35, 0.85]] as const) { c.save(); c.rotate(r); c.scale(s, s); fill("#e0201b", () => { c.moveTo(-22, -52); c.bezierCurveTo(-46, 20, -12, 84, 52, 92); c.bezierCurveTo(16, 62, 20, 4, 24, -52); c.closePath(); }, "#8f0f0c"); fill("#3f9b35", () => { c.moveTo(-28, -48); c.quadraticCurveTo(0, -78, 30, -48); c.quadraticCurveTo(0, -38, -28, -48); }, "#1f5e1b"); c.strokeStyle = "#3f9b35"; c.lineWidth = 11; c.beginPath(); c.moveTo(0, -62); c.quadraticCurveTo(4, -88, 22, -96); c.stroke(); shine(-12, -6, 6, 27, 0.15); c.restore(); }
  } else if (art === "lemon") {
    fill("#ffd91f", () => c.ellipse(-26, 6, 72, 60, -0.4, 0, TAU), "#c48a00"); shine(-54, -20, 20, 10);
    fill("#fff6c9", () => c.arc(52, 32, 50, 0, TAU), "#dba400"); for (let i = 0; i < 8; i++) { c.save(); c.translate(52, 32); c.rotate((i / 8) * TAU); fill("#ffe04a", () => { c.moveTo(5, 0); c.lineTo(38, -12); c.quadraticCurveTo(45, 0, 38, 12); c.closePath(); }); c.restore(); }
    fill("#4fae3c", () => { c.moveTo(-82, -38); c.quadraticCurveTo(-66, -88, -14, -76); c.quadraticCurveTo(-36, -36, -82, -38); }, "#256b1b");
  } else if (art === "rings") {
    for (const [x, y, r, k] of [[-46, -28, 42, 0.5], [40, -36, 38, -0.4], [-8, 36, 48, 0.1], [70, 42, 32, 0.8], [-76, 48, 30, 1]]) { c.save(); c.translate(x, y); c.rotate(k); c.scale(1, 0.84); c.lineWidth = r * 0.66; c.strokeStyle = "#a8480a"; c.beginPath(); c.arc(0, 4, r * 0.7, 0, TAU); c.stroke(); c.lineWidth = r * 0.52; c.strokeStyle = "#ff9a26"; c.beginPath(); c.arc(0, 0, r * 0.7, 0, TAU); c.stroke(); c.lineWidth = r * 0.14; c.strokeStyle = "#ffdb95"; c.beginPath(); c.arc(0, -2, r * 0.76, 3.5, 5.1); c.stroke(); c.restore(); }
  } else if (art === "mango") {
    fill("#8fcb3a", () => { c.moveTo(-6, -70); c.bezierCurveTo(82, -76, 98, 32, 38, 74); c.bezierCurveTo(-4, 102, -82, 66, -78, 2); c.bezierCurveTo(-76, -38, -46, -66, -6, -70); }, "#3c7a14"); fill("rgba(255,214,60,.75)", () => c.ellipse(32, 20, 36, 46, 0.5, 0, TAU)); shine(-38, -20, 11, 27, 0.5);
    c.strokeStyle = "#6b4318"; c.lineWidth = 9; c.beginPath(); c.moveTo(-6, -70); c.lineTo(-2, -94); c.stroke(); fill("#3f9b35", () => { c.moveTo(0, -84); c.quadraticCurveTo(46, -122, 86, -82); c.quadraticCurveTo(42, -64, 0, -84); }, "#1f5e1b");
  } else if (art === "tamarind") {
    c.lineWidth = 50; c.strokeStyle = "#4a1d0c"; const pod = () => { c.beginPath(); c.moveTo(-76, -36); c.quadraticCurveTo(-26, 74, 82, 30); c.stroke(); }; pod(); c.lineWidth = 38; c.strokeStyle = "#9a4f25"; pod(); for (const [x, y] of [[-58, -4], [-24, 26], [22, 38], [64, 32]]) { fill("#b9683a", () => c.arc(x, y, 20, 0, TAU)); shine(x - 5, y - 7, 7, 4); }
    fill("#5b2410", () => c.ellipse(34, -44, 30, 22, 0.3, 0, TAU), "#2d0f05"); shine(25, -52, 9, 4);
  } else if (art === "soda") {
    for (const [x, y, r] of [[-38, 18, 50], [44, -20, 42], [24, 58, 26], [-52, -54, 22], [78, 46, 15], [4, -78, 14]]) { fill("rgba(255,255,255,.28)", () => c.arc(x, y, r, 0, TAU), "#ffffff"); shine(x - r * 0.34, y - r * 0.38, r * 0.26, r * 0.13); }
  } else if (art === "toffee") {
    for (const [x, y, r] of [[-30, -28, -0.3], [32, 38, 0.2]]) { c.save(); c.translate(x, y); c.rotate(r); for (const s of [-1, 1]) fill("#fff1cf", () => { c.moveTo(s * 42, 0); c.lineTo(s * 82, -30); c.lineTo(s * 74, 0); c.lineTo(s * 82, 30); c.closePath(); }, "#a8671c"); fill("#c67a2b", () => c.roundRect(-46, -28, 92, 56, 20), "#7b4311"); fill("#fff1cf", () => c.rect(-12, -28, 24, 56)); shine(-28, -14, 11, 5, 0); c.restore(); }
  } else {
    for (const [x, y, r] of [[-38, -24, 0.5], [40, 8, -0.4], [-18, 52, 0.1]]) { c.save(); c.translate(x, y); c.rotate(r); fill("#d99a4e", () => { c.arc(-26, 0, 30, 0.6, 5.7); c.arc(26, 0, 32, 3.7, 2.6); c.closePath(); }, "#7d4a17"); c.strokeStyle = "rgba(125,74,23,.55)"; c.lineWidth = 3; for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(-46, i * 9); c.quadraticCurveTo(0, i * 6, 50, i * 9); c.stroke(); } c.restore(); }
  }
}

function drawPacket(c: CanvasRenderingContext2D, g: Goods, w: number, h: number) {
  const k = w / 512; c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.scale(k, k); const H = h / k;
  const base = c.createLinearGradient(0, 0, 0, H); base.addColorStop(0, shade(g.color, 0.12)); base.addColorStop(1, shade(g.color, -0.28)); c.fillStyle = base; c.fillRect(0, 0, 512, H);
  c.save(); c.translate(256, H * 0.58); for (let i = 0; i < 24; i++) { c.rotate(TAU / 24); c.fillStyle = i % 2 ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.05)"; c.beginPath(); c.moveTo(0, 0); c.lineTo(-62, -560); c.lineTo(62, -560); c.fill(); } c.restore();
  c.fillStyle = "#fff7df"; c.beginPath(); c.arc(256, H * 0.6, 152, 0, TAU); c.fill(); c.strokeStyle = shade(g.color, -0.45); c.lineWidth = 7; c.stroke();
  c.save(); c.translate(256, H * 0.6); c.scale(1.32, 1.32); picture(c, g.art); c.restore();
  // Name: two lines at most, tilted, with a heavy outline like a shop poster.
  const words = g.name.split(" "); const rows = words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [g.name];
  c.save(); c.translate(256, H * 0.205); c.rotate(-0.07); c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
  rows.forEach((r, i) => { let s = 104; const font = () => (c.font = `900 ${s}px "Arial Black","Helvetica Neue",ui-sans-serif,system-ui,sans-serif`); font(); const m = c.measureText(r).width; if (m > 430) { s *= 430 / m; font(); } const y = (i - (rows.length - 1) / 2) * 92; c.strokeStyle = shade(g.color, -0.62); c.lineWidth = 26; c.strokeText(r, 0, y + 6); c.fillStyle = i ? "#ffe14d" : "#ffffff"; c.fillText(r, 0, y); });
  c.restore();
  c.fillStyle = shade(g.color, -0.55); c.fillRect(0, H - 118, 512, 62); c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `700 32px ui-sans-serif,system-ui,sans-serif`; c.fillText(g.kind, 256, H - 86, 470);
  c.fillStyle = "#ffe14d"; c.beginPath(); c.arc(428, H * 0.43, 52, 0, TAU); c.fill(); c.strokeStyle = "#b3261a"; c.lineWidth = 6; c.stroke(); c.fillStyle = "#b3261a"; c.font = `900 42px ui-sans-serif,system-ui,sans-serif`; c.fillText(g.price, 428, H * 0.432, 90);
  for (const y of [0, H - 40]) { c.fillStyle = "rgba(255,255,255,.38)"; c.fillRect(0, y, 512, 40); c.fillStyle = "rgba(0,0,0,.16)"; for (let i = 0; i < 64; i++) c.fillRect(i * 8, y, 3, 40); }
  c.restore();
}

function drawJar(c: CanvasRenderingContext2D, g: Goods, w: number, h: number) {
  c.save(); c.scale(w / 300, h / 400); const r = dice(11);
  c.save(); c.beginPath(); c.roundRect(40, 74, 220, 306, 34); c.clip(); c.fillStyle = "rgba(220,238,240,.5)"; c.fillRect(0, 0, 300, 400);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 8; x++) { const px = 46 + x * 30 + (y % 2) * 15 + r() * 7, py = 366 - y * 27 + r() * 7, s = 17; const q = c.createRadialGradient(px - 5, py - 6, 1, px, py, s); q.addColorStop(0, shade(g.color, 0.55)); q.addColorStop(0.5, g.color); q.addColorStop(1, shade(g.color, -0.5)); c.fillStyle = q; c.beginPath(); c.arc(px, py, s, 0, TAU); c.fill(); }
  const gl = c.createLinearGradient(40, 0, 260, 0); gl.addColorStop(0, "rgba(255,255,255,.55)"); gl.addColorStop(0.14, "rgba(255,255,255,.06)"); gl.addColorStop(0.84, "rgba(255,255,255,0)"); gl.addColorStop(1, "rgba(255,255,255,.5)"); c.fillStyle = gl; c.fillRect(0, 0, 300, 400); c.restore();
  c.strokeStyle = "rgba(60,80,84,.5)"; c.lineWidth = 4; c.beginPath(); c.roundRect(40, 74, 220, 306, 34); c.stroke(); c.fillStyle = "rgba(255,255,255,.8)"; c.beginPath(); c.roundRect(62, 104, 12, 220, 6); c.fill();
  const lid = c.createLinearGradient(56, 0, 244, 0); lid.addColorStop(0, "#a3291c"); lid.addColorStop(0.4, "#f0604c"); lid.addColorStop(1, "#8f2116"); c.fillStyle = lid; c.beginPath(); c.roundRect(54, 24, 192, 58, 12); c.fill(); c.restore();
}

/* ========================================================================== *
 *  Materials that look used: plaster that peels, paint that chips, wet stone.
 * ========================================================================== */

const NOISE = `
float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s / .9375; }
`;
const WEAR: Record<string, string> = {
  plaster: `
    float n = fbm(p * 1.7), f = fbm(p * 11.), run = fbm(vec3(p.x * 7., p.y * .55, p.z * 7.));
    c *= .78 + .44 * n; c *= .93 + .14 * f;
    c *= 1. - .34 * smoothstep(.5, .78, run) * smoothstep(.2, 2.6, p.y);
    float m = smoothstep(.575, .612, fbm(p * 1.35 + 9.) + .16 * (f - .5) + .1 * smoothstep(.75, .0, p.y));
    c = mix(c, under * (.62 + .6 * f), m * .92);
    c *= mix(.5, 1., smoothstep(.0, .6, p.y + .5 * (n - .5)));
    rg = mix(.82, .95, m); h = f * .006 - m * .0045 + vn(p * 70.) * .001;`,
  wood: `
    float g = vn(p.yxz * vec3(4., 90., 90.)) * .6 + vn(p.yxz * vec3(1.6, 34., 34.)) * .4, f = fbm(p * 26.);
    float m = smoothstep(.55, .61, fbm(p * vec3(7., 2.6, 7.) + 3.) + .3 * (g - .5) + .12 * (f - .5));
    vec3 paint = c * (.72 + .36 * g) * (.84 + .32 * fbm(p * 3.));
    c = mix(paint, under * (.45 + .85 * g), m); rg = mix(.5, .86, m); h = -m * .0016 + g * .0016;`,
  bare: `
    float g = vn(p.yxz * vec3(4., 46., 46.)) * .45 + vn(p.yxz * vec3(1.6, 17., 17.)) * .55;
    c = mix(c, under, .75 * smoothstep(.3, .8, g)) * (.72 + .5 * fbm(p * 5.)); rg = .78; h = g * .0014;`,
  tin: `
    float r = smoothstep(.52, .68, fbm(p * vec3(5., 2., 5.)) + .1 * vn(p * 60.));
    c = mix(c * (.85 + .3 * vn(p * 9.)), under * (.6 + .6 * vn(p * 40.)), r); rg = mix(.42, .9, r); h = r * .001;`,
};
type Aged = { rough?: number; metal?: number; under?: string; side?: THREE.Side };
function aged(kind: string, color: string, { rough = 0.8, metal = 0, under = "#8a5a3c", side = THREE.FrontSide }: Aged = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side });
  const tint = { value: new THREE.Color(under) };
  m.userData.under = tint;
  m.onBeforeCompile = (s) => {
    s.uniforms.under = tint;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vRest; uniform vec3 under; ${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\nfloat rg = roughness, h = 0.; { vec3 p = vRest, c = diffuseColor.rgb; ${WEAR[kind]} diffuseColor.rgb = c; }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = rg;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); float a = abs(det); normal = normalize(a * normal - g * smoothstep(.0, .25, a / (dot(sx, sx) + dot(sy, sy) + 1e-12)) ); }`);
  };
  m.customProgramCacheKey = () => `aged-${kind}`;
  return m;
}

/* ========================================================================== *
 *  Sculpting: soft shapes are described as distances and meshed on the spot.
 * ========================================================================== */

type Field = (x: number, y: number, z: number) => number;
const blend = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const egg = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): Field => (x, y, z) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = Math.hypot(a, b, c), m = Math.hypot(a / rx, b / ry, c / rz); return m < 1e-6 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / m; };
const limb = (a: number[], b: number[], ra: number, rb: number): Field => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] * d[0] + d[1] * d[1] + d[2] * d[2]; return (x, y, z) => { const t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l); return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - mix(ra, rb, t); }; };
const join = (k: number, ...f: Field[]): Field => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = blend(d, f[i](x, y, z), k); return d; };

/** Surface nets: one smooth quad mesh around the zero level of a distance field. */
function sculpt(f: Field, lo: number[], hi: number[], step: number) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / step) + 1), [nx, ny, nz] = n;
  const val = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[at(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => val[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]);
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix(a >> 2, b >> 2, t); m++; }
    if (!m) continue;
    const p = [lo[0] + (i + x / m) * step, lo[1] + (j + y / m) * step, lo[2] + (k + z / m) * step], e = step * 0.6;
    const g = v3(f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)).normalize();
    id[at(i, j, k)] = pos.length / 3; pos.push(...p); nor.push(g.x, g.y, g.z);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = val[at(i, j, k)] < 0;
    if (s !== val[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j - 1, k)], id[at(i, j, k)], !s);
    if (s !== val[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], s);
    if (s !== val[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i - 1, j, k)], id[at(i, j, k)], !s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}

/* ========================================================================== *
 *  The children. Clothes are sculpted once, then skinned to a small skeleton.
 * ========================================================================== */

const UP = v3(0, 1, 0);
/** Two-bone reach: where the elbow or knee goes so the far end lands on the target. */
function bend(a: V3, target: V3, l1: number, l2: number, pole: V3) {
  const d = target.clone().sub(a), max = (l1 + l2) * 0.999, len = clamp(d.length(), Math.abs(l1 - l2) + 0.004, max); d.normalize();
  const end = a.clone().addScaledVector(d, len), cos = (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len);
  const side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return { mid: a.clone().addScaledVector(d, l1 * cos).addScaledVector(side, l1 * Math.sqrt(Math.max(0, 1 - cos * cos))), end };
}
/** A frame whose -y runs along `dir` and whose z leans towards `front`. */
const frameM = new THREE.Matrix4();
const facing = (q: THREE.Quaternion, dir: V3, front: V3) => { const y = dir.clone().negate().normalize(), x = front.clone().cross(y).negate().cross(y).cross(y); x.copy(y).cross(front).normalize(); const z = x.clone().cross(y).normalize(); frameM.makeBasis(x, y, z); return q.setFromRotationMatrix(frameM); };

type KidLook = { girl: boolean; skin: string; hair: string; top: string; legs: string; shoes: string };
type KidPose = { hips: V3; lean: number; roll: number; twist: number; hand: [V3, V3]; foot: [V3, V3]; toe: [number, number]; look: V3; palm: [V3, V3] };
const J = { hip: 0.5, chest: 0.74, neck: 0.835, shoulder: 0.112, shY: 0.785, arm: 0.15, fore: 0.145, thigh: 0.225, shin: 0.215, hipX: 0.056 };
const SPREAD = 0.6;

class Kid {
  root = new THREE.Group();
  bones: Record<string, THREE.Bone> = {};
  head = new THREE.Group();
  locks = new THREE.Group();
  skirt: THREE.Mesh | null = null;
  private swing = { x: 0, z: 0, vx: 0, vz: 0, last: v3() };
  private eyes: THREE.Object3D[] = [];
  pose: KidPose = Kid.rest();
  static rest(): KidPose { return { hips: v3(0, J.hip, 0), lean: 0, roll: 0, twist: 0, hand: [v3(-0.19, 0.5, 0.02), v3(0.19, 0.5, 0.02)], foot: [v3(-0.06, 0.06, 0), v3(0.06, 0.06, 0)], toe: [0, 0], look: v3(0, 0.95, 2), palm: [v3(0, 0, 1), v3(0, 0, 1)] }; }

  constructor(look: KidLook) {
    const names = ["hips", "chest", "armL", "foreL", "armR", "foreR", "thighL", "shinL", "thighR", "shinR"];
    for (const n of names) { const b = new THREE.Bone(); this.bones[n] = b; this.root.add(b); }
    const s = Math.sin(SPREAD), c = Math.cos(SPREAD);
    const elbow = [J.shoulder + s * J.arm, J.shY - c * J.arm, 0], wrist = [elbow[0] + s * J.fore, elbow[1] - c * J.fore, 0];
    const flip = (p: number[]) => [-p[0], p[1], p[2]];
    // Rest pose: arms held a little away from the body, which is how the clothes are sculpted.
    const seg: Record<string, [number[], number[]]> = {
      hips: [[0, J.hip, 0], [0, J.hip + 0.1, 0]], chest: [[0, 0.64, 0], [0, J.neck, 0]],
      armR: [[J.shoulder, J.shY, 0], elbow], foreR: [elbow, wrist], armL: [flip([J.shoulder, J.shY, 0]), flip(elbow)], foreL: [flip(elbow), flip(wrist)],
      thighR: [[J.hipX, J.hip - 0.005, 0], [J.hipX, J.hip - J.thigh, 0]], shinR: [[J.hipX, J.hip - J.thigh, 0], [J.hipX, 0.06, 0]], thighL: [[-J.hipX, J.hip - 0.005, 0], [-J.hipX, J.hip - J.thigh, 0]], shinL: [[-J.hipX, J.hip - J.thigh, 0], [-J.hipX, 0.06, 0]],
    };
    for (const n of names) { const [a, b] = seg[n], bone = this.bones[n]; bone.position.set(a[0], a[1], a[2]); if (n !== "hips" && n !== "chest") facing(bone.quaternion, v3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), v3(0, 0, 1)); }
    this.root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(names.map((n) => this.bones[n]));
    const wear = (geo: THREE.BufferGeometry, mat: THREE.Material, on: string[]) => {
      const p = geo.attributes.position, si: number[] = [], sw: number[] = [];
      for (let i = 0; i < p.count; i++) {
        const w = on.map((n) => { const [a, b] = seg[n]; return [names.indexOf(n), 1 / Math.pow(Math.max(0.004, limb(a, b, 0, 0)(p.getX(i), p.getY(i), p.getZ(i))), 5)]; }).sort((a, b) => b[1] - a[1]).slice(0, 4);
        while (w.length < 4) w.push([0, 0]); const t = w.reduce((q, v) => q + v[1], 0); si.push(...w.map((v) => v[0])); sw.push(...w.map((v) => v[1] / t));
      }
      geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
      const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.root.add(m); m.bind(skeleton); return m;
    };
    /** Wool: rows of stitches pressed into the surface. */
    const knit = (color: string) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.92, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color(color).lerp(new THREE.Color("#fff"), 0.35) });
      m.onBeforeCompile = (q) => { q.vertexShader = q.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;"); q.fragmentShader = q.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest;").replace("#include <color_fragment>", `#include <color_fragment>
        { float a = atan(vRest.x, vRest.z) * 15., y = vRest.y * 300.; vec2 f = vec2(fract(a), fract(y + abs(fract(a) - .5) * 1.4)); float st = smoothstep(.06, .4, f.x) * smoothstep(.94, .6, f.x) * smoothstep(.0, .35, f.y) * smoothstep(1., .65, f.y); diffuseColor.rgb *= .8 + .27 * st; }`); }; m.customProgramCacheKey = () => "knit"; return m; };
    const skin = new THREE.MeshPhysicalMaterial({ color: look.skin, roughness: 0.55, sheen: 0.5, sheenColor: new THREE.Color("#ff9a70"), sheenRoughness: 0.6 });
    const cloth = new THREE.MeshStandardMaterial({ color: look.legs, roughness: 0.95 });

    const sleeve = (k: number): Field => { const f = (p: number[]) => [p[0] * k, p[1], p[2]]; const E2 = f(elbow), W = f(wrist); return join(0.02, limb(f([J.shoulder - 0.03, J.shY - 0.002, 0]), E2, 0.048, 0.041), limb(E2, [W[0] - k * s * 0.01, W[1] + c * 0.01, 0], 0.041, 0.037), limb([W[0] - k * s * 0.03, W[1] + c * 0.03, 0], [W[0] - k * s * 0.006, W[1] + c * 0.006, 0], 0.037, 0.033)); };
    const torso: Field = (x, y, z) => { const zz = z * 1.2; return join(0.035, limb([0, 0.5, 0], [0, 0.72, 0], 0.104, 0.1), egg(0, 0.755, 0, 0.125, 0.07, 0.1), limb([0, 0.462, 0], [0, 0.478, 0], 0.1, 0.104))(x, y, zz) / 1.1; };
    const wool: Field = (x, y, z) => blend(blend(torso(x, y, z), sleeve(1)(x, y, z), 0.03), sleeve(-1)(x, y, z), 0.03) + 0.0022 * Math.sin(y * 46 + Math.sin(x * 14) * 1.4) * smooth(0.76, 0.52, y);
    const hem: Field = (x, y, z) => Math.max(wool(x, y, z), 0.447 - y);
    wear(sculpt(hem, [-0.34, 0.33, -0.16], [0.34, 0.86, 0.16], 0.0105), knit(look.top), ["hips", "chest", "armL", "foreL", "armR", "foreR"]);
    const leg = (k: number, a: number, b: number, d: number): Field => join(0.02, limb([k * J.hipX, J.hip - 0.02, 0], [k * J.hipX, J.hip - J.thigh, 0.004], a, b), limb([k * J.hipX, J.hip - J.thigh, 0.004], [k * J.hipX, 0.078, 0], b, d));
    const slim = look.girl ? 0.78 : 1;
    const pants: Field = (x, y, z) => join(0.03, egg(0, 0.5, 0, 0.112, 0.075, 0.09), leg(1, 0.064 * slim, 0.05 * slim, 0.045 * slim), leg(-1, 0.064 * slim, 0.05 * slim, 0.045 * slim))(x, y, z) + (look.girl ? 0 : 0.0035 * Math.sin(y * 74 + x * 32) * smooth(0.36, 0.2, y) + 0.002 * Math.sin(y * 40 + z * 50));
    wear(sculpt(pants, [-0.16, 0.02, -0.13], [0.16, 0.6, 0.13], 0.0105), cloth, ["hips", "thighL", "shinL", "thighR", "shinR"]);

    // Hands, hanging along -y from the wrist.
    const fingers = [-0.019, -0.0065, 0.006, 0.0175].map((x, i) => limb([x, -0.042, 0.002], [x * 1.12, -0.074 + (i === 0 || i === 3 ? 0.007 : 0), 0.014], 0.0078, 0.0064));
    const hand = (k: number): Field => join(0.008, egg(0, -0.028, 0, 0.0245, 0.03, 0.0135), limb([0, 0.014, 0], [0, -0.014, 0], 0.0195, 0.02), limb([k * -0.018, -0.018, 0.004], [k * -0.035, -0.046, 0.016], 0.0095, 0.0075), ...fingers);
    const shoeM = new THREE.MeshPhysicalMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.42, clearcoat: 0.3 });
    const upper = new THREE.Color(look.shoes), sole = new THREE.Color("#e9e2d4");
    for (const [n, k] of [["L", -1], ["R", 1]] as const) {
      const h = new THREE.Mesh(sculpt(hand(k), [-0.056, -0.096, -0.034], [0.056, 0.042, 0.042], 0.0036), skin); h.name = `hand${n}`; h.castShadow = h.receiveShadow = true; this.root.add(h);
      const g = sculpt((x, y, z) => Math.max(join(0.025, limb([0, 0.002, -0.022], [0, -0.014, 0.07], 0.043, 0.036), limb([0, 0.03, -0.012], [0, -0.01, -0.012], 0.038, 0.042))(x, y, z), -0.056 - y), [-0.062, -0.066, -0.084], [0.062, 0.08, 0.122], 0.0062);
      const col: number[] = []; for (let i = 0; i < g.attributes.position.count; i++) { const q = g.attributes.position.getY(i) < -0.04 ? sole : upper; col.push(q.r, q.g, q.b); } g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      const f = new THREE.Mesh(g, shoeM); f.name = `foot${n}`; f.castShadow = f.receiveShadow = true; this.root.add(f);
    }

    // Head, drawn around the base of the skull.
    const ear = (k: number) => egg(k * 0.1, 0.098, -0.008, 0.016, 0.027, 0.02);
    const skull = join(0.03, egg(0, 0.112, 0, 0.1, 0.108, 0.103), egg(0, 0.064, 0.026, 0.07, 0.056, 0.068), egg(0.05, 0.072, 0.056, 0.036, 0.034, 0.03), egg(-0.05, 0.072, 0.056, 0.036, 0.034, 0.03));
    const faceF: Field = (x, y, z) => { let d = blend(skull(x, y, z), egg(0, 0.086, 0.106, 0.0135, 0.012, 0.014)(x, y, z), 0.014); d = blend(d, Math.min(ear(1)(x, y, z), ear(-1)(x, y, z)), 0.01); d = blend(d, limb([0, 0.03, -0.01], [0, -0.06, -0.012], 0.041, 0.043)(x, y, z), 0.02); for (const k of [-1, 1]) { const e = egg(k * 0.037, 0.108, 0.104, 0.021, 0.017, 0.018)(x, y, z); d = -blend(-d, e, 0.01); } return d; };
    const face = new THREE.Mesh(sculpt(faceF, [-0.13, -0.11, -0.13], [0.13, 0.24, 0.14], 0.0066), skin); face.castShadow = face.receiveShadow = true; this.head.add(face);
    for (const k of [-1, 1]) {
      const eye = new THREE.Group(); eye.position.set(k * 0.037, 0.107, 0.083);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0195, 24, 18), new THREE.MeshPhysicalMaterial({ color: "#fbf7f0", roughness: 0.15, clearcoat: 1 }));
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0197, 24, 18, 0, TAU, 0, 0.62), new THREE.MeshPhysicalMaterial({ color: "#2b150b", roughness: 0.08, clearcoat: 1 })); iris.rotation.x = Math.PI / 2;
      eye.add(ball, iris); this.head.add(eye); this.eyes.push(eye);
      const brow = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0036, 8, 14, 1.15), new THREE.MeshStandardMaterial({ color: look.hair, roughness: 0.9 })); brow.position.set(k * 0.037, 0.113, 0.094); brow.rotation.z = Math.PI / 2 - 0.575 - k * 0.1; this.head.add(brow);
    }
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0034, 8, 18, 1.9), new THREE.MeshStandardMaterial({ color: "#8c3a30", roughness: 0.5 })); mouth.position.set(0, 0.074, 0.0885); mouth.rotation.set(-0.15, 0, -Math.PI / 2 - 0.95); this.head.add(mouth);

    const strands = (x: number, y: number, z: number, a: number) => a * Math.sin(Math.atan2(x + 0.01, 0.16 - z) * 62 + Math.sin(y * 26) * 1.3) * smooth(0.235, 0.16, y) + a * 0.6 * Math.sin(x * 55 + Math.sin(z * 30 + y * 20) * 1.8);
    const capF: Field = egg(0, 0.128, -0.01, 0.117, 0.116, 0.119);
    const hairF: Field = look.girl
      ? (x, y, z) => { const fall = Math.max(limb([0, 0.1, -0.022], [0, -0.055, -0.04], 0.117, 0.098)(x, y, z * 1.06), -0.066 - y + 0.012 * Math.sin(x * 70)); const d = blend(capF(x, y, z), fall, 0.03); const open = egg(0, 0.064, 0.13, 0.088, 0.083, 0.098)(x, y, z); return -blend(-d, open, 0.012) + strands(x, y, z, 0.0021); }
      : (x, y, z) => { const d = blend(capF(x, y, z), egg(0.02, 0.2, 0.046, 0.066, 0.034, 0.05)(x, y, z), 0.03); const open = blend(egg(0, 0.058, 0.128, 0.098, 0.092, 0.1)(x, y, z), egg(0, -0.006, 0, 0.15, 0.07, 0.15)(x, y, z), 0.02); return -blend(-d, open, 0.01) + strands(x, y, z, 0.0026); };
    const hair = new THREE.Mesh(sculpt(hairF, [-0.145, -0.1, -0.16], [0.145, 0.27, 0.14], 0.0062), new THREE.MeshPhysicalMaterial({ color: look.hair, roughness: 0.42, sheen: 1, sheenRoughness: 0.3, sheenColor: new THREE.Color("#5b4636"), specularIntensity: 0.7 })); hair.castShadow = hair.receiveShadow = true;
    this.locks.add(hair); this.head.add(this.locks); this.root.add(this.head);

    if (look.girl) {
      const cv = document.createElement("canvas"); cv.width = cv.height = 256; const g = cv.getContext("2d")!; g.fillStyle = "#7c1f26"; g.fillRect(0, 0, 256, 256);
      const bar = (x: number, w: number, color: string, a: number) => { g.globalAlpha = a; g.fillStyle = color; g.fillRect(x, 0, w, 256); g.fillRect(0, x, 256, w); }; bar(20, 64, "#15202f", 0.72); bar(150, 64, "#15202f", 0.72); bar(108, 9, "#f4efe2", 0.85); bar(234, 9, "#f4efe2", 0.85); bar(48, 6, "#e8b83e", 0.8); bar(179, 6, "#e8b83e", 0.8); g.globalAlpha = 0.1; for (let i = 0; i < 256; i += 3) { g.fillStyle = "#000"; g.fillRect(i, 0, 1, 256); g.fillStyle = "#fff"; g.fillRect(0, i, 256, 1); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 2); t.anisotropy = 8;
      const geo = new THREE.CylinderGeometry(0.1, 0.2, 0.25, 108, 9, true); this.skirt = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide })); this.skirt.castShadow = this.skirt.receiveShadow = true; this.skirt.frustumCulled = false; this.root.add(this.skirt);
    }
  }

  /** Lays the whole body out from the pose. Everything here is in the child's own space, facing +z. */
  apply(dt: number, t: number) {
    const p = this.pose, B = this.bones, part = (n: string) => this.root.getObjectByName(n)!;
    const spine = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.lean, p.twist, p.roll));
    B.hips.position.copy(p.hips); B.hips.quaternion.setFromEuler(new THREE.Euler(p.lean * 0.3, p.twist * -0.4, p.roll * 0.4));
    const from = (x: number, y: number, z: number) => v3(x, y, z).applyQuaternion(spine).add(p.hips);
    B.chest.position.copy(from(0, 0.14, 0)); B.chest.quaternion.copy(spine);
    for (const [i, n, k] of [[0, "L", -1], [1, "R", 1]] as const) {
      const sh = from(k * J.shoulder, J.shY - J.hip, 0), arm = bend(sh, p.hand[i], J.arm, J.fore, v3(k * 0.55, -0.9, -0.55).applyQuaternion(spine));
      const out = v3(0, 0, 1).applyQuaternion(spine);
      B[`arm${n}`].position.copy(sh); facing(B[`arm${n}`].quaternion, arm.mid.clone().sub(sh), out);
      const fd = arm.end.clone().sub(arm.mid); B[`fore${n}`].position.copy(arm.mid); facing(B[`fore${n}`].quaternion, fd, out);
      const h = part(`hand${n}`); h.position.copy(arm.end); facing(h.quaternion, fd, p.palm[i]);
      const hip = v3(k * J.hipX, -0.005, 0).applyQuaternion(B.hips.quaternion).add(p.hips), leg = bend(hip, p.foot[i], J.thigh, J.shin, v3(k * 0.12, 0, 1));
      B[`thigh${n}`].position.copy(hip); facing(B[`thigh${n}`].quaternion, leg.mid.clone().sub(hip), v3(0, 0, 1));
      B[`shin${n}`].position.copy(leg.mid); facing(B[`shin${n}`].quaternion, leg.end.clone().sub(leg.mid), v3(0, 0.25, 1));
      const f = part(`foot${n}`); f.position.copy(leg.end); f.rotation.set(p.toe[i], k * 0.1, 0);
    }
    this.head.position.copy(from(0, J.neck - J.hip + 0.018, 0.004));
    const d = p.look.clone().sub(this.head.position); const yaw = clamp(Math.atan2(d.x, d.z), -1.15, 1.15), pitch = clamp(-Math.atan2(d.y - 0.1, Math.hypot(d.x, d.z)), -0.72, 0.5);
    this.head.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * 0.8, yaw * 0.86, -p.roll * 0.5 + yaw * 0.06, "YXZ")), 1 - Math.exp(-7 * dt));
    this.eyes.forEach((e) => { e.rotation.set(pitch * 0.25, yaw * 0.2, 0); e.scale.y = (t * 0.31 + this.root.id * 0.37) % 1 > 0.975 ? 0.12 : 1; });
    // Cloth and hair lag behind the body.
    const s = this.swing, w = this.root.localToWorld(p.hips.clone()), vel = w.clone().sub(s.last).divideScalar(Math.max(dt, 1e-3)); s.last.copy(w); if (vel.length() > 12) vel.set(0, 0, 0); vel.applyAxisAngle(UP, -this.root.rotation.y);
    s.vx += (-90 * (s.x + vel.x * 0.1) - 9 * s.vx) * dt; s.vz += (-90 * (s.z + vel.z * 0.1 + vel.y * 0.05) - 9 * s.vz) * dt; s.x += s.vx * dt; s.z += s.vz * dt;
    this.locks.rotation.set(clamp(-s.z * 0.5, -0.16, 0.16), 0, clamp(s.x * 0.5, -0.14, 0.14));
    if (this.skirt) {
      const pos = this.skirt.geometry.attributes.position as THREE.BufferAttribute, cols = 109, rows = 10, knees = [B.shinL.position, B.shinR.position];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const v = r / (rows - 1), a = (c / (cols - 1)) * TAU, sx = Math.sin(a), sz = Math.cos(a), pleat = (0.5 + 0.5 * Math.cos(a * 18)) * 0.02 * v;
        let R = 0.1 + 0.098 * Math.pow(v, 0.8) - pleat + 0.005 * Math.sin(a * 5 + t * 2) * v;
        for (const k of knees) { const along = clamp((k.x - p.hips.x) * sx + (k.z - p.hips.z) * sz, 0, 0.24); R = Math.max(R, mix(0.09, along + 0.066, v) * Math.pow(clamp(((k.x - p.hips.x) * sx + (k.z - p.hips.z) * sz) / (Math.hypot(k.x - p.hips.x, k.z - p.hips.z) + 0.001)), 0.5)); }
        const q = v3(sx * R + s.x * 0.55 * v * v, 0.045 - v * 0.235 + Math.abs(s.z) * 0.12 * v, sz * R * 0.94 + s.z * 0.6 * v * v).applyQuaternion(B.hips.quaternion).add(p.hips); pos.setXYZ(r * cols + c, q.x, q.y, q.z);
      }
      pos.needsUpdate = true; this.skirt.geometry.computeVertexNormals();
    }
  }
}

/* ========================================================================== *
 *  The street
 * ========================================================================== */

const LIGHT = {
  morning: { sun: "#ffe3bd", power: 3.5, from: [-5.2, 6.4, 7.4], sky: ["#5f9fd6", "#bfdcef", "#f8e6cd"], fill: 0.62, ground: "#8a705a", bulb: 1.5, fog: "#dfe3e2" },
  golden: { sun: "#ffbe78", power: 4.1, from: [-7.4, 4.6, 6.4], sky: ["#4f93d8", "#a9cbe4", "#ffe0b0"], fill: 0.5, ground: "#8d6243", bulb: 2.6, fog: "#f2c79c" },
  evening: { sun: "#9aa4c6", power: 0.8, from: [-5, 6.5, 6.4], sky: ["#1d2747", "#5f5a80", "#e39a78"], fill: 0.4, ground: "#4a3d44", bulb: 9, fog: "#5b4a78" },
} as const;

const WIN = { x: 1.02, y0: 1.0, y1: 2.38 };

function mountCornerShop(root: HTMLElement, initial: Required<CornerShopProps>) {
  let o = initial;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const el = (tag: string, css: string, parent: HTMLElement) => { const n = document.createElement(tag); n.style.cssText = css; parent.appendChild(n); return n; };
  const FONT = `ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`;
  const stage = el("div", `position:absolute;inset:0;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none;outline-offset:-4px;font-family:${FONT}`, root);
  stage.tabIndex = 0; stage.setAttribute("role", "group"); stage.setAttribute("aria-label", "A corner shop on an Indian street. Point at a packet or jar, or use the left and right arrow keys, to see what it is.");
  const copy = el("div", "position:absolute;left:0;right:0;bottom:0;z-index:2;display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:.5em 2em;pointer-events:none;padding:0 clamp(18px,3.4%,56px) clamp(16px,2.6%,38px);opacity:0;transition:opacity 1.2s", stage);
  const heading = el("h2", "margin:0;font-weight:800;letter-spacing:-.045em;line-height:1;text-wrap:balance;color:#fff;text-shadow:0 2px 3px rgba(40,22,10,.35),0 6px 34px rgba(40,22,10,.45)", copy);
  const note = el("p", "margin:0 0 .35em;font-weight:600;line-height:1.35;color:#fff;max-width:19em;text-wrap:balance;text-shadow:0 1px 2px rgba(40,22,10,.55),0 2px 18px rgba(40,22,10,.55)", copy);
  const said = el("div", "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap", stage); said.setAttribute("aria-live", "polite");

  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" }); } catch { return { update() {}, destroy() { stage.remove(); } }; }
  const canvas = renderer.domElement; canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"; stage.prepend(canvas);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.84;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { trash.push(x); return x; };
  const paper = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); const t = keep(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 12; return t; };

  /* ---------- light ---------- */
  const sun = new THREE.DirectionalLight("#fff", 3); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6.5, bottom: -4.5, near: 0.5, far: 26 }); sun.shadow.radius = 3.2; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.018;
  const sky = new THREE.HemisphereLight("#fff", "#888", 0.5), bulb = new THREE.PointLight("#ffb765", 0, 5.5, 1.7), glowIn = new THREE.PointLight("#ffa24d", 0, 2.6, 1.9), lampR = new THREE.PointLight("#ffb066", 0, 4, 1.8);
  bulb.position.set(0.12, 2.16, -0.5); glowIn.position.set(0, 1.36, -0.34); lampR.position.set(3.62, 1.95, 0.2); scene.add(sun, sun.target, sky, bulb, glowIn, lampR); sun.target.position.set(0, 1.2, 0);
  const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(60, 48, 24)), keep(new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, sunAt: { value: v3() }, sunC: { value: new THREE.Color() }, time: { value: 0 }, lift: { value: 1 } },
    vertexShader: "varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 d; uniform vec3 a, b, c, sunAt, sunC; uniform float time, lift; ${NOISE}
      void main() { vec3 n = normalize(d); float y = max(0., n.y); vec3 s = mix(c, b, smoothstep(0., .16, y)); s = mix(s, a, smoothstep(.1, .62, y)); vec2 q = n.xz / (y + .16); float cl = smoothstep(.5, .78, fbm(vec3(q * 1.15 + time * .006, 2.))); s = mix(s, mix(c, vec3(1.), .45), cl * .62 * smoothstep(.02, .2, y)); s += sunC * (pow(max(0., dot(n, sunAt)), 28.) * .5); if (n.y < 0.) s = mix(c, c * .5, min(1., -n.y * 5.)); gl_FragColor = vec4(s * lift, 1.); }` })));
  scene.add(dome);
  const pm = new THREE.PMREMGenerator(renderer); let env: THREE.WebGLRenderTarget | null = null;

  /* ---------- building ---------- */
  const lots = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Eul = new THREE.Euler();
  const place = (m: THREE.Material, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { M4.compose(v3(x, y, z), Q.setFromEuler(Eul.set(rx, ry, rz)), v3(1, 1, 1)); let f = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(f.attributes)) if (!["position", "normal", "uv"].includes(k)) f.deleteAttribute(k); if (!f.attributes.uv) f.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(f.attributes.position.count * 2), 2)); f = f.applyMatrix4(M4); const l = lots.get(m); if (l) l.push(f); else lots.set(m, [f]); g.dispose(); };
  const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, r = 0.012) => place(m, r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
  const rod = (m: THREE.Material, a: number[], b: number[], r: number, r2 = r, seg = 10) => { const p = v3(...a), q = v3(...b), d = q.clone().sub(p); const g = new THREE.CylinderGeometry(r2, r, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); const c = p.add(q).multiplyScalar(0.5); place(m, g, c.x, c.y, c.z); };
  const line = (m: THREE.Material, pts: number[][], r: number, seg = 40) => place(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => v3(...p))), seg, r, 6));
  const lathe = (m: THREE.Material, prof: number[][], x: number, y: number, z: number, seg = 28) => place(m, new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), seg), x, y, z);
  const slabWith = (m: THREE.Material, w: number, h: number, d: number, holes: THREE.Path[], x: number, z: number) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); s.holes.push(...holes); place(m, new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 24 }), x, 0, z); };
  const hole = (x0: number, y0: number, x1: number, y1: number, arch = false) => { const p = new THREE.Path(), r = (x1 - x0) / 2; p.moveTo(x0, y0); if (arch) { p.lineTo(x0, y1 - r); for (let i = 1; i < 24; i++) { const a = Math.PI - (i / 24) * Math.PI; p.lineTo(x0 + r + Math.cos(a) * r, y1 - r + Math.sin(a) * r * (1 + 0.16 * Math.pow(Math.sin(a), 3))); } p.lineTo(x1, y1 - r); } else { p.lineTo(x0, y1); p.lineTo(x1, y1); } p.lineTo(x1, y0); p.closePath(); return p; };
  const mat = <T extends THREE.Material>(m: T) => keep(m);

  const red = mat(aged("plaster", o.wall, { under: "#c99c78" })), redDark = mat(aged("plaster", shade(o.wall, -0.42), { under: "#9c7257" })), blueWall = mat(aged("plaster", "#3d93b8", { under: "#dccfb6" })), ochre = mat(aged("plaster", "#dfa443", { under: "#b98a62" })), cream = mat(aged("plaster", "#e9dcc0", { under: "#b59a7c" })), rose = mat(aged("plaster", "#cf7f78", { under: "#d8bfa4" })), sage = mat(aged("plaster", "#8fae8a", { under: "#cdbb9c" }));
  const paint = mat(aged("wood", o.shutters, { under: "#7a5638" })), trim = mat(aged("wood", "#2c7f93", { under: "#6d4a30" })), doorM = mat(aged("wood", "#2f6b4a", { under: "#6d4a30" })), plank = mat(aged("bare", "#8a6038", { under: "#4f3420" })), pale = mat(aged("bare", "#b98a55", { under: "#7a5530" })), dark = mat(aged("bare", "#4b3222", { under: "#2b1b11" }));
  const tin = mat(aged("tin", "#9aa3a6", { under: "#7d4526", metal: 0.55 })), iron = mat(new THREE.MeshStandardMaterial({ color: "#2b2826", roughness: 0.55, metalness: 0.7 })), cable = mat(new THREE.MeshStandardMaterial({ color: "#17161a", roughness: 0.7 })), clay = mat(new THREE.MeshStandardMaterial({ color: "#b0603a", roughness: 0.86 })), brass = mat(new THREE.MeshStandardMaterial({ color: "#d9a94a", roughness: 0.3, metalness: 1 })), steel = mat(new THREE.MeshStandardMaterial({ color: "#d9dcdf", roughness: 0.24, metalness: 1 }));
  const black = mat(new THREE.MeshStandardMaterial({ color: "#120d0a", roughness: 1 }));

  // The shop: a thick wall with one generous hole in it.
  slabWith(red, 4.7, 3.5, 0.26, [hole(-WIN.x, WIN.y0, WIN.x, WIN.y1)], 0, -0.26);
  box(redDark, 4.72, 0.42, 0.03, 0, 0.21, 0.012); box(cream, 4.78, 0.09, 0.34, 0, 3.53, -0.11); box(red, 4.7, 0.34, 0.2, 0, 3.73, -0.13); box(cream, 4.82, 0.07, 0.3, 0, 3.92, -0.12);
  for (let i = -3; i <= 3; i++) box(cream, 0.14, 0.16, 0.05, i * 0.72, 3.73, -0.015);
  const F = 0.09; for (const s of [-1, 1]) box(trim, F, WIN.y1 - WIN.y0 + F * 2, 0.2, s * (WIN.x + F / 2), (WIN.y0 + WIN.y1) / 2, 0); box(trim, WIN.x * 2 + F * 2, F, 0.2, 0, WIN.y1 + F / 2, 0);
  box(plank, 2.5, 0.075, 0.46, 0, WIN.y0 - 0.03, 0.08, 0, 0, 0, 0.018); box(plank, 2.3, 0.15, 0.07, 0, WIN.y0 - 0.14, 0.05); for (const x of [-0.95, 0, 0.95]) box(dark, 0.07, 0.26, 0.24, x, WIN.y0 - 0.2, 0.12, 0.5);
  // Inside.
  box(dark, 2.5, 0.04, 1.3, 0, WIN.y0 - 0.02, -0.72, 0, 0, 0, 0); box(dark, 2.5, 1.9, 0.04, 0, 1.75, -1.3, 0, 0, 0, 0); for (const s of [-1, 1]) box(dark, 0.04, 1.9, 1.3, s * 1.24, 1.75, -0.72, 0, 0, 0, 0); box(dark, 2.5, 0.04, 1.3, 0, 2.62, -0.72, 0, 0, 0, 0);
  for (const y of [1.42, 1.78, 2.12]) box(pale, 2.4, 0.03, 0.26, 0, y, -1.14);
  const R = dice(77), tone = (...c: string[]) => c.map((h) => mat(new THREE.MeshStandardMaterial({ color: h, roughness: 0.6 })));
  const cartons = tone("#c8412e", "#e7b23a", "#2f7d5b", "#2f5fa8", "#e9dcc0", "#8a3a63", "#d97a2e");
  for (const y of [1.02, 1.435, 1.795, 2.135]) for (let x = -1.12; x < 1.1; ) { const w = 0.07 + R() * 0.11, h = 0.12 + R() * 0.14; if (R() > 0.1) { if (R() > 0.3) box(cartons[Math.floor(R() * 7)], w, h, 0.15, x + w / 2, y + h / 2, -1.13 + R() * 0.03, 0, (R() - 0.5) * 0.1, 0, 0.005); else { lathe(R() > 0.5 ? steel : cartons[Math.floor(R() * 7)], [[0, 0], [w / 2, 0], [w / 2, h * 0.82], [w / 2.3, h * 0.9], [w / 2.3, h], [0, h]], x + w / 2, y, -1.12, 16); } } x += w + 0.015 + R() * 0.02; }
  const lampGlass = mat(new THREE.MeshStandardMaterial({ color: "#fff", emissive: "#ffc46b", emissiveIntensity: 0 })); rod(cable, [0.12, 2.6, -0.5], [0.12, 2.28, -0.5], 0.006); lathe(brass, [[0.016, 0], [0.022, 0.04], [0.012, 0.055]], 0.12, 2.24, -0.5, 14); place(lampGlass, new THREE.SphereGeometry(0.042, 20, 16), 0.12, 2.205, -0.5);

  // Sign, hand-painted on tin, under a little corrugated awning.
  const signT = () => paper(2048, 384, (c) => { const g = c.createLinearGradient(0, 0, 0, 384); g.addColorStop(0, "#ffd34d"); g.addColorStop(1, "#f2a91f"); c.fillStyle = g; c.fillRect(0, 0, 2048, 384); c.strokeStyle = "#b3261a"; c.lineWidth = 20; c.strokeRect(22, 22, 2004, 340); c.strokeStyle = "#1f6f63"; c.lineWidth = 7; c.strokeRect(46, 46, 1956, 292);
    for (const x of [176, 1872]) { c.save(); c.translate(x, 192); for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.fillStyle = i % 2 ? "#d8452e" : "#ff8a2b"; c.beginPath(); c.ellipse(0, -58, 19, 44, 0, 0, TAU); c.fill(); } c.fillStyle = "#1f6f63"; c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.fill(); c.restore(); }
    c.textAlign = "center"; c.textBaseline = "middle"; const put = (s: string, y: number, size: number, w: number, color: string, weight = 900) => { c.font = `${weight} ${size}px "Kohinoor Devanagari","Nirmala UI","Noto Sans Devanagari","Arial Black","Helvetica Neue",system-ui,sans-serif`; c.fillStyle = "rgba(90,30,0,.4)"; c.fillText(s, 1032, y + 8, w); c.fillStyle = color; c.fillText(s, 1024, y, w); };
    if (o.shopNameHindi) { put(o.shopNameHindi, 142, 152, 1400, "#b3261a"); put(o.shopName, 282, 84, 1400, "#174f47"); } else put(o.shopName, 196, 170, 1440, "#b3261a");
    const r = dice(5); c.globalCompositeOperation = "multiply"; for (let i = 0; i < 340; i++) { c.fillStyle = `rgba(120,70,30,${r() * 0.16})`; c.beginPath(); c.ellipse(r() * 2048, r() * 384, r() * 34, r() * 9, r() * 3, 0, TAU); c.fill(); } for (let i = 0; i < 26; i++) { c.fillStyle = "rgba(110,60,30,.13)"; c.fillRect(r() * 2048, r() * 120, 3 + r() * 7, 80 + r() * 230); } });
  const signM = mat(new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.15 })); signM.map = signT();
  const signMesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(2.62, 0.49)), signM); signMesh.position.set(0, 2.865, 0.148); signMesh.rotation.x = 0.07; signMesh.castShadow = signMesh.receiveShadow = true; scene.add(signMesh); box(iron, 2.68, 0.54, 0.03, 0, 2.865, 0.125, 0.07, 0, 0, 0.006);
  { const g = new THREE.PlaneGeometry(3.1, 0.56, 260, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 58) * 0.014); g.computeVertexNormals(); const roof = mat(aged("tin", "#8f989b", { under: "#82451f", metal: 0.5, side: THREE.DoubleSide })); place(roof, g, 0, 3.28, 0.27, -1.16); for (const x of [-1.42, 1.42]) rod(iron, [x, 3.02, 0.02], [x, 3.2, 0.46], 0.011); }

  // Left: a blue house with an arched door, steps, a grilled window and a balcony.
  slabWith(blueWall, 4.6, 6, 0.3, [hole(0.25, 0.3, 1.25, 2.45, true), hole(-1.5, 1.15, -0.65, 2.15, true), hole(0.3, 3.5, 1.2, 5.2, true)], -4.78, -0.12);
  box(blueWall, 0.5, 6, 3, -2.62, 3, -1.62, 0, 0, 0, 0); box(cream, 4.66, 0.1, 0.42, -4.78, 2.94, 0); 
  const ring = (m: THREE.Material, x: number, y0: number, w: number, h: number, z: number, t: number) => { const s = new THREE.Shape(), r = w / 2, pts = (k: number, e: number) => Array.from({ length: 25 }, (_, i) => { const a = Math.PI - (i / 24) * Math.PI; return [Math.cos(a) * (r + e), h - r + Math.sin(a) * (r + e) * (1 + 0.16 * Math.pow(Math.sin(a), 3))]; }); s.moveTo(-r - t, 0); pts(0, t).forEach(([a, b]) => s.lineTo(a, b)); s.lineTo(r + t, 0); s.lineTo(r, 0); pts(0, 0).reverse().forEach(([a, b]) => s.lineTo(a, b)); s.lineTo(-r, 0); s.closePath(); place(m, new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.01, bevelSegments: 2 }), x, y0, z); };
  ring(cream, -4.03, 0.3, 1, 2.15, 0.17, 0.1); ring(cream, -5.855, 1.15, 0.85, 1, 0.17, 0.08); ring(cream, -4.03, 3.5, 0.9, 1.7, 0.17, 0.08);
  for (const s of [-1, 1]) { box(doorM, 0.49, 2.2, 0.05, -4.03 + s * 0.25, 1.35, 0.02); for (const y of [0.62, 1.15, 1.68]) { box(doorM, 0.33, 0.42, 0.03, -4.03 + s * 0.25, y, 0.05, 0, 0, 0, 0.014); } } place(brass, new THREE.TorusGeometry(0.045, 0.009, 8, 20), -3.93, 1.35, 0.085); box(black, 0.9, 1.1, 0.02, -5.855, 1.65, -0.1); for (let i = -4; i <= 4; i++) rod(iron, [-5.855 + i * 0.095, 1.15, 0.03], [-5.855 + i * 0.095, 2.12, 0.03], 0.009);
  for (let i = 0; i < 2; i++) box(cream, 1.5 - i * 0.2, 0.15, 0.62 - i * 0.28, -4.03, 0.075 + i * 0.15, 0.48 - i * 0.14, 0, 0, 0, 0.02);
  box(cream, 1.9, 0.09, 0.72, -4.03, 3.42, 0.42); box(trim, 1.9, 0.06, 0.07, -4.03, 4.12, 0.74); for (const s of [-1, 1]) box(trim, 0.07, 0.06, 0.66, -4.03 + s * 0.92, 4.12, 0.42);
  for (let i = -9; i <= 9; i++) lathe(trim, [[0.02, 0], [0.028, 0.06], [0.014, 0.14], [0.03, 0.3], [0.014, 0.46], [0.026, 0.58], [0.02, 0.64]], -4.03 + i * 0.1, 3.46, 0.74, 10); for (const s of [-1, 0, 1]) box(dark, 0.08, 0.3, 0.5, -4.03 + s * 0.8, 3.26, 0.36, 0.5); box(doorM, 0.88, 1.7, 0.03, -4.03, 4.3, -0.02);

  box(black, 1.5, 3, 0.04, -4.03, 1.5, -0.1, 0, 0, 0, 0); box(black, 1.3, 2.4, 0.04, -4.03, 4.5, -0.1, 0, 0, 0, 0);

  // Right: a lane, then a tailor under a striped awning.
  box(ochre, 0.3, 5.4, 3.4, 3.33, 2.7, -1.9, 0, 0, 0, 0); slabWith(ochre, 4.2, 5.4, 0.3, [hole(-1.75, 0.34, -0.1, 2.2), hole(0.5, 1.1, 1.3, 2.1), hole(-1.4, 3.3, -0.55, 4.7, true), hole(0.5, 3.3, 1.3, 4.7, true)], 5.28, -0.3);
  box(cream, 4.26, 0.09, 0.44, 5.28, 2.98, -0.16); box(dark, 1.9, 2, 0.04, 4.36, 1.3, -1.2, 0, 0, 0, 0); box(dark, 0.04, 2, 1, 5.24, 1.3, -0.75, 0, 0, 0, 0); box(plank, 1.72, 0.07, 0.5, 4.36, 0.66, -0.34); box(plank, 1.7, 0.5, 0.05, 4.36, 0.38, -0.1);
  { const t = paper(512, 128, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? "#f6ead2" : "#1f7a6b"; c.fillRect(i * 32, 0, 32, 128); } }); const m = mat(new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide })); const g = new THREE.PlaneGeometry(1.95, 0.86, 30, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -0.05 * Math.sin((p.getY(i) + 0.43) * 3.4) + 0.008 * Math.sin(p.getX(i) * 20)); g.computeVertexNormals(); place(m, g, 4.36, 2.2, 0.34, -1.05); const v = new THREE.PlaneGeometry(1.95, 0.13, 60, 2), q = v.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) < 0) q.setY(i, q.getY(i) - 0.035 * Math.abs(Math.sin(q.getX(i) * 12.9))); place(m, v, 4.36, 1.92, 0.715); for (const s of [-1, 1]) rod(iron, [4.36 + s * 0.93, 1.5, -0.02], [4.36 + s * 0.93, 1.98, 0.7], 0.01); }
  const board = (text: string, bg: string, ink: string, w: number, h: number, x: number, y: number, z: number, ry = 0) => { const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), mat(new THREE.MeshStandardMaterial({ roughness: 0.7, map: paper(1024, Math.round((1024 * h) / w), (c) => { const H = (1024 * h) / w; c.fillStyle = bg; c.fillRect(0, 0, 1024, H); c.strokeStyle = ink; c.lineWidth = 14; c.strokeRect(18, 18, 988, H - 36); c.fillStyle = ink; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `900 ${H * 0.5}px "Kohinoor Devanagari","Nirmala UI","Arial Black",system-ui,sans-serif`; c.fillText(text, 512, H * 0.53, 900); const r = dice(9); for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(70,40,20,${r() * 0.13})`; c.fillRect(r() * 1024, r() * H, r() * 60, r() * 8); } }) }))); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); };
  board("राजू टेलर्स", "#14554c", "#ffe9b0", 1.7, 0.34, 4.36, 2.62, 0.03); board("चाय ₹10", "#f6ead2", "#b3261a", 0.5, 0.3, -2.98, 1.86, 0.2);
  for (let i = 0; i < 4; i++) { const m = mat(new THREE.MeshStandardMaterial({ color: ["#f1ece0", "#4f7fb8", "#d9655a", "#efd27a"][i], roughness: 0.95, side: THREE.DoubleSide })); const s = new THREE.Shape(); s.moveTo(-0.07, 0); s.lineTo(-0.19, -0.07); s.lineTo(-0.155, -0.2); s.lineTo(-0.11, -0.17); s.lineTo(-0.12, -0.5); s.lineTo(0.12, -0.5); s.lineTo(0.11, -0.17); s.lineTo(0.155, -0.2); s.lineTo(0.19, -0.07); s.lineTo(0.07, 0); s.quadraticCurveTo(0, -0.05, -0.07, 0); place(m, new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.01 }), 3.78 + i * 0.38, 1.92, -0.45, 0, 0.5); }

  // Down the lane and behind: the rest of the neighbourhood.
  for (const [m, x, w, h, z, d] of [[rose, 1.55, 1.9, 4.4, -4.2, 2.4], [sage, 4.4, 2.4, 5.6, -5.6, 3], [cream, 2.7, 1.7, 3.5, -9.5, 2], [blueWall, 0.4, 2.4, 5.4, -8.6, 2], [ochre, 5.4, 3, 6.6, -10.5, 2], [rose, -3.4, 3, 5.4, -6.5, 2], [cream, -0.9, 1.8, 4.9, -5.2, 1.6]] as const) { box(m, w, h, d, x, h / 2, z, 0, 0, 0, 0.02); box(cream, w + 0.1, 0.1, d + 0.1, x, h + 0.05, z); for (let fl = 1; fl < h - 1; fl += 1.5) for (let k = -w / 2 + 0.4; k < w / 2 - 0.2; k += 0.8) { box(black, 0.34, 0.62, 0.02, x + k, fl + 0.7, z + d / 2 + 0.005, 0, 0, 0, 0); box(trim, 0.42, 0.05, 0.08, x + k, fl + 1.04, z + d / 2 + 0.02); } }
  for (const [x, y, z] of [[-1.1, 4.95, -5], [4.3, 5.7, -5.4]]) { lathe(black, [[0, 0.16], [0.3, 0.16], [0.32, 0.2], [0.32, 0.62], [0.26, 0.74], [0.09, 0.78], [0.09, 0.84], [0, 0.84]], x, y, z, 22); for (const s of [-1, 1]) rod(iron, [x + s * 0.2, y, z], [x + s * 0.2, y + 0.18, z], 0.02); }
  lathe(cream, [[0.95, 0], [0.95, 0.5], [0.8, 0.6], [0.84, 1.1], [0.72, 1.8], [0.5, 2.5], [0.24, 3], [0.3, 3.1], [0.12, 3.25], [0.05, 3.5], [0, 3.6]], 2.1, 3.4, -13, 16); rod(brass, [2.1, 7, -13], [2.1, 7.5, -13], 0.03);

  // Things people leave outside.
  const wood4 = (x: number, z: number, w: number, h: number) => { box(pale, w, 0.035, w * 0.86, x, h - 0.018, z, 0, 0, 0, 0.01); for (const a of [-1, 1]) for (const b of [-1, 1]) rod(pale, [x + a * w * 0.46, 0, z + b * w * 0.4], [x + a * w * 0.36, h - 0.03, z + b * w * 0.32], 0.019, 0.019, 8); for (const b of [-1, 1]) { rod(pale, [x - w * 0.42, h * 0.36, z + b * w * 0.37], [x + w * 0.42, h * 0.36, z + b * w * 0.37], 0.012); rod(pale, [x + b * w * 0.42, h * 0.5, z - w * 0.36], [x + b * w * 0.42, h * 0.5, z + w * 0.36], 0.012); } };
  const STOOL = { x: -0.44, z: 0.6, h: 0.37 }; wood4(STOOL.x, STOOL.z, 0.36, STOOL.h); wood4(1.78, 0.5, 0.32, 0.4);
  lathe(clay, [[0, 0], [0.09, 0.005], [0.17, 0.08], [0.19, 0.17], [0.15, 0.27], [0.07, 0.32], [0.065, 0.35], [0.1, 0.38], [0.09, 0.385], [0.05, 0.35]], 1.78, 0.4, 0.5, 36); lathe(steel, [[0, 0], [0.11, 0], [0.11, 0.008], [0.02, 0.014], [0, 0.03]], 1.78, 0.786, 0.5, 30);
  const leafM = mat(new THREE.MeshStandardMaterial({ color: "#4c8a35", roughness: 0.7, side: THREE.DoubleSide }));
  const leafG = () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.34, 0.4, 0, 1); s.quadraticCurveTo(-0.34, 0.4, 0, 0); const g = new THREE.ShapeGeometry(s, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -0.35 * p.getY(i) * p.getY(i) + Math.abs(p.getX(i)) * 0.5); g.computeVertexNormals(); return g; };
  const bush = (x: number, y: number, z: number, n: number, r: number, size: number, m: THREE.Material = leafM, flat = 1) => { const inst = new THREE.InstancedMesh(keep(leafG()), m, n), q = new THREE.Object3D(); for (let i = 0; i < n; i++) { const a = R() * TAU, b = Math.acos(R() * 2 - 1), k = r * Math.cbrt(R()); q.position.set(x + Math.sin(b) * Math.cos(a) * k, y + Math.cos(b) * k * flat, z + Math.sin(b) * Math.sin(a) * k); q.rotation.set(R() * 2 - 1, R() * TAU, R() * 2 - 1); q.scale.setScalar(size * (0.6 + R() * 0.7)); q.updateMatrix(); inst.setMatrixAt(i, q.matrix); inst.setColorAt(i, new THREE.Color("#fff").lerp(new THREE.Color("#cfe08a"), R() * 0.8).multiplyScalar(0.6 + R() * 0.5)); } inst.castShadow = inst.receiveShadow = true; scene.add(inst); return inst; };
  for (const [x, z, s] of [[-3.0, 0.42, 1], [-5.0, 0.5, 1.15], [2.52, 0.36, 0.8]]) { lathe(clay, [[0, 0], [0.11 * s, 0], [0.15 * s, 0.22 * s], [0.17 * s, 0.22 * s], [0.17 * s, 0.26 * s], [0.14 * s, 0.26 * s], [0.13 * s, 0.22 * s], [0, 0.22 * s]], x, 0, z, 28); bush(x, 0.48 * s, z, 130, 0.24 * s, 0.13 * s); }
  // Crate of soda bottles.
  for (const y of [0.05, 0.14, 0.23]) { for (const s of [-1, 1]) { box(pale, 0.52, 0.06, 0.014, -1.72, y, 0.46 + s * 0.17); box(pale, 0.014, 0.06, 0.34, -1.72 + s * 0.26, y, 0.46); } } const bottle = mat(new THREE.MeshPhysicalMaterial({ color: "#3f8f5f", roughness: 0.06, transparent: true, opacity: 0.62, clearcoat: 1 })), cola = mat(new THREE.MeshPhysicalMaterial({ color: "#d8612a", roughness: 0.06, transparent: true, opacity: 0.78, clearcoat: 1 }));
  for (let i = 0; i < 12; i++) { const x = -1.9 + (i % 4) * 0.12, z = 0.35 + Math.floor(i / 4) * 0.11; lathe(i % 3 ? bottle : cola, [[0, 0], [0.036, 0.002], [0.037, 0.13], [0.03, 0.17], [0.014, 0.22], [0.013, 0.27], [0, 0.27]], x, 0.03, z, 14); lathe(steel, [[0.016, 0], [0.016, 0.014], [0, 0.016]], x, 0.296, z, 10); }
  // Sacks of grain by the wall.
  const jute = mat(aged("bare", "#c3a272", { under: "#9a7a4c" })); for (const [x, z, s, c] of [[1.28, 0.3, 1, "#d9b35a"], [-2.1, 0.28, 0.85, "#a8432a"]] as const) { place(jute, sculpt((a, b, d) => { const k = egg(0, 0.15, 0, 0.17, 0.2, 0.14)(a, b, d); return Math.max(k, b - 0.27, -b) + 0.004 * Math.sin(b * 60 + a * 20) + 0.005 * Math.sin(Math.atan2(a, d) * 9); }, [-0.22, -0.02, -0.2], [0.22, 0.31, 0.2], 0.013), x, 0, z); place(jute, new THREE.TorusGeometry(0.115, 0.022, 10, 28), x, 0.275, z, Math.PI / 2); const pile = mat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })); const g = new THREE.SphereGeometry(0.11, 26, 12, 0, TAU, 0, 1.3); g.scale(1, 0.42, 1); place(pile, g, x, 0.262, z); void s; }
  // A bicycle, leaning on the blue house.
  { const g = new THREE.Group(), bike: [THREE.BufferGeometry, THREE.Material][] = []; const tube = (a: number[], b: number[], r = 0.014, m: THREE.Material = mat(new THREE.MeshStandardMaterial({ color: "#1d4f3c", roughness: 0.35, metalness: 0.4 }))) => { const p = v3(...a), q = v3(...b), d = q.clone().sub(p), c = new THREE.CylinderGeometry(r, r, d.length(), 10); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); c.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); bike.push([c, m]); }; const green = mat(new THREE.MeshStandardMaterial({ color: "#1d4f3c", roughness: 0.35, metalness: 0.4 }));
    for (const x of [-0.5, 0.5]) { const w = new THREE.TorusGeometry(0.31, 0.018, 12, 56); w.translate(x, 0.33, 0); bike.push([w, cable]); const rim = new THREE.TorusGeometry(0.288, 0.008, 8, 56); rim.translate(x, 0.33, 0); bike.push([rim, steel]); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; tube([x, 0.33, 0], [x + Math.cos(a) * 0.29, 0.33 + Math.sin(a) * 0.29, 0], 0.0016, steel); } }
    tube([-0.5, 0.33, 0], [-0.05, 0.32, 0], 0.011, green); tube([-0.5, 0.33, 0], [-0.16, 0.72, 0], 0.01, green); tube([-0.05, 0.32, 0], [-0.19, 0.84, 0], 0.014, green); tube([-0.05, 0.32, 0], [0.36, 0.72, 0], 0.014, green); tube([-0.16, 0.76, 0], [0.35, 0.79, 0], 0.014, green); tube([0.34, 0.88, 0], [0.5, 0.33, 0], 0.013, green); tube([0.34, 0.9, -0.24], [0.34, 0.9, 0.24], 0.012, steel); tube([-0.28, 0.86, 0], [-0.06, 0.89, 0], 0.036, dark); tube([-0.72, 0.68, 0], [-0.3, 0.68, 0], 0.01, steel);
    for (const [geo, m] of bike) { const k = new THREE.Mesh(geo, m); k.castShadow = true; g.add(k); keep(geo); } g.position.set(-2.98 - 2.25, 0, 0.62); g.rotation.set(-0.13, 0.05, 0); scene.add(g); }

  // Wires, a pole, a string of flags, and a garland of marigolds over the window.
  rod(tin, [2.72, 0, 0.1], [2.72, 6, 0.1], 0.06, 0.045, 14); for (const y of [4.1, 4.5]) box(dark, 0.9, 0.06, 0.06, 2.72, y, 0.1);
  for (const [a, b, s] of [[[-7, 5, 0.4], [2.4, 4.55, 0.1], 0.5], [[-7, 4.5, 0.6], [2.5, 4.15, 0.1], 0.42], [[2.9, 4.55, 0.1], [9, 5.1, 0.5], 0.4], [[3, 4.15, 0.1], [9, 4.4, 0.6], 0.5], [[2.72, 4.1, 0.1], [1.9, 3.42, 0.04], 0.16], [[2.6, 4.5, 0.1], [2.3, 4.3, -4], 0.3]] as [number[], number[], number][]) line(cable, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - s, (a[2] + b[2]) / 2], b], 0.0085);
  box(tin, 0.2, 0.28, 0.1, 1.72, 2.05, 0.05); line(cable, [[1.72, 2.2, 0.05], [1.74, 2.8, 0.03], [1.86, 3.42, 0.04]], 0.007);
  const marigold = (() => { const g = sculpt((x, y, z) => { const r = Math.hypot(x, y * 1.15, z); return r - 0.032 - 0.0042 * Math.sin(Math.atan2(x, z) * 9) * Math.sin(Math.acos(clamp((y * 1.15) / (r || 1), -1, 1)) * 9); }, [-0.045, -0.045, -0.045], [0.045, 0.045, 0.045], 0.0068); return keep(g); })();
  const petal = mat(new THREE.MeshStandardMaterial({ color: "#fff", roughness: 0.85 })); const loops = 5, per = 15, drops = 6, flowers = new THREE.InstancedMesh(marigold, petal, loops * per + (loops + 1) * drops); flowers.castShadow = flowers.receiveShadow = true; scene.add(flowers); const warm = [new THREE.Color("#ff8a12"), new THREE.Color("#ffb41f"), new THREE.Color("#ff6a0d")];
  for (let i = 0; i < flowers.count; i++) flowers.setColorAt(i, warm[i % 3]);
  const garland = (t: number) => { const q = new THREE.Object3D(); let n = 0; const W = WIN.x * 2 + 0.26; for (let l = 0; l < loops; l++) for (let i = 0; i < per; i++) { const u = (i + 0.5) / per; q.position.set(-W / 2 + ((l + u) * W) / loops, WIN.y1 + 0.085 - 0.13 * 4 * u * (1 - u), 0.15 + 0.012 * Math.sin(t * 1.3 + l + u * 3) * 4 * u * (1 - u)); q.rotation.set(i, i * 2.1, 0); q.updateMatrix(); flowers.setMatrixAt(n++, q.matrix); } for (let d = 0; d <= loops; d++) for (let i = 0; i < drops; i++) { const k = i / drops; q.position.set(-W / 2 + (d * W) / loops + Math.sin(t * 1.5 + d * 1.3) * 0.02 * k, WIN.y1 + 0.06 - i * 0.052, 0.16 + Math.cos(t * 1.2 + d) * 0.012 * k); q.rotation.set(i * 1.3, d, 0); q.updateMatrix(); flowers.setMatrixAt(n++, q.matrix); } flowers.instanceMatrix.needsUpdate = true; }; garland(0);
  const flagCols = ["#e8452e", "#ffc42e", "#2b9d78", "#3f7fd0", "#f2f0e6", "#e0629a"], flags = flagCols.map((c) => mat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide }))); const bunting = new THREE.Group(); { const g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute([-0.075, 0, 0, 0.075, 0, 0, 0, -0.17, 0], 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); for (let i = 0; i < 44; i++) { const u = i / 43, m = new THREE.Mesh(g, flags[i % 6]); m.position.set(mix(-5.6, 5.6, u), 4.62 - 0.72 * 4 * u * (1 - u), mix(0.9, 1.5, u)); m.castShadow = true; bunting.add(m); } line(cable, Array.from({ length: 15 }, (_, i) => { const u = i / 14; return [mix(-5.6, 5.6, u), 4.62 - 0.72 * 4 * u * (1 - u), mix(0.9, 1.5, u)]; }), 0.005, 70); scene.add(bunting); }
  const washing: THREE.Mesh[] = []; { line(cable, [[-6.6, 3.06, 1.15], [-4.4, 2.96, 1.15], [-2.5, 3.1, 0.3]], 0.005); ["#f4efe2", "#d9655a", "#6fa7c9", "#efc75e"].forEach((c, i) => { const g = keep(new THREE.PlaneGeometry(0.4, 0.56, 12, 14)); const m = new THREE.Mesh(g, mat(new THREE.MeshStandardMaterial({ color: c, roughness: 1, side: THREE.DoubleSide }))); m.position.set(-5.9 + i * 0.5, 2.72, 1.15); m.castShadow = m.receiveShadow = true; m.userData.rest = (g.attributes.position.array as Float32Array).slice(); washing.push(m); scene.add(m); }); }
  // Trees: one behind the lane, and a branch out of sight above the camera that dapples the wall.
  rod(dark, [5.1, 0, -3.6], [4.7, 4.6, -3.6], 0.17, 0.1); bush(4.6, 5.6, -3.5, 1500, 1.7, 0.24, leafM, 0.75); bush(-1.9, 6.1, -4.3, 900, 1.3, 0.24, leafM, 0.7);
  const shadeTree = bush(-4.4, 5.9, 4.9, 300, 1.25, 0.26, leafM, 0.7); shadeTree.receiveShadow = false;

  // Each lot of static geometry becomes one mesh.
  for (const [m, list] of lots) { const g = keep(mergeGeometries(list)!); list.forEach((x) => x.dispose()); const k = new THREE.Mesh(g, m); k.castShadow = m !== lampGlass && m !== bottle && m !== cola; k.receiveShadow = true; scene.add(k); }

   /* ---------- shutters ---------- */
  const shutters = [-1, 1].map((s) => {
    const pivot = new THREE.Group(), w = WIN.x, h = WIN.y1 - WIN.y0, parts: THREE.BufferGeometry[] = []; pivot.position.set(s * (WIN.x + 0.01), (WIN.y0 + WIN.y1) / 2, 0.135);
    const add = (a: number, b: number, d: number, x: number, y: number, z: number, r = 0.008) => { const g: THREE.BufferGeometry = new RoundedBoxGeometry(a, b, d, 2, r); g.translate(x - (s * w) / 2, y, z); parts.push(g); };
    const e = 0.1; add(e, h, 0.045, -w / 2 + e / 2, 0, 0); add(e, h, 0.045, w / 2 - e / 2, 0, 0); for (const y of [-h / 2 + e / 2, 0.08, h / 2 - e / 2]) add(w - e * 2 + 0.01, e, 0.045, 0, y, 0);
    for (const [y0, y1] of [[-h / 2 + e, 0.03], [0.13, h / 2 - e]]) { const n = 3, pw = (w - e * 2) / n; for (let i = 0; i < n; i++) add(pw - 0.004, y1 - y0, 0.02, -w / 2 + e + pw * (i + 0.5), (y0 + y1) / 2, 0, 0.004); add(w - e * 2 - 0.12, y1 - y0 - 0.12, 0.034, 0, (y0 + y1) / 2, 0, 0.012); }
    const m = new THREE.Mesh(keep(mergeGeometries(parts)!), paint); m.castShadow = m.receiveShadow = true; pivot.add(m);
    for (const y of [-h * 0.34, h * 0.34]) for (const z of [-0.026, 0.026]) { const g = new THREE.Mesh(keep(new RoundedBoxGeometry(0.3, 0.035, 0.008, 2, 0.003)), iron); g.position.set(-s * 0.15, y, z); g.castShadow = true; pivot.add(g); }
    const bolt = new THREE.Mesh(keep(new THREE.TorusGeometry(0.032, 0.007, 8, 20)), iron); bolt.position.set(-s * (w - 0.07), -0.05, -0.034); pivot.add(bolt); scene.add(pivot); return pivot;
  });

  /* ---------- goods ---------- */
  let goods: Goods[] = [], atlas: THREE.CanvasTexture | null = null;
  const CELL = [512, 680], STRIPS = 13, ROWS = 5, PW = 0.136, PH = 0.172;
  const bagG = (() => { const g = new THREE.PlaneGeometry(PW, PH, 14, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) / PW) * 2, v = (p.getY(i) / PH) * 2, e = (1 - Math.pow(Math.abs(u), 5)) * (1 - Math.pow(Math.abs(v), 7)); p.setZ(i, 0.03 * e + 0.0042 * Math.sin(u * 7 + v * 5) * (1 - e * 0.6) + 0.003 * Math.sin(v * 23) * Math.pow(Math.abs(u), 2)); p.setX(i, p.getX(i) * (1 - 0.05 * (1 - v * v))); } g.computeVertexNormals(); const b = g.clone(), q = b.attributes.position, n = b.attributes.normal; for (let i = 0; i < q.count; i++) { q.setZ(i, -q.getZ(i) * 0.8); n.setZ(i, -n.getZ(i)); } const ix = b.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } return keep(mergeGeometries([g, b])!); })();
  const bagCell = new THREE.InstancedBufferAttribute(new Float32Array(STRIPS * ROWS), 1); bagG.setAttribute("cell", bagCell);
  const bagM = mat(new THREE.MeshPhysicalMaterial({ roughness: 0.42, metalness: 0.05, clearcoat: 0.55, clearcoatRoughness: 0.3 })); bagM.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float cell;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = vec2((mod(cell, 4.) + uv.x) / 4., 1. - (floor(cell / 4.) + 1. - uv.y) / 3.);"); };
  const bags = new THREE.InstancedMesh(bagG, bagM, STRIPS * ROWS); bags.castShadow = bags.receiveShadow = true; bags.frustumCulled = false; bags.boundingSphere = new THREE.Sphere(v3(0, 1.9, 0), 2); scene.add(bags);
  type Bag = { strip: number; row: number; item: number; lift: number; at: V3 }; const bagList: Bag[] = [];
  const strips = Array.from({ length: STRIPS }, (_, i) => ({ x: (i - (STRIPS - 1) / 2) * 0.153, z: -0.06 - (i % 2) * 0.055, n: [5, 4, 5, 3, 5, 4, 5, 4, 3, 5, 4, 5, 4][i], a: 0, v: 0 }));
  strips.forEach((s, i) => { for (let r = 0; r < s.n; r++) bagList.push({ strip: i, row: r, item: 0, lift: 0, at: v3() }); }); bags.count = bagList.length;

  type JarAt = { x: number; z: number; y: number; item: number; lift: number; mesh: THREE.Group }; const jarList: JarAt[] = [];
  const jarG = keep(new THREE.LatheGeometry([[0, 0], [0.066, 0], [0.074, 0.008], [0.075, 0.02], [0.075, 0.15], [0.068, 0.168], [0.056, 0.178], [0.056, 0.19]].map(([a, b]) => new THREE.Vector2(a, b)), 36)), lidG = keep(new THREE.LatheGeometry([[0, 0.026], [0.058, 0.026], [0.063, 0.021], [0.063, 0], [0.058, 0]].map(([a, b]) => new THREE.Vector2(a, b)).reverse(), 36)), candyG = keep(new THREE.IcosahedronGeometry(0.0128, 2));
  const glass = mat(new THREE.MeshPhysicalMaterial({ color: "#cfe6e2", roughness: 0.04, transparent: true, opacity: 0.09, clearcoat: 0.8, specularIntensity: 1, side: THREE.DoubleSide, depthWrite: false })), lids = ["#c9372a", "#f0ece0", "#c9372a", "#2f6fa8"].map((c) => mat(new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.34, clearcoat: 0.5 })));
  const sweets: THREE.MeshPhysicalMaterial[] = []; const jarRoot = new THREE.Group(); scene.add(jarRoot);
  const stockJars = () => {
    jarRoot.clear(); jarList.length = 0; sweets.forEach((m) => m.dispose()); sweets.length = 0; const list = goods.map((g, i) => [g, i] as const).filter(([g]) => g.jar); if (!list.length) return; const r = dice(31);
    list.forEach(([g]) => sweets.push(new THREE.MeshPhysicalMaterial({ color: g.color, roughness: 0.28, clearcoat: 0.6 })));
    for (const [row, n, y, z] of [[0, 11, WIN.y0 + 0.008, 0.045], [1, 10, WIN.y0 + 0.13, -0.17]]) for (let i = 0; i < n; i++) {
      const k = (i * 2 + row * 3) % list.length, j = new THREE.Group(), x = (i - (n - 1) / 2) * 0.178; j.position.set(x, y, z); j.rotation.y = r() * TAU; const body = new THREE.Mesh(jarG, glass); body.castShadow = true; body.renderOrder = 2; const lid = new THREE.Mesh(lidG, lids[(i + row) % 4]); lid.position.y = 0.184; lid.castShadow = true; j.add(body, lid);
      const sw = new THREE.InstancedMesh(candyG, sweets[k], 92), q = new THREE.Object3D(), fill = 0.1 + r() * 0.045; for (let c = 0; c < 92; c++) { const a = r() * TAU, rad = Math.sqrt(r()) * 0.06; q.position.set(Math.cos(a) * rad, 0.014 + (c / 92) * fill, Math.sin(a) * rad); q.rotation.set(r() * 6, r() * 6, 0); q.scale.set(1, 0.8 + r() * 0.4, 1).multiplyScalar(0.9 + r() * 0.35); q.updateMatrix(); sw.setMatrixAt(c, q.matrix); } sw.receiveShadow = true; j.add(sw); jarRoot.add(j); jarList.push({ x, y, z, item: list[k][1], lift: 0, mesh: j });
    }
  };
  const riser = new THREE.Mesh(keep(new RoundedBoxGeometry(2, 0.12, 0.17, 2, 0.006)), dark); riser.position.set(0, WIN.y0 + 0.068, -0.17); riser.receiveShadow = riser.castShadow = true; scene.add(riser);
  const art = new Map<number, HTMLCanvasElement>();
  const stock = () => {
    goods = [...parseGoods(o.packets, false), ...parseGoods(o.jars, true)]; art.clear(); const packs = goods.filter((g) => !g.jar);
    atlas?.dispose(); const c = document.createElement("canvas"); c.width = CELL[0] * 4; c.height = CELL[1] * 3; const g = c.getContext("2d")!; packs.forEach((p, i) => { g.save(); g.translate((i % 4) * CELL[0], Math.floor(i / 4) * CELL[1]); drawPacket(g, p, CELL[0], CELL[1]); g.restore(); });
    atlas = new THREE.CanvasTexture(c); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 12; bagM.map = atlas; bagM.needsUpdate = true;
    bagList.forEach((b, i) => { b.item = packs.length ? (b.strip * 3) % packs.length : 0; bagCell.setX(i, b.item); }); bagCell.needsUpdate = true; bags.visible = packs.length > 0; stockJars();
  };
  const print = (i: number) => { let c = art.get(i); if (!c) { c = document.createElement("canvas"); c.width = goods[i].jar ? 300 : 384; c.height = goods[i].jar ? 400 : 510; const g = c.getContext("2d")!; if (goods[i].jar) drawJar(g, goods[i], 300, 400); else drawPacket(g, goods[i], 384, 510); art.set(i, c); } return c; };

  /* ---------- wet ground with a planar mirror ---------- */
  const mirror = keep(new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); const mirrorCam = new THREE.PerspectiveCamera(), mirrorM = new THREE.Matrix4(), wet = { value: o.wet };
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(44, 30).rotateX(-Math.PI / 2)), mat(new THREE.MeshStandardMaterial({ color: "#9b8f82", roughness: 0.9 }))); ground.position.set(0, 0, -3); ground.receiveShadow = true; scene.add(ground);
  const groundM = ground.material as THREE.MeshStandardMaterial; groundM.onBeforeCompile = (s) => { Object.assign(s.uniforms, { mirror: { value: mirror.texture }, mirrorM: { value: mirrorM }, wet });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest; varying vec4 vMir; uniform mat4 mirrorM;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = (modelMatrix * vec4(position, 1.)).xyz; vMir = mirrorM * vec4(vRest, 1.);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vRest; varying vec4 vMir; uniform sampler2D mirror; uniform float wet; ${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      vec2 g = vRest.xz * vec2(3.1, 4.6); g.x += .5 * mod(floor(g.y), 2.); vec2 gi = floor(g), gf = fract(g); float gr = h31(vec3(gi, 2.)), big = fbm(vec3(vRest.xz * vec2(.5, .8) + vec2(1.7, .6), 4.)), fine = fbm(vec3(vRest.xz * 13., 1.));
      vec2 ed = min(gf, 1. - gf) * vec2(1. / 3.1, 1. / 4.6); float joint = smoothstep(.004, .018, min(ed.x, ed.y) - .006 * (fine - .4));
      float pool = smoothstep(.6 - .2 * wet, .64 - .2 * wet, big + .05 * fine + .03 * (1. - joint)) * step(.01, wet), damp = smoothstep(.34, .6, big + wet * .16) * wet;
      vec3 stone = diffuseColor.rgb * (.62 + .5 * gr) * mix(vec3(1.08, .98, .86), vec3(.9, .98, 1.04), h31(vec3(gi, 9.))) * (.74 + .5 * fine); stone = mix(stone * .36, stone, joint); stone *= mix(1., .48, max(pool, damp * .8)); stone *= mix(.55, 1., smoothstep(-.05, .5, vRest.z + .12)); diffuseColor.rgb = stone;
      float h = (joint * .012 + fine * .006) * (1. - pool);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(.92, .42, damp), .05, pool);")
      .replace("#include <normal_fragment_maps>", `{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * .55); }`)
      .replace("#include <opaque_fragment>", `{ vec2 m = vMir.xy / vMir.w; vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); m += (normal - up).xy * .05 + (vec2(vn(vec3(vRest.xz * 9., 1.)), vn(vec3(vRest.xz * 9., 5.))) - .5) * .004; float f = pow(1. - clamp(dot(normalize(vViewPosition), up), 0., 1.), 4.) * .86 + .1; vec3 r = textureLod(mirror, m, mix(4.2, .0, pool)).rgb; outgoingLight = mix(outgoingLight, r, clamp(f * (pool * 1.15 + damp * .34), 0., .92)); }\n#include <opaque_fragment>`); };
  const reflect = () => { camera.updateMatrixWorld(); const p = camera.getWorldPosition(v3()), d = camera.getWorldDirection(v3()); mirrorCam.position.set(p.x, -p.y, p.z); mirrorCam.up.set(0, 1, 0).applyQuaternion(camera.quaternion).multiply(v3(1, -1, 1)); mirrorCam.lookAt(p.x + d.x, -(p.y + d.y), p.z + d.z); mirrorCam.projectionMatrix.copy(camera.projectionMatrix); mirrorCam.updateMatrixWorld(); mirrorM.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
    ground.visible = false; const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, mirrorCam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = au; ground.visible = true; };

  /* ---------- pigeons, dust, children ---------- */
  const birdM = mat(new THREE.MeshStandardMaterial({ color: "#77808e", roughness: 0.7, side: THREE.DoubleSide })), birdG = keep(sculpt(join(0.03, egg(0, 0, 0, 0.045, 0.045, 0.085), egg(0, 0.055, 0.075, 0.026, 0.027, 0.028), limb([0, 0, -0.06], [0, 0.005, -0.15], 0.025, 0.012), limb([0, 0.055, 0.1], [0, 0.05, 0.118], 0.006, 0.003)), [-0.06, -0.06, -0.175], [0.06, 0.1, 0.13], 0.0085)); const wingG = keep(new THREE.PlaneGeometry(0.17, 0.11, 3, 1).rotateX(-Math.PI / 2).translate(0.085, 0, 0));
  const birds = [[-1.3, 3.955, -0.1], [-1.05, 3.955, -0.1], [0.5, 3.955, -0.12], [1.5, 3.955, -0.1], [1.72, 3.955, -0.1]].map(([x, y, z], i) => { const g = new THREE.Group(), b = new THREE.Mesh(birdG, birdM); b.castShadow = true; g.add(b); const w = [-1, 1].map((s) => { const k = new THREE.Mesh(wingG, birdM); k.scale.x = s; k.position.set(s * 0.02, 0.02, 0); g.add(k); return k; }); g.position.set(x, y + 0.045, z); g.rotation.y = i * 1.3; scene.add(g); return { g, w, home: g.position.clone(), turn: g.rotation.y, dir: v3((i % 2 ? 1 : -1) * (0.9 + i * 0.15), 1.5 + i * 0.12, 0.5 - i * 0.3) }; });
  const motes = (() => { const n = 260, p = new Float32Array(n * 3), r = dice(3); for (let i = 0; i < n; i++) p.set([(r() - 0.5) * 9, r() * 4, r() * 4.6 - 0.2], i * 3); const g = keep(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); const t = paper(32, 32, (c) => { const k = c.createRadialGradient(16, 16, 0, 16, 16, 16); k.addColorStop(0, "rgba(255,255,255,1)"); k.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = k; c.fillRect(0, 0, 32, 32); }); const m = new THREE.Points(g, mat(new THREE.PointsMaterial({ map: t, size: 0.021, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, color: "#ffdca8" }))); m.userData.rest = p.slice(); scene.add(m); return m; })();
   const girl = new Kid({ girl: true, skin: "#a9683f", hair: "#15100e", top: "#f2b90f", legs: "#22304f", shoes: "#8e2438" }), boy = new Kid({ girl: false, skin: "#9a5c36", hair: "#17110f", top: "#1f78c4", legs: "#b9a078", shoes: "#23242a" }); boy.root.scale.setScalar(0.97); scene.add(girl.root, boy.root);

   /* ---------- picture ---------- */
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), composer = new EffectComposer(renderer, target), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.2, 0.7, 0.9), grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, time: { value: 0 } }, vertexShader: "varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float time; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() { vec3 c = texture2D(tDiffuse, u).rgb; float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, .93); c = mix(c, c * c * (3. - 2. * c), .22); c *= mix(vec3(.96, .99, 1.06), vec3(1.04, 1.005, .95), smoothstep(.1, .75, l)); vec2 q = u - .5; c *= 1. - .42 * smoothstep(.28, .82, length(q * vec2(1.05, 1.))); c += (h(u * 913. + fract(time)) - .5) * .016; gl_FragColor = vec4(c, 1.); }` });
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(grade);

  /* ---------- pop-up: a drop of liquid that swells out of the packet ---------- */
  const NS = "http://www.w3.org/2000/svg"; const pop = el("div", "position:absolute;left:0;top:0;z-index:3;pointer-events:none;visibility:hidden;will-change:transform", stage);
  const svg = document.createElementNS(NS, "svg"); svg.setAttribute("aria-hidden", "true"); svg.style.cssText = "position:absolute;left:0;top:0;overflow:visible;filter:drop-shadow(0 18px 26px rgba(50,22,6,.42))"; pop.appendChild(svg);
  const uid = `cs${Math.random().toString(36).slice(2, 8)}`; svg.innerHTML = `<defs><clipPath id="${uid}"><path/></clipPath><linearGradient id="${uid}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#ffeecb"/></linearGradient></defs><path data-b fill="url(#${uid}g)"/><g clip-path="url(#${uid})"><path data-w="1" opacity=".45"/><path data-w="2"/><g data-d></g></g><path data-e fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2.5"/><path data-h fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-opacity=".85"/>`;
  const qs = (s: string) => svg.querySelector(s) as SVGPathElement, clipP = qs("clipPath path"), bodyP = qs("[data-b]"), edgeP = qs("[data-e]"), hiP = qs("[data-h]"), wave1 = qs('[data-w="1"]'), wave2 = qs('[data-w="2"]'), dropsG = qs("[data-d]");
  const bubbles = Array.from({ length: 9 }, () => { const c = document.createElementNS(NS, "circle"); c.setAttribute("fill", "#fff"); c.setAttribute("fill-opacity", ".42"); dropsG.appendChild(c); return { c, x: Math.random(), y: Math.random(), r: 2 + Math.random() * 5, s: 0.2 + Math.random() * 0.4 }; });
  const inner = el("div", "position:absolute;left:0;top:0;display:flex;align-items:center;box-sizing:border-box;color:#2a1408", pop); const pic = el("div", "flex:none;will-change:transform", inner), words = el("div", "min-width:0;flex:1", inner);
  const nameE = el("p", "margin:0;font-weight:800;letter-spacing:-.035em;line-height:1.02;text-wrap:balance", words), kindE = el("p", "margin:.35em 0 0;font-weight:600;opacity:.78", words), noteE = el("p", "margin:.55em 0 0;line-height:1.38;text-wrap:pretty", words), priceE = el("p", "position:absolute;margin:0;font-weight:800;letter-spacing:-.04em;line-height:1;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.35)", inner);
  const P = { k: 0, v: 0, x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, item: -1, w: 330, h: 216, open: false, sx: 0, sy: 0 };
  const fillPop = (i: number) => { const g = goods[i]; P.item = i; nameE.textContent = g.name; kindE.textContent = g.kind; noteE.textContent = g.note; priceE.textContent = g.price; pic.replaceChildren(print(i)); const s = small(); const cv = pic.firstChild as HTMLCanvasElement; cv.style.cssText = `display:block;width:${g.jar ? (s ? 78 : 96) : s ? 84 : 106}px;height:auto;border-radius:${g.jar ? 0 : 5}px;filter:drop-shadow(0 8px 10px rgba(60,25,5,.4))`; wave1.setAttribute("fill", shade(g.color, 0.25)); wave2.setAttribute("fill", shade(g.color, -0.12)); said.textContent = `${g.name}. ${g.kind}. ${g.price}. ${g.note}`; };
  const small = () => W < 560;
  const drawPop = (dt: number, t: number) => {
    if (P.item < 0) return; const tgt = P.open ? 1 : 0; if (still.matches) { P.k = tgt; P.v = 0; } else { P.v += ((P.open ? 150 : 210) * (tgt - P.k) - (P.open ? 14 : 26) * P.v) * dt; P.k += P.v * dt; } if (!P.open && P.k < 0.02) { pop.style.visibility = "hidden"; P.item = -1; P.k = 0; P.v = 0; return; } pop.style.visibility = "visible";
    const s = small(); P.w = Math.min(s ? 330 : 396, W - 16); P.h = s ? 200 : 234; const side = P.ax > W / 2 ? -1 : 1, gap = s ? 0 : 62;
    const tx = s ? W / 2 : clamp(P.ax + side * (P.w / 2 + gap), P.w / 2 + 14, W - P.w / 2 - 14), ty = s ? clamp(P.ay + P.h * 0.5 + 84, P.h / 2 + 10, H - P.h / 2 - 12) : clamp(P.ay - 12, P.h / 2 + 14, H - P.h / 2 - 14); const ox = P.x, oy = P.y; if (P.k < 0.06 && P.open) { P.x = P.ax; P.y = P.ay; } const f = still.matches ? 1 : 1 - Math.exp(-9 * dt); P.x += (tx - P.x) * f; P.y += (ty - P.y) * f; P.vx += ((P.x - ox) / Math.max(dt, 0.001) - P.vx) * 0.2; P.vy += ((P.y - oy) / Math.max(dt, 0.001) - P.vy) * 0.2;
    const k = Math.max(0.02, P.k), w = P.w * k, h = P.h * k, N = 72, pts: number[][] = [], dx = P.ax - P.x, dy = P.ay - P.y, da = Math.atan2(dy, dx), reach = Math.hypot(dx, dy), wob = still.matches ? 0 : 1;
    for (let i = 0; i < N; i++) { const a = (i / N) * TAU, c = Math.cos(a), q = Math.sin(a), e = 2 / 3.6; let x = Math.sign(c) * Math.pow(Math.abs(c), e) * (w / 2), y = Math.sign(q) * Math.pow(Math.abs(q), e) * (h / 2); const n = wob * (Math.sin(a * 3 + t * 1.7) * 3.4 + Math.sin(a * 5 - t * 2.3) * 2 + P.v * 0.9 * Math.sin(a * 4 + t * 6)); const L = Math.hypot(x, y) || 1; x += (x / L) * n - wob * clamp(P.vx * 0.022, -26, 26) * (q * q); y += (y / L) * n - wob * clamp(P.vy * 0.022, -20, 20) * (c * c);
      // The neck: whatever faces the packet is drawn out towards it.
      let diff = Math.atan2(y, x) - da; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); const g = Math.exp(-Math.pow(diff / 0.17, 2)), want = Math.max(0, reach - 30 - Math.hypot(x, y)); x += Math.cos(da) * want * g; y += Math.sin(da) * want * g; pts.push([x, y]); }
    const d = pts.map((p, i) => { const b = pts[(i + 1) % N], m = [(p[0] + b[0]) / 2, (p[1] + b[1]) / 2]; return i ? `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}` : `M${m[0].toFixed(1)} ${m[1].toFixed(1)}`; }).join("") + `Q${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)} ${((pts[0][0] + pts[1][0]) / 2).toFixed(1)} ${((pts[0][1] + pts[1][1]) / 2).toFixed(1)}Z`;
    for (const q of [clipP, bodyP, edgeP]) q.setAttribute("d", d); hiP.setAttribute("d", `M${-w * 0.4} ${-h * 0.2}Q${-w * 0.39} ${-h * 0.4} ${-w * 0.24} ${-h * 0.415}`); hiP.style.opacity = String(clamp(P.k));
    const lvl = h * 0.26, tip = clamp(P.vx * 0.05, -16, 16) * wob; for (const [e, ph, up] of [[wave1, 0, 7], [wave2, 2, 0]] as const) { let q = `M${-w} ${h * 2}`; for (let x = -w; x <= w; x += 12) q += `L${x} ${(lvl - up + Math.sin(x * 0.03 + t * 2.4 + ph) * 4.6 * wob + (x / w) * tip).toFixed(1)}`; e.setAttribute("d", q + `L${w} ${h * 2}Z`); }
    bubbles.forEach((b) => { b.y -= b.s * dt * wob; if (b.y < 0) { b.y = 1; b.x = Math.random(); } b.c.setAttribute("cx", String((b.x - 0.5) * w * 0.9)); b.c.setAttribute("cy", String(lvl + 8 + b.y * (h * 0.22))); b.c.setAttribute("r", String(b.r * clamp(P.k))); });
    pop.style.transform = `translate(${P.x.toFixed(1)}px,${P.y.toFixed(1)}px)`; const show = clamp((P.k - 0.55) / 0.35); inner.style.opacity = String(show); inner.style.width = `${P.w}px`; inner.style.height = `${P.h}px`; inner.style.padding = s ? "14px 26px 48px 26px" : "18px 36px 56px 36px"; inner.style.gap = s ? "14px" : "18px"; inner.style.transform = `translate(-50%,-50%) scale(${(0.86 + 0.14 * clamp(P.k, 0, 1.1)).toFixed(3)})`; nameE.style.fontSize = s ? "21px" : "26px"; kindE.style.fontSize = s ? "13px" : "14.5px"; noteE.style.fontSize = s ? "13px" : "14.5px"; priceE.style.cssText += `;right:${s ? 40 : 54}px;bottom:${s ? 14 : 17}px;font-size:${s ? 25 : 29}px`; pic.style.transform = `perspective(500px) rotateY(${(Math.sin(t * 1.3) * 11 * wob + clamp(P.vx * 0.03, -24, 24)).toFixed(1)}deg) rotateZ(${(-4 + Math.sin(t * 0.9) * 2 * wob).toFixed(1)}deg) translateY(${(Math.sin(t * 1.7) * 3 * wob - 2).toFixed(1)}px)`;
  };

  /* ---------- pointing ---------- */
  const ray = new THREE.Raycaster(), ptr = { x: 0, y: 0, sx: 0, sy: 0, on: false, moved: false }; let chosen: { bag?: number; jar?: number } | null = null, keyAt = -1, leaveT = 0; const probe = keep(new THREE.BoxGeometry(0.17, 0.23, 0.17)), probeM = mat(new THREE.MeshBasicMaterial()), probeMesh = new THREE.Mesh(probe, probeM);
  const open = () => smooth(0.3, 0.8, swing);
  const pick = () => { if (open() < 0.5) return null; ray.setFromCamera(new THREE.Vector2(ptr.x, ptr.y), camera); let best = Infinity, out: typeof chosen = null; if (bags.visible) { const h = ray.intersectObject(bags)[0]; if (h?.instanceId !== undefined) { best = h.distance; out = { bag: h.instanceId }; } } jarList.forEach((j, i) => { probeMesh.position.set(j.x, j.y + 0.105, j.z); probeMesh.updateMatrixWorld(); const h = ray.intersectObject(probeMesh)[0]; if (h && h.distance < best) { best = h.distance; out = { jar: i }; } }); return out; };
  const choose = (c: typeof chosen) => { if (c && chosen && c.bag === chosen.bag && c.jar === chosen.jar) return; chosen = c; stage.style.cursor = c ? "pointer" : ""; if (!c) { P.open = false; said.textContent = ""; return; } const i = c.bag !== undefined ? bagList[c.bag].item : jarList[c.jar!].item; if (i !== P.item) { if (P.k > 0.5) P.v -= 3.4; fillPop(i); } P.open = true; };
  const where = () => { if (!chosen) return null; if (chosen.bag !== undefined) return bagList[chosen.bag]?.at ?? null; const j = jarList[chosen.jar!]; return j ? v3(j.x, j.y + 0.12, j.z + 0.05) : null; };

  /* ---------- time ---------- */
  let W = 0, H = 0, raf = 0, last = 0, t = 0, clock = 0, swing = 0, swingV = 0, seen = true, ready = false, ratio = 1, slow = 16, frames = 0, push = 0, lampOn = 0;
  const DONE = 7.2, eye = v3(0, 1.32, 9.6), aim = v3(0, 1.72, 0);
  const look = () => {
    const L = LIGHT[o.time] ?? LIGHT.golden; sun.color.set(L.sun); sun.intensity = L.power; sun.position.set(L.from[0], L.from[1], L.from[2]); sky.color.set(L.sky[1]); sky.groundColor.set(L.ground); sky.intensity = L.fill; const u = (dome.material as THREE.ShaderMaterial).uniforms; u.a.value.set(L.sky[0]); u.b.value.set(L.sky[1]); u.c.value.set(L.sky[2]); u.sunC.value.set(L.sun); u.lift.value = o.time === "evening" ? 0.9 : 1.55; u.sunAt.value.copy(sun.position).multiply(v3(1, 1, -1)).normalize(); scene.fog = new THREE.Fog(L.fog, 11, 34); renderer.toneMappingExposure = o.time === "evening" ? 1.15 : 0.84;
    const s = new THREE.Scene(), d = new THREE.Mesh(dome.geometry, dome.material); s.add(d); const card = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(L.sun).multiplyScalar(o.time === "evening" ? 0.35 : 1.5) })); card.position.set(-14, 12, 16); card.lookAt(0, 0, 0); s.add(card); env?.dispose(); env = pm.fromScene(s, 0.02); scene.environment = env.texture; scene.environmentIntensity = o.time === "evening" ? 0.5 : 0.42; card.geometry.dispose(); card.material.dispose();
  };
  const words2 = () => { heading.textContent = o.heading; note.textContent = o.note; heading.style.fontSize = `clamp(26px,${W < 560 ? 9 : 4}cqw,68px)`; note.style.fontSize = "clamp(14px,1.45cqw,20px)"; stage.style.containerType = "inline-size"; };
  const dress = () => { (red as THREE.MeshStandardMaterial).color.set(o.wall); (redDark as THREE.MeshStandardMaterial).color.set(shade(o.wall, -0.42)); paint.color.set(o.shutters); signM.map?.dispose(); signM.map = signT(); girl.root.visible = boy.root.visible = o.kids; wet.value = o.wet; words2(); };

  /** One child from the edge of the street to the window. `s` is the side they come from. */
  const act = (kid: Kid, s: number, at: number, dt: number, focus: V3 | null) => {
    const p = kid.pose, isGirl = kid === girl, goal = isGirl ? v3(STOOL.x, 0, STOOL.z) : v3(0.52, 0, 0.6), start = 1.5 + (isGirl ? 0 : 0.35), runT = clamp((at - start) / 2.5), fromX = s * 6.4; const ease = runT < 0.8 ? runT * 1.09 : 1 - Math.pow(1 - runT, 2) * 3.2; const prevX = kid.root.position.x; const stop = isGirl ? goal.x - 0.3 : goal.x; const x = mix(fromX, stop, clamp(ease));
    const speed = dt > 0 ? Math.abs(x - prevX) / dt : 0, moving = runT < 1 && at > start; const turn = smooth(start + 2.3, start + 2.75, at), climb = isGirl ? smooth(start + 2.7, start + 3.35, at) : 0, settle = smooth(start + 2.6, start + 3.6, at); const face = s < 0 ? Math.PI / 2 : -Math.PI / 2; const yaw = mix(face, s < 0 ? Math.PI : -Math.PI, turn);
    kid.root.position.set(isGirl ? mix(x, goal.x, climb) : x, climb * STOOL.h + (isGirl ? Math.sin(Math.PI * climb) * 0.12 : 0), mix(goal.z + 0.42, goal.z, turn)); kid.root.rotation.y = yaw;
    kid.pose.hips.y = J.hip; const ph = ((kid.root.userData.ph ?? 0) + (speed * dt * TAU) / 1.02) % TAU; kid.root.userData.ph = ph; const go = clamp(speed / 1.6) * (moving ? 1 : 0), run = (kid.root.userData.run = mix(kid.root.userData.run ?? 0, go, 1 - Math.exp(-14 * dt)));
    const R0 = Kid.rest(), breathe = Math.sin(t * 2.1 + s) * 0.004, shift = Math.sin(t * 0.55 + s * 2); const local = (w: V3) => { kid.root.updateMatrixWorld(); return kid.root.worldToLocal(w.clone()); };
    for (const i of [0, 1] as const) {
      const k = i ? 1 : -1, a = ph + (i ? Math.PI : 0), u = a / TAU - Math.floor(a / TAU); // foot: on the ground for the first 40%, then it swings through
      let fz: number, fy: number, toe: number; if (u < 0.4) { const q = u / 0.4; fz = mix(0.23, -0.25, q); fy = 0.06 + 0.05 * smooth(0.7, 1, q); toe = 0.5 * smooth(0.65, 1, q); } else { const q = (u - 0.4) / 0.6; fz = mix(-0.25, 0.23, smooth(0, 1, q)); fy = 0.06 + 0.24 * Math.sin(Math.PI * Math.pow(q, 0.75)) * (1 - 0.35 * q); toe = mix(0.9, -0.28, smooth(0, 0.9, q)); }
      const stand = v3(k * (0.062 + (isGirl ? 0 : 0.012)), 0.06, 0), tiptoe = isGirl ? 0.035 * settle * (focus ? 1 : 0.35) : 0.05 * settle; let sToe = tiptoe * 9; stand.y += tiptoe; if (!isGirl && i === 0) { const lift = settle * (0.5 + 0.5 * smooth(-0.6, 0.5, shift)); stand.y += 0.14 * lift; stand.z += 0.13 * lift; stand.x -= 0.03 * lift; sToe = mix(sToe, 0.25, lift); }
      p.foot[i].copy(stand).lerp(v3(k * 0.05, fy, fz), run); p.toe[i] = mix(sToe, toe, run);
      const aw = Math.sin(ph + (i ? 0 : Math.PI)), runH = v3(k * (0.17 - 0.05 * Math.max(0, aw)), 0.63 + 0.08 * aw, 0.02 + 0.2 * aw); let rest = R0.hand[i].clone().add(v3(0, breathe, 0.02)), palm = v3(k * -0.5, 0, 1);
      if (settle > 0) { // hands on the sill; the free one reaches for whatever is being looked at
        const grip = local(v3(goal.x + (yaw > 0 || yaw < 0 ? -k : k) * (isGirl ? 0.17 : 0.1) + (isGirl ? 0 : 0.0), WIN.y0 + 0.02, 0.325)); const rightHand = isGirl ? i === 0 : i === 1; let want = grip; if (rightHand && focus) { const f = local(focus.clone()), sh = v3(k * J.shoulder, J.shY, 0), d = f.sub(sh); want = sh.add(d.setLength(Math.min(d.length() - 0.05, 0.285))); palm = v3(0, -0.4, 1); } else if (!isGirl && i === 1) want = v3(0.24, 0.56 + 0.03 * shift, -0.07); const cur: V3 = (kid.root.userData[`h${i}`] ??= grip.clone()); cur.lerp(want, 1 - Math.exp(-7 * dt)); rest = rest.lerp(cur, settle); if (want === grip) palm = v3(0, 1, 0.3); }
      p.hand[i].copy(rest).lerp(runH, run); p.palm[i].copy(palm);
    }
    const tip = isGirl ? 0.03 * settle * (focus ? 1 : 0.3) : 0.045 * settle; p.hips.set(0.012 * shift * settle, J.hip + breathe + tip - 0.012 + run * (0.03 * Math.abs(Math.sin(ph)) - 0.035) - (isGirl ? 0.08 * Math.sin(Math.PI * clamp(climb * 1.6)) * (climb < 0.62 ? 1 : 0) : 0), 0); p.lean = mix(0.1 * settle + 0.02, 0.24, run); p.twist = run * Math.sin(ph) * 0.2; p.roll = -0.03 * shift * settle;
    const gaze = focus ?? v3(Math.sin(t * 0.43 + s * 2) * 0.8, 1.75 + Math.sin(t * 0.31 + s) * 0.3, 0); const back = !focus && settle > 0.9 && Math.sin(t * 0.37 + s * 1.9) > 0.93; p.look.copy(run > 0.3 || settle < 0.2 ? v3(0, 0.95, 2).lerp(local(v3(0, 1.9, 0)), 0.5) : back ? local(eye) : local(gaze)); kid.apply(dt, t);
  };

  const step = (dt: number) => {
    t += dt; clock += dt; const at = o.entrance && !still.matches ? clock : DONE + 5;
    const want = at > 0.55 ? 1 : 0; if (at > DONE + 2) swing = Math.max(swing, 1); swingV += (11 * (want - swing) - 3.6 * swingV) * dt; swing += swingV * dt; if (swing > 1) { swing = 1; if (swingV > 0) swingV *= -0.22; } const creak = o.entrance ? 0 : 0; shutters[0].rotation.y = -(swing + creak) * 2.93; shutters[1].rotation.y = swing * 2.93;
    lampOn = at < 1.05 ? 0 : at < 1.6 ? (Math.sin(at * 70) > 0.2 ? 1 : 0.15) : 1; const L = LIGHT[o.time] ?? LIGHT.golden; bulb.intensity = L.bulb * lampOn * 0.9; glowIn.intensity = L.bulb * lampOn * 0.1; lampGlass.emissiveIntensity = lampOn * 9; lampR.intensity = o.time === "evening" ? 5 : 0.9;
    const focus = where(); push += ((chosen ? 1 : 0) - push) * (1 - Math.exp(-2.6 * dt)); const e = 1 - Math.exp(-3 * dt); ptr.sx += ((ptr.on ? ptr.x : 0) * o.parallax - ptr.sx) * e; ptr.sy += ((ptr.on ? ptr.y : 0) * o.parallax - ptr.sy) * e;
    // Wide screens show the street; tall ones step back just far enough to hold the whole window.
    const asp = W / Math.max(1, H), intro = still.matches || !o.entrance ? 1 : smooth(0, 5.5, clock), half = Math.tan((camera.fov * Math.PI) / 360), dist = Math.max(9.7, 2.25 / (half * asp)) + 1.3 * (1 - intro) - push * 0.45; const fx = focus ? focus.x * 0.22 * push : 0; eye.set(ptr.sx * 0.85 + fx, 1.34 + ptr.sy * 0.22 + (asp < 1 ? 0.25 : 0), dist); aim.set(ptr.sx * 0.12 + fx, 1.6 + (asp < 1 ? 0.28 : 0), 0); camera.position.copy(eye); camera.lookAt(aim); if (scene.fog instanceof THREE.Fog) { scene.fog.near = dist + 1.2; scene.fog.far = dist + 25; }
    strips.forEach((s, i) => { const wind = 0.02 * Math.sin(t * 1.1 + i * 0.5) + 0.25 * swingV * (at < 3.5 ? 0.3 : 0) * Math.sin(i * 1.7); s.v += (-46 * s.a - 2.6 * s.v + wind * 20) * dt; s.a += s.v * dt; });
    const q = new THREE.Object3D(); bagList.forEach((b, i) => { const s = strips[b.strip], on = chosen?.bag === i; b.lift += ((on ? 1 : 0) - b.lift) * (1 - Math.exp(-11 * dt)); const y = 0.05 + b.row * (PH + 0.004) + PH / 2; b.at.set(s.x + Math.sin(s.a * 0.35) * y + b.lift * (s.x > 0 ? -0.03 : 0.03) * 0.5, WIN.y1 + 0.01 - Math.cos(s.a) * y, s.z + Math.sin(s.a) * y + b.lift * 0.3); q.position.copy(b.at); q.rotation.set(-s.a * (1 - b.lift), ((((b.strip * 7 + b.row * 13) % 10) / 10 - 0.5) * 0.3) * (1 - b.lift) + b.lift * Math.sin(t * 2.2) * 0.16, (((b.strip * 3 + b.row * 5) % 7) / 7 - 0.5) * 0.07 * (1 - b.lift)); q.scale.setScalar(1 + b.lift * 0.42); q.updateMatrix(); bags.setMatrixAt(i, q.matrix); }); bags.instanceMatrix.needsUpdate = true;
    jarList.forEach((j, i) => { j.lift += ((chosen?.jar === i ? 1 : 0) - j.lift) * (1 - Math.exp(-11 * dt)); j.mesh.position.set(j.x, j.y + j.lift * 0.07, j.z + j.lift * 0.12); j.mesh.scale.setScalar(1 + j.lift * 0.22); if (j.lift > 0.01) j.mesh.rotation.y += dt * j.lift * 1.4; });
    garland(t); bunting.children.forEach((m, i) => { m.rotation.x = Math.sin(t * 2.3 + i * 0.7) * 0.28 + 0.1; m.rotation.y = Math.sin(t * 1.4 + i) * 0.2; });
    washing.forEach((m, n) => { const p = m.geometry.attributes.position as THREE.BufferAttribute, r = m.userData.rest as Float32Array; for (let i = 0; i < p.count; i++) { const x = r[i * 3], y = r[i * 3 + 1], k = (0.28 - y) / 0.56; p.setZ(i, Math.sin(x * 9 + t * 2 + n) * 0.03 * k + Math.sin(t * 1.3 + n * 1.7) * 0.07 * k * k); } p.needsUpdate = true; m.geometry.computeVertexNormals(); });
    { const p = motes.geometry.attributes.position as THREE.BufferAttribute, r = motes.userData.rest as Float32Array; for (let i = 0; i < p.count; i++) { p.setXYZ(i, r[i * 3] + Math.sin(t * 0.2 + i) * 0.25, ((r[i * 3 + 1] + t * 0.03 * (1 + (i % 3))) % 4), r[i * 3 + 2] + Math.cos(t * 0.17 + i * 2) * 0.2); } p.needsUpdate = true; }
    birds.forEach((b, i) => { const a = at - 0.62 - i * 0.09; b.g.visible = a < 3.4; if (a < 0 || still.matches) { b.g.position.copy(b.home); b.w.forEach((w) => { w.rotation.z = 0; w.scale.y = 1; w.visible = false; }); b.g.rotation.set(0, b.turn + Math.sin(t * 1.7 + i * 2) * 0.3, 0); } else { b.g.position.copy(b.home).addScaledVector(b.dir, a * 1.5 + a * a * 0.4); b.g.rotation.set(-0.4, Math.atan2(b.dir.x, b.dir.z), 0); b.w.forEach((w, k) => { w.visible = true; w.rotation.z = (k ? 1 : -1) * Math.sin(t * 46 + i) * 0.95; }); } });
    shadeTree.rotation.z = Math.sin(t * 0.6) * 0.004; (dome.material as THREE.ShaderMaterial).uniforms.time.value = t; if (o.kids) { act(girl, -1, at, dt, focus); act(boy, 1, at, dt, focus); }
    copy.style.opacity = at > (o.entrance ? 1.2 : 0) ? "1" : "0";
  };
  const draw = (dt: number) => {
    camera.updateMatrixWorld(); if (ptr.moved && ptr.on) { ptr.moved = false; const c = pick(); if (c) { leaveT = 0; choose(c); } else if (chosen && !leaveT) leaveT = t + 0.16; } if (leaveT && t > leaveT && keyAt < 0) { leaveT = 0; choose(null); }
    const w = where(); if (w) { const s = w.clone().project(camera); P.ax = ((s.x + 1) / 2) * W; P.ay = ((1 - s.y) / 2) * H; }
    if (wet.value > 0) reflect(); grade.uniforms.time.value = still.matches ? 0 : t; composer.render(dt); drawPop(dt, t);
  };
  const frame = (now: number) => {
    raf = 0; const gap = now - (last || now), dt = Math.min(0.033, gap / 1000); last = now; if (gap > 4 && gap < 160) { slow += (gap - slow) * 0.05; if (++frames > 70 && slow > 21 && ratio > 0.5) { ratio = Math.max(0.5, ratio - 0.16); frames = 0; slow = 16; size(true); } }
    step(dt); draw(dt); wake();
  };
  function wake() { if (!raf && ready && seen && !document.hidden) raf = requestAnimationFrame(frame); }
  const size = (force = false) => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h || (!force && w === W && h === H)) return; W = w; H = h; const d = Math.min(2, window.devicePixelRatio || 1) * ratio; renderer.setPixelRatio(d); renderer.setSize(w, h, false); composer.setPixelRatio(d); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); mirror.setSize(Math.min(1400, Math.round(w * d * 0.6)), Math.min(900, Math.round(h * d * 0.6))); words2(); if (ready && still.matches) { step(0.001); draw(0.016); } };

  const spot = (e: PointerEvent) => { const r = stage.getBoundingClientRect(); ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1; ptr.y = 1 - ((e.clientY - r.top) / r.height) * 2; ptr.on = ptr.moved = true; keyAt = -1; };
  const onMove = (e: PointerEvent) => { if (e.pointerType === "mouse") spot(e); }, onTap = (e: PointerEvent) => { if (e.pointerType === "mouse") return; spot(e); camera.updateMatrixWorld(); const c = pick(); ptr.moved = false; ptr.on = false; choose(c); }, onLeave = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; ptr.on = false; if (keyAt < 0) choose(null); };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { keyAt = -1; choose(null); return; } if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return; e.preventDefault(); keyAt = (keyAt + (e.key === "ArrowRight" ? 1 : -1) + goods.length * 2) % goods.length; leaveT = 0; const bag = bagList.findIndex((b) => b.item === keyAt && b.row === 2 && !goods[keyAt].jar), jar = jarList.findIndex((j) => j.item === keyAt); choose(goods[keyAt].jar ? { jar } : { bag: Math.max(0, bag) }); }, onBlur = () => { if (keyAt >= 0) { keyAt = -1; choose(null); } };
  stage.addEventListener("pointermove", onMove); stage.addEventListener("click", onTap as EventListener); stage.addEventListener("pointerleave", onLeave); stage.addEventListener("keydown", onKey); stage.addEventListener("blur", onBlur);
  const ro = new ResizeObserver(() => size()), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; wake(); }), onShow = () => { last = 0; wake(); }; ro.observe(stage); io.observe(stage); document.addEventListener("visibilitychange", onShow);

  stock(); dress(); look(); size(); let gone = false;
  // Compile everything before the doors move, so the opening never stutters.
  step(0.001); renderer.compileAsync(scene, camera).catch(() => {}).then(() => { if (gone) return; clock = 0; step(0.001); draw(0.016); ready = true; canvas.style.opacity = "1"; wake(); });

  return {
    update(n: Required<CornerShopProps>) { const was = o; o = n; if (n.packets !== was.packets || n.jars !== was.jars) { choose(null); stock(); } dress(); if (n.time !== was.time) look(); if (n.entrance && !was.entrance) { clock = 0; swing = swingV = 0; } wake(); },
    destroy() {
      gone = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", onShow); atlas?.dispose(); env?.dispose(); pm.dispose(); target.dispose(); bloom.dispose(); composer.dispose(); sweets.forEach((m) => m.dispose());
      scene.traverse((x) => { const m = x as THREE.Mesh; m.geometry?.dispose(); const a = m.material; if (a) (Array.isArray(a) ? a : [a]).forEach((q) => q.dispose()); }); trash.forEach((x) => x.dispose()); sun.shadow.dispose(); renderer.dispose(); renderer.forceContextLoss(); stage.remove();
    },
  };
}

export default function CornerShop({
  heading = "Remember this shop?",
  note = "Pick anything off the shelf for a closer look.",
  shopName = "Bachpan General Store",
  shopNameHindi = "बचपन जनरल स्टोर",
  packets = `Tikha Tara | Masala potato chips | ₹5 | Crunchy, red with chilli, and gone before the school bell. | #d92b22 | chilli
Nimbu Patakha | Lemon salt twists | ₹5 | Sour enough to shut one eye. Share only if you must. | #1f9a4c | lemon
Gol Chakkar | Tangy corn rings | ₹5 | One for every finger, then eat them off one by one. | #f0761a | rings
Kaccha Aam | Raw mango candy | ₹1 | Green mango, black salt and a long summer holiday. | #f2b705 | mango
Imli Jhatka | Tamarind chews | ₹2 | Sweet, then sour, then a small electric shock. | #8c2746 | tamarind
Jeera Goli Soda | Fizzy cumin drops | ₹2 | Drop one in water and stand well back. | #1d62c4 | soda
Doodh Toffee | Milk toffee | ₹1 | Soft, creamy, and the official currency of loose change. | #e3c17a | toffee
Chana Masti | Roasted peanut mix | ₹5 | Salty peanuts and sev in a cone of yesterday's news. | #16827a | peanut`,
  jars = `Santre Ki Goli | Orange boiled sweets | ₹1 | Turns your tongue orange. That is the whole point. | #ff7a1a
Kala Khatta | Black plum drops | ₹1 | Dark, sharp and impossible to hide from your mother. | #47204f
Saunf Meethi | Sugared fennel | ₹2 | The handful you are given for being polite. | #e85d8c
Churan Chaska | Digestive churan balls | ₹1 | Officially for digestion. Unofficially for dares. | #5a3218
Gatagat Mitthi | Jaggery peanut bites | ₹2 | Warm, sticky and straight from the village. | #c98a3a`,
  time = "golden",
  wall = "#a83a2c",
  shutters = "#1f9dbb",
  wet = 0.6,
  parallax = 1,
  kids = true,
  entrance = true,
}: CornerShopProps) {
  const ref = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof mountCornerShop> | null>(null);

  useEffect(() => {
    const options = { heading, note, shopName, shopNameHindi, packets, jars, time, wall, shutters, wet, parallax, kids, entrance };
    if (engine.current) engine.current.update(options);
    else if (ref.current) engine.current = mountCornerShop(ref.current, options);
  }, [heading, note, shopName, shopNameHindi, packets, jars, time, wall, shutters, wet, parallax, kids, entrance]);

  useEffect(
    () => () => {
      engine.current?.destroy();
      engine.current = null;
    },
    [],
  );

  return <div ref={ref} style={{ position: "relative", width: "100%", height: "100%", minHeight: 320, overflow: "hidden", background: "#caa27c" }} />;
}
