"use client";
/**
 * The whole shop in three panels. One button is picked in the first, changed
 * in the second and turned into code in the third, all from the same values.
 * It plays by itself until someone takes over.
 */
import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyText } from "../ui/Code";
import { cn } from "../ui";

type Look = { radius: number; size: number; color: string };
const COLORS = ["#0a5fe8", "#16171b", "#d7ff81", "#ff7a59", "#ffc9de"];
const ink = (c: string) => (c === "#0a5fe8" || c === "#16171b" ? "#ffffff" : "#16171b");
/** What the demo does when left alone. */
const TOUR: Look[] = [
  { radius: 30, size: 21, color: "#0a5fe8" },
  { radius: 8, size: 21, color: "#0a5fe8" },
  { radius: 8, size: 27, color: "#ff7a59" },
  { radius: 30, size: 27, color: "#d7ff81" },
  { radius: 18, size: 23, color: "#16171b" },
];

function Sample({ look, className }: { look: Look; className?: string }) {
  return (
    <span
      className={cn("inline-block whitespace-nowrap font-bold tracking-[-0.03em] transition-all duration-700 ease-[cubic-bezier(.16,1,.3,1)]", className)}
      style={{ background: look.color, color: ink(look.color), borderRadius: look.radius, fontSize: look.size, padding: `${look.size * 0.62}px ${look.size * 1.15}px`, lineHeight: 1 }}
    >
      Get started
    </span>
  );
}

function Panel({ tone, title, body, children }: { tone: string; title: string; body: string; children: React.ReactNode }) {
  return (
    <div>
      <div data-pick={title} className={cn("relative h-[330px] overflow-hidden rounded-3xl md:h-[360px]", tone)}>{children}</div>
      <h2 className="mt-5 text-[22px] font-bold tracking-[-0.04em]">{title}</h2>
      <p className="mt-1 max-w-[34ch] text-[17px] leading-6 text-muted">{body}</p>
    </div>
  );
}

export function Pipeline() {
  const [look, setLook] = useState<Look>(TOUR[0]);
  const [mine, setMine] = useState(false);
  const [done, setDone] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const take = (patch: Partial<Look>) => {
    setMine(true);
    setLook((l) => ({ ...l, ...patch }));
  };

  useEffect(() => {
    if (mine || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0, timer: ReturnType<typeof setInterval> | undefined;
    const io = new IntersectionObserver(([e]) => {
      clearInterval(timer);
      if (e.isIntersecting) timer = setInterval(() => setLook(TOUR[++i % TOUR.length]), 1900);
    });
    if (ref.current) io.observe(ref.current);
    return () => {
      clearInterval(timer);
      io.disconnect();
    };
  }, [mine]);

  const code = `<Button\n  radius={${look.radius}}\n  size={${look.size}}\n  color="${look.color}"\n>\n  Get started\n</Button>`;
  const value = "rounded bg-lime/20 px-1 text-lime";

  return (
    <div ref={ref} className="grid gap-x-5 gap-y-10 lg:grid-cols-3">
      <Panel tone="bg-sky" title="Pick one" body="Everything here is running. Point at it, poke it, see how it feels.">
        {/* A shelf of plain shapes, with one of them chosen */}
        <div aria-hidden className="absolute inset-0 grid grid-cols-3 content-center gap-3 p-4">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className={cn("grid h-[92px] place-items-center rounded-2xl bg-white/55", i === 4 && "opacity-0")}>
              {[
                <i key="a" className="h-3 w-14 rounded-full bg-sky-deep/50" />,
                <i key="b" className="h-10 w-10 rounded-full bg-sky-deep/50" />,
                <i key="c" className="h-6 w-11 rounded-full border-4 border-sky-deep/50" />,
                <i key="d" className="h-9 w-14 rounded-lg bg-sky-deep/50" />,
                null,
                <i key="f" className="flex gap-1.5">{[0, 1, 2].map((k) => <b key={k} className="h-4 w-4 rounded-full bg-sky-deep/50" />)}</i>,
                <i key="g" className="h-8 w-8 rotate-45 rounded-md bg-sky-deep/50" />,
                <i key="h" className="h-4 w-16 rounded bg-sky-deep/50" />,
                <i key="i" className="h-10 w-7 rounded-md border-4 border-sky-deep/50" />,
              ][i]}
            </span>
          ))}
        </div>
        <div className="absolute left-1/2 top-1/2 grid h-[150px] w-[250px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-3xl border-[3px] border-cobalt bg-white">
          <Sample look={look} />
        </div>
      </Panel>

      <Panel tone="bg-mist" title="Change it" body="Turn the dials and watch it move. There is nothing to install first.">
        <div className="grid h-[46%] place-items-center">
          <Sample look={look} />
        </div>
        <div className="absolute inset-x-4 bottom-4 space-y-3.5 rounded-2xl border border-line bg-white p-4">
          {(
            [
              ["Corner", "radius", 0, 32],
              ["Size", "size", 16, 30],
            ] as const
          ).map(([label, key, min, max]) => (
            <label key={key} className="grid grid-cols-[62px_1fr_28px] items-center gap-3 text-[15px] font-medium">
              {label}
              <input type="range" className="shop-range w-full" min={min} max={max} value={look[key]} onChange={(e) => take({ [key]: Number(e.target.value) })} style={{ ["--fill" as string]: `${((look[key] - min) / (max - min)) * 100}%` }} />
              <span className="text-right tabular-nums text-muted">{look[key]}</span>
            </label>
          ))}
          <div className="grid grid-cols-[62px_1fr] items-center gap-3 text-[15px] font-medium">
            Colour
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button key={c} aria-label={`Colour ${c}`} aria-pressed={look.color === c} onClick={() => take({ color: c })} className={cn("h-8 w-8 rounded-full border-[3px] transition-transform active:scale-90", look.color === c ? "border-cobalt" : "border-white")} style={{ background: c, outline: "1px solid rgba(22,23,27,.14)", outlineOffset: -1 }} />
              ))}
            </div>
          </div>
        </div>
      </Panel>

      <Panel tone="on-ink bg-ink" title="Take it home" body="React, HTML, Tailwind or JSON, with your settings already in it.">
        <pre className="p-6 pt-7 font-mono text-[15px] leading-[1.85] text-[#cfd2db] md:text-[16px]">
          <code>
            <span className="text-sky">&lt;Button</span>
            {"\n  radius={"}
            <span className={value}>{look.radius}</span>
            {"}\n  size={"}
            <span className={value}>{look.size}</span>
            {'}\n  color="'}
            <span className={value}>{look.color}</span>
            {'"\n'}
            <span className="text-sky">&gt;</span>
            {"\n  Get started\n"}
            <span className="text-sky">&lt;/Button&gt;</span>
          </code>
        </pre>
        <button
          onClick={async () => {
            await copyText(code, "Button copied");
            setDone(true);
            setTimeout(() => setDone(false), 1400);
          }}
          className="absolute bottom-5 right-5 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-medium text-ink transition-colors hover:bg-lime"
        >
          {done ? <Check size={16} /> : <Copy size={16} />}
          {done ? "Copied" : "Copy"}
        </button>
      </Panel>
    </div>
  );
}
