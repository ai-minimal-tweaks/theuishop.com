"use client";
/**
 * The 404 page. The sentence acts out what went wrong: words that are still
 * being made fall apart, the missing page is a layer you can drag about, and
 * the address keeps trying to correct itself. Everything is type and flat colour.
 */
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as Press, type ReactNode } from "react";
import { Troupe } from "../people/Troupe";
import { cn } from "../ui";

/** Each word repaints the whole page while it is pointed at. */
const PAINT = { rest: "#d7ff81", names: "#c1dbfe", making: "#ffd166", page: "#ffffff", yet: "#ffb3c7", round: "#b9f0d2" } as const;
type Paint = keyof typeof PAINT;

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/* ------------------------------- Letters ------------------------------- */

/** One letter. The outer box leans away from the pointer, the inner one belongs to the word's own act. */
function Glyph({ ch, i, className, children }: { ch: string; i: number; className?: string; children?: ReactNode }) {
  const wild = (k: number) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1) * 2;
  return (
    <span className="lost-g inline-block will-change-transform">
      <span className={cn("inline-block", className)} style={vars({ "--i": i, "--x": `${(wild(1) * 0.2).toFixed(2)}em`, "--y": `${(wild(2) * 0.12).toFixed(2)}em`, "--r": `${(wild(3) * 46).toFixed(0)}deg` })}>
        {children ?? ch}
      </span>
    </span>
  );
}

function Word({ text, className, glyph, on, onLeave }: { text: string; className?: string; glyph?: string; on?: () => void; onLeave?: () => void }) {
  return (
    <span className={cn("inline-block whitespace-nowrap", className)} onPointerEnter={on} onPointerLeave={onLeave}>
      {Array.from(text).map((ch, i) => (
        <Glyph key={i} ch={ch === " " ? "\u00a0" : ch} i={i} className={glyph} />
      ))}
    </span>
  );
}

/* ------------------------------- "this page" ------------------------------- */

/** The missing page as a selected layer in a design tool: drag it, and it springs home. */
function Layer({ on, onLeave }: { on: () => void; onLeave: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const tag = useRef<HTMLSpanElement>(null);
  const grab = (e: Press) => {
    const el = ref.current;
    if (!el) return;
    e.preventDefault();
    const id = e.pointerId, x0 = e.clientX, y0 = e.clientY;
    on();
    el.style.transition = "none";
    el.style.cursor = "grabbing";
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      el.style.transform = `translate(${dx}px, ${dy}px) rotate(${Math.max(-9, Math.min(9, dx / 26))}deg)`;
      if (tag.current) tag.current.textContent = `${Math.abs(Math.round(dx))} ${dx < 0 ? "left" : "right"}, ${Math.abs(Math.round(dy))} ${dy < 0 ? "up" : "down"}`;
    };
    const drop = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", drop);
      el.style.transition = "transform .7s cubic-bezier(.2, 1.7, .4, 1)";
      el.style.transform = "";
      el.style.cursor = "";
      if (tag.current) tag.current.textContent = "404 by 404";
      onLeave();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);
  };
  return (
    <span ref={ref} onPointerDown={grab} onPointerEnter={on} onPointerLeave={(e) => e.buttons === 0 && onLeave()} className="lost-layer relative mx-[.06em] inline-block cursor-grab touch-none select-none whitespace-nowrap px-[.09em] text-cobalt">
      {Array.from("this page").map((ch, i) => (
        <Glyph key={i} ch={ch === " " ? "\u00a0" : ch} i={i} className="lost-type" />
      ))}
      <span className="lost-caret" />
      <span className="pointer-events-none absolute -inset-y-[.02em] inset-x-0 border-[3px] border-cobalt">
        {["-left-[8px] -top-[8px]", "-right-[8px] -top-[8px]", "-bottom-[8px] -left-[8px]", "-bottom-[8px] -right-[8px]"].map((at) => (
          <span key={at} className={cn("absolute h-[13px] w-[13px] border-[3px] border-cobalt bg-white", at)} />
        ))}
      </span>
      <span ref={tag} className="pointer-events-none absolute left-1/2 top-full z-10 mt-3 -translate-x-1/2 whitespace-nowrap bg-cobalt px-2 py-1 text-[13px] font-medium leading-none tracking-normal text-white">
        404 by 404
      </span>
    </span>
  );
}

/* ------------------------------ The address ------------------------------ */

