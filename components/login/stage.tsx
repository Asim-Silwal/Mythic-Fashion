"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Real pairs from the shop, cut out of their photos */
const PAIRS = [
  { id: "rust", name: "Rust", hex: "#b23a22" },
  { id: "pink", name: "Pink", hex: "#d79a95" },
  { id: "grey", name: "Blue grey", hex: "#9aa0ab" },
] as const;
type Pair = (typeof PAIRS)[number]["id"];

/** Each sign-in page has its own words, and its own pair to stand on them. The first "ı" has no dot: the sock stands there. */
const SCENES: Record<string, { words: string; pair: Pair }> = {
  "/login": { words: "Step ın", pair: "rust" },
  "/login/forgot": { words: "Step back", pair: "grey" },
  "/login/new-password": { words: "Fresh pair", pair: "pink" },
};

/** The sign-in scene. It stays up while the pages inside it change, so one pair can walk out as the next walks in. */
export function Stage({ children }: { children: ReactNode }) {
  const path = usePathname(), scene = SCENES[path] ?? SCENES["/login"];
  const root = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<{ path: string; pair: Pair }>();
  const pair = picked?.path === path ? picked.pair : scene.pair;

  // The light, the feet and the button lean toward the pointer. Mouse only, and never with reduced motion.
  useEffect(() => {
    const el = root.current!;
    if (!matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty("--x", (e.clientX / innerWidth - 0.5).toFixed(3));
        el.style.setProperty("--y", (e.clientY / innerHeight - 0.5).toFixed(3));
        const button = el.querySelector<HTMLElement>(".tag-button");
        if (!button) return;
        const r = button.getBoundingClientRect(), near = e.clientX > r.left - 40 && e.clientX < r.right + 40 && e.clientY > r.top - 40 && e.clientY < r.bottom + 40;
        button.style.setProperty("--bx", near ? `${((e.clientX - r.left) / r.width - 0.5) * 10}px` : "0px");
        button.style.setProperty("--by", near ? `${((e.clientY - r.top) / r.height - 0.5) * 6}px` : "0px");
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(frame); };
  }, []);

  return (
    <div ref={root} className="step">
      <div className="step-knit" aria-hidden="true" /><div className="step-knit step-lit" aria-hidden="true" />
      <img src="/brand/logo-white.png" width={640} height={406} alt="Mythic Essentials" className="step-logo" />

      <div className="step-scene" aria-hidden="true">
        <p key={scene.words} className="step-words" style={{ "--n": scene.words.length } as React.CSSProperties}>
          {scene.words.split("").map((c, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{c === " " ? "\u00a0" : c}</span>)}
        </p>
        {PAIRS.map((p) => <div key={p.id} className="step-feet" data-on={p.id === pair}><img src={`/brand/step-${p.id}.webp`} alt="" fetchPriority={p.id === scene.pair ? "high" : "low"} /></div>)}
      </div>

      <main className="tag-hang">
        <div className="tag" data-theme="light" data-shop="">
          <span className="tag-hole" aria-hidden="true" />
          <div key={path} className="tag-body">{children}</div>
        </div>
      </main>

      <div className="step-foot">
        <p>Every order, every rupee, in one place</p>
        <div className="step-pick" role="group" aria-label="Sock colour in the picture">
          <span>Women&rsquo;s fuzzy low-cut</span>
          {PAIRS.map((p) => <button key={p.id} type="button" aria-label={p.name} title={p.name} aria-pressed={p.id === pair} onClick={() => setPicked({ path, pair: p.id })}><i style={{ background: p.hex }} /></button>)}
        </div>
      </div>
    </div>
  );
}
