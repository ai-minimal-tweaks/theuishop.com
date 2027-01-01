"use client";
/**
 * The 404 page. A designer is halfway through a flow when the link to this page
 * snaps. The loose end can be picked up and plugged into Home or Components,
 * which takes you there. The buttons beside it do the same for everyone else.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type PointerEvent as Press } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { DesignerArm, DesignerBody, DesignerHead } from "./Designer";
import { Sky } from "./Sky";

type Mood = "focus" | "shock" | "happy";
type Spot = "home" | "missing" | "components";
type Dot = { x: number; y: number; px: number; py: number };

const LINE = "#2a2146";
/** Everything on the monitor is laid out on a 572 x 356 screen. */
const PORT = { x: 202, y: 168 };
const FRAMES: Record<Spot, { y: number; href?: string; label: string }> = {
  home: { y: 50, href: "/", label: "Home" },
  missing: { y: 152, label: "This page" },
  components: { y: 254, href: "/components", label: "Components" },
};
const FX = 384;
const FW = 168;
const FH = 80;
const socket = (s: Spot) => ({ x: FX, y: FRAMES[s].y + FH / 2 });

const LINKS = 15;
const SLACK = 128;
const rope = (to: { x: number; y: number }): Dot[] =>
  Array.from({ length: LINKS }, (_, i) => {
    const u = i / (LINKS - 1), x = PORT.x + (to.x - PORT.x) * u, y = PORT.y + (to.y - PORT.y) * u + Math.sin(u * Math.PI) * 26;
    return { x, y, px: x, py: y };
  });
const curve = (d: Dot[]) => {
  let s = `M${d[0].x.toFixed(1)} ${d[0].y.toFixed(1)}`;
  for (let i = 1; i < d.length - 1; i++) s += `Q${d[i].x.toFixed(1)} ${d[i].y.toFixed(1)} ${((d[i].x + d[i + 1].x) / 2).toFixed(1)} ${((d[i].y + d[i + 1].y) / 2).toFixed(1)}`;
  const e = d[d.length - 1];
  return `${s}L${e.x.toFixed(1)} ${e.y.toFixed(1)}`;
};
const START = curve(rope(socket("missing")));

/* ------------------------------ The monitor ------------------------------ */

function Frame({ id, lit, onPick }: { id: Spot; lit: boolean; onPick: () => void }) {
  const { y, label } = FRAMES[id];
  const lost = id === "missing";
  return (
    <g transform={`translate(${FX} ${y})`} onClick={onPick} style={{ cursor: "pointer" }} className={lost ? "lost-missing" : "lost-frame"}>
      <text x="1" y="-6" fontSize="11.5" fontWeight="700" fill={lit ? "#0a5fe8" : "#5d6273"}>
        {label}
      </text>
      <rect width={FW} height={FH} rx="5" fill={lost ? "#fff6f4" : "#fff"} stroke={lit ? "#0a5fe8" : lost ? "#ff5a4f" : "#c9cede"} strokeWidth={lit ? 4 : 2} strokeDasharray={lost && !lit ? "7 6" : undefined} />
      {id === "home" && (
        <g>
          <path d="M2 7a5 5 0 0 1 5-5h154a5 5 0 0 1 5 5v42H2Z" fill="#c1dbfe" />
          <rect x="12" y="14" width="58" height="8" rx="2" fill="#16171b" />
          <rect x="12" y="26" width="44" height="8" rx="2" fill="#16171b" />
          <path d="M108 2v14M132 2v14" stroke="#fff" strokeWidth="4" />
          <path d="M98 14h10v13a6 6 0 0 0 12 0V14h10v14a16 16 0 0 1-32 0ZM134 14h10v30h-10Z" fill="#0a5fe8" />
          {[10, 62, 114].map((x, i) => (
            <rect key={x} x={x} y="56" width="45" height="20" rx="3" fill={["#d7ff81", "#16171b", "#ffb9a8"][i]} />
          ))}
        </g>
      )}
      {id === "components" && (
        <g>
          {["#16171b", "#0a5fe8", "#ffd166", "#ffb9a8", "#d7ff81", "#c1dbfe", "#0139af", "#ebebe8"].map((c, i) => (
            <rect key={i} x={10 + (i % 4) * 38} y={12 + Math.floor(i / 4) * 32} width="33" height="26" rx="4" fill={c} />
          ))}
          <path d="M18 25h16M60 20l8 5-8 5Z" stroke="#fff" strokeWidth="3" fill="#fff" strokeLinejoin="round" />
        </g>
      )}
      {lost && (
        <g fill="none" stroke="#ff5a4f" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
          {/* 404, only just pencilled in */}
          <path className="lost-sketch" pathLength="1" d="M42 22 28 50h24M45 38v24M70 24c-12 4-14 34 0 38 15-2 16-34 0-38M110 20 96 50h25M113 37v25" />
          <path d="M132 58l12 10M144 58l-12 10" strokeWidth="2.6" opacity=".7" />
        </g>
      )}
      <circle cx="0" cy={FH / 2} r="7" fill={lit ? "#d7ff81" : "#fff"} stroke={lit ? "#0a5fe8" : lost ? "#ff5a4f" : "#8d94aa"} strokeWidth="3" />
    </g>
  );
}

