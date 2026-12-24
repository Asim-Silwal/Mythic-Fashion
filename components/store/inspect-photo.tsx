"use client";

import { useEffect, useRef, useState } from "react";
import { photoUrl } from "@/lib/shop";

/**
 * A product photo you can look into. A mouse moves a magnifying lens over it ("lens") or leans the whole photo in
 * towards the pointer ("pan", for small cards). A finger held on it zooms in and moves around; a tap or a swipe
 * still does what it did. Fills its box, which sets the size.
 */
export function InspectPhoto({ photo, alt = "", eager, mode = "lens" }: { photo: string; alt?: string; eager?: boolean; mode?: "lens" | "pan" }) {
  const box = useRef<HTMLSpanElement>(null);
  // The magnified copy is only made once somebody looks
  const [looked, setLooked] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, hold = 0, held = false, sx = 0, sy = 0;
    const at = { x: 0, y: 0 }, to = { x: 0, y: 0 };
    const paint = () => { el.style.setProperty("--x", `${at.x}px`); el.style.setProperty("--y", `${at.y}px`); };
    // The view trails the pointer a little, which reads as glass with some weight
    const glide = () => {
      at.x += (to.x - at.x) * 0.22; at.y += (to.y - at.y) * 0.22; paint();
      raf = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) > 0.3 ? requestAnimationFrame(glide) : 0;
    };
    const aim = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      to.x = Math.max(0, Math.min(r.width, cx - r.left)); to.y = Math.max(0, Math.min(r.height, cy - r.top));
      if (still || !el.dataset.on) { Object.assign(at, to); paint(); } else raf ||= requestAnimationFrame(glide);
    };
    const show = (how: "lens" | "pan", cx: number, cy: number) => { aim(cx, cy); el.dataset.on = how; if (how === "lens") setLooked(true); };
    const hide = () => { clearTimeout(hold); hold = 0; held = false; delete el.dataset.on; };

    // A pressed button means the photo is being dragged, so the lens steps aside
    const move = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; if (e.buttons) hide(); else show(mode, e.clientX, e.clientY); };
    const leave = (e: PointerEvent) => { if (e.pointerType === "mouse") hide(); };
    const start = (e: TouchEvent) => {
      hide();
      if (e.touches.length !== 1) return;
      ({ clientX: sx, clientY: sy } = e.touches[0]);
      hold = window.setTimeout(() => { held = true; show("pan", sx, sy); }, 260);
    };
    const drag = (e: TouchEvent) => {
      const f = e.touches[0];
      if (held) { e.preventDefault(); aim(f.clientX, f.clientY); } else if (Math.hypot(f.clientX - sx, f.clientY - sy) > 8) hide();
    };
    // After a hold, lifting the finger must not count as a tap
    const end = (e: TouchEvent) => { if (held && e.cancelable) e.preventDefault(); hide(); };
    const menu = (e: Event) => { if (hold || held) e.preventDefault(); };
    el.addEventListener("pointermove", move); el.addEventListener("pointerdown", move); el.addEventListener("pointerleave", leave);
    el.addEventListener("touchstart", start, { passive: true }); el.addEventListener("touchmove", drag, { passive: false });
    el.addEventListener("touchend", end); el.addEventListener("touchcancel", hide); el.addEventListener("contextmenu", menu);
    return () => {
      cancelAnimationFrame(raf); clearTimeout(hold);
      el.removeEventListener("pointermove", move); el.removeEventListener("pointerdown", move); el.removeEventListener("pointerleave", leave);
      el.removeEventListener("touchstart", start); el.removeEventListener("touchmove", drag);
      el.removeEventListener("touchend", end); el.removeEventListener("touchcancel", hide); el.removeEventListener("contextmenu", menu);
    };
  }, [mode]);

  return (
    <span ref={box} className="inspect">
      <img src={photoUrl(photo)} alt={alt} loading={eager ? "eager" : "lazy"} draggable={false} className="inspect-base" />
      {looked && <><img src={photoUrl(photo)} alt="" aria-hidden="true" draggable={false} className="inspect-lens" /><span aria-hidden="true" className="inspect-ring" /></>}
    </span>
  );
}
