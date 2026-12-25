"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StoreColour, StoreProduct } from "@/lib/store";
import { InspectPhoto } from "./inspect-photo";
import { useT } from "./lang";

type Slide = { photo: string; colour?: StoreColour };

/** A product's photos and its colours as one thing: sliding to a colour picks it, picking a colour slides to it */
export function useGallery(p: StoreProduct, start?: StoreColour, cover?: boolean) {
  const slides = useMemo<Slide[]>(() => {
    const colours = p.colours.filter((c) => c.photo).map((c) => ({ photo: c.photo!, colour: c }));
    const own = p.photos.filter((x) => !colours.some((c) => c.photo === x)).map((photo) => ({ photo }));
    // The card photo the owner chose leads, ahead of the colours
    const lead = own.findIndex((o) => o.photo === p.photos[0]);
    return lead >= 0 ? [own[lead], ...colours, ...own.filter((_, i) => i !== lead)] : [...colours, ...own];
  }, [p]);
  // `cover`: open on the card photo, as the shop card does. A colour's photo chosen as the card photo also picks that colour.
  const first = cover ? slides.findIndex((s) => s.photo === p.photos[0]) : -1;
  const [picked, setPicked] = useState<StoreColour | undefined>(start ?? (first >= 0 ? slides[first].colour : undefined) ?? p.colours.find((c) => c.stock > 0) ?? p.colours[0]);
  const spot = (c?: StoreColour) => slides.findIndex((s) => s.colour && s.colour.id === c?.id);
  const [index, setIndex] = useState(() => (first >= 0 ? first : Math.max(0, spot(picked))));
  const go = (i: number) => { setIndex(i); const c = slides[i]?.colour; if (c) setPicked(c); };
  const pick = (c: StoreColour) => { setPicked(c); const i = spot(c); if (i >= 0) setIndex(i); };
  return { slides, index, go, picked, pick };
}

type Props = { slides: Slide[]; index: number; onIndex: (i: number) => void; onOpen?: () => void; name: string; eager?: boolean };

/** One photo at a time, which a finger swipes and a mouse drags or throws to the next */
export function PhotoSlider({ slides, index, onIndex, onOpen, name, eager }: Props) {
  const { t } = useT();
  const row = useRef<HTMLUListElement>(null);
  // Where a button or a colour is sending the row; until it gets there the photos passed on the way are not picks
  const target = useRef<number | null>(null);
  const settle = useRef(0), ready = useRef(false), moved = useRef(false);
  const last = slides.length - 1;
  const room = () => (row.current ? row.current.scrollWidth - row.current.clientWidth : 0);
  const nearest = useCallback(() => { const max = room(); return max > 4 && last > 0 ? Math.round((row.current!.scrollLeft / max) * last) : null; }, [last]);
  const smooth = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth") as ScrollBehavior;

  useEffect(() => {
    const now = nearest();
    if (now !== null && now !== index) { target.current = index; row.current!.scrollTo({ left: (index / last) * room(), behavior: ready.current ? smooth() : "auto" }); }
    ready.current = true;
  }, [index, last, nearest]);

  function onScroll() {
    clearTimeout(settle.current);
    settle.current = window.setTimeout(() => { target.current = null; row.current?.removeAttribute("data-free"); }, 140);
    const now = nearest();
    if (target.current === null && now !== null && now !== index) onIndex(now);
  }

  function onPointerDown(e: React.PointerEvent) {
    moved.current = false; target.current = null;
    // Touch scrolls by itself
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = row.current!, from = el.scrollLeft, x0 = e.clientX, i0 = index;
    let x = x0, at = e.timeStamp, speed = 0;
    const move = (m: PointerEvent) => {
      if (!moved.current && Math.abs(m.clientX - x0) < 6) return;
      moved.current = true; el.dataset.free = ""; el.dataset.drag = "";
      speed = 0.7 * ((m.clientX - x) / Math.max(1, m.timeStamp - at)) + 0.3 * speed; x = m.clientX; at = m.timeStamp;
      el.scrollLeft = from - (m.clientX - x0);
    };
    const up = (u: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      delete el.dataset.drag;
      if (!moved.current) return;
      if (u.timeStamp - at > 80) speed = 0;
      // One photo per throw, or back to where it was after a small nudge
      const d = u.clientX - x0, step = Math.abs(speed) > 0.35 ? -Math.sign(speed) : Math.abs(d) > el.clientWidth / 3 ? -Math.sign(d) : 0;
      const next = Math.max(0, Math.min(last, i0 + step));
      target.current = next; onIndex(next); el.scrollTo({ left: (next / Math.max(1, last)) * room(), behavior: smooth() });
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  }

  return (
    <ul ref={row} aria-label={t("photosOf", { name })} onScroll={onScroll} onPointerDown={onPointerDown} onWheel={() => { target.current = null; }}
      onClickCapture={(e) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; } }}
      onDragStart={(e) => e.preventDefault()} className="slides">
      {slides.map((s, i) => (
        <li key={s.photo} data-on={i === index} className="slide">
          {/* Buttons, arrows and colours do the same from the keyboard */}
          <div className="size-full" onClick={onOpen}>
            <InspectPhoto photo={s.photo} alt={s.colour ? `${name}, ${s.colour.name}` : name} eager={eager && i === index} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Where you are in the row, and a button each way */
export function SliderNav({ index, count, onIndex }: { index: number; count: number; onIndex: (i: number) => void }) {
  const { t, num } = useT();
  if (count < 2) return null;
  const button = "press grid size-12 place-items-center rounded-full border border-line bg-card text-ink hover:border-brand disabled:opacity-35";
  return (
    <div className="flex items-center gap-2">
      <span className="mr-2 whitespace-nowrap tabular-nums text-soft" aria-hidden="true"><strong className="text-ink">{num(index + 1)}</strong> / {num(count)}</span>
      <button type="button" disabled={index === 0} onClick={() => onIndex(index - 1)} aria-label={t("photoBack")} className={button}><ArrowLeft className="size-5" aria-hidden="true" /></button>
      <button type="button" disabled={index === count - 1} onClick={() => onIndex(index + 1)} aria-label={t("photoNext")} className={button}><ArrowRight className="size-5" aria-hidden="true" /></button>
    </div>
  );
}

/** How to look closer, in the words that fit the visitor's device */
export function InspectHint() {
  const { t } = useT();
  return <p className="text-sm text-soft"><span className="for-mouse">{t("inspectMouse")}</span><span className="for-touch">{t("inspectTouch")}</span></p>;
}
