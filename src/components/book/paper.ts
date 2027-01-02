/**
 * Paper. A sheet is a fine mesh that bends on the graphics chip: `uSpine` holds
 * three lines across it (bottom, middle, top), worked out in scene.ts, and the
 * shader lays the sheet over them, then folds and crumples it. The same folds are
 * read again for every pixel, so a crease stays sharp however close you look.
 */
import * as THREE from "three";

/** Steps along each of the three lines. */
export const STRIPS = 40;

export type Sheet = {
  spine: THREE.DataTexture;
  /** x: how crumpled, y: which folds (0 to 1 drifts from one set to another), zw: where on the crumpled stock it was cut. */
  leaf: THREE.Vector4;
  /** x: creases that stay once it lies flat, y: how much its free edge flutters, zw: the top of the pile on the right and on the left, which it cannot sink into. */
  rest: THREE.Vector4;
};

const COMMON = /* glsl */ `
uniform sampler2D uFold;
uniform vec4 uLeaf, uRest;
uniform vec2 uSize;
vec3 above(vec3 p) {
  p.z = max(p.z, p.x > 0.0 ? uRest.z : uRest.w);
  return p;
}
float foldAt(vec2 p) {
  vec2 h = textureLod(uFold, p * vec2(0.8, 0.84) + uLeaf.zw, 0.0).rg;
  return mix(h.r, h.g, uLeaf.y) * smoothstep(0.0, 0.3, p.x);
}`;

const BEND = /* glsl */ `
uniform highp sampler2D uSpine;
${COMMON}
const float STRIPS = ${STRIPS}.0;
vec3 lineAt(int row, float s) {
  float f = clamp(s, 0.0, 1.0) * STRIPS;
  int i = int(min(f, STRIPS - 1.0));
  float u = f - float(i), h = uSize.x / STRIPS, u2 = u * u, u3 = u2 * u;
  vec3 a = texelFetch(uSpine, ivec2(i, row), 0).xyz, b = texelFetch(uSpine, ivec2(i + 1, row), 0).xyz;
  vec2 p = (2.0 * u3 - 3.0 * u2 + 1.0) * a.xy + (u3 - 2.0 * u2 + u) * h * vec2(cos(a.z), sin(a.z)) + (3.0 * u2 - 2.0 * u3) * b.xy + (u3 - u2) * h * vec2(cos(b.z), sin(b.z));
  return vec3(p, mix(a.z, b.z, u));
}
/* The sheet without its creases: bent, twisted, and rippling where it is free. */
vec3 sheetAt(vec2 p, out vec3 n) {
  float v = p.y, s = p.x;
  vec3 k = vec3(2.0 * (v - 0.5) * (v - 1.0), 4.0 * v * (1.0 - v), 2.0 * v * (v - 0.5));
  vec3 l = lineAt(0, s) * k.x + lineAt(1, s) * k.y + lineAt(2, s) * k.z;
  n = vec3(-sin(l.z), 0.0, cos(l.z));
  float q = uLeaf.z * 6.28, hold = smoothstep(0.0, 0.35, s), wave =
    0.034 * sin(6.28 * (1.1 * s + 0.7 * v) + q) + 0.02 * sin(6.28 * (2.1 * s - 1.5 * v) + q * 1.7 + uLeaf.y * 3.0)
    + 0.016 * s * s * sin(6.28 * (2.6 * v + 0.6 * s) - uLeaf.y * 9.0 + q);
  return vec3(l.x, (v - 0.5) * uSize.y, l.y) + n * wave * hold * uRest.y;
}`;

const SHAPE = /* glsl */ `
  vec3 pn, nn;
  vec3 pPos = sheetAt(position.xy, pn);`;

/** How deep the folds are, in the units of the scene. */
const DEPTH = "0.4";