function Teammate({ name, x, y, color, className }: { name: string; x: number; y: number; color: string; className: string }) {
  return (
    <g transform={`translate(${x} ${y})`} style={{ pointerEvents: "none" }}>
      <g className={className}>
        <path d="M0 0l5 19 5-7 9-1Z" fill={color} stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
        <rect x="11" y="15" width={name.length * 7.4 + 12} height="18" rx="4" fill={color} />
        <text x="17" y="28" fontSize="12" fontWeight="700" fill="#16171b">
          {name}
        </text>
      </g>
    </g>
  );
}

/** The component being designed, still half pencil. */
function WorkInProgress() {
  return (
    <g>
      <text x="25" y="76" fontSize="11.5" fontWeight="700" fill="#5d6273">
        Button, still going
      </text>
      <rect x="24" y="84" width="178" height="168" rx="5" fill="#fff" stroke="#c9cede" strokeWidth="2" />
      <g>
        <rect x="52" y="119" width="120" height="42" rx="21" fill="#8fbf3a" stroke="#16171b" strokeWidth="2.5" />
        <rect x="52" y="112" width="120" height="42" rx="21" fill="#d7ff81" stroke="#16171b" strokeWidth="2.5" />
        <text x="112" y="139" textAnchor="middle" fontSize="17" fontWeight="800" fill="#16171b">
          Press me
        </text>
      </g>
      <g className="lost-select" stroke="#0a5fe8" strokeWidth="2" fill="#fff">
        <rect x="45" y="105" width="134" height="63" fill="none" />
        {[45, 179].flatMap((x) => [105, 168].map((y) => <rect key={`${x}${y}`} x={x - 4} y={y - 4} width="8" height="8" />))}
      </g>
      <g stroke="#9aa1b8" strokeWidth="2.2" fill="none" strokeLinecap="round">
        <path d="M58 190c30-3 80-4 108 0 10 4 10 24 0 28-30 4-78 4-108 1-10-4-10-25 0-29ZM84 205c16-3 34 3 54-1" />
        <path d="M40 236h40M96 236h66" strokeDasharray="5 5" />
      </g>
    </g>
  );
}

/* -------------------------------- The page -------------------------------- */

