"use client";
/** One character, standing still in a frame. For cards and tiles; use Troupe for people who move. */
import { useEffect, useRef } from "react";
import { CAST, type Look, type Prop, type Who } from "./cast";
import { Person } from "./Person";
import { act, type Act } from "./rig";

export function Portrait({ who, does = "stand", with: prop, close, whole, className }: { who: Who; does?: Act; with?: Prop; /** Head and shoulders only. */ close?: boolean; /** Never crop: fit the whole person in. */ whole?: boolean; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current!, p = new Person(CAST[who] as Look);
    p.hold(prop ?? null);
    Object.assign(p.pose, act(does, 0.8));
    p.draw(0);
    svg.append(p.root);
    return () => p.root.remove();
  }, [who, does, prop]);
  const kid = (CAST[who] as Look).size;
  return <svg ref={ref} aria-hidden viewBox={close ? (kid ? "-40 -222 84 84" : "-40 -226 84 84") : "-100 -226 210 262"} preserveAspectRatio={whole ? "xMidYMax meet" : "xMidYMax slice"} className={className} />;
}
