"use client";
import { useEffect, useRef } from "react";

export type HorizonGlyphsProps = {
  characters?: string;
  core?: string;
  gold?: string;
  ember?: string;
  lineColor?: string;
  glyphSize?: number;
  density?: number;
  spin?: number;
  tilt?: number;
  distance?: number;
  offset?: number;
  lines?: number;
  glow?: number;
  flare?: number;
  scramble?: number;
  grain?: number;
  interactive?: boolean;
};

/* engine:start */
/** Draws the scene on `canvas`. No dependencies; returns update() and destroy(). */
function mountHorizonGlyphs(canvas: HTMLCanvasElement, initial: Required<HorizonGlyphsProps>) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let o = initial;
  const ctx = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  const VERT = `#version 300 es
out vec2 uv; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(uv * 2. - 1., 0., 1.); }`;
  const HEAD = `#version 300 es
precision highp float; precision highp sampler2DArray; in vec2 uv; out vec4 color;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
  // Light is traced backwards from the eye. Close to the hole it bends, which is what lifts the far
  // side of the disk over the top and folds it underneath.
  const SPACE = HEAD + `
uniform sampler2DArray glyphs; uniform float count;
uniform vec2 size, mouse; uniform vec3 eye; uniform mat3 look;
uniform vec3 core, gold, ember, thread;
uniform float time, spin, cell, density, lines, scramble, heat, wave, shift, lens;
const float TAU = 6.2831853;
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float glyph(vec2 f, float id, float foot) { return textureLod(glyphs, vec3(f, floor(id * count)), max(0., log2(foot * 64.))).r; }
vec3 heatOf(float r) { float t = clamp((r - 2.7) / 8.6, 0., 1.); return t < .32 ? mix(core, gold, t / .32) : mix(gold, ember, (t - .32) / .68); }
// The disk, seen where a ray crosses its plane.
vec4 disk(vec3 p, vec3 dir, float gone, float near) {
  float r = length(p.xz);
  if (r < 2.55 || r > 12.5) return vec4(0.);
  float a = atan(p.z, p.x);
  float row = floor(r / cell), rr = (row + .5) * cell;
  float turn = time * spin * 2.6 / pow(rr, 1.5);
  float cols = floor(TAU * rr / (cell * .68));
  float u = fract((a + turn) / TAU) * cols;
  vec2 id = vec2(floor(u), row);
  vec2 f = vec2(fract(u), fract(r / cell));
  float h = hash(id + 3.1), beat = floor(time * (.25 + h * 2.2) * scramble + h * 40.);
  float foot = gone * lens / (cell * max(.12, abs(normalize(dir).y)));
  float sparkle = hash(id + beat * .37);
  float edge = smoothstep(2.55, 3.1, r) * (1. - smoothstep(8., 12.3, r));
  // Dust lanes: streaks that run along the orbit and thin out to nothing.
  float lane = noise(vec2(r * 3.4, 7.)) * .6 + noise(vec2(r * 9., 21.)) * .4;
  float swirl = noise(vec2((a + turn) * 3., r * 2.2)) * .6 + noise(vec2((a + turn) * 9., r * 5.)) * .4;
  float body = smoothstep(.18, .8, lane * .62 + swirl * .5);
  float show = step(1. - density * (.45 + .75 * body), hash(id + 9.7));
  float g = glyph(f, sparkle, foot) * show;
  float bright = .35 + 1.5 * pow(h, 3.) + .5 * body;
  float ring = exp(-pow((r - wave) * 1.3, 2.)) * step(.01, wave);
  // Matter swinging towards the eye looks brighter than matter swinging away.
  vec3 along = normalize(vec3(-p.z, 0., p.x));
  float beam = pow(1. - dot(along, normalize(dir)) * .36 / sqrt(max(1., r * .36)), 3.);
  float hot = 1. + 2.6 * near * heat + 3. * ring;
  float inner = pow(3.1 / r, 1.5);
  vec3 tone = mix(heatOf(r), core, clamp(near * heat * .7 + ring * .6, 0., 1.));
  vec3 light = tone * edge * beam * hot * (g * bright * (1.1 + 3.2 * inner) + body * (.05 + .62 * inner * inner));
  return vec4(light, edge * clamp(g * .6 + body * (.16 + .55 * inner), 0., .92));
}
// Far away: threads of light hung in rows, with glyphs sliding along them, and a few stars.
vec3 far(vec3 d, float foot) {
  float lon = atan(d.x, -d.z), lat = asin(clamp(d.y, -1., 1.));
  vec3 sum = vec3(0.);
  for (int k = 0; k < 2; k++) {
    float n = k == 0 ? 74. : 168., x = lon / TAU * n, c = floor(x), h = hash(vec2(c, float(k) * 7. + 1.));
    float on = step(1. - .62 * lines, h);
    float pix = foot * .8 * n / TAU;
    float w = max(pix, .006 + .012 * hash(vec2(c, 4.)));
    float at = .5 + (hash(vec2(c, 2.)) - .5) * .6;
    float line = exp(-pow((fract(x) - at) / w, 2.)) * min(1., (.01 / pix));
    float run = fract(lat * .35 + time * .035 * (.4 + h) * (h > .8 ? -1. : 1.) + h * 9.);
    float pulse = .16 + 1.9 * pow(run, 14.) + .25 * noise(vec2(lat * 7. + c, c));
    float fall = exp(-lat * lat * (k == 0 ? 1.4 : 2.4));
    sum += mix(thread, gold, step(.8, hash(vec2(c, 11.)))) * line * on * pulse * fall * (k == 0 ? 1.5 : .6);
    // Glyphs riding the thread.
    float gx = x * (k == 0 ? 3. : 2.), gc = floor(gx), tall = TAU / n / (k == 0 ? 2. : 1.34), y = (lat - time * .02 * (.5 + h)) / tall, r = floor(y);
    float gh = hash(vec2(gc + 31., r + float(k) * 13.));
    if (gh > 1. - .16 * lines) sum += thread * glyph(vec2(fract(gx), fract(y)), fract(gh * 91.7 + floor(time * .6 * scramble + gh * 9.) * .31), pix * 3.) * fall * (.5 + 2. * pow(fract(gh * 37.), 6.)) * (k == 0 ? .8 : .45);
  }
  vec2 s = vec2(lon, lat) * 46.; vec2 i = floor(s); float h = hash(i + 50.);
  if (h > .93) { vec2 f = fract(s) - .5 - (vec2(hash(i + 1.), hash(i + 2.)) - .5) * .6; sum += mix(thread, core, hash(i)) * exp(-dot(f, f) / max(.0006, pow(lens * 40., 2.))) * (h - .93) * 16. * min(1., .0009 / (lens * lens * 1300.)); }
  return sum;
}
void main() {
  vec2 q = (uv * 2. - 1.) * vec2(size.x / size.y, 1.);
  q.x -= shift;
  float near = exp(-dot(q - mouse, q - mouse) * 9.);
  vec3 d = normalize(look * vec3(q, -2.1));
  vec3 p = eye;
  // Skip the empty stretch before the hole matters.
  float skip = max(0., -dot(p, d) - 15.); p += d * skip;
  vec3 v = d; float gone = skip, h2 = dot(cross(p, v), cross(p, v));
  vec3 sum = vec3(0.); float clear = 1.; bool lost = false;
  for (int i = 0; i < 150; i++) {
    float r2 = dot(p, p), r = sqrt(r2);
    if (r < 1.) { lost = true; break; }
    if (r > 16. && dot(p, v) > 0.) break;
    float dt = clamp(r * .085, .03, .8);
    if (abs(p.y) < 1. && r < 13.) dt = min(dt, max(.05, abs(p.y / (v.y + sign(v.y) * .001)) * .6 + .04));
    v += -1.5 * h2 * p / (r2 * r2 * r) * dt;
    vec3 n = p + v * dt;
    if (p.y * n.y < 0.) {
      float k = p.y / (p.y - n.y); vec3 hit = mix(p, n, k);
      vec4 c = disk(hit, v, gone + dt * k, near);
      sum += c.rgb * clear; clear *= 1. - c.a;
      if (clear < .02) break;
    }
    p = n; gone += dt;
  }
  vec3 away = normalize(v); float foot = clamp(length(fwidth(away)), lens * .5, .05);
  if (!lost) sum += far(away, foot) * clear;
  color = vec4(min(sum, 24.), 1.);
}`;
  const DOWN = HEAD + `uniform sampler2D t; uniform vec2 px; uniform float cut; void main() { vec3 s = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec3 c = texture(t, uv + vec2(x, y) * px).rgb; s += c * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.) / 16. / (1. + cut * max(c.r, max(c.g, c.b))); } color = vec4(s * (1. + cut * max(s.r, max(s.g, s.b))), 1.); }`;
  const UP = HEAD + `uniform sampler2D t, under; uniform vec2 px; uniform float k; void main() { vec3 s = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) s += texture(t, uv + vec2(x, y) * px).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.) / 16.; color = vec4(texture(under, uv).rgb + s * k, 1.); }`;
  const STREAK = HEAD + `uniform sampler2D t; uniform vec2 px; void main() { vec3 s = vec3(0.); float w = 0.; for (int i = -24; i <= 24; i++) { float g = exp(-abs(float(i)) * .11); s += max(vec3(0.), texture(t, uv + vec2(float(i) * px.x * 2.4, 0.)).rgb - .55) * g; w += g; } color = vec4(s / w, 1.); }`;
  const FINAL = HEAD + `uniform sampler2D t, bloom, streak; uniform vec2 size; uniform float glow, flare, grain, time;