/** Prints, lights and bends a page. Takes the place of the flat sheet in one of three's own materials. */
export function asPaper(m: THREE.MeshStandardMaterial, sheet: Sheet, shared: Shared) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared.uniforms, { uSpine: { value: sheet.spine }, uLeaf: { value: sheet.leaf }, uRest: { value: sheet.rest } });
    s.vertexShader = s.vertexShader
      .replace("void main() {", `${BEND}\nvarying vec2 vSheet;\nvarying vec3 vAlong, vUp;\nvoid main() {`)
      .replace("#include <beginnormal_vertex>", /* glsl */ `${SHAPE}
        const float E = 0.006;
        vec3 along = (sheetAt(position.xy + vec2(E, 0.0), nn) - sheetAt(position.xy - vec2(E, 0.0), nn)) / (min(1.0, position.x + E) - max(0.0, position.x - E));
        vec3 up = (sheetAt(position.xy + vec2(0.0, E), nn) - sheetAt(position.xy - vec2(0.0, E), nn)) / (2.0 * E);
        vec3 objectNormal = normalize(cross(along, up));
        vSheet = position.xy;
        vAlong = normalMatrix * along;
        vUp = normalMatrix * up;`)
      .replace("#include <begin_vertex>", `vec3 transformed = above(pPos + objectNormal * foldAt(position.xy) * uLeaf.x * ${DEPTH});`);
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", `${COMMON}\nuniform sampler2D uGrain;\nvarying vec2 vSheet;\nvarying vec3 vAlong, vUp;\nvoid main() {\n  vec4 grain = texture2D(uGrain, vSheet * uSize * 0.8 + uLeaf.zw * 3.0);`)
      // Ink sits in the tooth of the paper: a fine speckle in the darks, loose fibres, and a slight unevenness in flat colour.
      .replace("#include <map_fragment>", /* glsl */ `#include <map_fragment>
        float tooth = grain.b - 0.5, cloud = grain.a - 0.5, dark = 1.0 - dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb *= 1.0 + tooth * 0.34 + cloud * 0.06;
        diffuseColor.rgb += max(0.0, tooth - 0.04) * dark * vec3(0.3, 0.28, 0.25);`)
      .replace("#include <normal_fragment_maps>", /* glsl */ `
        {
          vec2 e = 0.75 / vec2(textureSize(uFold, 0));
          float deep = (uLeaf.x * 1.9 + uRest.x) * ${DEPTH};
          vec2 slope = vec2(foldAt(vSheet + vec2(e.x, 0.0)) - foldAt(vSheet - vec2(e.x, 0.0)), foldAt(vSheet + vec2(0.0, e.y)) - foldAt(vSheet - vec2(0.0, e.y))) / (2.0 * e) * deep;
          vec3 flatN = normalize(cross(vAlong, vUp));
          normal = normalize(cross(vAlong + flatN * slope.x, vUp + flatN * slope.y));
          normal = normalize(normal - normalize(vAlong) * (grain.r - 0.5) * 0.62 - normalize(vUp) * (grain.g - 0.5) * 0.62);
          #ifdef FLIP_SIDED
            normal = -normal;
          #endif
        }`)
      // Thin paper glows a little when the light is behind it.
      .replace("#include <lights_fragment_end>", /* glsl */ `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse += diffuseColor.rgb * mix(vec3(1.0), diffuseColor.rgb, 0.5) * directionalLights[0].color * saturate(dot(-normal, directionalLights[0].direction)) * 0.5 * RECIPROCAL_PI;
        #endif`);
  };
  m.customProgramCacheKey = () => "paper";
}

/** The same sheet as the light sees it, so that its shadow bends too. */
export function paperShadow(sheet: Sheet, shared: Shared) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared.uniforms, { uSpine: { value: sheet.spine }, uLeaf: { value: sheet.leaf }, uRest: { value: sheet.rest } });
    s.vertexShader = s.vertexShader
      .replace("void main() {", `${BEND}\nvoid main() {`)
      .replace("#include <begin_vertex>", `${SHAPE}\n  vec3 transformed = above(pPos + pn * foldAt(position.xy) * uLeaf.x * ${DEPTH});`);
  };
  m.customProgramCacheKey = () => "paper-shadow";
  return m;
}

/** A sheet of `x` by `y` cells. Its corners are 0 and 1; the shader knows its real size. */
export function mesh(x: number, y: number) {
  const g = new THREE.PlaneGeometry(1, 1, x, y);
  g.translate(0.5, 0.5, 0);
  return g;
}

export type Shared = ReturnType<typeof makeStock>;

/** What every sheet is made of: two sets of folds, and a patch of paper fibre. */
export function makeStock(gl: THREE.WebGLRenderer, w: number, h: number, small: boolean) {
  const folds = crumple(gl, small ? 512 : 768), grain = fibre(gl.capabilities.getMaxAnisotropy());
  return {
    uniforms: { uFold: { value: folds.texture }, uGrain: { value: grain }, uSize: { value: new THREE.Vector2(w, h) } },
    dispose() {
      folds.dispose();
      grain.dispose();
    },
  };
}

/**
 * Crumpled paper does not ripple, it breaks into flat facets that meet at ridges.
 * So each fold is a tent: straight slopes either side of a sharp line. A few long
 * ones and many short ones at all angles, added up, give the facets.
 */