export function LostPage() {
  const router = useRouter();
  const portrait = !useMediaQuery("(min-width: 1024px)", true);
  const screen = useRef<SVGGElement>(null);
  const head = useRef<SVGGElement>(null);
  const irises = useRef<SVGGElement>(null);
  const cable = useRef<SVGPathElement>(null);
  const gloss = useRef<SVGPathElement>(null);
  const plug = useRef<SVGGElement>(null);
  const chime = useRef<SVGGElement>(null);
  const [mood, setMood] = useState<Mood>("focus");
  const [lit, setLit] = useState<Spot | null>(null);
  const [zap, setZap] = useState(0);
  const [said, setSaid] = useState("");
  const api = useRef<{ plugInto: (s: Spot) => void; nudge: (s: Spot | null) => void; grab: (e: Press) => void; poke: () => void }>(null);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const dots = rope(socket("missing"));
    const tip = dots[LINKS - 1];
    let held: Spot | "hand" | null = "missing"; // what has hold of the loose end
    let hand = { x: 0, y: 0 };
    let pull: Spot | null = null;
    let eye: { x: number; y: number } | null = null;
    let eyeUntil = 0;
    let raf = 0;
    let last = 0;
    let seen = true;
    const look = { x: 0, y: 0 };
    const ring = { a: 0, v: 0 };
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (fn: () => void, ms: number) => {
      const t = setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };

    const toScreen = (x: number, y: number) => {
      const m = screen.current?.getScreenCTM();
      if (!m) return { x: 0, y: 0 };
      const p = new DOMPoint(x, y).matrixTransform(m.inverse());
      return { x: p.x, y: p.y };
    };
    const step = (dt: number) => {
      for (let i = 1; i < LINKS; i++) {
        const d = dots[i], vx = (d.x - d.px) * 0.985, vy = (d.y - d.py) * 0.985;
        d.px = d.x;
        d.py = d.y;
        const k = i / LINKS;
        d.x += vx + (pull ? (socket(pull).x - d.x) * 3.2 * k * dt * dt * 60 : 0);
        d.y += vy + 900 * dt * dt + (pull ? (socket(pull).y - 30 - d.y) * 9 * k * dt * dt * 60 : 0);
      }
      const end = held === "hand" ? hand : held ? socket(held) : null;
      const span = end ? Math.hypot(end.x - PORT.x, end.y - PORT.y) : 0;
      const len = Math.max(SLACK, span * 1.02) / (LINKS - 1);
      for (let n = 0; n < 14; n++) {
        for (let i = 0; i < LINKS - 1; i++) {
          const a = dots[i], b = dots[i + 1], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, f = (l - len) / l / 2;
          a.x += dx * f;
          a.y += dy * f;
          b.x -= dx * f;
          b.y -= dy * f;
        }
        Object.assign(dots[0], PORT);
        if (end) {
          const k = held === "hand" ? 0.5 : 1;
          tip.x += (end.x - tip.x) * k;
          tip.y += (end.y - tip.y) * k;
        }
      }
      for (const d of dots) {
        d.x = Math.min(562, Math.max(8, d.x));
        d.y = Math.min(342, Math.max(34, d.y));
      }
    };
    const paint = () => {
      const d = curve(dots), b = dots[LINKS - 3];
      cable.current?.setAttribute("d", d);
      gloss.current?.setAttribute("d", d);
      const a = held && held !== "hand" ? 0 : (Math.atan2(tip.y - b.y, tip.x - b.x) * 180) / Math.PI;
      plug.current?.setAttribute("transform", `translate(${tip.x.toFixed(1)} ${tip.y.toFixed(1)}) rotate(${a.toFixed(1)})`);
      chime.current?.setAttribute("transform", `rotate(${(ring.a * 20).toFixed(2)})`);
      // Eyes rest on the loose end, and glance at the pointer when it moves.
      const r = head.current?.getBoundingClientRect(), m = screen.current?.getScreenCTM();
      if (!r || !m || !irises.current) return;
      const t = eye && performance.now() < eyeUntil ? eye : new DOMPoint(tip.x, tip.y).matrixTransform(m);
      const dx = t.x - (r.left + r.width / 2), dy = t.y - (r.top + r.height * 0.55), l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 90);
      const ease = still.matches ? 1 : 0.16;
      look.x += ((dx / l) * k * 9 - look.x) * ease;
      look.y += ((dy / l) * k * 7 - look.y) * ease;
      irises.current.style.setProperty("--ex", `${look.x.toFixed(2)}px`);
      irises.current.style.setProperty("--ey", `${look.y.toFixed(2)}px`);
    };
    const settle = () => {
      for (let i = 0; i < 260; i++) step(1 / 60);
      paint();
    };
    let owed = 0;
    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      for (owed += dt; owed >= 1 / 120; owed -= 1 / 120) {
        step(1 / 120);
        ring.v += (-22 * ring.a - 0.9 * ring.v + Math.sin(now / 900) * 0.35 + Math.sin(now / 370) * 0.2) / 120;
        ring.a += ring.v / 120;
      }
      paint();
      wake();
    };
    const wake = () => {
      if (!raf && seen && !document.hidden && !still.matches) raf = requestAnimationFrame(frame);
    };
    /** Something moved while animation is off: jump to where it ends up. */
    const refresh = () => (still.matches ? settle() : wake());

    const snap = (loud: boolean) => {
      held = null;
      tip.px = tip.x + 7;
      tip.py = tip.y + 3;
      ring.v += 1.6;
      setMood("shock");
      if (loud) setZap((z) => z + 1);
      later(() => setMood("focus"), 1700);
      refresh();
    };
    const plugInto = (s: Spot) => {
      const { href, label } = FRAMES[s];
      held = s;
      setLit(s);
      refresh();
      if (!href) {
        setSaid("That end is broken. Try Home or Components.");
        later(() => {
          setLit(null);
          snap(true);
        }, 260);
        return;
      }
      setMood("happy");
      setSaid(`Connected to ${label}. Taking you there.`);
      later(() => router.push(href), still.matches ? 300 : 950);
    };
    const over = (x: number, y: number): Spot | null => {
      let best: Spot | null = null, near = 74;
      for (const s of Object.keys(FRAMES) as Spot[]) {
        const f = FRAMES[s], dx = Math.max(FX - x, 0, x - FX - FW), dy = Math.max(f.y - y, 0, y - f.y - FH), d = Math.hypot(dx, dy * 1.6);
        if (d < Math.min(near, 46)) {
          near = d;
          best = s;
        }
      }
      return best;
    };
    const grab = (e: Press) => {
      if (held && held !== "missing") return;
      e.preventDefault();
      const id = e.pointerId;
      held = "hand";
      hand = toScreen(e.clientX, e.clientY);
      refresh();
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        hand = toScreen(ev.clientX, ev.clientY);
        setLit(over(hand.x, hand.y));
        refresh();
      };
      const drop = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", drop);
        window.removeEventListener("pointercancel", drop);
        const s = ev.type === "pointerup" ? over(hand.x, hand.y) : null;
        if (s) plugInto(s);
        else {
          held = null;
          setLit(null);
          refresh();
        }
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", drop);
      window.addEventListener("pointercancel", drop);
    };
    const nudge = (s: Spot | null) => {
      if (held) return;
      pull = s;
      setLit(s);
      refresh();
    };
    const poke = () => {
      if (held && held !== "hand") return;
      setMood("shock");
      later(() => setMood("focus"), 1100);
    };
    api.current = { plugInto, nudge, grab, poke };

    const onMove = (e: PointerEvent) => {
      if (eye) ring.v += Math.max(-0.05, Math.min(0.05, (e.clientX - eye.x) * 0.0006));
      eye = { x: e.clientX, y: e.clientY };
      eyeUntil = performance.now() + 1600;
      if (still.matches) paint();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    // Without this a phone would take an upward drag for a scroll. Only the plug is held back; the rest still scrolls.
    const knob = plug.current, keep = (e: TouchEvent) => e.preventDefault();
    knob?.addEventListener("touchstart", keep, { passive: false });
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      last = 0;
      wake();
    });
    if (head.current) io.observe(head.current);
    const onShow = () => {
      last = 0;
      wake();
    };
    document.addEventListener("visibilitychange", onShow);
    // The link gives way shortly after you arrive.
    if (still.matches) {
      held = null;
      settle();
    } else {
      wake();
      later(() => snap(true), 1300);
    }
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      knob?.removeEventListener("touchstart", keep);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [router]);

  const hint = (s: Spot) => ({
    onPointerEnter: () => api.current?.nudge(s),
    onPointerLeave: () => api.current?.nudge(null),
    onFocus: () => api.current?.nudge(s),
    onBlur: () => api.current?.nudge(null),
  });
  const monitor = portrait ? "translate(12 16)" : "translate(392 46) skewY(-1.4)";
  const person = portrait ? "translate(190 578) scale(.86)" : "translate(232 306)";
  const desk = portrait ? 862 : 636;

  return (
    <section className="lost relative isolate flex flex-1 flex-col overflow-hidden bg-[#0a49c4] lg:min-h-[max(640px,calc(100dvh-64px))]" data-mood={mood}>
      <style>{CSS}</style>
      <Sky />
      <div className="relative z-10 mx-auto w-full max-w-[1500px] px-5 pt-10 text-center text-white lg:absolute lg:inset-x-0 lg:top-0 lg:px-8 lg:pt-[clamp(44px,9vh,96px)] lg:text-left xl:px-12">
        <div className="mx-auto max-w-[620px] lg:mx-0 lg:max-w-[min(38vw,540px)]">
          <h1 className="display text-balance text-[clamp(34px,9.4vw,52px)] lg:text-[clamp(38px,3.9vw,60px)]">Anshul and Aman haven’t got round to making this page yet</h1>
          <p className="mx-auto mt-4 max-w-[440px] text-[17px] leading-7 lg:mx-0 lg:mt-5 lg:text-[18px]">
            The link that brought you here snapped halfway. Plug the loose end into Home or Components, or take the easy way.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3 lg:mt-7 lg:justify-start">
            <Link href="/components" className="slab whitespace-nowrap px-4 py-3 text-[15px] sm:px-6 sm:text-[16px]" {...hint("components")}>
              Browse components
            </Link>
            <Link href="/" className="slab slab-white whitespace-nowrap px-4 py-3 text-[15px] sm:px-6 sm:text-[16px]" {...hint("home")}>
              Back to home
            </Link>
          </div>
        </div>
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>

      <svg
        viewBox={portrait ? "0 0 624 960" : "0 0 1020 760"}
        aria-hidden
        className="relative mx-auto mt-4 block w-full max-w-[640px] select-none overflow-visible lg:absolute lg:bottom-0 lg:right-[max(0px,calc(50vw-760px))] lg:mt-0 lg:h-[calc(100%-20px)] lg:w-[68%] lg:max-w-[1060px]"
        preserveAspectRatio="xMaxYMax meet"
      >
        {/* A glass wind chime */}
        {!portrait && (
          <g transform="translate(322 -420)">
            <g ref={chime}>
              <g transform="translate(0 372)">
              <path d="M0-400v466" stroke={LINE} strokeWidth="3" />
              <path d="M-34 100C-36 74-18 64 0 64s36 10 34 36c-4 10-12 14-16 14h-36c-4 0-12-4-16-14Z" fill="#e9fbff" fillOpacity=".82" stroke={LINE} strokeWidth="4" />
              <path d="M-30 98c16 8 44 8 60 0-2 8-8 12-12 12h-36c-4 0-10-4-12-12Z" fill="#ff7c6b" />
              <path d="M-20 82c2-6 6-10 12-12" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
              <path d="M0 104v36" stroke={LINE} strokeWidth="2.5" />
              <path d="M-12 140h24v64h-24Z" fill="#fff" stroke={LINE} strokeWidth="3" />
              <path d="M-5 152h10M0 152v18M-5 180c6-4 10 4 10 8" stroke="#0a5fe8" strokeWidth="3" strokeLinecap="round" fill="none" />
              </g>
            </g>
          </g>
        )}

        {/* Monitor */}
        <g transform={monitor}>
          <path d={`M262 396h76l14 ${portrait ? 470 : 210}H248Z`} fill="#c8d0e4" stroke={LINE} strokeWidth="4.5" strokeLinejoin="round" />
          <path d={`M300 396h38l14 ${portrait ? 470 : 210}h-44Z`} fill="#98a4c4" />
          <rect x="0" y="0" width="600" height="402" rx="20" fill="#2b3153" stroke={LINE} strokeWidth="5" />
          <path d="M20 4h560a16 16 0 0 1 16 16v8H4v-8A16 16 0 0 1 20 4Z" fill="#56608f" />
          <g ref={screen} transform="translate(14 20)">
            <clipPath id="lost-screen">
              <rect width="572" height="356" rx="7" />
            </clipPath>
            <g clipPath="url(#lost-screen)">
              <rect width="572" height="356" fill="#f0f3fa" />
              <path d={`${Array.from({ length: 19 }, (_, i) => `M${i * 32} 28V356`).join("")}${Array.from({ length: 11 }, (_, i) => `M0 ${28 + i * 32}H572`).join("")}`} stroke="#dfe5f1" strokeWidth="1" />
              <rect width="572" height="28" fill="#16171b" />
              <path d="M14 14h12M20 8v12M38 9l9 5-9 5ZM58 9h11v10H58Z" stroke="#d7ff81" strokeWidth="2" fill="none" strokeLinejoin="round" />
              <text x="286" y="19" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#fff">
                New page, work in progress
              </text>
              <WorkInProgress />
              <Frame id="home" lit={lit === "home"} onPick={() => api.current?.plugInto("home")} />
              <Frame id="missing" lit={lit === "missing"} onPick={() => api.current?.plugInto("missing")} />
              <Frame id="components" lit={lit === "components"} onPick={() => api.current?.plugInto("components")} />

              {/* What is left of the link on the far side */}
              <path className="lost-stub" d={`M${FX - 6} ${FRAMES.missing.y + FH / 2}c-14 0-20-4-30 4M${FX - 36} ${FRAMES.missing.y + FH / 2 + 4}l-9-5M${FX - 36} ${FRAMES.missing.y + FH / 2 + 4}l-10 3M${FX - 36} ${FRAMES.missing.y + FH / 2 + 4}l-5 9`} stroke="#ff5a4f" strokeWidth="4" strokeLinecap="round" fill="none" />

              <path ref={cable} d={START} stroke={LINE} strokeWidth="9" strokeLinecap="round" fill="none" />
              <path ref={gloss} d={START} stroke="#2f8cff" strokeWidth="4.6" strokeLinecap="round" fill="none" />
              <circle cx={PORT.x} cy={PORT.y} r="8" fill="#d7ff81" stroke={LINE} strokeWidth="3" />
              <Teammate name="Aman" x={292} y={74} color="#ffd166" className="lost-mate-a" />
              <Teammate name="Anshul" x={96} y={262} color="#7fd6ff" className="lost-mate-b" />
              <g ref={plug} transform={`translate(${FX} ${FRAMES.missing.y + FH / 2})`} onPointerDown={(e) => api.current?.grab(e)} className="lost-plug">
                <circle r="42" fill="transparent" />
                <circle className="lost-halo" r="19" fill="none" stroke="#0a5fe8" strokeWidth="3" />
                <path d="M9-5h9M9 5h9" stroke={LINE} strokeWidth="4.5" strokeLinecap="round" />
                <rect x="-10" y="-11" width="21" height="22" rx="6" fill="#d7ff81" stroke={LINE} strokeWidth="3.4" />
                <path d="M-5-6h10" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
              </g>
            </g>
            {/* The snap */}
            {zap > 0 && (
              <g key={zap} transform={`translate(${FX - 34} ${FRAMES.missing.y + FH / 2})`} style={{ pointerEvents: "none" }}>
                <path className="lost-bang" d="M0-62 13-26 48-44 30-12 70 0 32 13 50 46 14 27 0 66-13 27-50 46-31 13-70 0-30-12-48-44-13-26Z" fill="#fff36b" stroke={LINE} strokeWidth="4" strokeLinejoin="round" />
                <path className="lost-bang" d="M0-30 7-12 24-20 15-5 34 0 15 6 24 22 7 13 0 32-7 13-24 22-15 6-34 0-15-5-24-20-7-12Z" fill="#fff" />
                <text className="lost-sfx" x="-8" y="-66" textAnchor="middle" fontSize="46" fontWeight="900" fill="#ff5a4f" stroke="#fff" strokeWidth="9" paintOrder="stroke" strokeLinejoin="round">
                  バチッ
                </text>
              </g>
            )}
            <path d="M0 0h190L60 356H0Z" fill="#fff" opacity=".07" style={{ pointerEvents: "none" }} />
          </g>
          {/* Notes stuck to the frame */}
          <g strokeLinejoin="round" stroke={LINE} strokeWidth="3.5">
            <path d="M560 340l62 6-6 60-60-6Z" fill="#ffe27a" />
            <path d="M572 360l36 4M570 374l38 4M568 388l22 2" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        </g>

        {/* The designer, behind the desk */}
        <g transform={person} onPointerDown={() => api.current?.poke()} style={{ cursor: "pointer" }}>
          <g className="lost-breathe">
            <DesignerBody />
            <g ref={head} className="lost-head">
              <DesignerHead irises={irises} />
            </g>
            <g className="lost-lines" stroke="#fff" strokeWidth="7" strokeLinecap="round">
              <path d="M-150-120l-34-30M-96-172l-16-44M-172-52l-44-10M120-140l22-38" />
            </g>
          </g>
        </g>

        {/* Desk */}
        <g transform={`translate(0 ${desk})`}>
          <path d="M-3000 0H4000V52H-3000Z" fill="#ffe2b8" />
          <path d="M-3000 0H4000" stroke={LINE} strokeWidth="5" />
          <path d="M-3000 52H4000V600H-3000Z" fill="#c98a55" />
          <path d="M-3000 52H4000" stroke={LINE} strokeWidth="5" />
          <path d="M-3000 62H4000" stroke="#e7ae76" strokeWidth="10" />
          <path d="M-1400 20H-900M-640 34H-120M30 14H190M560 38H980M1100 18H1700" stroke="#f3c68e" strokeWidth="4" strokeLinecap="round" />
          <ellipse cx={portrait ? 190 : 250} cy="14" rx="190" ry="14" fill="#b9774a" opacity=".35" />
          {/* Drawing tablet */}
          <path d={portrait ? "M330 8h236l26 32H344Z" : "M392 8h250l26 32H404Z"} fill="#3a4170" stroke={LINE} strokeWidth="4" strokeLinejoin="round" />
          <path d={portrait ? "M354 14h196l14 18H364Z" : "M416 14h208l14 18H426Z"} fill="#8fc2ff" />
          {/* Mug */}
          <g transform={portrait ? "translate(20 -56) scale(.9)" : "translate(742 -58)"} strokeLinejoin="round">
            <path className="lost-steam" d="M16-12c-10-12 10-18 0-32M36-12c-10-12 10-18 0-32" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
            <path d="M52 14c26-6 28 36-4 32" stroke={LINE} strokeWidth="12" fill="none" />
            <path d="M52 14c26-6 28 36-4 32" stroke="#ff7c6b" strokeWidth="5" fill="none" />
            <path d="M0 0h54l-5 70c0 6-44 6-44 0Z" fill="#ff7c6b" stroke={LINE} strokeWidth="4.5" />
            <path d="M34 2h18l-5 66c-4 4-12 4-18 4Z" fill="#d9503f" />
          </g>
          {/* Scrunched-up first attempts */}
          {!portrait && (
            <g fill="#fff" stroke={LINE} strokeWidth="4" strokeLinejoin="round">
              <path d="M-40 30c-12-4-14-16-8-22-2-12 10-20 20-18 8-8 24-4 28 4 12 2 14 16 8 22 2 10-8 18-16 16-8 6-24 6-32-2Z" />
              <path d="M-44 8l14 6 4-16M-30 14l6 14M-6-4l-6 14 16 6" strokeWidth="2.6" fill="none" />
              <path d="M-118 36c-10-4-10-14-4-20 0-10 12-14 20-10 10-4 20 4 20 12 8 6 4 16-4 18-8 6-24 6-32 0Z" />
              <path d="M-116 18l12 6 4-12M-104 24l2 10" strokeWidth="2.6" fill="none" />
            </g>
          )}
        </g>
        <g transform={person} style={{ pointerEvents: "none" }}>
          <g className="lost-arm">
            <DesignerArm />
          </g>
        </g>
      </svg>
    </section>
  );
}

