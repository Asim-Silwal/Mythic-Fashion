"use client";

import { ArrowRight, CircleX, Phone, ReceiptText, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";

const project = (v: number, rate = 0.998) => ((v / 1000) * rate) / (1 - rate);
const rubberband = (over: number, size: number, c = 0.55) => (over * size * c) / (size + c * Math.abs(over));
const ACTION = 88; // width of one revealed action button, px

type Props = {
  children: ReactNode;
  phone: string;
  billHref: string;
  /** Label of the next step, when the order has one, e.g. "Packed" */
  next?: string;
  /** Show a Cancel action. It presses the row's hidden cancel button, which asks first. */
  cancel?: boolean;
  /** Show a Delete action. It presses the row's hidden delete button, which asks first. */
  remove?: boolean;
  className?: string;
};

/**
 * Mail-style swipe actions on a card. Swipe right: Call and Bill. Swipe left: Cancel and the next step.
 * A long swipe left runs the next step straight away (never Cancel, which always asks first). The card follows the finger 1:1,
 * flicks are projected forward, and it rubber-bands where there is nothing to reveal.
 * Vertical drags are left to the page so scrolling is never blocked.
 */
export function SwipeRow({ children, phone, billHref, next, cancel, remove, className = "" }: Props) {
  const row = useRef<HTMLLIElement>(null);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = card.current!, li = row.current!;
    let id = -1, sx = 0, sy = 0, base = 0, x = 0, axis: "" | "x" | "y" = "";
    let trail: { x: number; t: number }[] = [], armed = false, moved = false, swallow = false;
    const leftMax = ACTION * 2;                 // Call + Bill
    const rightMax = ACTION * ((next ? 1 : 0) + (cancel ? 1 : 0) + (remove ? 1 : 0)); // Delete + Cancel + Next step

    const settle = (to: number) => {
      el.classList.remove("is-dragging");
      el.style.transform = to ? `translateX(${to}px)` : "";
      x = to;
      li.dataset.open = to ? "true" : "";
    };
    const commitNext = () => {
      moved = false; // let this press through the after-drag click guard
      navigator.vibrate?.(10);
      settle(0);
      // Press the card's own "Next" button, so the same save, checks and messages run
      (li.querySelector("[data-next-step] button") as HTMLButtonElement | null)?.click();
      swallow = true; // but not the browser's own click that follows the lifted finger
    };

    const down = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as HTMLElement).closest("[data-next-step]")) return;
      id = e.pointerId; sx = e.clientX; sy = e.clientY; base = x; axis = ""; moved = false; armed = false; swallow = false;
      trail = [{ x: base, t: e.timeStamp }];
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!axis) {
        if (Math.hypot(dx, dy) < 10) return;
        axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        if (axis === "y") { id = -1; return; }
        try { el.setPointerCapture(id); } catch { /* pointer already gone */ }
        el.classList.add("is-dragging");
      }
      moved = true;
      let to = base + dx;
      const width = el.offsetWidth;
      if (to > leftMax) to = leftMax + rubberband(to - leftMax, width);
      // Past the actions: free travel toward the long-swipe step, otherwise soft resistance
      if (to < -rightMax) to = next ? to : -rightMax - rubberband(-to - rightMax, width);
      // Past 60% of the card the next step is armed: the action stretches to show it
      const nowArmed = !!next && to < -width * 0.6;
      if (nowArmed !== armed) { armed = nowArmed; li.dataset.armed = armed ? "true" : ""; if (armed) navigator.vibrate?.(8); }
      x = to;
      el.style.transform = `translateX(${to}px)`;
      li.style.setProperty("--reveal", `${Math.abs(to)}px`);
      trail.push({ x: to, t: e.timeStamp });
      if (trail.length > 5) trail.shift();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (axis !== "x") {
        // A tap on an open card closes it instead of opening the order
        if (!axis && base !== 0) { settle(0); swallow = true; }
        return;
      }
      const a = trail[0], b = trail[trail.length - 1];
      const v = e.timeStamp - b.t > 80 || b.t <= a.t ? 0 : ((b.x - a.x) / (b.t - a.t)) * 1000;
      const end = x + project(v), width = el.offsetWidth;
      li.dataset.armed = "";
      if (e.type === "pointerup" && next && (armed || end < -width * 0.75)) return commitNext();
      // Snap to the resting point nearest where the flick was heading
      const points = [0, leftMax, ...(rightMax ? [-rightMax] : [])];
      settle(points.reduce((p, c) => (Math.abs(c - end) < Math.abs(p - end) ? c : p), 0));
    };
    // A swipe is not a tap: keep the card's link from opening after a drag
    const click = (e: MouseEvent) => {
      if (moved || swallow) { e.preventDefault(); e.stopPropagation(); moved = false; swallow = false; }
    };
    // Touching anywhere else closes an open card, as in Mail
    const outside = (e: PointerEvent) => { if (x !== 0 && !li.contains(e.target as Node)) settle(0); };
    document.addEventListener("pointerdown", outside, true);

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
      document.removeEventListener("pointerdown", outside, true);
    };
  }, [next, cancel, remove]);

  const press = (which: string) => {
    (row.current?.querySelector(`[data-${which}] button`) as HTMLButtonElement | null)?.click();
    if (row.current) { row.current.dataset.open = ""; (row.current.querySelector(".swipe-card") as HTMLElement).style.transform = ""; }
  };

  return (
    <li ref={row} className={`swipe-row relative ${className}`}>
      <div className="swipe-actions swipe-lead" aria-hidden="true">
        <a href={`tel:${phone}`} tabIndex={-1} className="swipe-action bg-brand text-on-brand"><Phone className="size-5" />Call</a>
        <Link href={billHref} tabIndex={-1} className="swipe-action bg-sun text-on-sun"><ReceiptText className="size-5" />Bill</Link>
      </div>
      {(next || cancel || remove) && (
        <div className="swipe-actions swipe-trail" aria-hidden="true" style={{ "--actions": (next ? 1 : 0) + (cancel ? 1 : 0) + (remove ? 1 : 0) } as React.CSSProperties}>
          {remove && (
            <button type="button" tabIndex={-1} className="swipe-action swipe-cancel bg-bad text-white" onClick={() => press("delete")}>
              <Trash2 className="size-5" />Delete
            </button>
          )}
          {cancel && (
            <button type="button" tabIndex={-1} className="swipe-action swipe-cancel bg-bad text-white" onClick={() => press("cancel")}>
              <CircleX className="size-5" />Cancel
            </button>
          )}
          {next && (
            <button type="button" tabIndex={-1} className="swipe-action swipe-next bg-good text-white" onClick={() => press("next-step")}>
              <ArrowRight className="size-5" /><span className="max-w-full truncate px-1">{next}</span>
            </button>
          )}
        </div>
      )}
      <div ref={card} className="swipe-card card flex h-full flex-col p-0 md:p-0">{children}</div>
    </li>
  );
}
