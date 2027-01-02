"use client";
/**
 * One flat ribbon that runs the length of the page. It draws itself as you
 * scroll, passing behind each section on its way to the last one. Elements
 * marked `data-flow="x y"` are the points it visits, as fractions of their box.
 */
import { useEffect, useRef } from "react";
import { CAST } from "../people/cast";
import { Person } from "../people/Person";
import { act, follow } from "../people/rig";
import { onTick } from "../people/Troupe";

export function Ribbon() {
  const svg = useRef<SVGSVGElement>(null);
  const path = useRef<SVGPathElement>(null);

  useEffect(() => {
    const el = svg.current!, line = path.current!, page = el.parentElement!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    /** Length of the ribbon at evenly spaced heights, so the tip can follow the scroll. */
    let table: number[] = [], top = 0, height = 1, total = 1, shown = -1, want = 0, raf = 0;

    const measure = () => {
      const box = page.getBoundingClientRect(), W = box.width, wide = W >= 1024;
      const at = [...page.querySelectorAll<HTMLElement>("[data-flow]")].map((n) => {
        const r = n.getBoundingClientRect(), [x, y] = n.dataset.flow!.split(" ").map(Number);
        return { x: r.left - box.left + r.width * x, y: r.top - box.top + r.height * y };
      });
      if (at.length < 2) return;
      let d = `M${at[0].x.toFixed(0)} ${at[0].y.toFixed(0)}`;
      for (let i = 1; i < at.length; i++) {
        const a = at[i - 1], b = at[i], bend = (b.y - a.y) * 0.55;
        d += `C${a.x.toFixed(0)} ${(a.y + bend).toFixed(0)} ${b.x.toFixed(0)} ${(b.y - bend).toFixed(0)} ${b.x.toFixed(0)} ${b.y.toFixed(0)}`;
      }
      el.setAttribute("viewBox", `0 0 ${W.toFixed(0)} ${box.height.toFixed(0)}`);
      line.setAttribute("d", d);
      line.setAttribute("stroke-width", wide ? "88" : "40");
      total = line.getTotalLength();
      line.style.strokeDasharray = `${total} ${total}`;
      top = at[0].y;
      height = at[at.length - 1].y - top;
      table = [];
      const N = 400;
      let k = 0;
      for (let i = 0; i <= N; i++) {
        const p = line.getPointAtLength((total * i) / N);
        while (k <= 200 && p.y >= top + (height * k) / 200 - 0.5) {
          table[k] = (total * i) / N;
          k++;
        }
      }
      while (k <= 200) table[k++] = total;
      shown = -1;
      aim();
    };
    const aim = () => {
      const y = window.innerHeight * 0.74 - page.getBoundingClientRect().top;
      const u = Math.max(0, Math.min(200, ((y - top) / height) * 200)), i = Math.floor(u);
      want = still ? total : (table[i] ?? 0) + ((table[Math.min(200, i + 1)] ?? 0) - (table[i] ?? 0)) * (u - i);
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const draw = () => {
      raf = 0;
      shown = shown < 0 ? (still ? want : want * 0.2) : shown + (want - shown) * 0.11;
      if (Math.abs(want - shown) < 0.6) shown = want;
      line.style.strokeDashoffset = (total - shown).toFixed(1);
      line.style.opacity = "1";
      if (shown !== want) raf = requestAnimationFrame(draw);
    };
    // Kit rides the front of the ribbon, and ducks out of the way whenever there are words to read.
    const kit = new Person(CAST.kit);
    kit.hold("skateboard");
    Object.assign(kit.pose, act("ride", 0));
    kit.root.style.opacity = "0";
    el.append(kit.root);
    let words: DOMRect[] = [], faceX = 1, lean = 0, ink = 0;
    const learn = () => {
      const b = page.getBoundingClientRect();
      words = [...page.querySelectorAll("h1, h2, h3, p, a, button, pre, label, summary")].map((n) => {
        const r = n.getBoundingClientRect();
        return new DOMRect(r.left - b.left, r.top - b.top, r.width, r.height);
      });
      // There is only room for one person at a time on a phone.
      if (b.width < 1024) for (const n of page.querySelectorAll(".troupe")) words.push(new DOMRect(0, n.getBoundingClientRect().top - b.top - 130, b.width, 150));
    };
    const ride = (dt: number, t: number) => {
      if (shown <= 0) return;
      const p = line.getPointAtLength(shown), q = line.getPointAtLength(Math.max(0, shown - 24)), k = page.clientWidth >= 1024 ? 0.74 : 0.46, h = 175 * k;
      const slope = Math.max(-1, Math.min(1, (p.x - q.x) / 20)), fast = Math.min(1, Math.abs(want - shown) / 160);
      if (Math.abs(slope) > 0.12) faceX += (Math.sign(slope) - faceX) * (1 - Math.exp(-9 * dt));
      lean += (slope * 9 + fast * 9 * Math.sign(faceX) - lean) * (1 - Math.exp(-7 * dt));
      const clear = shown < total - 60 && !words.some((w) => w.x < p.x + 46 * k && w.right > p.x - 46 * k && w.y < p.y + 6 && w.bottom > p.y - h);
      ink += ((clear ? 1 : 0) - ink) * (1 - Math.exp(-14 * dt));
      kit.root.style.opacity = ink.toFixed(2);
      if (ink < 0.01) return;
      const pose = act("ride", t);
      pose.hy += fast * 12;
      pose.lean += fast * 0.2;
      follow(kit.pose, pose, 12, dt);
      kit.draw(dt, -fast);
      kit.root.setAttribute("transform", `translate(${p.x.toFixed(1)} ${(p.y - 16 * k).toFixed(1)}) rotate(${lean.toFixed(1)}) scale(${(k * (faceX || 1)).toFixed(3)} ${k})`);
    };
    measure();
    learn();
    const stop = still ? undefined : onTick(ride);
    const ro = new ResizeObserver(() => {
      measure();
      learn();
    });
    ro.observe(page);
    window.addEventListener("scroll", aim, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      stop?.();
      kit.root.remove();
      window.removeEventListener("scroll", aim);
    };
  }, []);

  return (
    <svg ref={svg} aria-hidden preserveAspectRatio="none" className="pointer-events-none absolute inset-0 -z-10 h-full w-full">
      <path ref={path} fill="none" stroke="#d7ff81" strokeLinecap="round" style={{ opacity: 0 }} />
    </svg>
  );
}