const CSS = `
.lost-drift { animation: lost-drift 70s ease-in-out infinite alternate }
.lost-drift-slow { animation-duration: 120s }
@keyframes lost-drift { from { transform: translateX(-26px) } to { transform: translateX(46px) } }
.lost-plug { cursor: grab; touch-action: none }
.lost-plug:active { cursor: grabbing }
.lost-halo { animation: lost-halo 1.9s ease-out infinite }
@keyframes lost-halo { 0% { transform: scale(.7); opacity: .9 } 70%, 100% { transform: scale(1.7); opacity: 0 } }
.lost-frame rect:first-of-type { transition: stroke .15s }
.lost-iris { transform: translate(var(--ex, 0), var(--ey, 0)) }
.lost-iris-r { transform: translate(calc(var(--ex, 0px) * .8), var(--ey, 0)) }
.lost-blink { transform-origin: 16px 22px; animation: lost-blink 4.6s infinite }
@keyframes lost-blink { 0%, 95.5%, 100% { transform: scaleY(1) } 97.5% { transform: scaleY(.06) } }
.lost-eyes-happy, .lost-mouth-shock, .lost-mouth-happy, .lost-sweat, .lost-lines { opacity: 0 }
.lost-blush { opacity: .55; transition: opacity .2s }
.lost-brows, .lost-head, .lost-arm { transition: transform .22s cubic-bezier(.3, 1.8, .5, 1) }
[data-mood=shock] .lost-mouth-shock, [data-mood=shock] .lost-sweat, [data-mood=shock] .lost-lines, [data-mood=happy] .lost-mouth-happy, [data-mood=happy] .lost-eyes-happy { opacity: 1 }
[data-mood=shock] .lost-mouth-focus, [data-mood=happy] .lost-mouth-focus, [data-mood=happy] .lost-eyes-open { opacity: 0 }
[data-mood=happy] .lost-blush { opacity: 1 }
[data-mood=shock] .lost-brows { transform: translateY(-9px) }
[data-mood=happy] .lost-brows { transform: translateY(-5px) }
[data-mood=shock] .lost-blink { animation: none }
[data-mood=shock] .lost-iris-l { transform: translate(var(--ex, 0), var(--ey, 0)) scale(.74); transform-origin: -10px 18px }
[data-mood=shock] .lost-iris-r { transform: translate(calc(var(--ex, 0px) * .8), var(--ey, 0)) scale(.74); transform-origin: 57px 18px }
.lost-brow-l { transform-origin: -22px -34px; transition: transform .2s }
.lost-brow-r { transform-origin: 58px -38px; transition: transform .2s }
[data-mood=shock] .lost-brow-l { transform: rotate(-14deg) }
[data-mood=shock] .lost-brow-r { transform: rotate(14deg) }
[data-mood=shock] .lost-head { transform: translate(-6px, -9px) rotate(-4deg) }
[data-mood=happy] .lost-head { transform: translate(4px, -4px) rotate(4deg) }
[data-mood=shock] .lost-arm { transform: translate(-4px, -12px) }
[data-mood=shock] .lost-sweat { animation: lost-sweat .9s ease-in }
@keyframes lost-sweat { from { transform: translateY(-16px); opacity: 0 } 30% { opacity: 1 } }
.lost-breathe { animation: lost-breathe 3.8s ease-in-out infinite }
@keyframes lost-breathe { 50% { transform: translateY(3px) } }
.lost-fringe { transform-origin: 10px -120px; animation: lost-fringe 5.2s ease-in-out infinite }
@keyframes lost-fringe { 0%, 100% { transform: skewX(-.9deg) } 50% { transform: skewX(1.3deg) } }
[data-mood=focus] .lost-arm { animation: lost-draw 2.6s ease-in-out infinite }
@keyframes lost-draw { 0%, 100% { transform: none } 20% { transform: translate(6px, 1px) } 40% { transform: translate(-3px, 3px) } 60% { transform: translate(8px, 3px) } 80% { transform: translate(1px, 0) } }
.lost-steam { animation: lost-steam 3.2s ease-in-out infinite; }
@keyframes lost-steam { 0% { transform: translateY(8px); opacity: 0 } 40% { opacity: .9 } 100% { transform: translateY(-12px); opacity: 0 } }
.lost-sketch { stroke-dasharray: 1; animation: lost-sketch 16s ease-in-out infinite }
@keyframes lost-sketch { 0% { stroke-dashoffset: 1 } 11%, 97% { stroke-dashoffset: 0; opacity: 1 } 100% { stroke-dashoffset: 0; opacity: 0 } }
.lost-mate-a { animation: lost-mate-a 7s ease-in-out infinite }
.lost-mate-b { animation: lost-mate-b 9s ease-in-out infinite }
@keyframes lost-mate-a { 0%, 100% { transform: none } 30% { transform: translate(-46px, -14px) } 62% { transform: translate(-14px, -22px) } }
@keyframes lost-mate-b { 0%, 100% { transform: none } 35% { transform: translate(38px, -26px) } 70% { transform: translate(-28px, -10px) } }
.lost-bang { animation: lost-bang .75s cubic-bezier(.2, 1.6, .4, 1) both }
@keyframes lost-bang { 0% { transform: scale(.1) rotate(-20deg); opacity: 1 } 40%, 70% { transform: scale(1); opacity: 1 } 100% { transform: scale(1.25) rotate(8deg); opacity: 0 } }
.lost-sfx { animation: lost-sfx 1.3s cubic-bezier(.2, 1.7, .4, 1) both }
@keyframes lost-sfx { 0% { transform: translateY(24px) rotate(-14deg) scale(.3); opacity: 0 } 25%, 75% { transform: rotate(-9deg) scale(1); opacity: 1 } 100% { transform: translateY(-14px) rotate(-9deg); opacity: 0 } }
@media (prefers-reduced-motion: reduce) {
  .lost *, .lost [class] { animation: none !important; transition: none !important }
  .lost-bang, .lost-sfx, .lost-steam, .lost-halo { opacity: 0 }
}
`;