const REAL = [
  ["components", "/components"],
  ["explore", "/explore"],
  ["docs", "/docs"],
  ["components/koi-pond", "/components/koi-pond"],
  ["components/party-neon", "/components/party-neon"],
] as const;

const readPath = () => {
  let p = window.location.pathname.slice(1);
  try {
    p = decodeURIComponent(p);
  } catch {
    /* A half-written escape in the address. Show it as it came. */
  }
  return p.length > 26 ? `${p.slice(0, 25)}…` : p || "nowhere";
};
const never = () => () => {};

/** The bad address, which deletes itself and tries some that do exist. Press it to go to the one on show. */
function Address() {
  const wrong = useSyncExternalStore(never, readPath, () => "");
  const [text, setText] = useState<string | null>(null);
  const [goal, setGoal] = useState(-1);
  const [hold, setHold] = useState(false);
  const shown = text ?? wrong;
  const found = goal >= 0 && shown === REAL[goal][0];
  // The link keeps pointing at the last address that was fully typed, so it never changes under a click.
  const [aim, setAim] = useState(0);
  if (found && aim !== goal) setAim(goal);

  useEffect(() => {
    if (!wrong || (hold && found) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const word = goal >= 0 ? REAL[goal][0] : null;
    let wait = 46;
    let next: () => void;
    if (word && shown === word) {
      wait = 2300;
      next = () => setGoal((g) => (g + 1) % REAL.length);
    } else if (word && word.startsWith(shown)) next = () => setText(word.slice(0, shown.length + 1));
    else if (word) {
      wait = 30;
      next = () => setText(shown.slice(0, -1));
    } else {
      wait = 2600;
      next = () => setGoal(0);
    }
    const t = setTimeout(next, wait);
    return () => clearTimeout(t);
  }, [wrong, shown, goal, hold, found]);

  return (
    <Link
      href={REAL[aim][1]}
      onPointerEnter={() => setHold(true)}
      onPointerLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
      aria-label={`Go to ${REAL[aim][0]}`}
      className="group flex w-full max-w-[680px] items-center gap-3 rounded-full border-2 border-ink bg-white py-2 pl-5 pr-2 text-[17px] font-medium tracking-[-0.03em] sm:pl-7 sm:text-[24px]"
    >
      <span aria-hidden className="flex min-w-0 flex-1 items-center overflow-hidden whitespace-nowrap py-2.5">
        <span className="text-subtle">theuishop.com/</span>
        <span className={cn("decoration-[3px] underline-offset-[5px]", goal < 0 ? "text-[#d92b1c] underline decoration-wavy" : found ? "text-accent" : "text-fg")}>{shown}</span>
        <span className="lost-caret !bg-ink" />
      </span>
      <span className={cn("grid h-11 shrink-0 place-items-center rounded-full px-5 text-[16px] transition-colors duration-200", found ? "bg-cobalt text-white" : "bg-mist text-muted")}>{goal < 0 ? "Wrong turn" : found ? "Go" : "Looking"}</span>
    </Link>
  );
}

/* -------------------------------- The page -------------------------------- */

export function LostPage() {
  const root = useRef<HTMLElement>(null);
  const [paint, setPaint] = useState<Paint>("rest");
  const [drops, setDrops] = useState(0);
  const over = (p: Paint) => ({ on: () => setPaint(p), onLeave: () => setPaint("rest") });

  // Letters lean out of the pointer's way and spring back.
  useEffect(() => {
    const el = root.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const all = [...el.querySelectorAll<HTMLElement>(".lost-g")].map((n) => ({ n, x: 0, y: 0, cx: 0, cy: 0, vx: 0, vy: 0 }));
    let mouse: { x: number; y: number } | null = null, raf = 0;
    const measure = () => {
      for (const g of all) {
        g.n.style.transform = "";
        const r = g.n.getBoundingClientRect();
        g.cx = r.left + r.width / 2 + window.scrollX;
        g.cy = r.top + r.height / 2 + window.scrollY;
      }
    };
    const step = () => {
      raf = 0;
      let busy = false;
      const reach = Math.max(90, window.innerWidth * 0.11);
      for (const g of all) {
        let tx = 0, ty = 0;
        if (mouse) {
          const dx = g.cx - mouse.x, dy = g.cy - mouse.y, d = Math.hypot(dx, dy) || 1, k = Math.max(0, 1 - d / reach);
          tx = (dx / d) * k * k * reach * 0.34;
          ty = (dy / d) * k * k * reach * 0.34;
        }
        g.vx = (g.vx + (tx - g.x) * 0.16) * 0.74;
        g.vy = (g.vy + (ty - g.y) * 0.16) * 0.74;
        g.x += g.vx;
        g.y += g.vy;
        if (Math.abs(g.vx) + Math.abs(g.vy) + Math.abs(tx - g.x) + Math.abs(ty - g.y) > 0.08) busy = true;
        g.n.style.transform = `translate(${g.x.toFixed(2)}px, ${g.y.toFixed(2)}px) rotate(${(g.x * 0.35).toFixed(2)}deg)`;
      }
      if (busy) raf = requestAnimationFrame(step);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(step);
    };
    const move = (e: PointerEvent) => {
      mouse = { x: e.pageX, y: e.pageY };
      wake();
    };
    const leave = () => {
      mouse = null;
      wake();
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    document.fonts.ready.then(measure);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointerup", (e) => e.pointerType !== "mouse" && leave());
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <section ref={root} className="lost flex min-h-[calc(100dvh-64px)] flex-1 flex-col overflow-hidden text-ink transition-colors duration-500" style={{ background: PAINT[paint] }}>
      <style>{CSS}</style>
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center gap-[clamp(22px,3.8vh,52px)] px-5 pb-[165px] pt-10 md:px-10 md:pb-[168px]">
        <h1 className="lost-h display">
          <span className="sr-only">Anshul and Aman haven’t got round to making this page yet</span>
          <span aria-hidden>
            <Word text="Anshul" glyph="lost-wave" className="lost-names" {...over("names")} /> <Word text="and" /> <Word text="Aman" glyph="lost-wave" className="lost-names" {...over("names")} /> <Word text="haven’t" /> <Word text="got" />{" "}
            <span className="inline-block whitespace-nowrap" onPointerEnter={() => setPaint("round")} onPointerLeave={() => setPaint("rest")}>
              <Glyph ch="r" i={0} />
              <Glyph ch="o" i={1}>
                {/* The o of "round" rolls off and comes back */}
                <span className="lost-roll relative inline-block">
                  o<span className="absolute left-1/2 top-[56%] h-[.07em] w-[.07em] -translate-x-1/2 rounded-full bg-current" style={{ marginTop: "-.2em" }} />
                </span>
              </Glyph>
              <Glyph ch="u" i={2} />
              <Glyph ch="n" i={3} />
              <Glyph ch="d" i={4} />
            </span>{" "}
            <Word text="to" /> <Word text="making" glyph="lost-build" className="lost-making" {...over("making")} /> <Layer {...over("page")} />{" "}
            <span className="lost-yet-box inline-block cursor-pointer" onPointerEnter={() => setPaint("yet")} onPointerLeave={() => setPaint("rest")} onClick={() => setDrops((d) => d + 1)}>
              <span key={drops} className={cn("lost-yet inline-block", drops > 0 && "lost-fall")}>
                yet
              </span>
            </span>
          </span>
        </h1>

        <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,680px)] lg:items-end lg:gap-14">
          <div>
            <p className="max-w-[34ch] text-[19px] font-medium leading-[1.35] tracking-[-0.03em] md:text-[22px]">Either the address has a slip in it, or this one is still on the workbench. We’re having a guess below.</p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href="/components" className="pill pill-ink px-5 py-2.5 text-[16px]">
                Browse components
              </Link>
              <Link href="/" className="pill pill-line !border-ink px-5 py-2.5 text-[16px]">
                Back to home
              </Link>
            </div>
          </div>
          <Address />
        </div>
      </div>

      {/* Tape across the unfinished end of the page */}
      <div className="relative">
        <Troupe
          className="top-0"
          height={124}
          cast={[
            { who: "ida", at: 0.12, does: "carry", with: "board", label: "404", cross: true },
            { who: "otis", at: 0.42, does: ["think", "look"], stroll: [0.34, 0.5], from: 700 },
            { who: "mira", at: 0.66, does: "type", with: "laptop", from: 700 },
            { who: "ravi", at: 0.88, does: ["think", "stand", "look"], stroll: [0.76, 0.95], face: -1 },
          ]}
        />
      <div aria-hidden className="lost-tape flex overflow-hidden bg-ink py-3.5 text-lime">
        {[0, 1].map((k) => (
          <p key={k} className="lost-run flex shrink-0 items-center text-[20px] font-bold tracking-[-0.04em] md:text-[26px]">
            {["Work in progress", "Please don’t lean on the letters", "Wet paint", "This way to nowhere", "Back in a bit"].map((t) => (
              <span key={t} className="flex items-center whitespace-nowrap">
                {t}
                <svg viewBox="0 0 60 30" className="mx-6 h-[.8em] w-[1.6em]">
                  <path d="M0 30 16 0h14L14 30ZM30 30 46 0h14L44 30Z" fill="currentColor" />
                </svg>
              </span>
            ))}
          </p>
        ))}
      </div>
      </div>
    </section>
  );
}

const CSS = `
.lost-h { font-size: clamp(54px, min(9.5vw, 13.2vh), 170px); line-height: 1.02; letter-spacing: -.062em; text-wrap: wrap }
.lost-names:hover .lost-wave { animation: lost-wave .55s cubic-bezier(.3, 1.6, .5, 1) calc(var(--i) * .045s) }
@keyframes lost-wave { 40% { transform: translateY(-.2em) scaleY(1.12) } }
.lost-roll { animation: lost-roll 5.5s cubic-bezier(.6, 0, .3, 1) infinite }
@keyframes lost-roll { 0%, 58%, 100% { transform: none } 72% { transform: translate(.34em, -.62em) rotate(210deg) } 86% { transform: translate(0, -.04em) rotate(360deg) } 99.9% { transform: rotate(360deg) } }
.lost-build { color: transparent; -webkit-text-stroke: .022em #16171b; background: linear-gradient(#16171b, #16171b) bottom / 100% 0% no-repeat; -webkit-background-clip: text; background-clip: text; padding-bottom: .16em; margin-bottom: -.16em; transition: transform .5s cubic-bezier(.3, 1.5, .4, 1) calc(var(--i) * .03s); animation: lost-fill 6s ease-in-out calc(var(--i) * .32s) infinite }
@keyframes lost-fill { 0%, 12% { background-size: 100% 0% } 48%, 82% { background-size: 100% 100% } 100% { background-size: 100% 0% } }
.lost-making:hover .lost-build { transform: translate(var(--x), var(--y)) rotate(var(--r)); transition-duration: .28s }
.lost-layer { transform-origin: 50% 100%; animation: lost-pick .8s cubic-bezier(.2, 1.7, .4, 1) .5s backwards }
@keyframes lost-pick { from { transform: scale(.9) rotate(-3deg) } }
.lost-layer:hover .lost-type { animation: lost-jelly .6s ease calc(var(--i) * .03s) }
@keyframes lost-jelly { 30% { transform: scale(1.16, .82) } 60% { transform: scale(.9, 1.12) } }
.lost-caret { display: inline-block; width: .05em; min-width: 3px; height: .82em; margin-left: .04em; vertical-align: -.06em; background: currentColor; animation: lost-blink 1.05s steps(1) infinite }
@keyframes lost-blink { 50% { opacity: 0 } }
.lost-yet { transform-origin: 6% 22%; animation: lost-hang 3.6s ease-in-out infinite }
@keyframes lost-hang { 0%, 100% { transform: rotate(9deg) } 50% { transform: rotate(17deg) } }
.lost-yet-box:hover .lost-yet { animation: lost-swing 1.5s ease-in-out infinite }
@keyframes lost-swing { 0%, 100% { transform: rotate(4deg) } 50% { transform: rotate(38deg) } }
.lost-yet-box .lost-yet.lost-fall { animation: lost-fall 1.7s both, lost-hang 3.6s ease-in-out 1.7s infinite }
@keyframes lost-fall { 0% { transform: rotate(12deg) } 12% { transform: rotate(62deg) } 50% { transform: translateY(110vh) rotate(150deg) } 50.1% { transform: translateY(-110vh) rotate(-20deg) } 82% { transform: rotate(18deg) } 91% { transform: rotate(3deg) } 100% { transform: rotate(9deg) } }
.lost-run { animation: lost-run 30s linear infinite }
.lost-tape:hover .lost-run { animation-play-state: paused }
@keyframes lost-run { to { transform: translateX(-100%) } }
@media (prefers-reduced-motion: reduce) {
  .lost *, .lost-layer { animation: none !important }
  .lost-build { background-size: 100% 46% }
  .lost-yet { transform: rotate(10deg) }
}
`;
