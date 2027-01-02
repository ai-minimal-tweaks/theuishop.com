/**
 * Pictures that move. A page with no words on it can have a `Live` score: soft
 * currents that run through an area, and pins that hold a patch of the picture and
 * rock, lift or swell it. The printed page is pulled about by them on the graphics
 * chip; nothing is redrawn, so what moves is the artist's own picture.
 */
import * as THREE from "three";
import type { Current, Live, Pin } from "@/lib/books";

const KINDS: Record<Current["kind"], number> = { sway: 1, hang: 2, drift: 3, water: 4, rings: 5, mirror: 6, fold: 7, twirl: 8, boil: 9, glint: 10, blink: 11 };
const PINS = 10, CURRENTS = 4;

const beat = (p: Pin, t: number) => {
  const a = 2 * Math.PI * (t / p.every + (p.late ?? 0)), s = Math.sin(a);
  if (p.way === "hop") return Math.max(0, Math.sin(a * 2)) * (s > 0 ? 1 : 0);
  // Goes, waits, comes back, waits.
  if (p.way === "tick") return Math.max(-1, Math.min(1, s * 2.6)) * (1.5 - 0.5 * Math.pow(Math.min(1, Math.abs(s * 2.6)), 2));
  if (p.way === "flap") return Math.pow(0.5 + 0.5 * s, 1.6);
  return s;
};

export type Press = { texture: THREE.Texture; draw: (t: number, on: number) => void; dispose: () => void };

