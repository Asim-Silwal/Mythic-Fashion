"use client";

import { Pause, Play } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { photoUrl } from "@/lib/shop";
import { useT } from "./lang";

type Props = { cutouts: string[]; photo: string | null; headline: string; line: string; from: number | null; freeMin: number; categories: { ladies: boolean; men: boolean } };

// The shop's own grounds, one per sock in turn; the giant word and the text take the colour that reads on each
const TONES = 4;

/**
 * The opening stage: the owner's cut-out socks, one at a time, as a carousel you can drag, swipe or leave playing, under the word
 * MOJA (Nepali for socks, the shop's signature). The layers move at different depths with the mouse.
 */
export function Hero({ cutouts, photo, headline, line, from, freeMin, categories }: Props) {
  const { t, money } = useT();
  const deck = useRef<HTMLDivElement>(null);
  const [{ now, was }, setSlide] = useState({ now: 0, was: 0 });
  const [playing, setPlaying] = useState(true);
  const n = cutouts.length;
  const go = (i: number) => setSlide((s) => ({ now: (i + n) % n, was: s.now }));
  // A visitor who picks a sock keeps it until they press play
  const choose = (i: number) => { setPlaying(false); go(i); };

  function onPointerMove(e: React.PointerEvent) {
    if (e.pointerType !== "mouse" || !deck.current) return;
    const r = deck.current.getBoundingClientRect();
    deck.current.style.setProperty("--px", String(((e.clientX - r.left) / r.width) * 2 - 1));
    deck.current.style.setProperty("--py", String(((e.clientY - r.top) / r.height) * 2 - 1));
  }

  function onPointerDown(e: React.PointerEvent) {
    const el = deck.current;
    if (!el || n < 2 || e.button !== 0) return;
    const x0 = e.clientX, id = e.pointerId;
    let dx = 0;
    const move = (m: PointerEvent) => { if (m.pointerId !== id) return; dx = m.clientX - x0; el.dataset.drag = ""; el.style.setProperty("--drag", `${dx}px`); };
    const stop = (u: PointerEvent) => {
      if (u.pointerId !== id) return;
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", stop); window.removeEventListener("pointercancel", stop);
      delete el.dataset.drag; el.style.setProperty("--drag", "0px");
      if (u.type === "pointercancel") return;
      if (Math.abs(dx) > 50) choose(now - Math.sign(dx));
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", stop); window.addEventListener("pointercancel", stop);
  }

  const link = "inline-block py-2 font-semibold underline decoration-1 underline-offset-4 hover:decoration-2";
  return (
    <section aria-labelledby="hero-title" data-snow data-tone={now % TONES} className="stage">
      <div aria-hidden="true" data-tone={was % TONES} className="stage-ground" />
      <div aria-hidden="true" key={now} data-tone={now % TONES} className="stage-ground stage-ground-in" />

      <div ref={deck} className="deck" onPointerMove={onPointerMove} onPointerDown={onPointerDown} onDragStart={(e) => e.preventDefault()}>
        {n ? cutouts.map((c, i) => {
          // How many places from the middle, going the short way round
          const o = ((i - now + n + Math.floor(n / 2)) % n) - Math.floor(n / 2);
          return <img key={c} src={photoUrl(c)} alt="" draggable={false} fetchPriority={i === 0 ? "high" : "low"} data-on={o === 0} data-far={Math.abs(o) > 1}
            className="hero-feet cutout" style={{ "--o": o, "--d": Math.abs(o) } as React.CSSProperties} />;
        }) : photo && <img src={photoUrl(photo)} alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover opacity-60" />}
        <p aria-hidden="true" className="hero-moja font-chunk">{[..."MOJA"].map((l, i) => <span key={l} style={{ animationDelay: `${120 + i * 90}ms` }}>{l}</span>)}</p>
      </div>

      <div className="stage-copy shop-wrap">
        <h1 id="hero-title" className="stage-title">{headline || t("introTitle")}</h1>
        {n > 1 && (
          <div className="stage-controls">
            <button type="button" onClick={() => setPlaying((v) => !v)} aria-label={t(playing ? "heroPause" : "heroPlay")} className="hero-play press grid size-11 place-items-center rounded-full">
              {playing ? <Pause className="size-4 fill-current" aria-hidden="true" /> : <Play className="size-4 fill-current" aria-hidden="true" />}</button>
            <div role="group" aria-label={t("heroPick")} className="flex">
              {cutouts.map((c, i) => (
                <button key={c} type="button" aria-pressed={i === now} aria-label={t("photoN", { n: i + 1 })} onClick={() => choose(i)} className="hero-dot">
                  {/* The bar fills while a sock is on; full means it is the next one's turn. No motion wanted, no turn. */}
                  <span>{i === now && playing && <i onAnimationEnd={() => go(now + 1)} />}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="stage-side">
          <p className="text-pretty">{line || t("introLine")} {from !== null && `${t("fromPair", { price: money(from) })} · `}{t("freeFrom", { min: money(freeMin) })}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1">
            <Link href="/shop" className="btn-sun min-h-14 px-8 text-lg">{t("shopAllSocks")}</Link>
            {(categories.ladies || categories.men) && (
              <p>
                {t("heroOrShop")}{" "}
                {categories.ladies && <Link href="/shop/ladies" className={link}>{t("heroLadies")}</Link>}
                {categories.ladies && categories.men && ` ${t("heroOr")} `}
                {categories.men && <Link href="/shop/men" className={link}>{t("heroMen")}</Link>}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
