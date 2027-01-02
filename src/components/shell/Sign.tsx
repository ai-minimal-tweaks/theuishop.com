"use client";
/** The shop's name along the bottom of every page. What floats around it, and the music, are fetched when it is nearly in view. */
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const SignLife = dynamic(() => import("./SignLife"), { ssr: false });

export function Sign() {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setNear(true), io.disconnect()), { rootMargin: "500px 0px" });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className="relative h-[clamp(430px,50vw,760px)] overflow-hidden rounded-t-[32px] bg-cobalt text-white md:rounded-t-[48px]">
      <p aria-label="The UI Shop" className="display absolute inset-x-0 bottom-[7%] whitespace-nowrap text-center text-[17.4vw] leading-[1.06]">
        {[..."The UI Shop"].map((c, i) => (
          <span key={i} aria-hidden className={c === " " ? undefined : "sign-letter"}>
            {c === " " ? " " : c}
          </span>
        ))}
      </p>
      {near && <SignLife />}
    </div>
  );
}
