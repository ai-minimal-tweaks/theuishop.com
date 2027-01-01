/**
 * A small character workshop for three.js. Every person is sculpted in code from
 * a short description, then posed with plain targets: put this hand here, look
 * over there, smile this much. Used by Cheering Crowd and Corner Shop.
 */
import * as THREE from "three";

export type HairStyle = "short" | "quiff" | "side" | "messy" | "curls" | "afro" | "bob" | "long" | "buns" | "plaits" | "none";
export type Cloth = "cotton" | "knit" | "denim" | "plaid" | "stripes" | "wool" | "flannel";
export type Garment = { color: string; trim?: string; second?: string; cloth?: Cloth; sleeve?: number; neck?: "crew" | "shirt" | "hood" | "round"; loose?: number };
export type PersonSpec = {
  height: number;
  /** How many heads tall. Around 6 for adults, 4.6 for small children. */
  heads?: number;
  build?: number;
  female?: number;
  belly?: number;
  skin: string;
  hair: string;
  style: HairStyle;
  brow?: number;
  eyes?: string;
  lash?: number;
  nose?: number;
  jaw?: number;
  lips?: number;
  age?: number;
  beard?: string;
  moustache?: string;
  glasses?: string;
  hat?: { kind: "bucket" | "beanie" | "cap" | "band"; color: string; trim?: string };
  ribbon?: string;
  top: Garment;
  bottom: { kind: "trousers" | "shorts" | "skirt" | "dress" | "dungarees"; color: string; cloth?: Cloth; trim?: string; second?: string; length?: number };
  legs?: string;
  shoes: string;
  /** Sculpting detail. 1 is right for a crowd, lower is finer. */
  detail?: number;
};
export type HandPose = { at: THREE.Vector3; fingers: THREE.Vector3; palm: THREE.Vector3; curl: number[]; spread: number; pole: THREE.Vector3 };
export type FacePose = { smile: number; open: number; round: number; blinkL: number; blinkR: number; brow: number; blush: number; gazeX: number; gazeY: number };
export type BodyPose = {
  /** Hips, relative to where they rest. */
  hips: THREE.Vector3;
  bow: number; turn: number; lean: number;
  headYaw: number; headNod: number; headTilt: number;
  /** Hand targets in metres from each shoulder, in the chest's own space. Index 0 is on -x. */
  hands: [HandPose, HandPose];
  /** Optional wrist targets in the person's own space, which win over `hands[i].at`. */
  grab?: [THREE.Vector3 | null, THREE.Vector3 | null];
  /** Ankle targets in the person's own space. */
  feet: [THREE.Vector3, THREE.Vector3];
  toes: [number, number];
  face: FacePose;
};

type V3 = THREE.Vector3;
export const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** Plain square roots: Math.hypot is many times slower, and sculpting calls this millions of times. */
const len2 = (a: number, b: number) => Math.sqrt(a * a + b * b);
const len3 = (a: number, b: number, c: number) => Math.sqrt(a * a + b * b + c * c);
const bell = (d: number, r: number) => Math.exp(-(d * d) / (r * r));

/* ------------------------------- sculpting ------------------------------- */

type Field = (x: number, y: number, z: number) => number;
const blend = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const carve = (a: number, b: number, k: number) => -blend(-a, b, k);
const egg = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): Field => (x, y, z) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = len3(a, b, c), m = len3(a / rx, b / ry, c / rz); return m < 1e-6 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / m; };
const limb = (a: number[], b: number[], ra: number, rb: number): Field => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = dx * dx + dy * dy + dz * dz || 1; return (x, y, z) => { const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / l); return len3(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - (ra + (rb - ra) * t); }; };
const chain = (pts: number[][], r: number[]): Field => { const s = pts.slice(1).map((p, i) => limb(pts[i], p, r[i], r[i + 1])); return (x, y, z) => { let d = s[0](x, y, z); for (let i = 1; i < s.length; i++) d = Math.min(d, s[i](x, y, z)); return d; }; };
/** A smooth curve through a table of [position, value] pairs. */
const table = (rows: number[][]) => (t: number, c: number) => { if (t <= rows[0][0]) return rows[0][c]; for (let i = 1; i < rows.length; i++) if (t <= rows[i][0]) { const k = (t - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0]); return mix(rows[i - 1][c], rows[i][c], k * k * (3 - 2 * k)); } return rows[rows.length - 1][c]; };

/** Meshes the zero level of a field with surface nets. Far-away blocks are skipped. */
export function sculpt(f: Field, lo: number[], hi: number[], step: number, shade?: { around?: Field; reach?: number; color: (x: number, y: number, z: number, n: V3) => number[]; calm?: Field }) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / step) + 2), [nx, ny, nz] = n, B = 4, far = step * B * 1.35;
  const val = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], nor: number[] = [], idx: number[] = [], col: number[] = [], edge: number[] = [];
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let K = 0; K < nz; K += B) for (let Jj = 0; Jj < ny; Jj += B) for (let I = 0; I < nx; I += B) {
    const d = f(lo[0] + (I + 1.5) * step, lo[1] + (Jj + 1.5) * step, lo[2] + (K + 1.5) * step), skip = Math.abs(d) > far;
    for (let k = K; k < Math.min(nz, K + B); k++) for (let j = Jj; j < Math.min(ny, Jj + B); j++) for (let i = I; i < Math.min(nx, I + B); i++) val[at(i, j, k)] = skip ? d : f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  }
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], c = new Float32Array(8), g = vec();
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = at(i, j, k); c[0] = val[o]; c[1] = val[o + 1]; c[2] = val[o + nx]; c[3] = val[o + nx + 1]; c[4] = val[o + nx * ny]; c[5] = val[o + nx * ny + 1]; c[6] = val[o + nx * ny + nx]; c[7] = val[o + nx * ny + nx + 1];
    const s = c[0] < 0; if (s === c[1] < 0 && s === c[2] < 0 && s === c[3] < 0 && s === c[4] < 0 && s === c[5] < 0 && s === c[6] < 0 && s === c[7] < 0) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix(a >> 2, b >> 2, t); m++; }
    const px = lo[0] + (i + x / m) * step, py = lo[1] + (j + y / m) * step, pz = lo[2] + (k + z / m) * step, e = step * 0.55;
    g.set(f(px + e, py, pz) - f(px - e, py, pz), f(px, py + e, pz) - f(px, py - e, pz), f(px, py, pz + e) - f(px, py, pz - e)).normalize();
    id[o] = pos.length / 3; pos.push(px, py, pz); nor.push(g.x, g.y, g.z);
    if (shade) { // occlusion read straight from the field: how soon does the surface come back at you?
      const q = shade.around ?? f, r = shade.reach ?? step * 10; let occ = 0; for (let w = 1; w <= 4; w++) { const h = (r * w) / 4; occ += Math.max(0, h - q(px + g.x * h, py + g.y * h, pz + g.z * h)) / h / w; }
      const ao = clamp(1 - occ * 0.42 * (shade.calm?.(px, py, pz) ?? 1), 0.16, 1), t = shade.color(px, py, pz, g); col.push(t[0] * Math.pow(ao, 0.82), t[1] * ao, t[2] * Math.pow(ao, 1.06)); edge.push(t[3] ?? -1);
    }
  }
  const quad = (a: number, b: number, d: number, e: number, flip: boolean) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (flip) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = at(i, j, k), s = val[o] < 0;
    if (s !== val[o + 1] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j - 1, k)], id[o], !s);
    if (s !== val[o + nx] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)], id[at(i - 1, j, k)], id[o], s);
    if (s !== val[o + nx * ny] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i - 1, j, k)], id[o], !s);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); if (shade) { geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute("edge", new THREE.Float32BufferAttribute(edge, 1)); } geo.setIndex(idx);
  return geo;
}

/* ------------------------------- materials ------------------------------- */

