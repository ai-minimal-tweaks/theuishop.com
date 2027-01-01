"use client";
/**
 * The hero's 3D cast. A still picture of it is part of the page, so the window
 * is dressed from the first paint; the live scene loads once the page is idle
 * and takes over in the same pose.
 */
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { holdStage } from "../library/stage";
import { cn } from "../ui";

const Hero3D = dynamic(() => import("./Hero3D"), { ssr: false, loading: () => null });

/** Same sums as `layout` in Hero3D.tsx, so the still and the scene line up. `--t` is the height of the tag. */
const PLACE = `
  .hero-still { container-type: size }
  .hero-still img { position: absolute; max-width: none; left: 50%; top: calc(28px + var(--t) / 2); width: calc(var(--t) * 3.4); height: calc(var(--t) * 1.887); margin: calc(var(--t) * -.687) 0 0 calc(var(--t) * -1.7); --t: min(150px, 27cqh) }
  @media (min-width: 900px) { .hero-still img { left: 73.5%; top: 48.5%; width: calc(var(--t) * 3.6); height: calc(var(--t) * 3.4); margin: calc(var(--t) * -1.7) 0 0 calc(var(--t) * -1.8); --t: min(262px, 19cqw, 48cqh) } }
`;

export function HeroStage() {
  const [live, setLive] = useState(false);
  const [ready, setReady] = useState(false);
  const letGo = useRef<() => void>(undefined);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let idle = 0;
    const release = holdStage(6000);
    letGo.current = release;
    const start = () => {
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(() => setLive(true), { timeout: 2500 });
      else idle = setTimeout(() => setLive(true), 600) as unknown as number;
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      release();
      window.removeEventListener("load", start);
      if ("cancelIdleCallback" in window) window.cancelIdleCallback(idle);
      else clearTimeout(idle);
    };
  }, []);
  return (
    <>
      <style>{PLACE}</style>
      <picture className={cn("hero-still pointer-events-none absolute inset-0 block transition-opacity duration-300", ready && "opacity-0")}>
        <source media="(min-width: 900px)" srcSet="/hero/wide.webp" />
        <img src="/hero/narrow.webp" alt="" fetchPriority="high" />
      </picture>
      {live && <Hero3D className={cn("absolute inset-0 transition-opacity duration-300", ready ? "opacity-100" : "opacity-0")} onReady={() => {
            setReady(true);
            letGo.current?.();
          }} />}
    </>
  );
}
