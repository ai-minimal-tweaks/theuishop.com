"use client";
/**
 * A portrait printed in halftone: one dot per cell, sized by how dark (or light)
 * the picture is there. Around the pointer each dot swells until it meets its
 * neighbours and fills with the photograph. With no pointer, a lens wanders
 * over the picture by itself, so it works on a phone too.
 *
 * Written for this site in plain WebGL.
 */
import { type RefObject, useEffect, useRef } from "react";
import { onTick } from "../people/Troupe";

type Box = { x: number; y: number; w: number; h: number };
/** Lets a parent steer the print while it runs: dot size in pixels, and how much of the photo shows everywhere. */
export type Drive = { dot: number; photo: number };

const TRAIL = 7;
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D pic; uniform vec2 size; uniform vec4 box; uniform vec3 ink; uniform vec2 tones; uniform float scale, cell, light, grow, photo, texels; uniform vec3 lens[${TRAIL}];
out vec4 o;
float wob(vec2 p){ return sin(p.x * .021 + p.y * .013) * .5 + sin(p.y * .027 - p.x * .009) * .5; }
float shown(vec2 p){
  float f = photo * 1.35 - .35 * fract(sin(dot(floor(p / cell), vec2(12.9898, 78.233))) * 43758.5453);
  f = photo >= 1. ? 1. : clamp(f, 0., 1.);
  for (int i = 0; i < ${TRAIL}; i++) { float r = lens[i].z; if (r > 1.) f = max(f, 1. - smoothstep(r * .55, r, distance(p, lens[i].xy) + wob(p + lens[i].xy) * r * .1)); }
  return f;
}
vec4 photoAt(vec2 p, float lod){ vec2 uv = (p - box.xy) / box.zw; if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return vec4(0.); return textureLod(pic, uv, lod); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, size.y * scale - gl_FragCoord.y) / scale;
  const float q = .70710678; mat2 turn = mat2(q, q, -q, q);
  vec2 g = turn * p / cell; float lod = log2(max(1., cell * texels)), best = -1e3, f = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 id = floor(g) + .5 + vec2(x, y), c = (id * cell) * turn;
    vec4 t = photoAt(c, lod);
    if (t.a < .04) continue;
    float l = dot(t.rgb / t.a, vec3(.3, .59, .11)), k = clamp((l - tones.x) / (tones.y - tones.x), 0., 1.); if (light < .5) k = 1. - k;
    k = mix(.035, 1., k) * smoothstep(.1, .6, t.a);
    float up = smoothstep(0., .3, grow * 1.35 - (1. - c.y / size.y) * .8 - .25 * fract(sin(dot(id, vec2(41.3, 289.1))) * 9173.7));
    float s = shown(c), r = mix(sqrt(k) * .72, .86, s * s) * up, d = r - distance(g, id);
    if (d > best) { best = d; f = s; }
  }
  float edge = clamp(best * cell * scale + .5, 0., 1.);
  vec4 real = photoAt(p, 0.);
  float m = smoothstep(.12, .62, f);
  o = mix(vec4(ink, 1.), real, m) * edge;
}`;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];

export function Halftone({ src, alt, ink, dot, light, tones, focus, place, lens = 120, drive, className }: { src: string; alt: string; ink: string; /** Pixels between dots. */ dot: number; /** Print the light parts instead of the dark ones: for dark backgrounds. */ light?: boolean; /** What counts as black and as white in this picture, 0 to 1. */ tones: [number, number]; /** What the wandering lens circles round, as shares of the picture: the face. */ focus?: [number, number]; /** Where the picture goes in the box, given the box and the picture's width over height. */ place: (W: number, H: number, ratio: number) => Box; /** Radius of the lens in pixels; 0 for none. */ lens?: number; drive?: RefObject<Drive>; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const setup = useRef({ ink, dot, light, tones, focus, place, lens, drive });
  useEffect(() => {
    const el = ref.current!, { ink, dot, light, tones, focus = [0.5, 0.3], place, lens, drive } = setup.current, still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gl = el.getContext("webgl2", { alpha: true, antialias: false });
    if (!gl) {
      // No WebGL: the plain photograph, in the same place.
      const img = new Image();
      img.onload = () => { const r = place(el.clientWidth, el.clientHeight, img.width / img.height); el.style.background = `url(${src}) ${r.x}px ${r.y}px / ${r.w}px ${r.h}px no-repeat`; };
      img.src = src;
      return;
    }
    const shader = (kind: number, s: string) => { const x = gl.createShader(kind)!; gl.shaderSource(x, s); gl.compileShader(x); return x; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }"));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const u = (n: string) => gl.getUniformLocation(prog, n), U = { size: u("size"), box: u("box"), scale: u("scale"), cell: u("cell"), grow: u("grow"), photo: u("photo"), texels: u("texels"), lens: u("lens") };
    gl.uniform3f(u("ink"), ...rgb(ink));
    gl.uniform2f(u("tones"), ...tones);
    gl.uniform1f(u("light"), light ? 1 : 0);
    const tex = gl.createTexture()!;
    let W = 1, H = 1, scale = 1, ratio = 1, wide = 1, box: Box = { x: 0, y: 0, w: 1, h: 1 }, ready = false, gone = false, dirty = true;
    const measure = () => {
      // A page kept in the background by the router has no size.
      if (!el.clientWidth || !el.clientHeight) return;
      W = el.clientWidth;
      H = el.clientHeight;
      scale = Math.min(window.devicePixelRatio || 1, W * H > 700000 ? 1.5 : 2);
      el.width = Math.round(W * scale);
      el.height = Math.round(H * scale);
      box = place(W, H, ratio);
      gl.viewport(0, 0, el.width, el.height);
      gl.uniform2f(U.size, W, H);
      gl.uniform4f(U.box, box.x, box.y, box.w, box.h);
      gl.uniform1f(U.scale, scale);
      gl.uniform1f(U.texels, wide / box.w);
      dirty = true;
    };
    const img = new Image();
    img.src = src;
    void img.decode().then(() => {
      if (gone) return;
      ratio = img.naturalWidth / img.naturalHeight;
      wide = img.naturalWidth;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      ready = true;
      measure();
    }, () => {});

    /* The lens leaves a short trail, so the photo closes up behind it. */
    const trail = new Float32Array(TRAIL * 3), hand = { x: 0, y: 0, in: false, seen: false };
    let grow = still ? 1 : 0, time = Math.random() * 20, size = 0, last = "", stop: (() => void) | undefined;
    const step = (dt: number) => {
      if (!ready) return;
      time += dt;
      grow = Math.min(1, grow + dt / 1.5);
      const r = Math.min(lens, W * 0.24), roam = !hand.in && !still && lens > 0;
      if (roam) {
        const x = box.x + box.w * (focus[0] + 0.15 * Math.sin(time * 0.62)), y = box.y + box.h * (focus[1] + 0.09 * Math.sin(time * 0.43 + 1));
        hand.x += (x - hand.x) * (hand.seen ? 1 - Math.exp(-1.6 * dt) : 1);
        hand.y += (y - hand.y) * (hand.seen ? 1 - Math.exp(-1.6 * dt) : 1);
        hand.seen = true;
      }
      size += ((hand.in ? r : roam && grow >= 1 ? r * 0.78 : 0) - size) * (1 - Math.exp(-5 * dt));
      for (let i = 0; i < TRAIL; i++) {
        const o = i * 3, px = i ? trail[o - 3] : hand.x, py = i ? trail[o - 2] : hand.y, k = trail[o + 2] < 1 ? 1 : 1 - Math.exp(-(i ? 15 : 24) * dt);
        trail[o] += (px - trail[o]) * k;
        trail[o + 1] += (py - trail[o + 1]) * k;
        trail[o + 2] = size * (1 - i * 0.1);
      }
      const d = drive?.current ?? { dot, photo: 0 }, key = `${d.dot.toFixed(2)} ${d.photo.toFixed(3)} ${grow === 1} ${size > 0.5 ? trail.join() : ""}`;
      if (key === last && !dirty) return;
      last = key;
      dirty = grow < 1;
      gl.uniform1f(U.cell, d.dot);
      gl.uniform1f(U.photo, d.photo);
      gl.uniform1f(U.grow, grow);
      gl.uniform3fv(U.lens, trail);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const reach = (x: number, y: number) => {
      const b = el.getBoundingClientRect(), px = x - b.left, py = y - b.top;
      hand.in = px > 0 && py > 0 && px < W && py < H;
      if (hand.in) { if (!hand.seen) trail.fill(0); hand.x = px; hand.y = py; hand.seen = true; }
    };
    const move = (e: PointerEvent) => e.pointerType === "mouse" && reach(e.clientX, e.clientY);
    const touch = (e: TouchEvent) => reach(e.touches[0].clientX, e.touches[0].clientY);
    const lift = () => (hand.in = false);
    if (lens) {
      window.addEventListener("pointermove", move, { passive: true });
      el.addEventListener("touchstart", touch, { passive: true });
      el.addEventListener("touchmove", touch, { passive: true });
      el.addEventListener("touchend", lift);
      document.documentElement.addEventListener("pointerleave", lift);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => { stop?.(); stop = e.isIntersecting ? onTick(step) : undefined; });
    io.observe(el);
    return () => {
      gone = true;
      stop?.();
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", move);
      el.removeEventListener("touchstart", touch);
      el.removeEventListener("touchmove", touch);
      el.removeEventListener("touchend", lift);
      document.documentElement.removeEventListener("pointerleave", lift);
      gl.deleteTexture(tex);
      gl.deleteProgram(prog);
    };
  }, [src]);
  return <canvas ref={ref} role="img" aria-label={alt} className={className} />;
}