const lin = (hex: string) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
let volume: THREE.Data3DTexture | null = null;
/** A small block of random values. Sampling it is far cheaper than working noise out for every pixel. */
export const grain = () => { if (!volume) { const n = 64, d = new Uint16Array(n * n * n); let a = 1234567; for (let i = 0; i < d.length; i++) { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; d[i] = THREE.DataUtils.toHalfFloat((a >>> 8) / 16777216); } volume = new THREE.Data3DTexture(d, n, n, n); volume.format = THREE.RedFormat; volume.type = THREE.HalfFloatType; volume.minFilter = volume.magFilter = THREE.LinearFilter; volume.wrapS = volume.wrapT = volume.wrapR = THREE.RepeatWrapping; volume.needsUpdate = true; } return { value: volume }; };
const REST = (s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }, head: string, color: string, normal = "") => {
  s.uniforms.grain = grain();
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vRest;\nuniform highp sampler3D grain;\nfloat np(vec3 p) { vec3 i = floor(p), f = fract(p); return texture(grain, (i + f * f * (3. - 2. * f) + .5) / 64.).r; }\n${head}`)
    .replace("#include <color_fragment>", `#include <color_fragment>\nfloat bump = 0.;\n${color}`)
    .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2)); }\n${normal}`)
    // Edge samples can overflow; one bad value would sparkle through the whole pixel.
    .replace("#include <opaque_fragment>", "outgoingLight = clamp(outgoingLight, vec3(0.), vec3(3.));\n#include <opaque_fragment>");
};
/** Light bleeds through skin: shadows turn soft and warm instead of grey. */
const SOFT = (s: { fragmentShader: string }, r: string) => { s.fragmentShader = s.fragmentShader.replace("#include <lights_physical_pars_fragment>", "#include <lights_physical_pars_fragment>".replace("#include <lights_physical_pars_fragment>", THREE.ShaderChunk.lights_physical_pars_fragment.replace(/vec3 irradiance = dotNL \* directLight\.color;/, `vec3 irradiance = dotNL * directLight.color; float raw = dot(geometryNormal, directLight.direction); vec3 wrap = ${r}; vec3 bled = pow(saturate((vec3(raw) + wrap) / (1. + wrap)), vec3(1.25)) * directLight.color;`).replace(/directDiffuse \+= irradiance \*/, "directDiffuse += bled *"))); };

export function skinMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, specularIntensity: 0.6 });
  m.onBeforeCompile = (s) => { REST(s, "", "{ float a = np(vRest * 900.), b = np(vRest * 90.); diffuseColor.rgb *= .955 + .09 * b; bump = a * .00016; }"); SOFT(s, "vec3(.42, .16, .09)"); s.fragmentShader = s.fragmentShader.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor *= .86 + .3 * np(vRest * 260.); roughnessFactor = mix(1., roughnessFactor, smoothstep(.01, .07, dot(diffuseColor.rgb, vec3(.4, .4, .2))));"); };
  m.customProgramCacheKey = () => "person-skin";
  return m;
}
const WEAVE: Record<Cloth, string> = {
  cotton: "{ vec2 w = uvw * 1500.; bump = (sin(w.x) * sin(w.y)) * .00007 * calm(w); c *= .97 + .05 * np(vRest * 60.); }",
  wool: "{ bump = np(vRest * 520.) * .0011; c *= .84 + .3 * np(vRest * 300.); }",
  knit: "{ vec2 k = uvw * vec2(150., 190.); float cx = fract(k.x), cy = fract(k.y + abs(cx - .5) * 1.3); float st = smoothstep(0., .34, cx) * smoothstep(1., .66, cx) * smoothstep(0., .4, cy) * smoothstep(1., .6, cy); float rib = smoothstep(.1, .5, abs(fract(uvw.x * 19.) - .5)), fine = calm(k * 3.14); c *= mix(.9, .74 + .3 * st, fine); c *= mix(.9, 1.04, rib); bump = st * .0011 * fine + rib * .0012; }",
  denim: "{ float d = sin((uvw.x + uvw.y) * 2100.) * calm(uvw * 2100.); c *= .9 + .1 * d + .22 * (np(vRest * 34.) - .5); bump = d * .00009; }",
  flannel: "{ c *= .93 + .12 * np(vRest * 240.); bump = np(vRest * 400.) * .0004; }",
  plaid: "{ vec2 q = uvw * 9.5; vec2 f = fract(q); vec2 wide = smoothstep(.0, .03, f) * smoothstep(.5, .47, f); vec2 thin = smoothstep(.71, .725, f) * smoothstep(.775, .76, f); c = mix(c, c * .42 + other * .3, .55 * wide.x); c = mix(c, c * .42 + other * .3, .55 * wide.y); c = mix(c, accent, .75 * max(thin.x, thin.y)); c *= .93 + .12 * np(vRest * 240.); bump = np(vRest * 400.) * .0004; }",
  stripes: "{ float s = smoothstep(.47, .5, abs(fract(uvw.y * 15.) - .5) * 2.); c = mix(c, other, s); vec2 w = uvw * 1500.; bump = sin(w.x) * sin(w.y) * .00007 * calm(w); }",
};
function clothMaterial(g: { color: string; second?: string; trim?: string; cloth?: Cloth }, arm = [9, 0]) {
  const cloth = g.cloth ?? "cotton", soft = cloth === "knit" || cloth === "wool" || cloth === "flannel" || cloth === "plaid";
  const base = new THREE.Color(g.color), m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: cloth === "cotton" || cloth === "stripes" ? 0.82 : 0.93, specularIntensity: 0.35, sheen: soft ? 1 : 0.55, sheenRoughness: soft ? 0.42 : 0.55, sheenColor: base.clone().lerp(new THREE.Color("#ffffff"), 0.4).multiplyScalar(soft ? 0.55 : 0.3), side: THREE.DoubleSide });
  const other = { value: new THREE.Color(g.second ?? "#ffffff") }, accent = { value: new THREE.Color(g.trim ?? "#ffffff") }, sleeveAt = { value: new THREE.Vector2(arm[0], arm[1]) };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { other, accent, sleeveAt });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float edge; varying float vEdge;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvEdge = edge;");
    REST(s, "uniform vec3 other, accent; uniform vec2 sleeveAt; varying float vEdge; float calm(vec2 w) { vec2 f = fwidth(w); return 1. - smoothstep(.9, 2.6, max(f.x, f.y)); }", `{ vec3 c = diffuseColor.rgb; vec2 fromSh = vec2(abs(vRest.x) - sleeveAt.x, sleeveAt.y - vRest.y); float down = dot(fromSh, vec2(.8776, .4794)), across = dot(fromSh, vec2(-.4794, .8776)); vec2 uvw = mix(vec2(atan(vRest.x, vRest.z) * .16, vRest.y), vec2(atan(across, vRest.z) * .045, down), step(0., down) * step(abs(across), .07)); vec3 tint = c; float mark = smoothstep(0., max(fwidth(vEdge), .0001), vEdge); ${WEAVE[cloth]} c = mix(c, accent * (c / max(tint, vec3(.02))) , mark * step(-.5, vEdge)); diffuseColor.rgb = c; }`); SOFT(s, "vec3(.12)"); };
  m.customProgramCacheKey = () => `person-${cloth}`; m.userData.other = other; m.userData.accent = accent;
  return m;
}
function hairMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, anisotropy: 0.3, anisotropyRotation: Math.PI / 2, specularIntensity: 0.45, side: THREE.DoubleSide }); m.defines = { ...m.defines, USE_UV: "" };
  m.onBeforeCompile = (s) => { REST(s, "", "{ float a = np(vec3(vUv.x * 26., vUv.y * 2.2, floor(vRest.x * 40.))), b = np(vec3(vUv.x * 64., vUv.y * 3., 4.)); diffuseColor.rgb *= .6 + .52 * a + .3 * b; bump = (a * .6 + b * .4) * .0007; }"); SOFT(s, "vec3(.3, .24, .2)"); s.fragmentShader = s.fragmentShader.replace("outgoingLight = clamp(outgoingLight, vec3(0.), vec3(3.));", "").replace("#include <opaque_fragment>", "outgoingLight = clamp(outgoingLight, vec3(0.), diffuseColor.rgb * 3.2 + .09);\n#include <opaque_fragment>"); };
  m.customProgramCacheKey = () => "person-hair";
  return m;
}

/* --------------------------------- hair --------------------------------- */

/** Collects tapered locks into one geometry. */
class Locks {
  private p: number[] = []; private n: number[] = []; private u: number[] = []; private c: number[] = []; private i: number[] = [];
  constructor(private tint: number[], private rnd: () => number) {}
  add(path: V3[], out: (p: V3) => V3, w: number, h: number, tone = 1, tip = 0.1, sides = 7, base = 0.55) {
    const N = path.length, start = this.p.length / 3, k0 = tone * (0.74 + this.rnd() * 0.5), off = this.rnd() * 9, t = vec(), b = vec();
    for (let s = 0; s < N; s++) {
      t.copy(path[Math.min(N - 1, s + 1)]).sub(path[Math.max(0, s - 1)]).normalize(); const o = out(path[s]); o.addScaledVector(t, -o.dot(t)).normalize(); b.crossVectors(t, o);
      const v = s / (N - 1), fat = Math.max(tip, v < 0.3 ? mix(base, 1, smooth(0, 0.3, v)) : mix(1, tip, smooth(0.45, 1, v)));
      for (let q = 0; q <= sides; q++) { const a = (q / sides) * TAU, ca = Math.cos(a), sa = Math.sin(a); this.p.push(path[s].x + (b.x * ca * w + o.x * sa * h) * fat, path[s].y + (b.y * ca * w + o.y * sa * h) * fat, path[s].z + (b.z * ca * w + o.z * sa * h) * fat); const nn = vec(b.x * ca * h + o.x * sa * w, b.y * ca * h + o.y * sa * w, b.z * ca * h + o.z * sa * w).normalize(); this.n.push(nn.x, nn.y, nn.z); this.u.push(q / sides + off, v); const k = k0 * (0.5 + 0.62 * smooth(0, 0.5, v)) * (0.62 + 0.38 * (sa * 0.5 + 0.5)); this.c.push(this.tint[0] * k, this.tint[1] * k, this.tint[2] * k); }
    }
    const R = sides + 1; for (let s = 0; s < N - 1; s++) for (let q = 0; q < sides; q++) { const a = start + s * R + q; this.i.push(a, a + R, a + 1, a + 1, a + R, a + R + 1); }
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}

// Head space: the chin is at y 0, the crown at y 1, and the face looks along +z.
const SKULL = { c: vec(0, 0.6, -0.045), r: vec(0.365, 0.405, 0.43) };
const onSkull = (d: V3, grow = 1) => vec(SKULL.c.x + d.x * SKULL.r.x * grow, SKULL.c.y + d.y * SKULL.r.y * grow, SKULL.c.z + d.z * SKULL.r.z * grow);
const outOfSkull = (p: V3) => vec((p.x - SKULL.c.x) / SKULL.r.x ** 2, (p.y - SKULL.c.y) / SKULL.r.y ** 2, (p.z - SKULL.c.z) / SKULL.r.z ** 2).normalize();
const clearOf = (p: V3, lift: number) => { const q = vec((p.x - SKULL.c.x) / (SKULL.r.x + lift), (p.y - SKULL.c.y) / (SKULL.r.y + lift), (p.z - SKULL.c.z) / (SKULL.r.z + lift)), l = q.length(); if (l < 1) p.sub(SKULL.c).divideScalar(Math.max(l, 0.01)).add(SKULL.c); return p; };
/** Lowest point hair grows from, going round from the forehead to the nape. */
const hairline = (a: number) => { const t = Math.abs(a); return t < 0.62 ? mix(0.845, 0.79, t / 0.62) : t < 1.2 ? mix(0.79, 0.53, smooth(0.62, 1.2, t)) : t < 1.62 ? mix(0.53, 0.4, smooth(1.2, 1.62, t)) : mix(0.4, 0.2, smooth(1.62, 2.5, t)); };

type Strand = { length: number; flow: V3; fall: number; lift: number; w: number; h: number; curl?: number; turns?: number; steps?: number; tip?: number };
function growHair(spec: PersonSpec, seed: number, hatted: boolean) {
  const r = dice(seed), L = new Locks(lin(spec.hair), r), style = spec.style; if (style === "none") return null;
  const grow = (root: V3, s: Strand) => { const n = s.steps ?? 7, pts: V3[] = [], d = s.flow.clone().normalize(), p = root.clone(), ds = s.length / (n - 1), ph = r() * TAU; for (let i = 0; i < n; i++) { const q = p.clone(); if (s.curl) { const o = outOfSkull(p), b = o.clone().cross(d).normalize(), a = ph + (i / (n - 1)) * (s.turns ?? 2) * TAU, k = s.curl * smooth(0, 0.25, i / (n - 1)); q.addScaledVector(b, Math.sin(a) * k).addScaledVector(o, (Math.cos(a) * 0.5 + 0.5) * k); } pts.push(q); d.y -= s.fall * (1 / n); d.normalize(); p.addScaledVector(d, ds); clearOf(p, s.lift * (0.6 + 0.4 * smooth(0, 0.4, i / n))); } L.add(pts, outOfSkull, s.w, s.h, 1, s.tip ?? 0.1, style === "afro" || style === "curls" ? 4 : 5); };
  const count = { short: 300, quiff: 320, side: 320, messy: 330, curls: 270, afro: 470, bob: 250, long: 270, buns: 240, plaits: 260, none: 0 }[style], G = Math.PI * (3 - Math.sqrt(5));
  const part = style === "side" ? 0.14 : style === "plaits" || style === "buns" || style === "long" ? 0 : 0.05;
  for (let i = 0; i < count; i++) {
    const y = 1 - (i + 0.5) / count * 1.72, rad = Math.sqrt(Math.max(0, 1 - y * y)), th = i * G, d = vec(Math.cos(th) * rad, y, Math.sin(th) * rad).add(vec((r() - 0.5) * 0.08, (r() - 0.5) * 0.08, (r() - 0.5) * 0.08)).normalize(), root = onSkull(d, 0.985), a = Math.atan2(d.x, d.z);
    if (root.y < hairline(a) + (r() - 0.5) * 0.03) continue; if (hatted && root.y > 0.8) continue;
    const o = outOfSkull(root), side = Math.sign(d.x - part) || 1, front = smooth(0.1, 0.9, d.z), top = smooth(0.25, 0.95, d.y);
    const down = vec(o.x * 0.5, -1, o.z * 0.5), back = vec(0, 0.1, -1), flow = vec();
    if (style === "short") { flow.copy(down).multiplyScalar(1 - top).addScaledVector(vec(0.55 + 0.3 * r(), 0.1, 0.5), top * 0.9); grow(root, { length: 0.17 + 0.13 * top * r() + 0.05 * top, flow, fall: 0.6, lift: 0.026 + 0.045 * top, w: 0.05, h: 0.02, steps: 6 }); }
    else if (style === "quiff") { flow.copy(down).addScaledVector(back, 0.7).multiplyScalar(1 - top).addScaledVector(vec(0.3, 0.5 + 0.9 * front, -0.55), top); grow(root, { length: 0.18 + 0.26 * top * (0.4 + 0.6 * front), flow, fall: 0.5 + 0.9 * top, lift: 0.022 + top * (0.05 + 0.1 * front), w: 0.052, h: 0.022 }); }
    else if (style === "side") { flow.copy(down).addScaledVector(back, 0.5).multiplyScalar(1 - top).addScaledVector(vec(side * 1, 0.16, 0.1 - 0.3 * front), top); grow(root, { length: 0.19 + 0.16 * top, flow, fall: 1.7, lift: 0.022 + 0.05 * top, w: 0.054, h: 0.021 }); }
    else if (style === "messy") { flow.copy(down).multiplyScalar(1 - top * 0.8).add(vec((r() - 0.35) * 1.3, 0.25 * top, front * 1.3 - 0.35 + (r() - 0.5) * 0.9)); grow(root, { length: 0.2 + 0.16 * r() + 0.06 * top, flow, fall: 1.2, lift: 0.03 + 0.06 * top * r() + 0.02, w: 0.05, h: 0.021, curl: 0.012, turns: 0.8 }); }
    else if (style === "curls") { const brow = smooth(0.35, 0.75, d.z); flow.copy(down).add(vec((r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6 - front * 0.3)).multiplyScalar(1 - brow).addScaledVector(vec(side * 1.6, 0.25, -0.5), brow); grow(root, { length: 0.34 + 0.42 * (1 - front) + 0.1 * r(), flow, fall: 1.4, lift: 0.07, w: 0.03, h: 0.025, curl: 0.047, turns: 3.4 + r(), steps: 24, tip: 0.45 }); }
    else if (style === "afro") { flow.copy(o).multiplyScalar(0.75).add(vec((r() - 0.5) * 1.3 + side * front * 0.5, (r() - 0.5) * 1.3 + front * 0.7, (r() - 0.5) * 1.3 - front * 0.5)); grow(root, { length: 0.27 + 0.16 * r(), flow, fall: 0.5, lift: 0.04, w: 0.025, h: 0.023, curl: 0.04, turns: 3 + r(), steps: 20, tip: 0.5 }); }
    else if (style === "bob" || style === "long") { flow.copy(down).add(vec(side * 0.75 * top, 0.3 * top, -0.5 * front)); const len = style === "bob" ? 0.5 + 0.42 * top - front * 0.02 : 0.85 + 0.5 * top; grow(root, { length: front > 0.72 && Math.abs(d.x) < 0.4 && style === "bob" ? 0.27 : len, flow: front > 0.72 && Math.abs(d.x) < 0.4 && style === "bob" ? vec(d.x * 0.7, -0.3, 1) : flow, fall: 2.1, lift: 0.05 + 0.03 * r(), w: 0.064, h: 0.022, steps: 9, curl: style === "long" ? 0.018 : 0, turns: 1.2 }); }
    else { // plaits and buns: combed back from a centre parting towards each gather
      const g = style === "buns" ? vec(side * 0.25, 0.94, -0.12) : vec(side * 0.33, 0.3, -0.2), pts: V3[] = []; const dist = root.distanceTo(g); for (let q = 0; q < 10; q++) { const t = q / 9, p = root.clone().lerp(g, t * 0.97); clearOf(p, 0.018 + 0.02 * Math.sin(Math.PI * t) + 0.012 * r()); pts.push(p); } if (dist > 0.08) L.add(pts, outOfSkull, 0.05, 0.019, 1, 0.34);
    }
  }
  if (style === "buns") for (const s of [-1, 1]) for (let i = 0; i < 46; i++) { const c = vec(s * 0.27, 1.06, -0.13), a = r() * TAU, tilt = r() * Math.PI, ax = vec(Math.sin(tilt) * Math.cos(a), Math.cos(tilt), Math.sin(tilt) * Math.sin(a)), u = vec(1, 0.3, 0.2).cross(ax).normalize(), w = ax.clone().cross(u), pts: V3[] = [], R = 0.115 + r() * 0.03; for (let q = 0; q < 10; q++) { const t = (q / 9) * 3.2; pts.push(c.clone().addScaledVector(u, Math.cos(t) * R).addScaledVector(w, Math.sin(t) * R * 0.95)); } L.add(pts, (p) => p.clone().sub(c).normalize(), 0.036, 0.022, 1, 0.3); }
  if (style === "plaits") for (const s of [-1, 1]) for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) { const pts: V3[] = [], N = 46; for (let q = 0; q < N; q++) { const t = q / (N - 1), a = t * TAU * 3.4 + (k / 3) * TAU, thick = 0.05 * (1 - 0.35 * t), y = 0.3 - t * 0.9; pts.push(vec(s * (0.35 + 0.07 * Math.sin(t * 2.4)) + Math.sin(a) * thick * 0.95 + (j - 1) * 0.02, y, -0.19 + 0.2 * smooth(0, 0.8, t) + Math.sin(a * 2) * thick * 0.5)); } L.add(pts, () => vec(s * 0.3, 0, 1), 0.027, 0.036, 1.05, 0.5, 6, 0.9); }
  return L.build();
}
function growBeard(color: string, full: boolean, seed: number) {
  const r = dice(seed), L = new Locks(lin(color), r);
  const jaw = (a: number, v: number) => { const w = 0.285 - 0.06 * v, y = mix(0.33, 0.03, v) + 0.03 * Math.cos(a * 1.4); return vec(Math.sin(a) * w, y, Math.cos(a) * (0.33 - 0.05 * v) + 0.045 - 0.05 * Math.abs(Math.sin(a))); };
  if (full) for (let i = 0; i < 300; i++) { const a = (r() * 2 - 1) * 1.62, v = r(); if (Math.abs(a) < 0.56 && v < 0.74 - Math.abs(a) * 0.3) continue; const p = jaw(a, v), d = vec(Math.sin(a) * 0.35, -1, Math.cos(a) * 0.5), pts: V3[] = []; for (let q = 0; q < 6; q++) pts.push(p.clone().addScaledVector(d, (q / 5) * (0.1 + 0.07 * r() * (1 - Math.abs(a) / 1.9))).add(vec(Math.sin(q + i) * 0.006, 0, 0.012 * q * (1 - q / 7)))); L.add(pts, (x) => vec(x.x, 0.1, x.z).normalize(), 0.026, 0.015, 1, 0.12, 6); }
  for (let i = 0; i < 54; i++) { const s = i % 2 ? 1 : -1, t = r(), p = vec(s * (0.012 + t * 0.055), 0.262 + r() * 0.03, 0.408 - t * 0.02), pts: V3[] = []; for (let q = 0; q < 7; q++) { const k = q / 6; pts.push(p.clone().add(vec(s * k * 0.11, -0.05 * k * k - 0.01 * k, -0.07 * k * k))); } L.add(pts, () => vec(0, 0.2, 1), 0.017, 0.013, 1, 0.12, 6); }
  return L.build();
}

/* --------------------------------- head --------------------------------- */

type HeadKit = { group: THREE.Group; face: THREE.Mesh; brows: THREE.Mesh[]; lids: THREE.Object3D[]; low: THREE.Object3D[]; eyes: THREE.Object3D[]; jaw: THREE.Group; hair: THREE.Object3D | null; hat: THREE.Object3D | null };
function buildHead(spec: PersonSpec, seed: number, skin: THREE.Material, hairM: THREE.Material): HeadKit {
  const r = dice(seed + 5), no = spec.nose ?? 1, jw = spec.jaw ?? 1, fem = spec.female ?? 0, kid = clamp((6 - (spec.heads ?? 6)) / 1.4), old = spec.age ?? 0, lips = spec.lips ?? 1, E = { x: 0.153, y: 0.497, z: 0.236, r: 0.11 + 0.006 * kid };
  const curve = (ys: number[], zs: number[], w: number) => [-1, -0.62, -0.26, 0, 0.26, 0.62, 1].map((t) => { const a = Math.abs(t), i = a > 0.9 ? 3 : a > 0.5 ? 2 : a > 0.2 ? 1 : 0; return [t * w, ys[i], zs[i]]; });
  const upper = chain(curve([0.226, 0.231, 0.24, 0.258], [0.382, 0.378, 0.35, 0.292], 0.125), [0.006, 0.011, 0.014, 0.0135, 0.014, 0.011, 0.006].map((v) => v * (0.75 + 0.25 * lips)));
  const lower = chain(curve([0.152, 0.157, 0.184, 0.251], [0.362, 0.357, 0.336, 0.29], 0.123), [0.006, 0.014, 0.019, 0.021, 0.019, 0.014, 0.006].map((v) => v * (0.75 + 0.25 * lips)));
  const mouth = egg(0, 0.198, 0.33, 0.108, 0.036, 0.15);
  const shape = (x: number, y: number, z: number, hollow: boolean) => {
    const ax = Math.abs(x); let d = egg(0, 0.6, -0.045, 0.362, 0.4, 0.425)(x, y, z);
    d = blend(d, egg(0, 0.375, 0.062, 0.278 * (0.94 + 0.06 * jw), 0.33, 0.288)(x, y, z), 0.14);
    d = blend(d, egg(0.135 * jw, 0.185, 0.045, 0.1, 0.11, 0.17)(ax, y, z), 0.15);
    d = blend(d, egg(0, 0.082, 0.21, 0.105 * jw, 0.07, 0.085)(x, y, z), 0.13);
    d = blend(d, egg(0.168, 0.33, 0.2, 0.112 + 0.016 * kid, 0.1, 0.105)(ax, y, z), 0.09);
    d = blend(d, limb([0.05, 0.64, 0.315], [0.24, 0.63, 0.215], 0.032 * (1 - 0.4 * fem), 0.028)(ax, y, z), 0.09);
    d = carve(d, egg(E.x + 0.006, E.y, 0.372, 0.122, 0.104, 0.098)(ax, y, z), 0.045);
    d = blend(d, limb([0, 0.53, 0.312], [0, 0.375, 0.378 + 0.018 * no], 0.026, 0.034 * no)(x, y, z), 0.055);
    d = blend(d, egg(0, 0.35, 0.402 + 0.016 * no, 0.052 * no, 0.045 * no, 0.048)(x, y, z), 0.04);
    d = blend(d, egg(0.042 * no, 0.337, 0.377, 0.029 * no, 0.026, 0.034)(ax, y, z), 0.026);
    d = carve(d, egg(0.022 * no, 0.31, 0.398, 0.011, 0.011, 0.018)(ax, y, z), 0.012);
    d = blend(d, egg(0, 0.2, 0.25, 0.135, 0.105, 0.1)(x, y, z), 0.07);
    if (hollow) d = carve(d, mouth(x, y, z), 0.018);
    d = blend(d, Math.min(upper(x, y, z), lower(x, y, z)), 0.02);
    d = carve(d, limb([0.108, 0.325, 0.375], [0.152, 0.235, 0.318], 0.002 + 0.004 * old, 0.003)(ax, y, z), 0.01 + 0.042 * old);
    // Ears: a dish with a rolled rim.
    const ex = ax - 0.352, ey = y - 0.47, ez = z + 0.035, c = 0.28, lx = ex * 0.9 + ez * 0.42, lz = -ex * 0.42 + ez * 0.9, ly = ey - lz * c; let ear = egg(0.012, 0, 0, 0.026, 0.1, 0.064)(lx, ly, lz); ear = carve(ear, egg(0.036, 0.016, 0.002, 0.022, 0.066, 0.038)(lx, ly, lz), 0.016); ear = blend(ear, egg(0.012, -0.078, 0.014, 0.02, 0.03, 0.026)(lx, ly, lz), 0.02); d = blend(d, ear, 0.022);
    return blend(d, limb([0, 0.2, -0.09], [0, -0.3, -0.125], 0.148 - 0.022 * fem, 0.155 - 0.024 * fem)(x, y, z), 0.07);
  };
  const head: Field = (x, y, z) => shape(x, y, z, true);
  const S = lin(spec.skin), dark = S.map((v, i) => v * [0.72, 0.5, 0.46][i]), rose = [Math.min(1, S[0] * 1.08 + 0.03), S[1] * 0.68, S[2] * 0.66], lipC = S.map((v, i) => mix(v * [0.88, 0.6, 0.58][i], [0.62, 0.12, 0.13][i], 0.06 + 0.46 * fem)), inside = [0.13, 0.012, 0.014];
  const geo = sculpt(head, [-0.42, -0.24, -0.5], [0.42, 1.03, 0.5], 0.0185 * (spec.detail ?? 1), { reach: 0.13, around: (x, y, z) => shape(x, y, z, false), calm: (x, y, z) => (shape(x, y, z, false) < -0.02 ? 1 : 1 - 0.92 * bell(len3(x * 0.72, y - 0.215, z - 0.34), 0.21)), color: (x, y, z) => {
    const ax = Math.abs(x); let c = S.slice(); const to = (q: number[], k: number) => { c = c.map((v, i) => mix(v, q[i], clamp(k))); };
    to(rose, 0.5 * bell(len3(ax - 0.175, y - 0.345, z - 0.27), 0.11) + 0.42 * bell(len3(x, y - 0.345, z - 0.45), 0.055) + 0.4 * bell(ax - 0.37, 0.03) * bell(y - 0.47, 0.12)); to(dark, 0.3 * bell(len3(ax - E.x, y - E.y, z - 0.33), 0.085));
    if (spec.beard) to(lin(spec.beard).map((v, i) => mix(v, S[i], 0.35)), 0.75 * smooth(0.34, 0.24, y) * smooth(-0.1, 0.1, z) * (1 - bell(len3(x, y - 0.2, z - 0.36), 0.1)));
    to(lipC, smooth(0.008, -0.004, Math.min(upper(x, y, z), lower(x, y, z))) * smooth(0.24, 0.31, z) * smooth(0.125, 0.085, ax)); if (mouth(x, y, z) < 0.02 && z > 0.1) to(inside, smooth(-0.024, -0.05, shape(x, y, z, false))); return c; } });
  // Expressions are displacements of the one sculpture, so nothing ever pops.
  const P = geo.attributes.position, N = P.count, base = P.array as Float32Array, moves: Record<string, (x: number, y: number, z: number) => number[]> = {
    open: (x, y, z) => { const w = smooth(0.215, 0.165, y) * smooth(-0.12, 0.16, z), c = bell(x, 0.1) * bell(y - 0.235, 0.03) * smooth(0.28, 0.34, z); return [-x * 0.1 * w, -0.088 * w + 0.014 * c, -0.03 * w]; },
    close: (x, y, z) => { const w = smooth(0.215, 0.18, y) * smooth(0.02, 0.1, y + 0.03) * smooth(0.12, 0.28, z), arch = clamp(1 - (x * x) / 0.0148); return [0, 0.064 * w * arch + 0.01 * w * bell(y - 0.14, 0.05) * arch - 0.012 * bell(y - 0.24, 0.025) * arch * smooth(0.28, 0.34, z), 0.008 * w * arch]; },
    smile: (x, y, z) => { const s = Math.sign(x), ax = Math.abs(x), w = bell(len3(ax - 0.12, y - 0.212, (z - 0.3) * 0.7), 0.075), c = bell(len3(ax - 0.17, y - 0.335, z - 0.26), 0.1); return [s * (0.03 * w + 0.006 * c), 0.036 * w + 0.02 * c, -0.012 * w + 0.016 * c]; },
    round: (x, y, z) => { const ax = Math.abs(x), w = bell(len3(ax - 0.1, y - 0.2, (z - 0.31) * 0.6), 0.075), f = bell(len3(x, y - 0.195, 0), 0.12) * smooth(0.25, 0.33, z); return [-Math.sign(x) * 0.052 * w, 0, 0.022 * f]; },
  };
  const names = Object.keys(moves), plain = geo.clone(); plain.computeVertexNormals(); const pn = plain.attributes.normal.array as Float32Array; geo.morphTargetsRelative = true; geo.morphAttributes.position = []; geo.morphAttributes.normal = [];
  for (const k of names) { const d = new Float32Array(N * 3), g = plain.clone(), gp = g.attributes.position.array as Float32Array; for (let i = 0; i < N; i++) { const m = moves[k](base[i * 3], base[i * 3 + 1], base[i * 3 + 2]); for (let q = 0; q < 3; q++) { d[i * 3 + q] = m[q]; gp[i * 3 + q] += m[q]; } } g.computeVertexNormals(); const gn = g.attributes.normal.array as Float32Array, dn = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) dn[i] = gn[i] - pn[i]; geo.morphAttributes.position.push(new THREE.BufferAttribute(d, 3)); geo.morphAttributes.normal.push(new THREE.BufferAttribute(dn, 3)); g.dispose(); } plain.dispose();
  const group = new THREE.Group(), face = new THREE.Mesh(geo, skin); face.morphTargetInfluences = [0, 0, 0, 0]; group.add(face);
  const solid = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = group) => { const k = new THREE.Mesh(g, m); k.castShadow = k.receiveShadow = true; to.add(k); return k; };

  // Eyes: a wet white, a dished iris and a clear cornea that catches the lights.
  const iris = document.createElement("canvas"); iris.width = iris.height = 256; { const c = iris.getContext("2d")!; const e = new THREE.Color(spec.eyes ?? "#4a2f1c"), css = (k: number) => `#${e.clone().multiplyScalar(k).getHexString()}`; c.fillStyle = "#f3ece6"; c.fillRect(0, 0, 256, 256); const g = c.createRadialGradient(128, 128, 10, 128, 128, 122); g.addColorStop(0, css(2.1)); g.addColorStop(0.55, css(1.5)); g.addColorStop(0.86, css(0.6)); g.addColorStop(1, "#160d0a"); c.fillStyle = g; c.beginPath(); c.arc(128, 128, 124, 0, TAU); c.fill(); for (let i = 0; i < 150; i++) { const a = r() * TAU, l = 60 + r() * 52; c.strokeStyle = i % 2 ? css(1.9) : css(0.45); c.globalAlpha = 0.24; c.lineWidth = 1.6; c.beginPath(); c.moveTo(128 + Math.cos(a) * 46, 128 + Math.sin(a) * 46); c.lineTo(128 + Math.cos(a) * l, 128 + Math.sin(a) * l); c.stroke(); } c.globalAlpha = 1; c.fillStyle = "#050304"; c.beginPath(); c.arc(128, 128, 58, 0, TAU); c.fill(); }
  const it = new THREE.CanvasTexture(iris); it.colorSpace = THREE.SRGBColorSpace; it.anisotropy = 8; const white = new THREE.MeshPhysicalMaterial({ color: "#f4ece6", roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.1 }), irisM = new THREE.MeshStandardMaterial({ map: it, roughness: 0.5 }), cornea = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.02, transparent: true, opacity: 0.05, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false });
  const eyes: THREE.Object3D[] = [], lids: THREE.Object3D[] = [], low: THREE.Object3D[] = [], brows: THREE.Mesh[] = [], lashM = new THREE.MeshStandardMaterial({ color: "#1a100c", roughness: 0.8 });
  const lidShell = (R: number, dome: number) => { const pts: THREE.Vector2[] = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * (Math.PI / 2 + dome); pts.push(new THREE.Vector2(Math.sin(a) * R, Math.cos(a) * R)); } const e = Math.PI / 2 + dome; pts.push(new THREE.Vector2(Math.sin(e + 0.05) * (R - 0.004), Math.cos(e + 0.05) * (R - 0.004)), new THREE.Vector2(Math.sin(e) * (R - 0.009), Math.cos(e) * (R - 0.009))); const g = new THREE.LatheGeometry(pts.reverse(), 26), c: number[] = []; const q = S.map((v, i) => v * [0.94, 0.8, 0.78][i]); for (let i = 0; i < g.attributes.position.count; i++) c.push(...q); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); return g; };
  for (const s of [-1, 1]) {
    const socket = new THREE.Group(); socket.position.set(s * E.x, E.y, E.z); group.add(socket); const eye = new THREE.Group(); socket.add(eye); const ball = new THREE.Mesh(new THREE.SphereGeometry(E.r, 26, 18), white); ball.receiveShadow = true; eye.add(ball);
    const disc = new THREE.SphereGeometry(E.r * 1.02, 30, 8, 0, TAU, 0, 0.62), uv = disc.attributes.uv, dp = disc.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + dp.getX(i) / (E.r * 1.004 * Math.sin(0.62)) / 2, 0.5 + dp.getZ(i) / (E.r * 1.004 * Math.sin(0.62)) / 2); disc.rotateX(Math.PI / 2); eye.add(new THREE.Mesh(disc, irisM)); const cap = new THREE.Mesh(new THREE.SphereGeometry(E.r * 0.7, 22, 8, 0, TAU, 0, 0.98).rotateX(Math.PI / 2).translate(0, 0, E.r * 0.42), cornea); cap.renderOrder = 3; eye.add(cap); eyes.push(eye);
    const up = new THREE.Group(), lo = new THREE.Group(); socket.add(up, lo); up.rotation.order = lo.rotation.order = "ZYX"; solid(lidShell(E.r * 1.085, 0), skin, up); solid(lidShell(E.r * 1.045, 0).rotateX(Math.PI), skin, lo);
    const rim = new THREE.TorusGeometry(E.r * 1.07, 0.0042 + 0.0034 * (spec.lash ?? 0), 6, 30, Math.PI).rotateX(Math.PI / 2); up.add(new THREE.Mesh(rim, lashM)); if (spec.lash) for (let i = 0; i < 9; i++) { const a = 0.45 + (i / 8) * 2.25, l = 0.03 + 0.016 * (s > 0 ? 1 - i / 8 : i / 8), g = new THREE.ConeGeometry(0.0034, l, 5).translate(0, l / 2, 0); const k = new THREE.Mesh(g, lashM); k.position.set(Math.cos(a) * E.r * 1.08, 0, Math.sin(a) * E.r * 1.08); k.quaternion.setFromUnitVectors(vec(0, 1, 0), vec(Math.cos(a) * 0.8, 0.5, Math.sin(a)).normalize()); up.add(k); } up.userData.side = s; lids.push(up); low.push(lo);
    const bl = new Locks((spec.age ?? 0) > 0.6 ? lin(spec.hair) : lin(spec.hair).map((v) => v * 0.8), r), th = (spec.brow ?? 1) * (1 - 0.35 * fem); for (let i = 0; i < 34; i++) { const t = i / 33, x = s * mix(0.06, 0.25, t), y = 0.655 + 0.034 * Math.sin(Math.PI * Math.min(1, t * 1.25)) - 0.018 * t, z = mix(0.366, 0.248, t * t * 0.55 + t * 0.45), d = vec(s * (0.5 + t), 0.75 - 1.1 * t, -0.35 * t), pts: V3[] = []; for (let q = 0; q < 5; q++) pts.push(vec(x, y - 0.012 * (1 - t), z).addScaledVector(d, (q / 4) * 0.042)); bl.add(pts, () => vec(s * t * 0.5, 0.2, 1), 0.0165 * th, 0.0105 * th, 1.1, 0.15, 4); } brows.push(solid(bl.build(), hairM));
  }

  const jaw = new THREE.Group(); group.add(jaw); const teeth = new THREE.MeshPhysicalMaterial({ color: "#e9dfd0", roughness: 0.3, clearcoat: 0.35 }), gum = new THREE.MeshPhysicalMaterial({ color: "#b8473f", roughness: 0.3, clearcoat: 0.6 });
  const row = (y: number, h: number, R: number, cz: number, to: THREE.Object3D) => { const w = new THREE.CylinderGeometry(R, R * 0.97, h, 56, 1, true, -1.12, 2.24), p = w.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 - 0.05 * Math.pow(Math.abs(Math.sin(a * 7)), 24); p.setXYZ(i, p.getX(i) * k, p.getY(i) + y - -0.03 * (1 - Math.cos(a)), p.getZ(i) * k * 1.12 + cz); } w.computeVertexNormals(); const m = solid(w, teeth, to); m.castShadow = false; (m.material as THREE.Material).side = THREE.DoubleSide; };
  row(0.226, 0.046, 0.098, 0.212, group); row(0.136, 0.026, 0.088, 0.215, jaw); const tongue = solid(new THREE.SphereGeometry(1, 24, 16).scale(0.06, 0.02, 0.1).translate(0, 0.135, 0.235), gum, jaw); tongue.castShadow = false;

  const hatted = spec.hat && spec.hat.kind !== "band", hairG = growHair(spec, seed, Boolean(hatted)); let hair: THREE.Object3D | null = null;
  if (hairG) { hair = new THREE.Group(); solid(hairG, hairM, hair); const capC = lin(spec.hair).map((v) => v * 0.36); const cap = sculpt((x, y, z) => { const a = Math.atan2(x, z), d = egg(0, 0.6, -0.045, 0.376, 0.416, 0.44)(x, y, z); return Math.max(d, hairline(a) + 0.012 - y); }, [-0.42, 0.16, -0.52], [0.42, 1.06, 0.44], 0.034, { color: () => capC }); cap.setAttribute("uv", new THREE.Float32BufferAttribute(Array.from({ length: cap.attributes.position.count }, (_, i) => [cap.attributes.position.getX(i) * 3, cap.attributes.position.getY(i) * 3 + cap.attributes.position.getZ(i)]).flat(), 2)); solid(cap, hairM, hair); group.add(hair); }
  if (spec.beard) solid(growBeard(spec.beard, true, seed + 2), hairM, jaw); if (spec.moustache) solid(growBeard(spec.moustache, false, seed + 3), hairM);
  if (spec.ribbon) { const m = new THREE.MeshPhysicalMaterial({ color: spec.ribbon, roughness: 0.45, sheen: 1, sheenColor: new THREE.Color(spec.ribbon), side: THREE.DoubleSide }); for (const s of [-1, 1]) { const at = spec.style === "buns" ? vec(s * 0.25, 0.97, -0.02) : vec(s * 0.412, -0.5, 0.008), b = new THREE.Group(); b.position.copy(at); for (const k of [-1, 1]) { const loop = new THREE.TorusGeometry(0.055, 0.021, 8, 24).scale(1.15, 0.75, 0.9); const q = solid(loop, m, b); q.position.set(k * 0.066, 0.012, 0); q.rotation.z = k * 0.35; const tail = solid(new THREE.PlaneGeometry(0.045, 0.13, 1, 4).translate(0, -0.065, 0), m, b); tail.rotation.z = k * 0.35; tail.position.z = 0.014; } solid(new THREE.SphereGeometry(0.028, 16, 12), m, b); (hair ?? group).add(b); } }
  if (spec.glasses) { const m = new THREE.MeshPhysicalMaterial({ color: spec.glasses, roughness: 0.22, clearcoat: 1 }), lens = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.02, transparent: true, opacity: 0.045, clearcoat: 1, depthWrite: false }); for (const s of [-1, 1]) { const ring = solid(new THREE.TorusGeometry(0.132, 0.0125, 8, 36).scale(1.02, 0.96, 1), m); ring.position.set(s * 0.156, 0.49, 0.4); ring.rotation.y = s * 0.17; const g = new THREE.Mesh(new THREE.CircleGeometry(0.128, 36).scale(1.02, 0.96, 1), lens); g.position.copy(ring.position); g.rotation.copy(ring.rotation); g.renderOrder = 4; group.add(g); solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([vec(s * 0.287, 0.51, 0.372), vec(s * 0.352, 0.512, 0.24), vec(s * 0.372, 0.51, 0), vec(s * 0.362, 0.47, -0.07)]), 20, 0.009, 8), m); } solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([vec(-0.03, 0.5, 0.421), vec(0, 0.518, 0.43), vec(0.03, 0.5, 0.421)]), 10, 0.01, 8), m); }
  let hat: THREE.Object3D | null = null;
  if (spec.hat) {
    hat = new THREE.Group(); group.add(hat); const { kind, color, trim = "#ffffff" } = spec.hat, paint = (g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => string = () => color) => { const p = g.attributes.position, c: number[] = []; for (let i = 0; i < p.count; i++) c.push(...lin(f(p.getX(i), p.getY(i), p.getZ(i)))); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); return g; }; const lathe = (pts: number[][], seg = 52) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(20), seg).scale(0.96, 1, 1.1).translate(0, 0, -0.045);
    if (kind === "beanie") { const m = clothMaterial({ color, cloth: "wool" }), rib = (g: THREE.BufferGeometry, k: number) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i) + 0.045), q = 1 + k * Math.abs(Math.sin(a * 21)); p.setX(i, p.getX(i) * q); p.setZ(i, (p.getZ(i) + 0.045) * q - 0.045); } g.computeVertexNormals(); return g; }; solid(paint(rib(lathe([[0.392, 0.72], [0.404, 0.84], [0.37, 0.98], [0.25, 1.1], [0.1, 1.15], [0.001, 1.155]], 130), 0.014), (_, y) => (Math.floor(y * 22) % 3 === 0 ? trim : color)), m, hat); solid(paint(rib(lathe([[0.39, 0.665], [0.426, 0.675], [0.434, 0.73], [0.428, 0.79], [0.4, 0.802]], 130), 0.026)), m, hat); }
    else if (kind === "bucket") { const m = clothMaterial({ color, cloth: "cotton" }); solid(paint(lathe([[0.39, 0.805], [0.372, 0.93], [0.35, 1.05], [0.315, 1.1], [0.2, 1.122], [0.001, 1.125]])), m, hat); solid(paint(lathe([[0.385, 0.778], [0.46, 0.745], [0.566, 0.698], [0.582, 0.7], [0.57, 0.715], [0.47, 0.765], [0.388, 0.8]])), m, hat); solid(paint(lathe([[0.389, 0.805], [0.397, 0.815], [0.39, 0.875], [0.381, 0.882]]), () => trim), m, hat); }
    else if (kind === "cap") { const m = clothMaterial({ color, cloth: "cotton" }); solid(paint(lathe([[0.392, 0.735], [0.402, 0.82], [0.378, 0.95], [0.28, 1.06], [0.13, 1.105], [0.001, 1.112]])), m, hat); solid(new THREE.SphereGeometry(0.02, 14, 10).translate(0, 1.113, -0.045), m, hat).geometry.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(165 * 3).fill(0.5), 3)); const v = sculpt((x, y, z) => { const e = len2(x / 0.335, (z - 0.28) / 0.4) - 1, top = 0.775 - 0.9 * x * x - 0.16 * (z - 0.34); return blend(Math.max(e * 0.33, Math.abs(y - top) - 0.008, 0.26 - z), 1, 0.01); }, [-0.38, 0.55, 0.22], [0.38, 0.86, 0.72], 0.0125, { color: () => lin(trim === "#ffffff" ? color : trim) }); solid(v, m, hat); }
    else { const m = clothMaterial({ color, cloth: "cotton" }); solid(paint(new THREE.TorusGeometry(1, 0.05, 12, 90).scale(0.405, 0.445, 0.62).rotateX(-0.16).translate(0, 0.62, 0.01)), m, hat); }
  }
  face.castShadow = face.receiveShadow = true;
  return { group, face, brows, lids, low, eyes, jaw, hair, hat };
}