vec3 film(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec2 c = uv - .5;
  // A touch of colour fringing towards the corners, like an old anamorphic lens.
  vec2 off = c * dot(c, c) * .006;
  vec3 s = vec3(texture(t, uv + off).r, texture(t, uv).g, texture(t, uv - off).b);
  s += texture(bloom, uv).rgb * glow * .16 + texture(streak, uv).rgb * flare * vec3(1.1, .82, .6);
  s = film(s * .92);
  s *= 1. - .55 * smoothstep(.25, .95, length(c * vec2(1.05, 1.)));
  s += (hash(gl_FragCoord.xy + fract(time) * 613.) - .5) * grain * .09;
  color = vec4(pow(max(s, 0.), vec3(1. / 1.12)) + vec3(.012, .013, .018) * (1. - dot(c, c)), 1.);
}`;

  type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
  type Buf = { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number };
  let gl = ctx as WebGL2RenderingContext;
  let P: Record<"space" | "down" | "up" | "streak" | "final", Prog>;
  let atlas: WebGLTexture, layers = 1, scene: Buf, chain: Buf[] = [], rise: Buf[] = [], ray: Buf;
  let W = 0, H = 0, quality = 1;
  const make = (fs: string): Prog => {
    const sh = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); return x; };
    const p = gl.createProgram()!; gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    const u: Prog["u"] = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0;
    for (let i = 0; i < n; i++) { const k = gl.getActiveUniform(p, i)!.name; u[k] = gl.getUniformLocation(p, k); }
    return { p, u };
  };
  const buf = (w: number, h: number): Buf => {
    const t = gl.createTexture()!, f = gl.createFramebuffer()!; w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, float ? gl.RGBA16F : gl.RGBA8, w, h);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  const drop = (b?: Buf) => { if (b) { gl.deleteTexture(b.t); gl.deleteFramebuffer(b.f); } };
  let float = false;
  const letters = () => {
    const set = Array.from(new Set(Array.from(o.characters.replace(/\s/g, "")))).slice(0, 96); if (!set.length) set.push("0");
    const S = 64, c = document.createElement("canvas"); c.width = S; c.height = S * set.length;
    const g = c.getContext("2d")!; g.fillStyle = "#000"; g.fillRect(0, 0, S, c.height); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `600 46px ui-monospace,"SF Mono",Menlo,Consolas,monospace`;
    set.forEach((ch, i) => g.fillText(ch, S / 2, S * (i + 0.53), S * 0.8));
    gl.deleteTexture(atlas); atlas = gl.createTexture()!; layers = set.length;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    const px = g.getImageData(0, 0, S, c.height).data, data = new Uint8Array(S * S * layers);
    for (let l = 0; l < layers; l++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) data[(l * S + y) * S + x] = px[((l * S + (S - 1 - y)) * S + x) * 4];
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.R8, S, S, layers, 0, gl.RED, gl.UNSIGNED_BYTE, data); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.CLAMP_TO_EDGE);
  };
  const setup = () => {
    float = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float");
    gl.getExtension("OES_texture_float_linear");
    P = { space: make(SPACE), down: make(DOWN), up: make(UP), streak: make(STREAK), final: make(FINAL) };
    gl.bindVertexArray(gl.createVertexArray()); letters(); W = 0;
  };
  const fit = () => {
    const d = Math.min(2, window.devicePixelRatio || 1); const w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (!w || !h || (w === W && h === H)) return;
    W = canvas.width = w; H = canvas.height = h; buffers();
  };
  const buffers = () => {
    drop(scene); drop(ray); chain.forEach(drop); rise.forEach(drop);
    scene = buf(W * quality, H * quality); chain = []; rise = [];
    for (let i = 0, w = W / 2, h = H / 2; i < 6 && h > 8; i++, w /= 2, h /= 2) { chain.push(buf(w, h)); rise.push(buf(w, h)); }
    ray = buf(chain[2].w, chain[2].h);
  };
  const pass = (p: Prog, to: Buf | null, tex: Record<string, WebGLTexture>, f: Record<string, number | number[]>) => {
    gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : W, to ? to.h : H);
    Object.entries(tex).forEach(([k, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(k === "glyphs" ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, t); gl.uniform1i(p.u[k], i); });
    for (const k in f) { const v = f[k]; if (typeof v === "number") gl.uniform1f(p.u[k], v); else if (v.length === 2) gl.uniform2f(p.u[k], v[0], v[1]); else if (v.length === 3) gl.uniform3f(p.u[k], v[0], v[1], v[2]); else gl.uniformMatrix3fv(p.u[k], false, v); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const lin = (c: string) => [1, 3, 5].map((i) => Math.pow((parseInt(c.slice(i, i + 2), 16) || 0) / 255, 2.2));

  let raf = 0, last = 0, time = 40, seen = true, wave = 0, slow = 0, frames = 0;
  const to = { x: 0, y: 0, on: 0 }, me = { x: 0, y: 0, on: 0, sx: 9, sy: 9 };
  const draw = () => {
    if (!scene) return;
    const pitch = Math.max(0.01, (o.tilt * Math.PI) / 180 + me.y * 0.13), yaw = me.x * 0.3 + Math.sin(time * 0.05) * 0.06, dist = o.distance * (W < H ? 1.5 : 1);
    const eye = [Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist];
    const z = eye.map((v) => v / dist), roll = 0.1, x0 = [Math.cos(yaw), 0, -Math.sin(yaw)], y0 = [z[1] * x0[2] - z[2] * x0[1], z[2] * x0[0] - z[0] * x0[2], z[0] * x0[1] - z[1] * x0[0]];
    const x = x0.map((v, i) => v * Math.cos(roll) + y0[i] * Math.sin(roll)), y = y0.map((v, i) => v * Math.cos(roll) - x0[i] * Math.sin(roll));
    const shift = W > H ? (o.offset * W) / H : 0;
    gl.disable(gl.BLEND);
    pass(P.space, scene, { glyphs: atlas }, {
      count: layers - 0.001, size: [scene.w, scene.h], mouse: [me.sx - shift, me.sy], eye, look: [...x, ...y, ...z], core: lin(o.core), gold: lin(o.gold), ember: lin(o.ember), thread: lin(o.lineColor),
      time, spin: o.spin, cell: 0.3 * o.glyphSize, density: o.density, lines: o.lines, scramble: still.matches ? 0 : o.scramble, heat: me.on, wave, shift, lens: 2 / scene.h / 2.1,
    });
    let from = scene;
    chain.forEach((b, i) => { pass(P.down, b, { t: from.t }, { px: [1 / from.w, 1 / from.h], cut: i ? 0 : 1 }); from = b; });
    pass(P.streak, ray, { t: chain[2].t }, { px: [1 / chain[2].w, 0] });
    let top = chain[chain.length - 1];
    for (let i = chain.length - 2; i >= 0; i--) { pass(P.up, rise[i], { t: top.t, under: chain[i].t }, { px: [1 / top.w, 1 / top.h], k: 0.95 }); top = rise[i]; }
    pass(P.final, null, { t: scene.t, bloom: top.t, streak: ray.t }, { size: [W, H], glow: o.glow, flare: o.flare, grain: o.grain, time: still.matches ? 0 : time });
  };
  const frame = (now: number) => {
    raf = 0; const gap = now - (last || now), dt = Math.min(0.04, gap / 1000); last = now; time += dt;
    // Machines that cannot keep up get a slightly softer picture instead of a stutter.
    if (gap > 0 && gap < 200) { slow += (gap - slow) * 0.06; if (++frames > 50 && slow > 23 && quality > 0.5) { quality = Math.max(0.5, quality - 0.17); frames = 0; slow = 16; buffers(); } }
    const k = 1 - Math.exp(-3.2 * dt), j = 1 - Math.exp(-12 * dt);
    me.x += (to.x - me.x) * k; me.y += (to.y - me.y) * k; me.on += (to.on - me.on) * k;
    const ar = W / Math.max(1, H); if (me.sx > 8) { me.sx = to.x * ar; me.sy = to.y; } me.sx += (to.x * ar - me.sx) * j; me.sy += (to.y - me.sy) * j;
    if (wave > 0) { wave += dt * 6.5; if (wave > 15) wave = 0; }
    draw(); wake();
  };
  const wake = () => { if (!raf && seen && !document.hidden && !gl.isContextLost()) { if (still.matches) { draw(); return; } raf = requestAnimationFrame(frame); } };

  const onMove = (e: PointerEvent) => { if (!o.interactive || still.matches) return; const r = canvas.getBoundingClientRect(); to.x = ((e.clientX - r.left) / r.width) * 2 - 1; to.y = 1 - ((e.clientY - r.top) / r.height) * 2; to.on = 1; };
  const onLeave = () => { to.on = 0; to.x = to.y = 0; };
  const onClick = () => { if (o.interactive && !still.matches) wave = 2; };
  const host = canvas.parentElement ?? canvas; // content laid over the canvas still passes the pointer on
  host.addEventListener("pointermove", onMove); host.addEventListener("pointerleave", onLeave); host.addEventListener("click", onClick);
  const ro = new ResizeObserver(() => { if (ctx) { fit(); draw(); } }), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; if (ctx) wake(); });
  const onShow = () => { last = 0; wake(); }, onLost = (e: Event) => e.preventDefault(), onBack = () => { setup(); fit(); wake(); };
  if (ctx) { gl = ctx; setup(); fit(); ro.observe(canvas); io.observe(canvas); document.addEventListener("visibilitychange", onShow); still.addEventListener("change", onShow); canvas.addEventListener("webglcontextlost", onLost); canvas.addEventListener("webglcontextrestored", onBack); wake(); }

  return {
    update(n: Required<HorizonGlyphsProps>) { const redo = n.characters !== o.characters; o = n; if (!ctx) return; if (redo) letters(); if (!o.interactive) onLeave(); wake(); },
    destroy() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", onShow); still.removeEventListener("change", onShow);
      host.removeEventListener("pointermove", onMove); host.removeEventListener("pointerleave", onLeave); host.removeEventListener("click", onClick);
      canvas.removeEventListener("webglcontextlost", onLost); canvas.removeEventListener("webglcontextrestored", onBack); gl?.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
/* engine:end */

export default function HorizonGlyphs({
  characters = "0123456789STAYNGCMVΔΣΩλπψ∂∇∞+=·:",
  core = "#fff3dc",
  gold = "#ffb25a",
  ember = "#a8441a",
  lineColor = "#b9c9de",
  glyphSize = 1.3,
  density = 0.8,
  spin = 1,
  tilt = 12,
  distance = 17,
  offset = 0,
  lines = 0.7,
  glow = 1,
  flare = 0.6,
  scramble = 0.6,
  grain = 0.5,
  interactive = true,
}: HorizonGlyphsProps) {
  const ref = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof mountHorizonGlyphs> | null>(null);

  useEffect(() => {
    const options = { characters, core, gold, ember, lineColor, glyphSize, density, spin, tilt, distance, offset, lines, glow, flare, scramble, grain, interactive };
    if (engine.current) engine.current.update(options);
    else if (ref.current) {
      // Each mount gets a fresh canvas, because a WebGL context cannot be reopened once released.
      const canvas = document.createElement("canvas");
      canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
      canvas.setAttribute("aria-hidden", "true");
      ref.current.appendChild(canvas);
      engine.current = mountHorizonGlyphs(canvas, options);
    }
  }, [characters, core, gold, ember, lineColor, glyphSize, density, spin, tilt, distance, offset, lines, glow, flare, scramble, grain, interactive]);

  useEffect(() => {
    const host = ref.current;
    return () => {
      engine.current?.destroy();
      engine.current = null;
      host?.replaceChildren();
    };
  }, []);

  return <div ref={ref} style={{ position: "relative", width: "100%", height: "100%", minHeight: 240, overflow: "hidden", background: "#020204" }} />;
}
