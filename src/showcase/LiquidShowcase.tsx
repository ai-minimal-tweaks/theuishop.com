"use client";
import { useEffect, useRef } from "react";

export type LiquidShowcaseProps = {
  titles?: string;
  backgrounds?: string;
  images?: string;
  ink?: string;
  liquid?: number;
  ripples?: number;
  prism?: number;
  shine?: number;
  duration?: number;
  sensitivity?: number;
  titleSize?: number;
  deviceSize?: number;
  autoplay?: number;
  arrows?: boolean;
};

/* engine:start */
/** Builds the carousel inside `root`. No dependencies; returns update() and destroy(). */
function mountLiquidShowcase(root: HTMLElement, initial: Required<LiquidShowcaseProps>) {
  type Ctx = CanvasRenderingContext2D;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let o = initial;
  const TAU = Math.PI * 2;
  const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
  const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
  const safeUrl = (s: string) => (/^(https:\/\/|data:image\/)/.test(s) ? s : "");

  /* ------------------------------ devices ------------------------------ */
  // Every device is drawn around (0, 0) in a box about 1000 units tall.
  const box = (c: Ctx, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const grad = (c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, s]) => g.addColorStop(p, s)); return g; };
  const glow = (c: Ctx, x: number, y: number, r: number, color: string, clear: string) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, clear); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  const disc = (c: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); };
  const shadow = (c: Ctx, blur: number, y: number, a = 0.35) => { const m = c.getTransform(); const k = Math.hypot(m.a, m.b); c.shadowColor = `rgba(10,14,30,${a})`; c.shadowBlur = blur * k; c.shadowOffsetY = y * k; };
  const noShadow = (c: Ctx) => { c.shadowColor = "transparent"; c.shadowBlur = 0; c.shadowOffsetY = 0; };
  /** A slab with real thickness: the outline is stacked sideways, then the face goes on top. */
  const slab = (c: Ctx, w: number, h: number, r: number, dx: number, dy: number, edge: [number, string][], rim: string) => {
    const n = Math.ceil(Math.hypot(dx, dy) * 1.5);
    shadow(c, 70, 46, 0.4);
    c.fillStyle = edge[Math.floor(edge.length / 2)][1];
    box(c, -w / 2 + dx, -h / 2 + dy, w, h, r); c.fill();
    noShadow(c);
    c.fillStyle = grad(c, 0, -h / 2, 0, h / 2, edge);
    for (let i = n; i >= 0; i--) { box(c, -w / 2 + (dx * i) / n, -h / 2 + (dy * i) / n, w, h, r); c.fill(); }
    c.lineWidth = 3; c.strokeStyle = rim; box(c, -w / 2 + 1.5, -h / 2 + 1.5, w - 3, h - 3, r - 1.5); c.stroke();
  };
  const lens = (c: Ctx, x: number, y: number, r: number, ring: string) => {
    shadow(c, 9, 5, 0.5); disc(c, x, y, r, ring); noShadow(c);
    disc(c, x, y, r, grad(c, x - r, y - r, x + r, y + r, [[0, "#ffffff"], [0.3, ring], [0.7, "#4c4f58"], [1, "#d8dade"]]));
    disc(c, x, y, r * 0.88, "#08090d");
    disc(c, x, y, r * 0.7, grad(c, x, y - r, x, y + r, [[0, "#20232e"], [1, "#0c0e15"]]));
    disc(c, x, y, r * 0.44, "#030408");
    c.save(); c.beginPath(); c.arc(x, y, r * 0.62, 0, TAU); c.clip(); glow(c, x - r * 0.2, y - r * 0.26, r * 0.5, "rgba(120,150,255,.75)", "rgba(80,90,255,0)"); glow(c, x + r * 0.24, y + r * 0.26, r * 0.36, "rgba(190,90,220,.5)", "rgba(190,90,220,0)"); c.restore();
    disc(c, x - r * 0.24, y - r * 0.3, r * 0.1, "rgba(255,255,255,.95)");
  };
  /** Ribbons of light, the kind a phone ships with. */
  const wallpaper = (c: Ctx, w: number, h: number, base: string[], ribbons: string[], seed: number) => {
    c.fillStyle = grad(c, -w / 2, -h / 2, w / 2, h / 2, base.map((b, i) => [i / (base.length - 1), b]));
    c.fillRect(-w / 2, -h / 2, w, h);
    ribbons.forEach((color, i) => {
      const y = -h * 0.1 + (i - ribbons.length / 2) * h * 0.13, s = Math.sin(seed + i * 1.7);
      const edge = new Path2D();
      edge.moveTo(-w, y + h * 0.28); edge.bezierCurveTo(-w * 0.2, y + h * (0.34 + s * 0.1), -w * 0.05, y - h * (0.34 - s * 0.08), w, y - h * 0.3);
      const body = new Path2D(edge); body.lineTo(w, h); body.lineTo(-w, h); body.closePath();
      c.save(); c.clip(body); c.globalAlpha = 0.85;
      c.fillStyle = grad(c, -w * 0.3, y - h * 0.2, w * 0.2, y + h * 0.34, [[0, color], [1, color + "00"]]); c.fillRect(-w, -h, w * 2, h * 2);
      c.globalAlpha = 0.5; c.lineWidth = 5; c.strokeStyle = "#ffffff"; c.stroke(edge); c.restore();
    });
  };
  const text = (c: Ctx, s: string, x: number, y: number, size: number, weight = 300, align: CanvasTextAlign = "center", fill = "#fff") => { c.font = `${weight} ${size}px ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`; c.textAlign = align; c.textBaseline = "alphabetic"; c.fillStyle = fill; c.fillText(s, x, y); };
  const glare = (c: Ctx, w: number, h: number, a = 0.16) => { c.fillStyle = grad(c, -w / 2, -h / 2, w / 2, h * 0.3, [[0, `rgba(255,255,255,${a})`], [0.32, `rgba(255,255,255,${a * 0.35})`], [0.33, "rgba(255,255,255,0)"], [1, "rgba(255,255,255,0)"]]); c.fillRect(-w / 2, -h / 2, w, h); };
  /** Glass front: bezel, clipped screen, camera hole. */
  const screen = (c: Ctx, w: number, h: number, r: number, pad: number, draw: () => void, hole?: [number, number]) => {
    box(c, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, r - 5); c.fillStyle = "#050608"; c.fill();
    c.save(); box(c, -w / 2 + pad, -h / 2 + pad, w - pad * 2, h - pad * 2, Math.max(4, r - pad)); c.clip(); draw(); glare(c, w, h); c.restore();
    if (hole) { disc(c, hole[0], hole[1], 11, "#020204"); disc(c, hole[0], hole[1], 5, "#1a2140"); }
  };
  const put = (c: Ctx, x: number, y: number, turn: number, skew: number, scale: number, draw: () => void) => { c.save(); c.translate(x, y); c.rotate((turn * Math.PI) / 180); c.transform(1, Math.tan((skew * Math.PI) / 180), 0, 1, 0, 0); c.scale(scale, scale); draw(); c.restore(); };
  const STEEL: [number, string][] = [[0, "#f4f4f2"], [0.12, "#8f9299"], [0.5, "#c9cbd0"], [0.86, "#7d8087"], [1, "#e6e7e9"]];

  const ultra = (c: Ctx) => {
    put(c, 190, -6, 11, -5, 1, () => {
      slab(c, 450, 930, 42, 26, 8, STEEL, "#f6f6f4");
      box(c, -221, -461, 442, 922, 38); c.fillStyle = grad(c, -220, -460, 220, 460, [[0, "#c8cbd6"], [0.45, "#9da1b0"], [1, "#6f7384"]]); c.fill();
      c.save(); c.clip(); glow(c, -140, -360, 520, "rgba(255,255,255,.5)", "rgba(255,255,255,0)"); c.restore();
      lens(c, -142, -366, 56, "#c3c5cc"); lens(c, -142, -232, 56, "#c3c5cc"); lens(c, -142, -98, 56, "#c3c5cc");
      lens(c, -22, -304, 34, "#b4b7bf"); lens(c, -22, -184, 34, "#b4b7bf"); disc(c, -22, -386, 15, "#fff6df"); disc(c, -22, -386, 8, "#ffe7a8");
    });
    put(c, -160, 24, -7, 4, 1, () => {
      slab(c, 450, 930, 42, -24, 9, STEEL, "#fbfbfa");
      screen(c, 450, 930, 42, 15, () => {
        wallpaper(c, 450, 930, ["#0b1030", "#2c2a72", "#0a0c1e"], ["#5a7bff", "#a56bff", "#ff8fc2", "#ffc98a"], 1.2);
        text(c, "10:09", 0, -250, 126, 200); text(c, "Friday, 1 January", 0, -196, 30, 400);
        box(c, -182, 306, 364, 92, 46); c.fillStyle = "rgba(255,255,255,.2)"; c.fill();
        ["#ffd166", "#7ee0a1", "#8fbcff", "#ff9fc0"].forEach((f, i) => { box(c, -160 + i * 88, 322, 60, 60, 20); c.fillStyle = f; c.fill(); });
      }, [0, -424]);
    });
    put(c, -452, 120, 15, 0, 1, () => {
      shadow(c, 26, 16, 0.4); box(c, -13, -330, 26, 610, 13); c.fillStyle = grad(c, -13, 0, 13, 0, [[0, "#6f727c"], [0.35, "#e9eaee"], [1, "#565963"]]); c.fill(); noShadow(c);
      c.beginPath(); c.moveTo(-10, 278); c.lineTo(10, 278); c.lineTo(2, 330); c.lineTo(-2, 330); c.fillStyle = "#3c3e46"; c.fill(); box(c, -6, 60, 12, 74, 6); c.fillStyle = "#83868f"; c.fill();
    });
  };
  const flip = (c: Ctx) => {
    const MINT: [number, string][] = [[0, "#e8fff8"], [0.15, "#7bb5a6"], [0.5, "#b8e5d8"], [0.85, "#6aa393"], [1, "#dcfff5"]];
    put(c, 150, -10, 9, -5, 1, () => {
      slab(c, 420, 950, 60, 22, 8, MINT, "#effffa");
      screen(c, 420, 950, 60, 15, () => {
        wallpaper(c, 420, 950, ["#08332d", "#1d7e70", "#062420"], ["#38d6b5", "#b9ffd9", "#ffe27a"], 2.4);
        text(c, "10", 0, -226, 176, 200); text(c, "09", 0, -70, 176, 200);
        c.fillStyle = grad(c, 0, -34, 0, 34, [[0, "rgba(0,0,0,0)"], [0.45, "rgba(0,0,0,.34)"], [0.55, "rgba(255,255,255,.28)"], [1, "rgba(255,255,255,0)"]]); c.fillRect(-210, -34, 420, 68);
      }, [0, -428]);
    });
    put(c, -196, 196, -8, 4, 1, () => {
      slab(c, 430, 478, 58, -32, 12, MINT, "#f4fffc");
      c.fillStyle = "#57907f"; c.fillRect(-214, 232, 428, 4);
      box(c, -205, -229, 410, 458, 48); c.fillStyle = "#06090a"; c.fill();
      c.save(); box(c, -196, -220, 392, 440, 42); c.clip();
      wallpaper(c, 400, 450, ["#0d3c36", "#2aa08c", "#0a2a26"], ["#7df0cf", "#ffe27a", "#ff9fc0"], 0.4);
      text(c, "10:09", 0, -40, 120, 300); text(c, "Sunny, 26°", 0, 10, 32, 500); glare(c, 400, 450, 0.2); c.restore();
      lens(c, -128, 150, 46, "#a8d8ca"); lens(c, -18, 150, 46, "#a8d8ca");
    });
  };
  const fold = (c: Ctx) => {
    const NAVY: [number, string][] = [[0, "#dfe6f5"], [0.2, "#5b6a8c"], [0.5, "#94a3c4"], [0.85, "#46536f"], [1, "#cfd9ee"]];
    const half = (side: number) => {
      c.save(); c.transform(1, side * 0.085, 0, 1, 0, 0); c.scale(0.97, 1);
      const w = 430, h = 900, x = side < 0 ? -w : 0;
      shadow(c, 80, 50, 0.4); box(c, x, -h / 2, w, h, side < 0 ? 48 : 48); c.fillStyle = "#4b5876"; c.fill(); noShadow(c);
      for (let i = 16; i >= 0; i--) { c.fillStyle = grad(c, 0, -450, 0, 450, NAVY); c.beginPath(); c.roundRect(x + side * i, -h / 2 + i * 0.5, w, h, side < 0 ? [48, 0, 0, 48] : [0, 48, 48, 0]); c.fill(); }
      c.beginPath(); c.roundRect(x + (side < 0 ? 6 : 0), -h / 2 + 6, w - 6, h - 12, side < 0 ? [43, 0, 0, 43] : [0, 43, 43, 0]); c.fillStyle = "#050609"; c.fill();
      c.save(); c.beginPath(); c.roundRect(x + (side < 0 ? 18 : 0), -h / 2 + 18, w - 18, h - 36, side < 0 ? [32, 0, 0, 32] : [0, 32, 32, 0]); c.clip();
      wallpaper(c, 880, 900, ["#07142f", "#1d4db0", "#071024"], ["#4f8dff", "#8fd3ff", "#ffb38a", "#ff7aa8"], 3.1);
      if (side < 0) { text(c, "10:09", -370, -270, 118, 200, "left"); text(c, "Friday, 1 January", -364, -216, 30, 400, "left"); }
      else {
        box(c, 46, -340, 320, 210, 36); c.fillStyle = "rgba(255,255,255,.2)"; c.fill(); text(c, "26°", 78, -236, 82, 300, "left"); text(c, "Clear all day", 80, -180, 28, 500, "left"); disc(c, 306, -266, 30, "#ffd166");
        ["#ffd166", "#7ee0a1", "#ff9fc0", "#8fbcff", "#c9b2f7", "#ff8a6b", "#6fe3e1", "#f4f4f6"].forEach((f, i) => { box(c, 46 + (i % 4) * 84, 196 + Math.floor(i / 4) * 92, 66, 66, 22); c.fillStyle = f; c.fill(); });
        disc(c, 210, -400, 10, "#03040a");
      }
      c.fillStyle = side < 0 ? grad(c, -150, 0, 0, 0, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,.42)"]]) : grad(c, 0, 0, 120, 0, [[0, "rgba(255,255,255,.24)"], [0.2, "rgba(255,255,255,.05)"], [1, "rgba(255,255,255,0)"]]);
      c.fillRect(-440, -460, 880, 920); c.restore(); c.restore();
    };
    put(c, 0, 20, -4, 0, 0.98, () => { half(-1); half(1); });
  };
  const watch = (c: Ctx) => {
    put(c, 0, 0, 9, -3, 1, () => {
      const band = (s: number) => {
        c.beginPath(); c.moveTo(-150, s * 200); c.bezierCurveTo(-150, s * 320, -120, s * 420, -104, s * 560); c.lineTo(104, s * 560); c.bezierCurveTo(120, s * 420, 150, s * 320, 150, s * 200); c.closePath();
        shadow(c, 50, 30, 0.35); c.fillStyle = "#e8622c"; c.fill(); noShadow(c);
        c.save(); c.clip(); c.fillStyle = grad(c, -150, 0, 150, 0, [[0, "rgba(90,20,0,.55)"], [0.22, "rgba(255,180,130,.35)"], [0.6, "rgba(0,0,0,0)"], [1, "rgba(90,20,0,.6)"]]); c.fillRect(-160, -600, 320, 1200);
        c.strokeStyle = "rgba(90,25,0,.45)"; c.lineWidth = 7; for (let i = 0; i < 11; i++) { c.beginPath(); c.moveTo(-160, s * (262 + i * 30)); c.quadraticCurveTo(0, s * (276 + i * 30), 160, s * (262 + i * 30)); c.stroke(); } c.restore();
      };
      band(-1); band(1);
      box(c, 262, -62, 44, 124, 16); c.fillStyle = grad(c, 262, -62, 262, 62, [[0, "#6a6c72"], [0.5, "#f08a4b"], [1, "#55575d"]]); c.fill();
      shadow(c, 70, 44, 0.45); box(c, -274, -274, 548, 548, 176); c.fillStyle = "#85878d"; c.fill(); noShadow(c);
      for (let i = 20; i >= 0; i--) { box(c, -274 + i, -274 + i * 0.6, 548, 548, 176); c.fillStyle = grad(c, 0, -274, 0, 274, STEEL); c.fill(); }
      box(c, -266, -266, 532, 532, 168); c.fillStyle = grad(c, -266, -266, 266, 266, [[0, "#f0f0ee"], [0.5, "#b2b4b9"], [1, "#8b8d93"]]); c.fill();
      disc(c, 0, 0, 246, grad(c, -246, -246, 246, 246, [[0, "#55575e"], [0.5, "#1b1c20"], [1, "#9a9ca2"]])); disc(c, 0, 0, 232, "#040506");
      c.save(); c.beginPath(); c.arc(0, 0, 222, 0, TAU); c.clip();
      glow(c, 0, 210, 420, "rgba(232,98,44,.5)", "rgba(232,98,44,0)");
      for (let i = 0; i < 60; i++) { c.save(); c.rotate((i / 60) * TAU); c.fillStyle = i % 5 ? "rgba(255,255,255,.45)" : "#fff"; c.fillRect(-1.5 - Number(i % 5 === 0) * 1.5, -212, i % 5 ? 3 : 6, i % 5 ? 12 : 26); c.restore(); }
      ["12", "3", "6", "9"].forEach((n, i) => text(c, n, Math.sin((i * TAU) / 4) * 158, -Math.cos((i * TAU) / 4) * 158 + 18, 50, 600));
      const arc = (r: number, a: number, col: string) => { c.lineWidth = 13; c.lineCap = "round"; c.strokeStyle = col + "44"; c.beginPath(); c.arc(0, 78, r, 0, TAU); c.stroke(); c.strokeStyle = col; c.beginPath(); c.arc(0, 78, r, -TAU / 4, -TAU / 4 + a); c.stroke(); };
      arc(44, 4.6, "#ffb03a"); arc(27, 3.4, "#63e6a0");
      const hand = (a: number, l: number, w: number, col: string) => { c.save(); c.rotate(a); shadow(c, 8, 4, 0.6); box(c, -w / 2, -l, w, l + 18, w / 2); c.fillStyle = col; c.fill(); noShadow(c); c.restore(); };
      hand((10.15 / 12) * TAU, 104, 15, "#fff"); hand((9 / 60) * TAU, 160, 11, "#fff"); hand((34 / 60) * TAU, 186, 4, "#ff7a3d"); disc(c, 0, 0, 12, "#ff7a3d"); disc(c, 0, 0, 5, "#111");
      glare(c, 470, 470, 0.22); c.restore();
    });
  };
  const buds = (c: Ctx) => {
    const WHITE: [number, string][] = [[0, "#ffffff"], [0.5, "#dfe1e6"], [1, "#a9adb8"]];
    put(c, 0, 250, -3, 0, 1, () => {
      box(c, -300, -292, 600, 246, 84); shadow(c, 50, 20, 0.28); c.fillStyle = grad(c, 0, -292, 0, -46, [[0, "#f8f9fb"], [1, "#c6cad4"]]); c.fill(); noShadow(c);
      box(c, -270, -266, 540, 216, 64); c.fillStyle = grad(c, 0, -266, 0, -50, [[0, "#a9aebb"], [1, "#e5e8ee"]]); c.fill();
      shadow(c, 80, 54, 0.4); box(c, -312, -56, 624, 334, 104); c.fillStyle = "#e8eaef"; c.fill(); noShadow(c);
      c.fillStyle = grad(c, -312, -56, 312, 278, WHITE); c.fill();
      box(c, -290, -50, 580, 92, 44); c.fillStyle = grad(c, 0, -50, 0, 42, [[0, "#8d92a0"], [1, "#cfd3db"]]); c.fill();
      c.save(); box(c, -312, -56, 624, 334, 104); c.clip(); glow(c, -170, 70, 330, "rgba(255,255,255,.95)", "rgba(255,255,255,0)"); glow(c, 260, 260, 300, "rgba(120,130,165,.35)", "rgba(120,130,165,0)"); c.restore();
      disc(c, 0, 176, 7, "#55e08c"); box(c, -64, 96, 128, 7, 3.5); c.fillStyle = "rgba(90,96,112,.35)"; c.fill();
    });
    const bud = (s: number) => put(c, s * 214, -150, s * 9, 0, 1.06, () => {
      c.scale(s, 1);
      shadow(c, 46, 34, 0.35); box(c, -30, -30, 76, 330, 30); c.fillStyle = "#eef0f4"; c.fill(); noShadow(c);
      c.fillStyle = grad(c, -30, 0, 46, 0, [[0, "#b9bdc8"], [0.35, "#ffffff"], [0.8, "#dadde4"], [1, "#9a9fac"]]); c.fill();
      box(c, 22, 26, 9, 236, 4.5); c.fillStyle = grad(c, 0, 26, 0, 262, [[0, "#7db4ff"], [0.5, "#c9b2f7"], [1, "#7df0cf"]]); c.fill();
      c.save(); c.rotate(-0.35); c.beginPath(); c.ellipse(-116, -84, 58, 48, 0, 0, TAU); c.fillStyle = grad(c, -170, -130, -60, -40, [[0, "#ffffff"], [1, "#a6abb8"]]); c.fill(); c.beginPath(); c.ellipse(-146, -84, 19, 32, 0, 0, TAU); c.fillStyle = "#555b6a"; c.fill(); c.restore();
      c.beginPath(); c.ellipse(-16, -66, 102, 92, -0.25, 0, TAU); c.fillStyle = grad(c, -110, -150, 70, 30, [[0, "#ffffff"], [0.55, "#e9ebf0"], [1, "#a4a9b6"]]); c.fill();
      c.save(); c.clip(); glow(c, -44, -112, 84, "rgba(255,255,255,1)", "rgba(255,255,255,0)"); c.restore();
      box(c, -12, -104, 34, 14, 7); c.fillStyle = "#4d5362"; c.fill();
    });
    bud(-1); bud(1);
  };
  const DEVICES = [ultra, flip, fold, watch, buds];

  /* ------------------------------- stage ------------------------------- */
  const el = (tag: string, css: string, parent: HTMLElement) => { const n = document.createElement(tag); n.style.cssText = css; parent.appendChild(n); return n; };
  const stage = el("div", "position:absolute;inset:0;overflow:hidden;cursor:grab;touch-action:pan-y;user-select:none;-webkit-user-select:none;outline-offset:-4px", root);
  stage.tabIndex = 0;
  stage.setAttribute("role", "group");
  stage.setAttribute("aria-roledescription", "carousel");
  const canvas = el("canvas", "position:absolute;inset:0;width:100%;height:100%;display:block", stage) as HTMLCanvasElement;
  const said = el("div", "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap", stage);
  said.setAttribute("aria-live", "polite");
  const button = (side: "left" | "right", label: string, d: string) => {
    const b = el("button", `position:absolute;top:50%;${side}:clamp(10px,2.4%,28px);width:48px;height:48px;margin:-24px 0 0;border:0;border-radius:50%;background:rgba(255,255,255,.92);color:#15171c;display:grid;place-items:center;cursor:pointer;padding:0;box-shadow:0 8px 24px -8px rgba(15,20,40,.45);transition:transform .2s`, stage) as HTMLButtonElement;
    b.type = "button"; b.setAttribute("aria-label", label);
    b.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    b.addEventListener("click", () => { touched = true; go(side === "left" ? -1 : 1); });
    b.addEventListener("pointerdown", (e) => e.stopPropagation());
    return b;
  };

  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false });
  const FRAG = `
precision highp float;
uniform sampler2D a, b;
uniform vec2 size; uniform float p, time, liquid, ripples, prism, shine, pull, pullY, flow, calm;
varying vec2 uv;
// The seam: a slow curve that bows towards the pointer.
float seam(float y) {
  float on = sin(3.14159 * clamp(p, 0., 1.));
  float s = mix(size.x / size.y + .34, -.34, p);
  s += on * liquid * (.05 * sin(y * 4.1 + time * .9) + .032 * sin(y * 8.3 - time * 1.3 + 1.7) + .012 * sin(y * 17. + time * 2.1));
  return s + pull * .16 * exp(-pow((y - pullY) * 3.1, 2.));
}
float ridge(float d, float w) { return exp(-d * d / (w * w)); }
// Height of the liquid sheet: one thick roll at the seam and thinner ones running either side of it.
float sheet(vec2 q) {
  float d = q.x - seam(q.y);
  float h = ridge(d, .085);
  float sway = .03 * sin(q.y * 5. + time * 1.1);
  h += ripples * .36 * ridge(d - .19 - sway, .03 + .012 * sin(q.y * 3. + time));
  h += ripples * .28 * ridge(d + .2 + sway * 1.4, .034);
  h += ripples * .17 * ridge(d - .33 + sway * 1.8, .026);
  h += ripples * .14 * ridge(d + .35 - sway, .03);
  return h * liquid * calm * (.75 + .25 * abs(flow));
}
vec3 look(sampler2D t, vec2 c, vec2 bend, float drift) {
  vec3 sum = vec3(0.), weight = vec3(0.);
  for (int i = 0; i < 12; i++) {
    float k = float(i) / 11. - .5;
    vec2 at = c + bend * (1. + k * prism * .34);
    at.x += drift;
    vec3 s = texture2D(t, clamp(at, .001, .999)).rgb;
    vec3 w = max(vec3(0.), 1. - abs(vec3(k + .36, k, k - .36)) * 2.4);
    sum += s * w; weight += w;
  }
  return sum / weight;
}
void main() {
  float ar = size.x / size.y;
  vec2 q = vec2(uv.x * ar, uv.y);
  float e = .003;
  float h = sheet(q);
  vec2 g = vec2(sheet(q + vec2(e, 0.)) - h, sheet(q + vec2(0., e)) - h) / e;
  vec2 bend = -g * .0056 * vec2(1. / ar, 1.);
  float d = q.x - seam(q.y);
  float side = smoothstep(-1.4 / size.y, 1.4 / size.y, d);
  vec3 from = look(a, uv, bend, p * .12), to = look(b, uv, bend, -(1. - p) * .12);
  vec3 col = mix(from, to, side);
  // Light from the upper left catches the rolls.
  vec3 n = normalize(vec3(-g * .09, 1.));
  float spec = pow(max(0., dot(n, normalize(vec3(-.52, .34, .78)))), 26.);
  float back = pow(max(0., dot(n, normalize(vec3(.66, -.1, .74)))), 34.);
  float flat_ = pow(.78 / length(vec3(.52, .34, .78)), 26.), flatB = pow(.74 / length(vec3(.66, .1, .74)), 34.);
  col += shine * (.5 * max(0., spec - flat_) + .2 * max(0., back - flatB)) * smoothstep(0., .06, h);
  col *= 1. - .13 * ridge(d + .045, .05) * calm * liquid;
  gl_FragColor = vec4(col, 1.);
}`;
  let prog: WebGLProgram | null = null;
  const at: Record<string, WebGLUniformLocation | null> = {};
  const setup = () => {
    if (!gl) return;
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec2 v; varying vec2 uv; void main() { uv = v * .5 + .5; gl_Position = vec4(v, 0., 1.); }"));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, "v"); gl.vertexAttribPointer(gl.getAttribLocation(prog, "v"), 2, gl.FLOAT, false, 0, 0);
    ["a", "b", "size", "p", "time", "liquid", "ripples", "prism", "shine", "pull", "pullY", "flow", "calm"].forEach((n) => (at[n] = gl.getUniformLocation(prog!, n)));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
  };

  /* ------------------------------- slides ------------------------------- */
  let W = 0, H = 0;
  let list: string[] = [];
  const photos = new Map<string, HTMLImageElement>();
  const cache = new Map<number, WebGLTexture>();
  const photo = (i: number) => {
    const url = safeUrl(lines(o.images)[i] ?? "");
    if (!url) return null;
    let im = photos.get(url);
    if (!im) { im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => { forget(); dirty = true; }; im.src = url; photos.set(url, im); }
    return im.complete && im.naturalWidth ? im : null;
  };
  const paint = (i: number) => {
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const c = cv.getContext("2d")!;
    const tints = lines(o.backgrounds); const bg = tints[i % Math.max(1, tints.length)] || "#dfe6f5";
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const lit = c.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.56);
    lit.addColorStop(0, "rgba(255,255,255,.34)"); lit.addColorStop(0.5, "rgba(255,255,255,.06)"); lit.addColorStop(1, "rgba(20,24,50,.14)");
    c.fillStyle = lit; c.fillRect(0, 0, W, H);
    // Title: as large as the frame allows, and the device stands in front of it.
    const fontOf = (s: number) => `600 ${s}px "Helvetica Neue",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Arial,sans-serif`;
    let size = H * 0.235 * o.titleSize;
    c.font = fontOf(size); if ("letterSpacing" in c) c.letterSpacing = `${-size * 0.045}px`;
    const wide = c.measureText(list[i]).width; const room = W * 0.9;
    if (wide > room) size *= room / wide;
    c.font = fontOf(size); if ("letterSpacing" in c) c.letterSpacing = `${-size * 0.045}px`;
    const tall = W < H;
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = o.ink; c.fillText(list[i], W / 2, H * (tall ? 0.19 : 0.215));
    if ("letterSpacing" in c) c.letterSpacing = "0px";
    const im = photo(i);
    const room2 = Math.min(H * (tall ? 0.56 : 0.72), W * 0.74) * o.deviceSize;
    c.save(); c.translate(W / 2, H * (tall ? 0.57 : 0.575));
    if (im) { const k = Math.min((W * 0.7) / im.naturalWidth, room2 / im.naturalHeight); c.drawImage(im, (-im.naturalWidth * k) / 2, (-im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k); }
    else {
      // Soft floor shadow, then the device.
      c.save(); c.translate(0, room2 * 0.53); c.scale(1, 0.13); const g = c.createRadialGradient(0, 0, 0, 0, 0, room2 * 0.56); g.addColorStop(0, "rgba(15,18,40,.42)"); g.addColorStop(1, "rgba(15,18,40,0)"); c.fillStyle = g; c.fillRect(-room2, -room2, room2 * 2, room2 * 2); c.restore();
      c.scale(room2 / 1060, room2 / 1060); DEVICES[i % DEVICES.length](c);
    }
    c.restore();
    return cv;
  };
  const texture = (i: number) => {
    let t = cache.get(i);
    if (t || !gl) return t ?? null;
    t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, paint(i));
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    cache.set(i, t);
    return t;
  };
  const forget = () => { cache.forEach((t) => gl?.deleteTexture(t)); cache.clear(); };

  /* ------------------------------- motion ------------------------------- */
  const wrap = (i: number) => ((i % list.length) + list.length) % list.length;
  let index = 0, pos = 0, vel = 0, goal = 0, time = 0, last = 0, raf = 0, dirty = true, seen = true, touched = false, idle = 0, pull = 0, pullTo = 0, pullY = 0.5, flow = 0;
  let drag: null | { id: number; x: number; from: number; lastX: number; lastT: number; v: number } = null;
  const announce = () => { said.textContent = `${list[wrap(index)]}, ${wrap(index) + 1} of ${list.length}`; stage.setAttribute("aria-label", "Devices. Drag, or use the left and right arrow keys."); };
  function go(d: number) { if (list.length < 2) return; if (Math.abs(goal + d - pos) > 1.6) return; goal += d; idle = 0; wake(); }
  const settle = () => { const n = Math.round(pos); index = wrap(index + n); pos -= n; goal -= n; if (n) announce(); };

  const render = () => {
    if (!gl || !prog || !W) return;
    const dir = pos >= 0 ? 1 : -1;
    const p = Math.abs(pos);
    // Going back is the same liquid seen from the other side, so the seam always tracks the finger.
    const a = dir > 0 ? index : wrap(index - 1), b = dir > 0 ? wrap(index + 1) : index;
    const at01 = dir > 0 ? p : 1 - p;
    gl.viewport(0, 0, W, H);
    const ta = texture(a), tb = at01 > 0 ? texture(b) : ta;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ta); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tb);
    gl.uniform1i(at.a, 0); gl.uniform1i(at.b, 1); gl.uniform2f(at.size, W, H);
    const calm = still.matches ? 0 : Math.min(1, Math.sin(Math.PI * clamp(at01, 0, 1)) * 3.2);
    gl.uniform1f(at.p, at01); gl.uniform1f(at.time, time); gl.uniform1f(at.liquid, still.matches ? 0 : o.liquid); gl.uniform1f(at.ripples, o.ripples); gl.uniform1f(at.prism, o.prism); gl.uniform1f(at.shine, o.shine);
    gl.uniform1f(at.pull, pull); gl.uniform1f(at.pullY, pullY); gl.uniform1f(at.flow, flow); gl.uniform1f(at.calm, calm);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.033, (now - (last || now)) / 1000); last = now;
    time += dt;
    if (!drag) {
      const k = 30 / Math.max(0.2, o.duration) ** 2; // critically damped, so it lands without bouncing
      vel += (k * (goal - pos) - 2 * Math.sqrt(k) * vel) * dt; pos += vel * dt;
      if (Math.abs(goal - pos) < 0.0008 && Math.abs(vel) < 0.004) { pos = goal; vel = 0; }
      if (Math.abs(pos) >= 1 || pos === goal) settle();
      if (o.autoplay > 0 && !touched && !still.matches && pos === goal) { idle += dt; if (idle > o.autoplay) go(1); }
    }
    pull += (pullTo - pull) * (1 - Math.exp(-9 * dt)); flow += (clamp(vel, -2, 2) * 0.5 - flow) * (1 - Math.exp(-8 * dt));
    if (!drag) pullTo *= Math.exp(-5 * dt);
    const moving = drag || pos !== goal || pos !== 0 || Math.abs(pull) > 0.002;
    if (moving || dirty) { dirty = false; render(); }
    if (moving || (o.autoplay > 0 && !touched && !still.matches)) wake();
  };
  const wake = () => { if (!raf && seen && !document.hidden) { if (!last) last = performance.now(); raf = requestAnimationFrame(frame); } else if (!seen) last = 0; };

  const onDown = (e: PointerEvent) => {
    if (e.button || list.length < 2) return;
    settle(); touched = true; drag = { id: e.pointerId, x: e.clientX, from: pos, lastX: e.clientX, lastT: e.timeStamp, v: 0 };
    stage.setPointerCapture(e.pointerId); stage.style.cursor = "grabbing"; wake();
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const r = stage.getBoundingClientRect();
    pos = clamp(drag.from - ((e.clientX - drag.x) / r.width) * 1.25 * o.sensitivity, -0.999, 0.999);
    const dt = Math.max(1, e.timeStamp - drag.lastT); drag.v += ((-(e.clientX - drag.lastX) / r.width / dt) * 1000 - drag.v) * 0.4;
    pullTo = clamp(-drag.v * 0.55, -1, 1); pullY = 1 - (e.clientY - r.top) / r.height; vel = drag.v;
    drag.lastX = e.clientX; drag.lastT = e.timeStamp; wake();
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const v = e.timeStamp - drag.lastT > 90 ? 0 : drag.v; drag = null; stage.style.cursor = "grab";
    const aim = pos + v * 0.22; goal = Math.abs(aim) > 0.34 ? Math.sign(aim) : 0; vel = clamp(v, -4, 4); wake();
  };
  const onKey = (e: KeyboardEvent) => { if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return; e.preventDefault(); touched = true; go(e.key === "ArrowLeft" ? -1 : 1); };
  const prev = button("left", "Previous device", "M15 5l-7 7 7 7"), next = button("right", "Next device", "M9 5l7 7-7 7");
  stage.addEventListener("pointerdown", onDown); stage.addEventListener("pointermove", onMove); stage.addEventListener("pointerup", onUp); stage.addEventListener("pointercancel", onUp); stage.addEventListener("keydown", onKey);

  const apply = () => { list = lines(o.titles); if (!list.length) list = ["Galaxy"]; index = wrap(index); prev.style.display = next.style.display = o.arrows && list.length > 1 ? "grid" : "none"; forget(); announce(); dirty = true; wake(); };
  const fit = () => {
    const r = stage.getBoundingClientRect(); const d = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(stage.clientWidth * d), h = Math.round(stage.clientHeight * d);
    if (!r.width || (w === W && h === H)) return;
    W = canvas.width = w; H = canvas.height = h; forget(); dirty = true; render();
  };
  setup();
  const ro = new ResizeObserver(fit); ro.observe(stage);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; wake(); }); io.observe(stage);
  const onShow = () => { last = 0; wake(); };
  document.addEventListener("visibilitychange", onShow);
  const onLost = (e: Event) => e.preventDefault(), onBack = () => { cache.clear(); setup(); dirty = true; wake(); };
  canvas.addEventListener("webglcontextlost", onLost); canvas.addEventListener("webglcontextrestored", onBack);
  apply(); fit();

  return {
    update(n: Required<LiquidShowcaseProps>) {
      const redraw = (["titles", "backgrounds", "images", "ink", "titleSize", "deviceSize", "arrows"] as const).some((k) => n[k] !== o[k]);
      if (n.autoplay !== o.autoplay) touched = false;
      o = n; if (redraw) apply(); dirty = true; wake();
    },
    destroy() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", onShow);
      canvas.removeEventListener("webglcontextlost", onLost); forget(); gl?.getExtension("WEBGL_lose_context")?.loseContext(); stage.remove();
    },
  };
}
/* engine:end */