/** Joins sibling meshes that share a material, so a person is a few dozen draws instead of hundreds. */
function fuse(root: THREE.Object3D) {
  const groups: THREE.Object3D[] = []; root.traverse((g) => { if (g.children.length > 1) groups.push(g); });
  for (const g of groups) { const by = new Map<THREE.Material, THREE.Mesh[]>(); for (const c of g.children) { const m = c as THREE.Mesh; if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || m.morphTargetInfluences?.length || m.children.length || !m.geometry.index) continue; const q = m.material as THREE.Material, l = by.get(q); if (l) l.push(m); else by.set(q, [m]); }
    for (const list of by.values()) { if (list.length < 2) continue; const names = Object.keys(list[0].geometry.attributes).filter((a) => list.every((m) => m.geometry.attributes[a])), data: Record<string, number[]> = Object.fromEntries(names.map((a) => [a, []])), ix: number[] = []; let base = 0;
      for (const m of list) { m.updateMatrix(); const k = m.geometry.clone().applyMatrix4(m.matrix); for (const a of names) { const q = k.attributes[a].array; for (let i = 0; i < q.length; i++) data[a].push(q[i]); } const j = k.index!.array; for (let i = 0; i < j.length; i++) ix.push(j[i] + base); base += k.attributes.position.count; k.dispose(); m.geometry.dispose(); g.remove(m); }
      const geo = new THREE.BufferGeometry(); for (const a of names) geo.setAttribute(a, new THREE.Float32BufferAttribute(data[a], a === "uv" ? 2 : a === "edge" ? 1 : 3)); geo.setIndex(ix); const f = list[0], m = new THREE.Mesh(geo, f.material); m.castShadow = f.castShadow; m.receiveShadow = f.receiveShadow; m.renderOrder = f.renderOrder; g.add(m); } }
}