export function makePress(gl: THREE.WebGLRenderer) {
  const scene = new THREE.Scene(), camera = new THREE.Camera(), many = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
  const u = {
    map: { value: null as THREE.Texture | null }, uTall: { value: 1 }, uTime: { value: 0 }, uOn: { value: 0 }, uEdge: { value: 0 },
    uCurrents: { value: 0 }, uC: { value: many(CURRENTS) }, uBox: { value: many(CURRENTS) }, uAt: { value: many(CURRENTS) },
    uPins: { value: 0 }, uP: { value: many(PINS) }, uQ: { value: many(PINS) }, uM: { value: many(PINS) }, uO: { value: many(PINS) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms: u,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    // Distances are in page widths, measured from the top left corner.
    fragmentShader: /* glsl */ `
      varying vec2 v;
      uniform sampler2D map;
      uniform float uTall, uTime, uOn, uEdge;
      uniform int uCurrents, uPins;
      uniform vec4 uC[${CURRENTS}], uBox[${CURRENTS}], uAt[${CURRENTS}], uP[${PINS}], uQ[${PINS}], uM[${PINS}], uO[${PINS}];
      vec2 wander(vec2 p, float t) {
        return vec2(sin(6.28 * p.y + t) + 0.6 * sin(4.1 * p.x + 2.7 * p.y - t * 0.8 + 1.7), sin(5.6 * p.x - t * 0.9) + 0.6 * sin(3.9 * p.y - 3.1 * p.x + t * 1.1));
      }
      float inside(vec4 b, vec2 p) {
        vec2 s = vec2(0.05), a = smoothstep(b.xy - s, b.xy + s * 0.2, p), z = 1.0 - smoothstep(b.zw - s * 0.2, b.zw + s, p);
        return a.x * a.y * z.x * z.y;
      }
      void main() {
        vec2 p = vec2(v.x, (1.0 - v.y) * uTall), d = vec2(0.0);
        float shine = 0.0;
        for (int i = 0; i < uCurrents; i++) {
          vec4 c = uC[i], b = uBox[i];
          int kind = int(c.x + 0.5);
          float A = c.y, S = c.z, t = uTime * c.w, w = inside(b, p);
          vec2 at = uAt[i].xy, o = p - at, m = vec2(0.0);
          if (kind <= 2) {
            float far = clamp(kind == 1 ? (b.w - p.y) / (b.w - b.y) : (p.y - b.y) / (b.w - b.y), 0.0, 1.0);
            m = pow(far, 1.4) * vec2(sin(t + p.x * S) + 0.35 * sin(t * 2.3 + p.x * 5.0 + p.y * 3.0), 0.16 * sin(t * 1.3 + p.x * 7.0));
          } else if (kind == 3) m = wander(p * S, t);
          else if (kind == 4) m = vec2(sin(p.y * S * 6.28 - t) + 0.5 * sin(p.y * S * 11.0 + p.x * 7.0 + t * 1.3), 0.35 * sin(p.x * S * 4.0 + t));
          else if (kind == 5) { float r = length(o); m = o / max(r, 0.001) * sin(r * S * 6.28 - t) * smoothstep(0.0, 0.12, r); }
          else if (kind <= 7) {
            // Each half does what the other does, so the pattern keeps its symmetry.
            vec2 q = vec2(abs(o.x), kind == 6 ? abs(o.y) : o.y), g = vec2(sign(o.x), kind == 6 ? sign(o.y) : 1.0), calm = vec2(smoothstep(0.0, 0.1, q.x), kind == 6 ? smoothstep(0.0, 0.1, q.y) : 1.0);
            m = g * calm * (wander(q * S, t) + 0.8 * sin(length(q) * 9.0 - t * 1.4) * normalize(q + 0.001));
          } else if (kind == 8) { float a = sin(t) * A * exp(-dot(o, o) * S); m = (mat2(cos(a), sin(a), -sin(a), cos(a)) * o - o) / max(A, 0.0001); }
          // Redrawn eight times a second, the way a pencil line never lands twice in the same place.
          else if (kind == 9) { float k = floor(t * 8.0); m = vec2(sin(p.y * S + k * 12.9) + 0.5 * sin(p.x * S * 1.7 + k * 5.1), sin(p.x * S + k * 7.7) + 0.5 * sin(p.y * S * 1.9 + k * 3.3)); }
          else if (kind == 10) { shine += A * w * smoothstep(0.25, 1.0, sin(p.x * S * 7.0 + t) * sin(p.y * S * 9.0 - t * 0.7 + p.x * 3.0)); continue; }
          else {
            // Lids: the middle closes up, and nothing beyond the circle S moves.
            float y = abs(o.y) / S, shut = exp(-pow((fract(t) - 0.5) / 0.02, 2.0)) * (1.0 - smoothstep(0.9, 1.7, abs(o.x) / S)) * uOn;
            if (y < 1.0 && shut > 0.001) p.y = at.y + sign(o.y) * S * pow(y, mix(1.0, 0.16, shut));
            continue;
          }
          d -= m * A * w;
        }
        for (int i = 0; i < uPins; i++) {
          vec4 P = uP[i], Q = uQ[i], M = uM[i];
          vec2 o = p - P.xy, e = abs(vec2(o.x * Q.x + o.y * Q.y, o.y * Q.x - o.x * Q.y) / P.zw);
          float w = 1.0 - smoothstep(1.0, Q.z, pow(e.x * e.x * e.x + e.y * e.y * e.y, 0.3333));
          if (w > 0.0) d += w * (vec2(M.x * p.x + M.y * p.y, M.z * p.x + M.w * p.y) + uO[i].xy - p);
        }
        // Nothing moves at the holes, or past the edge of the paper.
        d *= uOn * smoothstep(0.03, 0.14, abs(v.x - uEdge)) * smoothstep(0.0, 0.03, 1.0 - abs(v.x - uEdge)) * smoothstep(0.0, 0.04, p.y) * smoothstep(0.0, 0.04, uTall - p.y);
        vec2 q = clamp(p + d, vec2(0.002), vec2(0.998, uTall - 0.002));
        vec3 c = texture2D(map, vec2(q.x, 1.0 - q.y / uTall)).rgb;
        c += (c * 0.7 + 0.12) * shine * uOn;
        gl_FragColor = vec4(c, texture2D(map, v).a);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);

  return {
    /** A moving copy of a printed page. `left` pages are bound on their right side. */
    page(print: THREE.Texture, live: Live, tall: number, left: boolean, width: number, sharp: number): Press {
      const target = new THREE.WebGLRenderTarget(width, Math.round(width * tall), { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: sharp, colorSpace: THREE.SRGBColorSpace });
      const t = target.texture;
      if (left) {
        t.wrapS = THREE.RepeatWrapping;
        t.repeat.x = -1;
        t.offset.x = 1;
      }
      const currents = (live.currents ?? []).slice(0, CURRENTS), pins = (live.pins ?? []).slice(0, PINS);
      return {
        texture: t,
        draw(time, on) {
          u.map.value = print;
          u.uTall.value = tall;
          u.uTime.value = time;
          u.uOn.value = on;
          u.uEdge.value = left ? 1 : 0;
          u.uCurrents.value = currents.length;
          currents.forEach((c, i) => {
            const [x0, y0, x1, y1] = c.area ?? [-1, -1, 2, 2], [ax, ay] = c.at ?? [0.5, 0.5];
            u.uC.value[i].set(KINDS[c.kind], c.by, c.scale ?? 3, c.speed ?? 1);
            u.uBox.value[i].set(x0, y0 * tall, x1, y1 * tall);
            u.uAt.value[i].set(ax, ay * tall, 0, 0);
          });
          u.uPins.value = pins.length;
          pins.forEach((p, i) => {
            const k = beat(p, time), x = p.at[0], y = p.at[1] * tall, [hx, hy] = p.hinge ? [p.hinge[0], p.hinge[1] * tall] : [x, y], lean = ((p.tilt ?? 0) * Math.PI) / 180, turn = (-(p.turn ?? 0) * k * Math.PI) / 180;
            const sx = 1 / (1 + (p.swell?.[0] ?? 0) * k), sy = 1 / (1 + (p.swell?.[1] ?? 0) * k), cl = Math.cos(lean), sl = Math.sin(lean), ct = Math.cos(turn), st = Math.sin(turn);
            // Undo the movement: where on the print does this spot come from?
            const a = cl * cl * sx + sl * sl * sy, b = cl * sl * (sx - sy), d = sl * sl * sx + cl * cl * sy, m = [a * ct + b * st, -a * st + b * ct, b * ct + d * st, -b * st + d * ct];
            const mx = hx + (p.move?.[0] ?? 0) * k, my = hy + (p.move?.[1] ?? 0) * k;
            u.uP.value[i].set(x, y, p.r[0], p.r[1]);
            u.uQ.value[i].set(cl, sl, p.soft ?? 1.5, 0);
            u.uM.value[i].set(m[0], m[1], m[2], m[3]);
            u.uO.value[i].set(hx - m[0] * mx - m[1] * my, hy - m[2] * mx - m[3] * my, 0, 0);
          });
          gl.setRenderTarget(target);
          gl.render(scene, camera);
          gl.setRenderTarget(null);
        },
        dispose: () => target.dispose(),
      };
    },
    dispose() {
      quad.geometry.dispose();
      material.dispose();
    },
  };
}
