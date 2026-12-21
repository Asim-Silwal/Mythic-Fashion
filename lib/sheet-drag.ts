"use client";

import { useEffect, type RefObject } from "react";

// Apple's projection (Designing Fluid Interfaces): where a flick would come to rest
const project = (velocity: number, rate = 0.998) => ((velocity / 1000) * rate) / (1 - rate);
// Progressive resistance past an edge, instead of a hard stop
const rubberband = (over: number, size: number, c = 0.55) => (over * size * c) / (size + c * Math.abs(over));

/**
 * On phones, a dialog shown as a bottom sheet follows the finger 1:1 when dragged
 * (from anywhere that isn't a control). Let go and it closes if the flick is heading
 * past halfway, or springs back. Dragging up stretches like rubber.
 * The CSS transition then carries on from where the sheet is on screen.
 */
export function useSheetDrag(ref: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const phone = matchMedia("(max-width: 767px)");
    let id = -1, startY = 0, y = 0, dragging = false;
    let trail: { y: number; t: number }[] = [];

    const down = (e: PointerEvent) => {
      if (!phone.matches || e.button !== 0 || d.scrollTop > 0) return;
      if ((e.target as HTMLElement).closest("input, select, textarea, button, a, label")) return;
      id = e.pointerId; startY = e.clientY; y = 0; dragging = false;
      trail = [{ y: 0, t: e.timeStamp }];
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dy = e.clientY - startY;
      if (!dragging) {
        if (Math.abs(dy) < 10) return; // a small threshold, so taps stay taps
        dragging = true;
        try { d.setPointerCapture(id); } catch { /* the pointer is already gone */ }
        d.classList.add("is-dragging");
      }
      y = dy >= 0 ? dy : -rubberband(-dy, d.offsetHeight);
      d.style.transform = `translateY(${y}px)`;
      trail.push({ y: dy, t: e.timeStamp });
      if (trail.length > 5) trail.shift();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (!dragging) return;
      dragging = false;
      const a = trail[0], b = trail[trail.length - 1];
      // Speed at the moment of release: a finger that stopped before lifting has none
      const velocity = e.timeStamp - b.t > 80 || b.t <= a.t ? 0 : ((b.y - a.y) / (b.t - a.t)) * 1000; // px per second
      // Hand back to CSS: the transition starts from the sheet's current spot
      d.classList.remove("is-dragging");
      d.style.transform = "";
      if (e.type === "pointerup" && y + project(velocity) > d.offsetHeight / 2) {
        navigator.vibrate?.(8);
        d.close();
      }
    };

    d.addEventListener("pointerdown", down);
    d.addEventListener("pointermove", move);
    d.addEventListener("pointerup", up);
    d.addEventListener("pointercancel", up);
    return () => {
      d.removeEventListener("pointerdown", down);
      d.removeEventListener("pointermove", move);
      d.removeEventListener("pointerup", up);
      d.removeEventListener("pointercancel", up);
    };
  }, [ref]);
}