/* --------------------------------- person --------------------------------- */

const UP = vec(0, 1, 0), DOWN = vec(0, -1, 0);
export const OPEN_HAND = [0.05, 0.06, 0.03, 0.06, 0.1], SOFT_HAND = [0.25, 0.3, 0.36, 0.42, 0.48];
/** Where an elbow or knee goes so that the far end lands on the target. */
export function reach(a: V3, target: V3, l1: number, l2: number, pole: V3) { const d = target.clone().sub(a), len = clamp(d.length(), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.9985); d.normalize(); const cos = (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return { mid: a.clone().addScaledVector(d, l1 * cos).addScaledVector(side, l1 * Math.sqrt(Math.max(0, 1 - cos * cos))), end: a.clone().addScaledVector(d, len) }; }

export class Person {
  root = new THREE.Group();
  head!: HeadKit;
  spec: PersonSpec;
  size: { h: number; head: number; hip: number; chin: number; sh: number; shX: number; arm: number; fore: number; hand: number; thigh: number; shin: number; hipX: number; ankle: number };
  /** Everything this person allocated, for disposal. */
  mats: THREE.Material[] = [];
  top!: THREE.MeshPhysicalMaterial;
  low!: THREE.MeshPhysicalMaterial;
  private bones: Record<string, THREE.Bone> = {};
  private rest: Record<string, V3> = {};
  private hands: { group: THREE.Group; fingers: THREE.Bone[][] }[] = [];
  private shoes: THREE.Object3D[] = [];
  private skirt: { mesh: THREE.Mesh; cols: number; rows: number; r0: number; r1: number; len: number } | null = null;
  private sway = { x: 0, z: 0, vx: 0, vz: 0, last: vec(), ready: false };

  constructor(spec: PersonSpec, private seed = 1) {
    this.spec = spec; const h = spec.height, head = h / (spec.heads ?? 6), kid = clamp((6 - (spec.heads ?? 6)) / 1.4), b = spec.build ?? 1, fem = spec.female ?? 0, hip = h * mix(0.485, 0.43, kid), chin = h - head, sh = chin - h * mix(0.05, 0.03, kid), ankle = h * 0.046;
    this.size = { h, head, hip, chin, sh, shX: h * mix(0.118, 0.1, Math.max(fem * 0.75, kid * 0.6)) * (0.55 + 0.45 * b), arm: h * mix(0.162, 0.15, kid), fore: h * mix(0.146, 0.138, kid), hand: h * mix(0.104, 0.108, kid), thigh: (hip - ankle) * 0.505, shin: (hip - ankle) * 0.505, hipX: h * 0.054 * (0.7 + 0.3 * b), ankle };
  }

  /** Sculpts the person, resting between parts so the page stays responsive. */
  async build(pause: () => Promise<void> | void = () => {}) {
    const { spec, size: z } = this, h = z.h, b = spec.build ?? 1, fem = spec.female ?? 0, kid = clamp((6 - (spec.heads ?? 6)) / 1.4), belly = (spec.belly ?? 0) * h, T = spec.top, L = spec.bottom, dress = L.kind === "dress", D = (spec.detail ?? 1) * 0.0078 * h * (kid > 0.5 ? 1.15 : 1);
    const skin = skinMaterial(), hairM = hairMaterial(), loose = (T.loose ?? 1) * h; this.top = clothMaterial(T, [z.shX, z.sh - 0.027 * h]); this.low = clothMaterial(L); this.mats.push(skin, hairM, this.top, this.low);
    const names = ["hips", "spine", "chest", "armL", "foreL", "armR", "foreR", "thighL", "shinL", "thighR", "shinR"], A = 0.5, ca = Math.cos(A), sa = Math.sin(A), J = (k: number, l: number) => [k * (z.shX + ca * l), z.sh - 0.027 * h - sa * l, 0];
    const waist = mix(z.hip, z.sh, 0.3), seg: Record<string, [number[], number[]]> = { hips: [[0, z.hip - 0.02 * h, 0], [0, z.hip + 0.03 * h, 0]], spine: [[0, waist, 0], [0, waist + 0.05 * h, 0]], chest: [[0, mix(z.hip, z.sh, 0.62), 0], [0, z.sh, 0]] };
    for (const [n, k] of [["L", -1], ["R", 1]] as const) { seg[`arm${n}`] = [J(k, 0), J(k, z.arm)]; seg[`fore${n}`] = [J(k, z.arm), J(k, z.arm + z.fore)]; seg[`thigh${n}`] = [[k * z.hipX, z.hip, 0], [k * z.hipX, z.hip - z.thigh, 0]]; seg[`shin${n}`] = [[k * z.hipX, z.hip - z.thigh, 0], [k * z.hipX, z.ankle, 0]]; }
    for (const n of names) { const q = new THREE.Bone(); this.rest[n] = vec(...(seg[n][0] as [number, number, number])); q.position.copy(this.rest[n]); this.bones[n] = q; this.root.add(q); } this.root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(names.map((n) => this.bones[n]));
    const wear = (geo: THREE.BufferGeometry, mat: THREE.Material, on: string[], power = 4) => { const p = geo.attributes.position, si = new Uint16Array(p.count * 4), sw = new Float32Array(p.count * 4), fs = on.map((n) => limb(seg[n][0], seg[n][1], 0, 0)), ix = on.map((n) => names.indexOf(n)); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), zz = p.getZ(i), ux = Math.abs(x) - z.shX, uy = z.sh - 0.027 * h - y, down = ux * ca + uy * sa, inArm = smooth(0.085 * h, 0.05 * h, Math.abs(ux * -sa + uy * ca)) * smooth(-0.045 * h, 0.03 * h, down), w = fs.map((f, k) => { let q = 1 / Math.pow(Math.max(0.012 * h, f(x, y, zz)), power); const n = on[k]; if (n.startsWith("arm") || n.startsWith("fore")) q *= inArm + 1e-7; else if (n === "chest" || n === "spine" || n === "hips") q *= 1 - 0.985 * inArm * smooth(0, 0.055 * h, down); if ((n.endsWith("L") && x > 0) || (n.endsWith("R") && x < 0)) q *= 0.001; return [ix[k], q]; }).sort((a, c) => c[1] - a[1]); let t = 0; for (let k = 0; k < 4; k++) t += w[k]?.[1] ?? 0; for (let k = 0; k < 4; k++) { si[i * 4 + k] = w[k]?.[0] ?? 0; sw[i * 4 + k] = (w[k]?.[1] ?? 0) / t; } } geo.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4)); geo.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4)); const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.root.add(m); m.bind(skeleton); return m; };

    // Torso cross-sections from hips (0) to shoulders (1): half width, half depth, forward shift.
    const row = (t: number, m: number[], f: number[], k: number[]) => [t, ...[0, 1, 2].map((i) => mix(mix(m[i], f[i], fem), k[i], kid) * h * (i < 2 ? 0.6 + 0.4 * b : 1))];
    const prof = table([row(-0.16, [0.088, 0.066, -0.006], [0.094, 0.068, -0.008], [0.074, 0.06, 0]), row(0.06, [0.092, 0.066, -0.004], [0.096, 0.067, -0.006], [0.078, 0.063, 0.002]), row(0.34, [0.085, 0.06, 0.002], [0.07, 0.053, 0.002], [0.078, 0.066, 0.008]), row(0.62, [0.1, 0.067, 0.002], [0.083, 0.06, 0.005], [0.077, 0.062, 0.003]), row(0.84, [0.106, 0.064, -0.002], [0.082, 0.054, 0], [0.075, 0.055, 0]), row(0.96, [0.088, 0.046, -0.006], [0.07, 0.041, -0.006], [0.064, 0.042, 0]), row(1.04, [0.052, 0.038, -0.008], [0.042, 0.034, -0.008], [0.042, 0.036, 0]), row(1.12, [0.036, 0.033, -0.01], [0.031, 0.03, -0.01], [0.034, 0.032, -0.004])]);
    const torso = (grow: number): Field => (x, y, q) => { const t = (y - z.hip) / (z.sh - z.hip), bl = belly * bell(t - 0.3, 0.3), rx = prof(t, 1) + grow + bl * 0.5, rz = prof(t, 2) + grow + bl * 0.55, c = prof(t, 3) + bl * 0.5, a = Math.abs(x) / rx, d = Math.abs(q - c) / rz, k = Math.pow(Math.pow(a, 2.35) + Math.pow(d, 2.35), 1 / 2.35); return (k - 1) * Math.min(rx, rz) * 0.96; };
    const bust: Field = (x, y, q) => egg(0.038 * h, z.sh - 0.088 * h, 0.036 * h, 0.034 * h, 0.034 * h, 0.03 * h)(Math.abs(x), y, q);
    const armF = (k: number, r0: number, r1: number, r2: number, to = 1): Field => { const e = z.arm + z.fore, a = J(k, -0.02 * h), m = J(k, z.arm), w = J(k, to > z.arm / e ? e * to : z.arm); return to <= z.arm / e ? limb(a, J(k, e * to), r0, mix(r0, r1, (to * e) / z.arm)) : (x, y, q) => blend(limb(a, m, r0, r1)(x, y, q), limb(m, w, r1, r2)(x, y, q), 0.012 * h); };
    const fold = (x: number, y: number, q: number, a: number) => a * h * (Math.sin((y * 62 + Math.abs(x) * 34 + Math.sin(q * 40 + x * 22) * 1.3) / h) * 0.55 + Math.sin((y * 30 - x * 46 + q * 26) / h + 2) * 0.45);

    // Skin that shows: neck and arms.
    const S = lin(spec.skin), girth = (0.7 + 0.3 * b) * (1 - 0.16 * fem), ar = [0.0275, 0.0225, 0.0155].map((v) => v * h * girth * (1 + 0.1 * kid));
    const bodyF: Field = (x, y, q) => { const ax = Math.abs(x); let d = blend(torso(-0.006 * h)(x, y, q), limb([0, z.sh - 0.01 * h, -0.008 * h], [0, z.chin + 0.02 * h, -0.02 * h], 0.036 * h * (1 - 0.14 * fem), 0.033 * h * (1 - 0.14 * fem))(x, y, q), 0.03 * h); d = blend(d, armF(1, ar[0] * 1.15, ar[1], ar[2])(ax, y, q), 0.022 * h); return d; };
    const e = z.arm + z.fore, span = z.shX + ca * e + 0.03 * h;
    wear(sculpt(bodyF, [-span, Math.min(mix(z.hip, z.sh, 0.55), z.sh - 0.027 * h - sa * e - 0.05 * h), -0.1 * h], [span, z.chin + 0.02 * h, 0.1 * h], D * 1.05, { reach: 0.06 * h, color: (_, y) => S.map((v) => v * (y > z.sh ? 0.9 : 1)) }), skin, ["spine", "chest", "armL", "foreL", "armR", "foreR"]); await pause();

    // Legs, which the hem of a shirt has to clear.
    const legC = spec.legs ? lin(spec.legs) : S, Lc = lin(L.color), bare = L.kind === "skirt" || dress || L.kind === "shorts", hx = z.hipX, legR = [0.046, 0.032, 0.025, 0.019].map((v) => v * h * (0.72 + 0.28 * b) * (1 - 0.06 * kid));
    const legF = (g: number, flare: number): Field => (x, y, q) => { const ax = Math.abs(x), k = (z.hip - y) / (z.hip - z.ankle), r = k < 0.5 ? mix(legR[0], legR[1], smooth(0, 0.5, k)) : mix(legR[1], legR[3], smooth(0.5, 1, k)) + 0.006 * h * bell(k - 0.66, 0.12), sz = -0.006 * h * bell(k - 0.68, 0.14); return Math.max(len2(ax - hx - 0.002 * h * k, q - sz) - r - g - flare * k, z.ankle * 0.55 - y, y - z.hip - 0.02 * h); };
    // Top: cut loose over the body, with a proper neckline, hem and folds.
    const sl = T.sleeve ?? 1, cuffAt = sl, neckR = (T.neck === "hood" ? 0.05 : fem ? 0.057 : T.neck === "shirt" ? 0.048 : 0.06) * h, gr = 0.009 * loose, hemY = dress || L.kind === "skirt" || L.kind === "dungarees" ? z.hip + 0.03 * h : z.hip - 0.055 * h * (T.loose ?? 1);
    const slF = armF(1, ar[0] * 1.3 + gr * (sl < 0.6 ? 1.35 : 1), ar[1] + gr * (sl < 0.6 ? 1.7 : 1.05), ar[2] + gr * 0.9, Math.min(0.985, cuffAt));
    const neckCut: Field = T.neck === "round" ? (x, y, q) => len3(x / 1.06, (y - z.sh - 0.035 * h) * 0.82, q - 0.018 * h) - 0.066 * h : (x, y, q) => limb([0, z.sh - 0.004 * h, 0.012 * h], [0, z.sh + 0.1 * h, -0.03 * h], neckR * 0.96, neckR * 1.05)(x, y, q);
    let cut = true;
    const topF: Field = (x, y, q) => { const ax = Math.abs(x), t = (y - z.hip) / (z.sh - z.hip); let d = torso(gr + 0.004 * h * smooth(0.4, 0, t) - (L.kind === "dungarees" ? 0.02 * h * smooth(0.34, 0.14, t) : 0))(x, y, q); if (fem > 0.5) d = blend(d, bust(x, y, q) - gr * 0.8, 0.035 * h); d = blend(d, slF(ax, y, q), 0.03 * h); if (!dress && L.kind !== "skirt") d = blend(d, legF((0.016 - 0.07 * smooth(z.hip - 0.02 * h, z.hip + 0.07 * h, y)) * h, 0)(x, Math.min(y, z.hip - 0.005 * h), q), 0.06 * h); const along = (ax - z.shX) * ca + (z.sh - 0.027 * h - y) * sa, elbow = bell(along - z.arm, 0.05 * h), pit = bell(len2(ax - z.shX * 0.95, y - z.sh + 0.05 * h), 0.05 * h), low = smooth(0.5, 0.05, t); d += fold(x, y, q, 0.0026 * (elbow * 1.2 * smooth(0.5, 0.7, sl) + pit * 1.1 + low * 0.8 + 0.22));
      if (sl > 0.6) d -= 0.0035 * h * smooth(0.02 * h, 0.012 * h, Math.abs(along - e * cuffAt + 0.018 * h)); if (T.cloth === "knit" || T.neck === "hood") d -= 0.002 * h * smooth(0.028 * h, 0.018 * h, y - hemY);
      d = Math.max(d, hemY - y, Math.min(along - e * cuffAt, ax > z.shX ? 9 : -9)); if (T.neck === "hood" || T.neck === "shirt") d = Math.max(d, y - z.sh - 0.018 * h); if (T.neck === "hood") { const hood = (() => { const a = Math.atan2(x, q + 0.01 * h), R = 0.062 * h, cx = Math.sin(a) * R, cz = Math.cos(a) * R - 0.01 * h, cy = z.sh + (0.012 - 0.016 * Math.cos(a)) * h; return len3(x - cx, (y - cy) * 0.9, q - cz) - (0.019 - 0.008 * Math.cos(a)) * h; })(); d = blend(d, hood, 0.016 * h); }
      if (T.neck === "shirt") { const a = Math.atan2(x, q + 0.01 * h), R = 0.047 * h, cy = z.sh + 0.012 * h; let c = Math.max(Math.abs(len2(x, q + 0.01 * h) - R - 0.3 * Math.max(0, cy + 0.006 * h - y)) - 0.0042 * h, Math.abs(y - cy + 0.01 * h * Math.cos(a)) - 0.015 * h); c = Math.max(c, 0.009 * h * smooth(0.9, 0.2, Math.abs(a)) + 0.35 * (cy - y) - ax + (Math.abs(a) < 1.5 ? 0 : -9)); d = Math.min(carve(d, limb([0, z.sh - 0.02 * h, 0.01 * h], [0, z.sh + 0.1 * h, -0.02 * h], 0.036 * h, 0.05 * h)(x, y, q), 0.006 * h), c); }
      else if (T.neck !== "hood" && cut) { const n = neckCut(x, y, q); d = Math.max(d - 0.0022 * h * smooth(0.014 * h, 0.01 * h, n), -n, y - z.sh - 0.036 * h); }
      return d; };
    const C = lin(T.color), skipTrim = T.cloth === "plaid";
    wear(sculpt(topF, [-(z.shX + ca * e * cuffAt + 0.05 * h), hemY - 0.02 * h, -0.13 * h - belly], [z.shX + ca * e * cuffAt + 0.05 * h, z.sh + 0.07 * h, 0.13 * h + belly * 1.3], D, { reach: 0.055 * h, around: (x, y, q) => Math.min(topF(x, y, q), y > z.chin - 0.03 * h ? 9 : 9, limb([0, z.chin + 0.06 * h, 0], [0, z.h, 0], 0.07 * h, 0.1 * h)(x, y, q) + 0.02 * h), color: (x, y, q) => { const along = (Math.abs(x) - z.shX) * ca + (z.sh - 0.027 * h - y) * sa, ring = T.neck === "crew" || T.neck === "round" || !T.neck ? 0.0115 * h - neckCut(x, y, q) : -1, cuff = Math.abs(x) > z.shX * 1.15 ? 0.014 * h - (e * cuffAt - along) : -1, hem = T.cloth === "knit" ? 0.026 * h - (y - hemY) : -1; return [...C, skipTrim || !T.trim ? -1 : Math.max(-0.4, Math.max(ring, cuff, hem) / h)]; } }), this.top, ["hips", "spine", "chest", "armL", "foreL", "armR", "foreR"]); await pause();
    if (T.neck !== "hood" && T.neck !== "shirt") { // a ribbed band sewn round the neckline
      const pts: V3[] = []; cut = false;
      for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, sx = Math.sin(a), sz = Math.cos(a); let p: V3 | null = null; for (let y = z.sh + 0.036 * h; y > z.sh - 0.09 * h && !p; y -= 0.002 * h) { let lo = 0, hi = 0.12 * h; if (neckCut(0, y, 0.012 * h) > 0) break; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (neckCut(sx * m, y, 0.012 * h + sz * m) < 0) lo = m; else hi = m; } if (topF(sx * lo, y, 0.012 * h + sz * lo) < 0) p = vec(sx * lo, y, 0.012 * h + sz * lo); } if (p) pts.push(p); }
      cut = true; if (pts.length > 24) { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 84, 0.0066 * h, 8, true), n = g.attributes.position.count; g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n }, () => C).flat(), 3)); g.setAttribute("edge", new THREE.Float32BufferAttribute(new Float32Array(n).fill(skipTrim || !T.trim ? -1 : 0.02), 1)); g.deleteAttribute("uv"); wear(g, this.top, ["hips", "spine", "chest", "armL", "foreL", "armR", "foreR"]); }
    }

    if (bare) { const f = legF(spec.legs ? 0.002 * h : 0, 0); wear(sculpt(f, [-0.14 * h, z.ankle * 0.4, -0.1 * h], [0.14 * h, z.hip, 0.1 * h], D * 1.15, { reach: 0.05 * h, color: () => legC }), skin, ["thighL", "shinL", "thighR", "shinR"]); await pause(); }
    if (L.kind === "trousers" || L.kind === "shorts" || L.kind === "dungarees") {
      const end = L.kind === "shorts" ? z.hip - z.thigh * 0.94 : z.ankle * 0.82, g = (L.kind === "shorts" ? 0.014 : 0.008) * h, leg = legF(g, (L.kind === "shorts" ? 0.014 : 0.009) * h), bib = L.kind === "dungarees", wy = z.hip + 0.045 * h;
      const f: Field = (x, y, q) => { const ax = Math.abs(x), k = (z.hip - y) / (z.hip - z.ankle); let d = blend(Math.max(torso(0.004 * h)(x, y, q), y - wy, z.hip - 0.075 * h - y), leg(x, y, q), 0.024 * h); d += fold(x, y, q, 0.0028 * (0.9 * bell(k - 0.5, 0.08) + 1.3 * smooth(0.84, 0.97, k) + 0.7 * bell(k - 0.06, 0.1)));
        if (bib) { const on = torso(gr + 0.0095 * h)(x, y, q), skinD = Math.max(on, -(on + 0.02 * h)), front = Math.max(wy - 0.04 * h - y, ax - 0.056 * h * (1 - 0.18 * smooth(wy, wy + 0.13 * h, y)), y - wy - 0.125 * h, -q), strap = Math.max(Math.abs(ax - 0.043 * h) - 0.0135 * h, wy + 0.1 * h - y + (q < 0 ? -0.1 * h : 0)), band = Math.max(wy - 0.03 * h - y, y - wy - 0.012 * h); d = Math.min(d, Math.max(skinD, Math.min(front, strap, band), y - z.sh - 0.02 * h)); const pocket = Math.max(torso(gr + 0.0145 * h)(x, y, q), ax - 0.031 * h, Math.abs(y - wy - 0.068 * h) - 0.026 * h, -q); d = Math.min(d, pocket); }
        return Math.max(d, end - y); };
      wear(sculpt(f, [-0.17 * h - belly, end - 0.02 * h, -0.13 * h - belly], [0.17 * h + belly, bib ? z.sh + 0.03 * h : wy + 0.02 * h, 0.14 * h + belly * 1.4], D, { reach: 0.06 * h, color: (x, y, q) => { const seam = bib ? smooth(0.0035 * h, 0.0015 * h, Math.abs(Math.abs(x) - 0.028 * h)) * step(Math.abs(y - wy - 0.068 * h) < 0.024 * h && q > 0) : 0; return Lc.map((v) => mix(v, 0.55, seam * 0.5)); } }), this.low, bib ? ["hips", "spine", "chest", "thighL", "shinL", "thighR", "shinR"] : ["hips", "thighL", "shinL", "thighR", "shinR"]); await pause();
    } else {
      const cols = 145, rows = 15, len = (L.length ?? 0.24) * h, geo = new THREE.BufferGeometry(), ix: number[] = [], col: number[] = []; geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(cols * rows * 3), 3)); geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(cols * rows * 3), 3)); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const pleat = 0.62 + 0.38 * (0.5 - 0.5 * Math.cos((c / (cols - 1)) * TAU * 16)), v = r / (rows - 1); col.push(...Lc.map((q) => q * mix(1, pleat, smooth(0, 0.5, v)))); if (r < rows - 1 && c < cols - 1) { const a = r * cols + c; ix.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1); } } geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(ix);
      const mesh = new THREE.Mesh(geo, this.low); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; this.root.add(mesh); this.skirt = { mesh, cols, rows, r0: prof(dress ? 0.3 : 0.14, 1) + gr + 0.002 * h, r1: (kid ? 0.14 : 0.15) * h + len * 0.24, len };
    }

    // Hands: one sculpture, eleven small bones.
    const H = z.hand, fx = [-0.33, -0.115, 0.1, 0.3], fl = [0.4, 0.45, 0.42, 0.33], fr = [0.098, 0.102, 0.098, 0.084];
    for (const k of [-1, 1]) {
      const t = -k, g = new THREE.Group(), fingers: THREE.Bone[][] = [], segs: [number[], number[]][] = [[[0, 0, 0], [0, 0.45 * H, 0]]], list: THREE.Bone[] = [new THREE.Bone()]; g.add(list[0]);
      const line = (a: number[], d: number[], l: number) => [a[0] + d[0] * l, a[1] + d[1] * l, a[2] + d[2] * l]; const roots = [[t * 0.2 * H, 0.16 * H, 0.03 * H], ...fx.map((x, i) => [-t * x * H * 0.92, (0.5 - Math.abs(i - 1.3) * 0.02) * H, 0])], dirs = [vec(t * 0.72, 0.66, 0.2).normalize().toArray(), ...fx.map((x) => vec(-t * x * 0.16, 1, 0).normalize().toArray())], lens = [0.44 * H, ...fl.map((l) => l * H * 1.06)];
      const fieldOf: Field[] = [];
      roots.forEach((a, i) => { const m = line(a, dirs[i], lens[i] * 0.47), q = line(a, dirs[i], lens[i]), R = (i ? fr[i - 1] : 0.118) * H; const b0 = new THREE.Bone(), b1 = new THREE.Bone(); b0.position.set(a[0], a[1], a[2]); b1.position.set(m[0] - a[0], m[1] - a[1], m[2] - a[2]); b0.add(b1); list[0].add(b0); list.push(b0, b1); segs.push([a, m], [m, q]); fingers.push([b0, b1]); const s1 = limb(a, m, R * (i ? 1 : 1.15), R * 0.94), s2 = limb(m, line(a, dirs[i], lens[i] * 0.96), R * 0.94, R * 0.74); fieldOf.push((x, y, q2) => blend(s1(x, y, q2), s2(x, y, q2), 0.02 * H)); });
      const palm: Field = (x, y, q) => { let d = blend(egg(0, 0.28 * H, 0, 0.37 * H, 0.3 * H, 0.125 * H)(x, y, q), limb([0, -0.16 * H, 0], [0, 0.06 * H, 0], ar[2] * 1.03, 0.17 * H)(x, y, q), 0.1 * H); d = blend(d, egg(t * 0.19 * H, 0.19 * H, 0.065 * H, 0.13 * H, 0.19 * H, 0.1 * H)(x, y, q), 0.07 * H); return blend(d, egg(-t * 0.2 * H, 0.2 * H, 0.05 * H, 0.11 * H, 0.2 * H, 0.085 * H)(x, y, q), 0.06 * H); };
      const f: Field = (x, y, q) => { let fd = 9; for (const a of fieldOf) fd = Math.min(fd, a(x, y, q)); return blend(palm(x, y, q), fd, 0.075 * H); }; const warm = [Math.min(1, S[0] * 1.05), S[1] * 0.8, S[2] * 0.76], inner = S.map((v, i) => Math.min(1, v * 0.72 + [0.27, 0.2, 0.17][i]));
      const geo = sculpt(f, [-0.68 * H, -0.3 * H, -0.24 * H], [0.68 * H, 1.06 * H, 0.3 * H], 0.036 * H * (spec.detail ?? 1), { reach: 0.14 * H, color: (x, y, _, n) => { const tipK = smooth(0.78, 0.98, y / H), pal = smooth(0.25, 0.8, n.z) * smooth(-0.06, 0.1, y / H) * (S[0] < 0.42 ? 0.6 : 0.22); return S.map((v, i) => mix(mix(v, warm[i], 0.5 * tipK + 0.35 * bell(y / H - 0.52, 0.07) * (n.z < 0 ? 1 : 0)), inner[i], pal)); } });
      const p = geo.attributes.position, si = new Uint16Array(p.count * 4), sw = new Float32Array(p.count * 4), fs = segs.map(([a, c]) => limb(a, c, 0, 0)); for (let i = 0; i < p.count; i++) { const w = fs.map((q, j) => [j, 1 / Math.pow(Math.max(0.012 * H, q(p.getX(i), p.getY(i), p.getZ(i)) - (j ? 0 : 0.09 * H)), 5)]).sort((a, c) => c[1] - a[1]); const s = w[0][1] + w[1][1] + w[2][1]; for (let j = 0; j < 3; j++) { si[i * 4 + j] = w[j][0]; sw[i * 4 + j] = w[j][1] / s; } } geo.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4)); geo.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
      g.updateMatrixWorld(true); const m = new THREE.SkinnedMesh(geo, skin); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); m.bind(new THREE.Skeleton(list)); this.root.add(g); this.hands.push({ group: g, fingers });
    }
    await pause();

    // Trainers.
    const Sc = lin(spec.shoes), sole = lin("#efe9dd"), F = h * mix(0.128, 0.132, kid);
    const shoeM = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 }); this.mats.push(shoeM); const a0 = -z.ankle;
    const shoeF: Field = (x, y, q) => { const yy = y - a0, zq = q / F; const w = (0.2 + 0.055 * smooth(0.1, 0.5, zq) - 0.05 * smooth(0.62, 0.8, zq)) * F; const top = mix(0.42, 0.17, smooth(-0.1, 0.56, zq)) * F; const d = Math.max((len2(x / w, (q - 0.22 * F) / (0.56 * F)) - 1) * w, 0); let u = len2(d, Math.max(0, yy - top * 0.62)) - 0.07 * F - 0.3 * top * (1 - Math.pow(clamp(d / (0.06 * F)), 2)) * 0; u = blend(u, limb([0, a0 + 0.2 * F, -0.02 * F], [0, 0.02 * h, -0.02 * F], 0.17 * F, 0.15 * F)(x, y, q), 0.08 * F); const so = Math.max((len2(x / (w * 1.16), (q - 0.22 * F) / (0.63 * F)) - 1) * w, Math.abs(yy - 0.055 * F) - 0.055 * F); return Math.max(blend(u, so, 0.012 * F), -yy); };
    const shoeG = sculpt(shoeF, [-0.34 * F, a0 - 0.02 * F, -0.55 * F], [0.34 * F, 0.04 * h, 1 * F], 0.04 * F, { reach: 0.1 * F, color: (_, y, q) => { const yy = (y - a0) / F; return yy < 0.115 ? sole : q / F > 0.62 && yy < 0.26 ? sole : Sc; } }); for (let i = 0; i < 2; i++) { const g = new THREE.Group(), m = new THREE.Mesh(shoeG, shoeM); m.castShadow = m.receiveShadow = true; g.add(m); for (let l = 0; l < 4; l++) { const lace = new THREE.Mesh(new THREE.TorusGeometry(0.085 * F, 0.014 * F, 6, 14, Math.PI), shoeM); lace.geometry.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(lace.geometry.attributes.position.count * 3).fill(0.85), 3)); lace.position.set(0, a0 + (0.345 - 0.036 * l) * F, (0.17 + 0.09 * l) * F); lace.rotation.x = -0.45; lace.scale.y = 0.45; g.add(lace); } this.root.add(g); this.shoes.push(g); }
    await pause();
    this.head = buildHead(spec, this.seed * 97 + 13, skin, hairM); this.head.group.scale.setScalar(z.head); this.root.add(this.head.group); await pause(); fuse(this.root); await pause();
    return this;
  }

  /** Lays out the whole body. Cheap enough to call for a crowd on every frame. */
  apply(p: BodyPose, dt: number) {
    const z = this.size, B = this.bones, h = z.h; if (!this.head) return;
    const hipQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.bow * 0.15, p.turn * 0.75, -p.lean * 0.25)), chestQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.bow, p.turn, p.lean)), midQ = hipQ.clone().slerp(chestQ, 0.5), hip = vec(0, z.hip, 0).add(p.hips);
    B.hips.position.copy(hip).add(vec(0, this.rest.hips.y - z.hip, 0).applyQuaternion(hipQ)); B.hips.quaternion.copy(hipQ); const sp = hip.clone().add(vec(0, this.rest.spine.y - z.hip, 0).applyQuaternion(hipQ)); B.spine.position.copy(sp); B.spine.quaternion.copy(midQ); const ch = sp.clone().add(vec(0, this.rest.chest.y - this.rest.spine.y, 0).applyQuaternion(midQ)); B.chest.position.copy(ch); B.chest.quaternion.copy(chestQ);
    const on = (x: number, y: number, q: number) => vec(x, y - this.rest.chest.y, q).applyQuaternion(chestQ).add(ch), inv = chestQ.clone().invert(), hipInv = hipQ.clone().invert();
    for (const [i, n, k] of [[0, "L", -1], [1, "R", 1]] as const) {
      const H = p.hands[i], up = smooth(-0.1 * h, 0.28 * h, H.at.y), sh = on(k * (z.shX - 0.014 * h * up), z.sh + (-0.027 + 0.03 * up) * h, 0), goal = on(k * z.shX + H.at.x, z.sh - 0.027 * h + H.at.y, H.at.z).lerp(p.grab?.[i] ?? vec(), p.grab?.[i] ? 1 : 0), arm = reach(sh, goal, z.arm, z.fore, H.pole.clone().applyQuaternion(chestQ)), rest = vec(k * Math.cos(0.5), -Math.sin(0.5), 0);
      const ad = arm.mid.clone().sub(sh).normalize(), aq = chestQ.clone().multiply(new THREE.Quaternion().setFromUnitVectors(rest, ad.applyQuaternion(inv))); B[`arm${n}`].position.copy(sh); B[`arm${n}`].quaternion.copy(aq);
      const fd = arm.end.clone().sub(arm.mid).normalize(), fq = aq.clone().multiply(new THREE.Quaternion().setFromUnitVectors(rest, fd.clone().applyQuaternion(aq.clone().invert()))); B[`fore${n}`].position.copy(arm.mid); B[`fore${n}`].quaternion.copy(fq);
      const y = H.fingers.clone().applyQuaternion(chestQ).normalize(), bendK = y.dot(fd); if (bendK < 0.25) y.addScaledVector(fd, 0.25 - bendK + 0.15).normalize(); const pn = H.palm.clone().applyQuaternion(chestQ); pn.addScaledVector(y, -pn.dot(y)).normalize(); const x = y.clone().cross(pn), hand = this.hands[i]; hand.group.position.copy(arm.end); hand.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, pn));
      hand.fingers.forEach(([a, b], f) => { const c = H.curl[f]; if (!f) { a.rotation.set(c * 0.35, -k * c * 0.75, k * (0.18 - c * 0.5) * -1); b.rotation.set(c * 0.3, -k * c * 0.7, 0); } else { a.rotation.set(c * 0.95, 0, k * (f - 2.4) * -H.spread * 0.62); b.rotation.set(c * 1.45, 0, 0); } });
      const hp = vec(k * z.hipX, 0, 0).applyQuaternion(hipQ).add(hip), leg = reach(hp, p.feet[i], z.thigh, z.shin, vec(k * 0.14, 0, 1).applyQuaternion(hipQ)), tq = hipQ.clone().multiply(new THREE.Quaternion().setFromUnitVectors(DOWN, leg.mid.clone().sub(hp).normalize().applyQuaternion(hipInv))); B[`thigh${n}`].position.copy(hp); B[`thigh${n}`].quaternion.copy(tq); B[`shin${n}`].position.copy(leg.mid); B[`shin${n}`].quaternion.copy(tq).multiply(new THREE.Quaternion().setFromUnitVectors(DOWN, leg.end.clone().sub(leg.mid).normalize().applyQuaternion(tq.clone().invert())));
      this.shoes[i].position.copy(leg.end); this.shoes[i].rotation.set(p.toes[i], p.turn * 0.75 + k * 0.16, 0);
    }
    // Head: pivots at the base of the skull.
    const hq = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.headNod, p.headYaw, p.headTilt, "YXZ")), pivot = on(0, z.chin + 0.12 * z.head, -0.085 * z.head), G = this.head.group; G.quaternion.copy(hq); G.position.copy(pivot).add(vec(0, -0.12, 0.085).multiplyScalar(z.head).applyQuaternion(hq));
    const f = p.face, K = this.head, inf = K.face.morphTargetInfluences!, gap = clamp((f.open - 0.34) / 0.66), shut = clamp(1 - f.open / 0.34); inf[0] = gap * (1 - f.round * 0.2); inf[1] = shut; inf[2] = f.smile * (1 - f.round); inf[3] = f.round;
    K.jaw.position.y = -0.088 * inf[0] + 0.03 * shut; K.jaw.position.z = -0.02 * shut;
    const squint = 0.34 * f.smile * clamp(f.open + 0.3);
    K.lids.forEach((l, i) => { const s = l.userData.side as number, b = clamp(i ? f.blinkR : f.blinkL), open = -0.62 - 0.16 * clamp(f.brow) + f.gazeY * -0.22 + squint * 0.35; l.rotation.set(mix(open, 0.3, b), 0, s * (0.07 - 0.04 * (1 - b))); K.low[i].rotation.set(mix(1.02 - squint * 0.75, 0.24, b), 0, s * 0.06); });
    K.eyes.forEach((e, i) => e.rotation.set(-f.gazeY * 0.36, f.gazeX * 0.48 + (i ? -0.045 : 0.045), 0)); K.brows.forEach((m, i) => { m.position.set(0, 0.03 * f.brow, 0.004 * f.brow); m.rotation.z = (i ? -1 : 1) * -0.04 * f.brow; });
    // Loose things trail behind.
    const w = this.root.localToWorld(hip.clone()), s = this.sway; if (!s.ready || dt <= 0) { s.last.copy(w); s.ready = true; } const v = w.clone().sub(s.last).divideScalar(Math.max(dt, 1e-3)); s.last.copy(w); if (v.length() > 14) v.set(0, 0, 0); v.applyQuaternion(this.root.getWorldQuaternion(new THREE.Quaternion()).invert()); const d = Math.min(dt, 0.033); s.vx += (-80 * (s.x + v.x * 0.085) - 8.5 * s.vx) * d; s.vz += (-80 * (s.z + v.z * 0.085 + v.y * 0.04) - 8.5 * s.vz) * d; s.x = clamp(s.x + s.vx * d, -0.3, 0.3); s.z = clamp(s.z + s.vz * d, -0.3, 0.3);
    const S = this.skirt; if (S) {
      const pos = S.mesh.geometry.attributes.position as THREE.BufferAttribute, dress = this.spec.bottom.kind === "dress", y0 = dress ? 0.075 * h : 0.045 * h, kn = [B.shinL.position, B.shinR.position].map((q) => q.clone().sub(hip).applyQuaternion(hipInv)), q = vec();
      for (let r = 0; r < S.rows; r++) { const t = r / (S.rows - 1), flare = mix(S.r0, S.r1, Math.pow(t, 0.78)), dz = mix(0.72, 0.95, smooth(0, 0.5, t)); for (let c = 0; c < S.cols; c++) { const a = (c / (S.cols - 1)) * TAU, sx = Math.sin(a), sz = Math.cos(a); let R = flare + (Math.cos(a * 16) * 0.5 - 0.5) * 0.02 * h * smooth(0.04, 0.7, t) + 0.006 * h * Math.sin(a * 5 + s.x * 9) * t; for (const k of kn) { const l = len2(k.x, k.z) + 1e-4, face2 = (k.x * sx + k.z * sz) / l; if (face2 > 0) R = Math.max(R, mix(S.r0, l + 0.048 * h, smooth(0, 0.8, t)) * Math.pow(face2, 0.6)); } q.set(sx * R + s.x * 0.7 * t * t * S.len * 3.4, y0 - t * (S.len + y0) + (Math.abs(s.x) + Math.abs(s.z)) * 0.22 * t * S.len, sz * R * dz + s.z * 0.7 * t * t * S.len * 3.4).applyQuaternion(hipQ).add(hip); pos.setXYZ(r * S.cols + c, q.x, q.y, q.z); } }
      pos.needsUpdate = true; S.mesh.geometry.computeVertexNormals(); const nn = S.mesh.geometry.attributes.normal as THREE.BufferAttribute; for (let r = 0; r < S.rows; r++) { const a = r * S.cols, b = a + S.cols - 1; nn.setXYZ(b, nn.getX(a), nn.getY(a), nn.getZ(a)); }
    }
    if (this.spec.style === "plaits" && K.hair) K.hair.rotation.set(clamp(-s.z * 0.22, -0.06, 0.06), 0, clamp(s.x * 0.3, -0.07, 0.07));
  }

  setColors(top: THREE.ColorRepresentation, low: THREE.ColorRepresentation) { this.top.color.set(top); this.low.color.set(low); }
  dispose() { this.root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) { const t = (q as THREE.MeshStandardMaterial).map; t?.dispose(); q.dispose(); } }); this.mats.forEach((m) => m.dispose()); }
}
/** A sitting dog with a coat of curls. Turn `head`, `ears` and `tail` to bring it to life. */
export function buildDog(coat = "#efdcb8", ear = "#c98a4e", collar = "#7a4fd0") {
  const r = dice(41), root = new THREE.Group(), head = new THREE.Group(), ears: THREE.Group[] = [], tail = new THREE.Group(), jaw = new THREE.Group(), hairM = hairMaterial(), mats: THREE.Material[] = [hairM]; head.position.set(0, 0.405, 0.075); tail.position.set(0, 0.07, -0.16);
  const body = (() => { const f: Field = (x, y, z) => { const ax = Math.abs(x); let d = blend(egg(0, 0.21, -0.02, 0.115, 0.185, 0.125)(x, y, z), egg(0, 0.1, -0.075, 0.14, 0.105, 0.125)(x, y, z), 0.08); d = blend(d, egg(0.115, 0.08, -0.01, 0.06, 0.08, 0.105)(ax, y, z), 0.04); d = blend(d, limb([0.062, 0.23, 0.065], [0.066, 0.03, 0.115], 0.042, 0.03)(ax, y, z), 0.035); d = blend(d, egg(0.068, 0.02, 0.14, 0.035, 0.022, 0.05)(ax, y, z), 0.02); d = blend(d, egg(0.125, 0.018, 0.085, 0.036, 0.02, 0.055)(ax, y, z), 0.02); return blend(d, limb([0, 0.32, 0], [0, 0.42, 0.04], 0.075, 0.07)(x, y, z), 0.05); }; return { f, lo: [-0.2, -0.01, -0.22], hi: [0.2, 0.45, 0.22] }; })();
  const skull = { f: ((x, y, z) => { let d = blend(egg(0, 0.055, 0, 0.1, 0.098, 0.1)(x, y, z), egg(0, 0.02, 0.1, 0.05, 0.042, 0.065)(x, y, z), 0.05); d = blend(d, egg(0.028, 0.004, 0.13, 0.03, 0.026, 0.032)(Math.abs(x), y, z), 0.02); return d; }) as Field, lo: [-0.13, -0.06, -0.13], hi: [0.13, 0.18, 0.19] }, flap = { f: egg(0, -0.075, 0, 0.022, 0.095, 0.052), lo: [-0.05, -0.19, -0.08], hi: [0.05, 0.04, 0.08] }, plume = { f: limb([0, 0, 0], [0, 0.13, -0.1], 0.02, 0.042), lo: [-0.07, -0.05, -0.17], hi: [0.07, 0.2, 0.06] };
  const fur = (q: { f: Field; lo: number[]; hi: number[] }, color: string, to: THREE.Object3D, n: number, len: number, bald: (x: number, y: number, z: number) => boolean = () => false) => { const C = lin(color), g = sculpt(q.f, q.lo, q.hi, 0.0095, { reach: 0.05, color: () => C.map((v) => v * 0.82) }), L = new Locks(C, r), p = g.attributes.position, nn = g.attributes.normal; g.setAttribute("uv", new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [p.getX(i) * 9, p.getY(i) * 9]).flat(), 2)); for (let i = 0; i < n; i++) { const k = Math.floor(r() * p.count), a = vec(p.getX(k), p.getY(k), p.getZ(k)), o = vec(nn.getX(k), nn.getY(k), nn.getZ(k)); if (bald(a.x, a.y, a.z)) continue; const t = vec(r() - 0.5, -0.5 * r(), r() - 0.5).addScaledVector(o, 0.7).normalize(), b = o.clone().cross(t).normalize(), ph = r() * TAU, pts: V3[] = []; for (let s = 0; s < 11; s++) { const v = s / 10, an = ph + v * TAU * 1.5; pts.push(a.clone().addScaledVector(t, v * len).addScaledVector(b, Math.sin(an) * 0.0095 * v).addScaledVector(o, 0.003 + Math.cos(an) * 0.0095 * v)); } L.add(pts, () => o.clone(), 0.0115, 0.0095, 1, 0.5, 5); } for (const x of [g, L.build()]) { const m = new THREE.Mesh(x, hairM); m.castShadow = m.receiveShadow = true; to.add(m); } };
  const face = (x: number, y: number, z: number) => z > 0.062 && y < 0.085; fur(body, coat, root, 950, 0.052); fur(skull, coat, head, 520, 0.05, face); fur(plume, coat, tail, 190, 0.05); for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 0.092, 0.1, -0.005); e.rotation.z = s * 0.22; fur(flap, ear, e, 210, 0.05); head.add(e); ears.push(e); } root.add(head, tail); head.add(jaw);
  const black = new THREE.MeshPhysicalMaterial({ color: "#14100f", roughness: 0.14, clearcoat: 1 }), pink = new THREE.MeshPhysicalMaterial({ color: "#e0656c", roughness: 0.35, clearcoat: 0.5 }), strap = new THREE.MeshPhysicalMaterial({ color: collar, roughness: 0.5, sheen: 0.6 }), gold = new THREE.MeshStandardMaterial({ color: "#e6b64c", metalness: 1, roughness: 0.25 }); mats.push(black, pink, strap, gold); const put = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D, x: number, y: number, z: number) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; to.add(k); return k; };
  const eyes = [-1, 1].map((s) => put(new THREE.SphereGeometry(0.0155, 24, 18), black, head, s * 0.041, 0.073, 0.085)); put(new THREE.SphereGeometry(1, 24, 18).scale(0.021, 0.0155, 0.014), black, head, 0, 0.041, 0.166); const tongue = put(new THREE.SphereGeometry(1, 20, 14).scale(0.018, 0.0065, 0.034).rotateX(0.75), pink, jaw, 0, -0.022, 0.148); tongue.castShadow = false; put(new THREE.TorusGeometry(0.083, 0.0115, 10, 40).rotateX(1.25), strap, root, 0, 0.345, 0.018); put(new THREE.CylinderGeometry(0.019, 0.019, 0.005, 24).rotateX(Math.PI / 2), gold, root, 0, 0.3, 0.112);
  return { root, head, ears, tail, jaw, eyes, mats };
}
const step = (v: boolean) => (v ? 1 : 0);

export const faceOf = (f: Partial<FacePose> = {}): FacePose => ({ smile: 0.6, open: 0.2, round: 0, blinkL: 0, blinkR: 0, brow: 0.1, blush: 0.2, gazeX: 0, gazeY: 0, ...f });
/** Standing at ease. */
export function ease(p: Person): BodyPose {
  const z = p.size, l = z.arm + z.fore, hang = (k: number): HandPose => ({ at: vec(k * 0.14 * l, -0.955 * l, 0.07 * l), fingers: vec(k * 0.03, -1, 0.14), palm: vec(-k, 0, 0.25), curl: SOFT_HAND.slice(), spread: 0.1, pole: vec(k * 0.5, 0, -1) });
  return { hips: vec(), bow: 0, turn: 0, lean: 0, headYaw: 0, headNod: 0, headTilt: 0, hands: [hang(-1), hang(1)], feet: [vec(-z.hipX * 1.25, z.ankle, 0.01), vec(z.hipX * 1.25, z.ankle, 0.01)], toes: [0, 0], face: faceOf() };
}
void UP;
