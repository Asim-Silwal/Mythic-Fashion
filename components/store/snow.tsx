"use client";

import { Snowflake } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "./lang";

const KEY = "mythic-snow";
const EVENT = "mythic-snow";
const COL = 3; // px per column of settled snow

type Flake = { x: number; y: number; py: number; r: number; vy: number; vx: number; phase: number; sway: number };
type Puff = { x: number; y: number; vx: number; vy: number; r: number; life: number };

/**
 * Medium snowfall over the shop. Flakes settle on the top edge of anything marked data-snow
 * (the hero, product cards, the footer…) and pile up slowly; they melt away over a few minutes.
 * The mouse, or a finger, pushes flakes aside and brushes the piles off.
 * Off for people who prefer less motion, when the shop turns it off, or when the visitor does.
 */
export function Snow({ enabled }: { enabled: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setOn(enabled && !calm.matches && localStorage.getItem(KEY) !== "off");
    update();
    calm.addEventListener("change", update);
    window.addEventListener(EVENT, update);
    return () => { calm.removeEventListener("change", update); window.removeEventListener(EVENT, update); };
  }, [enabled]);

  useEffect(() => {
    const c = canvas.current;
    if (!on || !c) return;
    const ctx = c.getContext("2d")!;
    let w = 0, h = 0, dpr = 1, raf = 0, last = performance.now();
    let phone = false;
    const flakes: Flake[] = [], puffs: Puff[] = [];
    const piles = new WeakMap<Element, Float32Array>();
    let surfaces: Element[] = [];
    const ptr = { x: -999, y: -999, vx: 0, vy: 0, at: 0 };

    const flake = (top = false): Flake => {
      const r = 1.1 + Math.random() ** 2 * 2.4;
      return { x: Math.random() * w, y: top ? -10 - Math.random() * 40 : Math.random() * h, py: 0, r,
        vy: 0.35 + r * 0.22 + Math.random() * 0.2, vx: 0, phase: Math.random() * Math.PI * 2, sway: 0.2 + Math.random() * 0.5 };
    };
    function size() {
      dpr = Math.min(2, devicePixelRatio || 1); w = innerWidth; h = innerHeight; phone = w < 640;
      c!.width = w * dpr; c!.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const want = phone ? 55 : Math.round(Math.min(170, (w * h) / 8500));
      while (flakes.length < want) flakes.push(flake());
      flakes.length = want;
    }
    const scan = () => { surfaces = [...document.querySelectorAll("[data-snow]")]; };
    size(); scan();
    const scanner = setInterval(scan, 800);

    const move = (x: number, y: number, t: number) => {
      const dt = Math.max(8, t - ptr.at);
      ptr.vx = (x - ptr.x) / dt * 16; ptr.vy = (y - ptr.y) / dt * 16; ptr.x = x; ptr.y = y; ptr.at = t;
    };
    const onPointer = (e: PointerEvent) => move(e.clientX, e.clientY, e.timeStamp);
    const onTouch = (e: TouchEvent) => { const t = e.touches[0]; if (t) move(t.clientX, t.clientY, e.timeStamp); };
    const away = () => { ptr.x = ptr.y = -999; };
    addEventListener("pointermove", onPointer, { passive: true });
    addEventListener("touchmove", onTouch, { passive: true });
    addEventListener("touchend", away, { passive: true });
    document.addEventListener("pointerleave", away);
    addEventListener("resize", size);

    const maxH = () => (phone ? 7 : 10);

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      if (document.hidden) { last = now; return; }
      const k = Math.min(2.5, (now - last) / 16.67); last = now;
      const wind = Math.sin(now / 4000) * 0.25;
      const live = now - ptr.at < 1200;
      ctx.clearRect(0, 0, w, h);

      // Where each surface is now, with its pile
      const rects: { r: DOMRect; pile: Float32Array }[] = [];
      for (const el of surfaces) {
        const r = el.getBoundingClientRect();
        if (r.width < 40 || r.bottom < 0 || r.top > h + 20) continue;
        let pile = piles.get(el);
        const cols = Math.ceil(r.width / COL) + 1;
        if (!pile || pile.length !== cols) { pile = new Float32Array(cols); piles.set(el, pile); }
        rects.push({ r, pile });
      }

      // Flakes fall, sway, get pushed by the pointer and land on surfaces
      ctx.beginPath();
      for (const f of flakes) {
        f.py = f.y;
        f.phase += 0.012 * k;
        if (live) {
          const dx = f.x - ptr.x, dy = f.y - ptr.y, d2 = dx * dx + dy * dy, R = phone ? 70 : 95;
          if (d2 < R * R && d2 > 1) {
            const d = Math.sqrt(d2), push = (1 - d / R) * (1.6 + Math.min(4, Math.hypot(ptr.vx, ptr.vy) * 0.15));
            f.vx += (dx / d) * push * k; f.y += (dy / d) * push * 0.6 * k;
          }
        }
        f.vx *= 0.94 ** k;
        f.x += (Math.sin(f.phase) * f.sway + wind + f.vx) * k;
        f.y += f.vy * k;
        if (f.x < -10) f.x = w + 10; else if (f.x > w + 10) f.x = -10;
        let landed = false;
        for (const { r, pile } of rects) {
          if (f.x < r.left + 2 || f.x > r.right - 2) continue;
          const i = Math.round((f.x - r.left) / COL), top = r.top - pile[i];
          if (f.py <= top && f.y >= top && r.top > 0) {
            const edge = Math.min(1, (f.x - r.left) / 14, (r.right - f.x) / 14), m = maxH() * edge;
            for (let j = -2; j <= 2; j++) {
              const q = i + j;
              if (q >= 0 && q < pile.length) pile[q] = Math.min(m, pile[q] + f.r * (j === 0 ? 0.8 : Math.abs(j) === 1 ? 0.5 : 0.2));
            }
            landed = true; break;
          }
        }
        if (landed || f.y > h + 10) Object.assign(f, flake(true));
        else { ctx.moveTo(f.x + f.r, f.y); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); }
      }
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.fill();
      ctx.strokeStyle = "rgba(20,33,27,0.16)";
      ctx.lineWidth = 0.75;
      ctx.stroke();

      // Piles melt slowly, the pointer brushes them off, and they are drawn along each top edge
      ctx.save();
      ctx.shadowColor = "rgba(20,33,27,0.22)"; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1;
      ctx.fillStyle = "#ffffff";
      for (const { r, pile } of rects) {
        let any = false;
        const near = live && ptr.x > r.left - 20 && ptr.x < r.right + 20 && Math.abs(ptr.y - r.top) < 28;
        for (let i = 0; i < pile.length; i++) {
          if (pile[i] <= 0) continue;
          pile[i] *= 0.99985 ** k;
          if (near && Math.abs(r.left + i * COL - ptr.x) < (phone ? 22 : 30)) {
            const take = pile[i] * 0.4;
            pile[i] -= take;
            if (take > 0.6 && puffs.length < 120 && Math.random() < 0.5)
              puffs.push({ x: r.left + i * COL, y: r.top - pile[i], vx: ptr.vx * 0.25 + (Math.random() - 0.5) * 2, vy: -1 - Math.random() * 2, r: 0.8 + Math.random() * 1.6, life: 1 });
          }
          if (pile[i] < 0.05) pile[i] = 0; else any = true;
        }
        if (!any) continue;
        // The snow sits a little over the top edge, so it reads against the surface below it
        const base = r.top + 2;
        ctx.beginPath();
        ctx.moveTo(r.left + 6, base);
        for (let i = 0; i < pile.length; i++) ctx.lineTo(Math.min(r.right, r.left + i * COL), base - pile[i] - (pile[i] > 0.2 ? 2 : 0));
        ctx.lineTo(r.right - 6, base);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Brushed-off snow flies up a little and fades
      if (puffs.length) {
        ctx.beginPath();
        for (let i = puffs.length - 1; i >= 0; i--) {
          const p = puffs[i];
          p.vy += 0.12 * k; p.vx *= 0.96 ** k; p.x += p.vx * k; p.y += p.vy * k; p.life -= 0.025 * k;
          if (p.life <= 0) { puffs.splice(i, 1); continue; }
          ctx.moveTo(p.x + p.r, p.y); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        }
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.fill();
      }
    }
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf); clearInterval(scanner);
      removeEventListener("pointermove", onPointer); removeEventListener("touchmove", onTouch); removeEventListener("touchend", away);
      document.removeEventListener("pointerleave", away); removeEventListener("resize", size);
    };
  }, [on]);

  return on ? <canvas ref={canvas} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[35] size-full" /> : null;
}

/** The visitor's own switch, in the footer */
export function SnowToggle() {
  const { t } = useT();
  const [off, setOff] = useState<boolean | null>(null);
  useEffect(() => setOff(localStorage.getItem(KEY) === "off"), []);
  if (off === null) return null;
  return (
    <button type="button" aria-pressed={!off} className="inline-flex min-h-11 items-center gap-2 text-left hover:text-on-hero"
      onClick={() => { const next = !off; setOff(next); localStorage.setItem(KEY, next ? "off" : "on"); dispatchEvent(new Event(EVENT)); }}>
      <Snowflake className="size-4" aria-hidden="true" />{off ? t("snowOff") : t("snowOn")}
    </button>
  );
}