export default function LiquidShowcase({
  titles = "Galaxy S Ultra\nGalaxy Z Flip\nGalaxy Z Fold\nGalaxy Watch\nGalaxy Buds",
  backgrounds = "#c9cbe0\n#b5e6d8\n#a9c6f5\n#f7c8a4\n#d9d3ee",
  images = "",
  ink = "#15171f",
  liquid = 1,
  ripples = 1,
  prism = 1,
  shine = 1,
  duration = 0.9,
  sensitivity = 1,
  titleSize = 1,
  deviceSize = 1,
  autoplay = 4,
  arrows = true,
}: LiquidShowcaseProps) {
  const ref = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof mountLiquidShowcase> | null>(null);

  useEffect(() => {
    const options = { titles, backgrounds, images, ink, liquid, ripples, prism, shine, duration, sensitivity, titleSize, deviceSize, autoplay, arrows };
    if (engine.current) engine.current.update(options);
    else if (ref.current) engine.current = mountLiquidShowcase(ref.current, options);
  }, [titles, backgrounds, images, ink, liquid, ripples, prism, shine, duration, sensitivity, titleSize, deviceSize, autoplay, arrows]);

  useEffect(
    () => () => {
      engine.current?.destroy();
      engine.current = null;
    },
    [],
  );

  return <div ref={ref} style={{ position: "relative", width: "100%", height: "100%", minHeight: 260, overflow: "hidden" }} />;
}
