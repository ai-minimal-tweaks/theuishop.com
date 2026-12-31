"use client";
import { useEffect, type RefObject } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

/** The last few focused elements. An overlay may focus its own field before its effects run. */
let trail: HTMLElement[] = [];
if (typeof document !== "undefined")
  document.addEventListener("focusin", (e) => {
    if (e.target instanceof HTMLElement) trail = [...trail.filter((n) => n !== e.target), e.target].slice(-4);
  });

/** Keeps Tab inside an open overlay, and hands focus back to whatever opened it. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active = true) {
  useEffect(() => {
    if (!active) return;
    const panel = ref.current;
    const opener = trail.findLast((n) => n.isConnected && !panel?.contains(n));
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !ref.current) return;
      const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.checkVisibility());
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      if (!ref.current.contains(at) || (e.shiftKey ? at === first : at === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [ref, active]);
}