function crumple(gl: THREE.WebGLRenderer, size: number) {
  const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping });
  const m = new THREE.ShaderMaterial({
    depthTest: false,
    vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `
      varying vec2 v;
      float dice(float n) { return fract(sin(n * 91.345 + 4.17) * 47453.5453); }
      float folds(float seed) {
        float sum = 0.0;
        for (int i = 0; i < 58; i++) {
          float n = float(i) + seed, a, reach, wide, lift;
          if (i < 5) { a = 0.5 + dice(n) * 0.75; reach = 0.75; wide = 0.34; lift = 0.62; }
          else if (i < 18) { a = dice(n) * 3.1416; reach = 0.2 + 0.22 * dice(n + 0.7); wide = 0.15; lift = 0.25; }
          else { a = dice(n) * 3.1416; reach = 0.06 + 0.12 * dice(n + 0.7); wide = 0.055; lift = 0.075; }
          vec2 at = vec2(dice(n + 0.1), dice(n + 0.3)), d = v - at, dir = vec2(cos(a), sin(a));
          float along = dot(d, dir) / reach, off = dot(d, vec2(-dir.y, dir.x)) + 0.02 * sin(along * 3.0 + n);
          // Ridges fade out at their ends; one flank is steeper than the other.
          float side = wide * (off > 0.0 ? 1.0 : 0.45 + 0.5 * dice(n + 0.9)), tent = max(0.0, 1.0 - sqrt(off * off + 0.000006) / side);
          sum += (dice(n + 0.5) < 0.56 ? 1.0 : -0.8) * lift * pow(tent, 1.35) * (1.0 - smoothstep(0.35, 1.0, abs(along)));
        }
        return sum;
      }
      void main() { gl_FragColor = vec4(folds(3.0), folds(171.0), 0.0, 1.0); }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), scene = new THREE.Scene();
  quad.frustumCulled = false;
  scene.add(quad);
  gl.setRenderTarget(target);
  gl.render(scene, new THREE.Camera());
  gl.setRenderTarget(null);
  quad.geometry.dispose();
  m.dispose();
  return target;
}

/** Uncoated paper up close: matted fibres over a soft, cloudy body. Red and green lean the light, blue is tooth, alpha is cloud. Repeats without a seam. */
function fibre(sharp: number) {
  const n = 512, c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true })!;
  c.width = c.height = n;
  let seed = 7;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = "#808080";
  x.fillRect(0, 0, n, n);
  x.lineCap = "round";
  for (let i = 0; i < 5200; i++) {
    const a = dice() * 6.283, l = 5 + dice() * 20, px = dice() * n, py = dice() * n, bow = (dice() - 0.5) * 9, dx = Math.cos(a) * l, dy = Math.sin(a) * l;
    x.strokeStyle = dice() < 0.52 ? `rgb(255 255 255 / ${0.05 + dice() * 0.17})` : `rgb(0 0 0 / ${0.05 + dice() * 0.17})`;
    x.lineWidth = 0.6 + dice() * 1.1;
    for (const ox of px < 30 ? [0, n] : px > n - 30 ? [0, -n] : [0])
      for (const oy of py < 30 ? [0, n] : py > n - 30 ? [0, -n] : [0]) {
        x.beginPath();
        x.moveTo(px + ox, py + oy);
        x.quadraticCurveTo(px + ox + dx / 2 - (dy / l) * bow, py + oy + dy / 2 + (dx / l) * bow, px + ox + dx, py + oy + dy);
        x.stroke();
      }
  }
  const src = x.getImageData(0, 0, n, n).data, high = new Float32Array(n * n), out = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) high[i] = src[i * 4] / 255 + (dice() - 0.5) * 0.12;
  const waves = Array.from({ length: 9 }, () => [1 + Math.floor(dice() * 7), 1 + Math.floor(dice() * 7), dice() * 6.3]);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const at = (a: number, b: number) => high[((b + n) % n) * n + ((a + n) % n)], o = (j * n + i) * 4;
      const gx = at(i + 1, j) - at(i - 1, j), gy = at(i, j + 1) - at(i, j - 1), soft = (at(i, j) * 2 + at(i + 1, j) + at(i - 1, j) + at(i, j + 1) + at(i, j - 1)) / 6;
      const cloud = waves.reduce((s, [a, b, p], k) => s + Math.sin(((k % 2 ? a * i - b * j : a * i + b * j) / n) * 6.28318 + p), 0) / 9;
      out[o] = 127.5 + gx * 200;
      out[o + 1] = 127.5 + gy * 200;
      out[o + 2] = Math.max(0, Math.min(255, soft * 255));
      out[o + 3] = 127.5 + cloud * 120;
    }
  const t = new THREE.DataTexture(out, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = Math.min(4, sharp);
  t.needsUpdate = true;
  return t;
}
