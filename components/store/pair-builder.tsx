"use client";

import { Plus, Shuffle, X } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { photoUrl } from "@/lib/shop";
import type { StoreColour, StoreProduct } from "@/lib/store";
import { FreeBar, useCart } from "./cart";
import { useT } from "./lang";
import { Swatches } from "./product";

type Pair = { p: StoreProduct; c: StoreColour };
type Pick = Pair & { id: number };
const photoOf = ({ p, c }: Pair) => c.photo ?? p.photos[0] ?? null;
const ROPE = 7;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function Photo({ of }: { of: Pair }) {
  const photo = photoOf(of);
  return photo
    ? <img src={photoUrl(photo)} alt="" draggable={false} className="size-full object-cover" style={{ background: of.c.hex }} />
    : <span className="block size-full" style={{ background: of.c.hex }} />;
}

/** A pair pegged on the line. It flies in from the big photo (`from`) and drops off when it is taken out. */
function Pegged({ pick, from, wait, onOut }: { pick: Pick; from: DOMRect | null; wait: number; onOut: () => void }) {
  const { t } = useT();
  const card = useRef<HTMLButtonElement>(null);
  const start = useRef({ from, wait });
  useLayoutEffect(() => {
    const el = card.current, { from, wait } = start.current;
    if (!el || !from || still()) return;
    const to = el.getBoundingClientRect();
    const x = from.left + from.width / 2 - to.left - to.width / 2, y = from.top + from.height / 2 - to.top - to.height / 2, s = from.width / to.width;
    const flight = el.animate([
      { transform: `translate(${x}px, ${y}px) scale(${s})`, opacity: wait ? 0 : 1 },
      { transform: `translate(${x * 0.45}px, ${y * 0.3 - 40}px) scale(${1 + (s - 1) * 0.35}) rotate(${x > 0 ? 9 : -9}deg)`, opacity: 1, offset: 0.55 },
      { transform: "none", opacity: 1 },
    ], { duration: 720, delay: wait, easing: "cubic-bezier(0.3, 0, 0.2, 1)", fill: "backwards" });
    return () => flight.cancel();
  }, []);
  // The pair leaves the set at once, so it can never be bought by a quick tap; only a copy of its card falls
  const out = () => {
    const el = card.current;
    if (el && !still()) {
      const r = el.getBoundingClientRect(), ghost = el.cloneNode(true) as HTMLElement;
      ghost.inert = true;
      ghost.setAttribute("aria-hidden", "true");
      Object.assign(ghost.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: "20", pointerEvents: "none" });
      el.closest("section")!.append(ghost);
      const gone = () => ghost.remove();
      const fall = ghost.animate([{ transform: "none" }, { transform: "translateY(9rem) rotate(16deg)", opacity: 0 }], { duration: 380, easing: "ease-in", fill: "forwards" });
      fall.onfinish = gone; fall.oncancel = gone;
    }
    onOut();
  };
  return (
    <span className="pegged" style={{ animationDelay: `${from ? 640 + wait : 0}ms` }}>
      <button ref={card} type="button" onClick={out} aria-label={t("buildTakeOut", { colour: pick.c.name, name: pick.p.name })} className="peg-card group">
        <Photo of={pick} />
        <span className="absolute right-1 top-1 hidden size-6 place-items-center rounded-full bg-card text-ink group-hover:grid group-focus-visible:grid"><X className="size-3.5" aria-hidden="true" /></span>
      </button>
    </span>
  );
}

/**
 * Fill a washing line with pairs in any mix of colours, watch free delivery get closer, then put the whole set in the
 * cart. Pick a colour and add it, drag its photo up to the line, or let the shop mix the rest.
 */
export function PairBuilder({ products, size }: { products: StoreProduct[]; size: number }) {
  const { t, money, num } = useT();
  const { lines, subtotal, freeMin, add, openCart } = useCart();
  const inStock = (p: StoreProduct) => p.colours.filter((c) => c.stock > 0);
  const [now, setNow] = useState<Pair>(() => ({ p: products[0], c: inStock(products[0])[0] }));
  const [set, setSet] = useState<Pick[]>([]);
  const nextId = useRef(0), photo = useRef<HTMLDivElement>(null), rope = useRef<HTMLDivElement>(null);
  // Where the newest pairs fly in from, and the first of them (a mix sends several, one after the other)
  const [flight, setFlight] = useState<{ from: DOMRect | null; first: number }>({ from: null, first: 0 });
  const total = set.reduce((n, x) => n + x.p.price, 0), full = set.length >= size;

  // Never offers more than the shop has, counting what is already in the set and in the cart
  const left = ({ p, c }: Pair, chosen: Pair[] = set) =>
    c.stock - chosen.filter((x) => x.c.id === c.id).length - (lines.find((l) => l.product.id === p.id && l.colour.id === c.id)?.qty ?? 0);
  const canHang = !full && left(now) > 0;
  const everything = products.flatMap((p) => inStock(p).map((c) => ({ p, c })));
  const canMix = !full && everything.some((x) => left(x) > 0);

  function hang(pairs: Pair[]) {
    const from = photo.current?.getBoundingClientRect() ?? null, first = nextId.current;
    const picks = pairs.map((x) => ({ ...x, id: nextId.current++ }));
    setFlight({ from, first });
    setSet((s) => [...s, ...picks]);
    // On a phone the line can be above the screen by now
    if (rope.current && rope.current.getBoundingClientRect().top < 80) rope.current.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" });
  }

  /** Fills what is left with a random mix, spreading over the colours before repeating one */
  function mix() {
    const chosen: Pair[] = [...set], added: Pair[] = [];
    while (chosen.length < size) {
      const open = everything.filter((x) => left(x, chosen) > 0);
      if (!open.length) break;
      const times = (x: Pair) => chosen.filter((y) => y.c.id === x.c.id).length, least = Math.min(...open.map(times));
      const pool = open.filter((x) => times(x) === least), pick = pool[Math.floor(Math.random() * pool.length)];
      chosen.push(pick); added.push(pick);
    }
    hang(added);
  }

  function addAll() {
    const count = new Map<string, Pair & { n: number }>();
    for (const x of set) count.set(x.c.id, { p: x.p, c: x.c, n: (count.get(x.c.id)?.n ?? 0) + 1 });
    count.forEach(({ p, c, n }) => add(p, c, n));
    setSet([]);
    openCart();
  }

  // With a mouse the photo can be carried up to the line; touch keeps scrolling the page
  function carry(e: React.PointerEvent) {
    const el = photo.current;
    if (!el || e.pointerType !== "mouse" || e.button !== 0 || !canHang) return;
    e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY;
    const move = (m: PointerEvent) => { el.dataset.carried = ""; el.style.transform = `translate(${m.clientX - x0}px, ${m.clientY - y0}px) scale(0.55) rotate(${Math.max(-12, Math.min(12, (m.clientX - x0) / 20))}deg)`; };
    const drop = (u: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", drop); window.removeEventListener("pointercancel", drop);
      const r = rope.current?.getBoundingClientRect();
      if (u.type === "pointerup" && r && u.clientY < r.bottom + 40 && u.clientY > r.top - 80) hang([now]);
      delete el.dataset.carried; el.style.transform = "";
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", drop); window.addEventListener("pointercancel", drop);
  }

  const ropes = Array.from({ length: Math.ceil(size / ROPE) }, (_, r) => Array.from({ length: Math.min(ROPE, size - r * ROPE) }, (_, i) => r * ROPE + i));
  return (
    <section data-snow aria-labelledby="build" className="mt-20 overflow-hidden bg-hero py-16 text-on-hero md:mt-32 md:py-24">
      <div className="shop-wrap flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <h2 id="build" className="shop-h2">{t("bannerTitle", { n: size })}</h2>
          <p className="mt-3 max-w-lg text-pretty text-hero-soft">{t("buildText")}</p>
        </div>
        <button type="button" disabled={!canMix} onClick={mix} className="build-mix press"><Shuffle className="size-4" aria-hidden="true" />{t(set.length ? "buildMixRest" : "buildMix")}</button>
      </div>

      <div ref={rope} className="ropes" data-full={full}>
        {ropes.map((slots, r) => (
          <div key={r} className="rope">
            <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0 Q50 200 100 0" vectorEffect="non-scaling-stroke" /></svg>
            <ol style={{ gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))` }}>
              {slots.map((i, k) => {
                // The rope hangs lowest in the middle, and so do its pegs
                const x = 0.04 + (0.92 * (k + 0.5)) / slots.length, pick = set[i];
                return (
                  <li key={pick ? `p${pick.id}` : `e${i}`} style={{ "--sag": 4 * x * (1 - x), "--i": i } as React.CSSProperties}>
                    <span className="peg" aria-hidden="true" />
                    {pick
                      ? <Pegged pick={pick} from={pick.id >= flight.first ? flight.from : null} wait={Math.max(0, pick.id - flight.first) * 110} onOut={() => setSet((s) => s.filter((y) => y.id !== pick.id))} />
                      : <span className="peg-empty" data-next={i === set.length} aria-hidden="true">{num(i + 1)}</span>}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>

      <div className="shop-wrap grid gap-8 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] md:gap-12 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)_21rem] xl:items-center">
        <div className="aspect-[5/4] md:aspect-square">
          <div ref={photo} onPointerDown={carry} onDragStart={(e) => e.preventDefault()} className="build-photo" data-can={canHang}>
            <span key={now.c.id} className="block size-full" style={{ animation: "fade 250ms ease-out" }}><Photo of={now} /></span>
          </div>
        </div>
        <div className="min-w-0">
          <div role="group" aria-label={t("buildSock")} className="flex flex-wrap gap-x-6 gap-y-1">
            {products.map((p) => <button key={p.id} type="button" aria-pressed={p.id === now.p.id} onClick={() => p.id !== now.p.id && setNow({ p, c: inStock(p)[0] })} className="build-type">{p.name}</button>)}
          </div>
          <div className="mt-5 text-ink"><Swatches p={{ ...now.p, colours: inStock(now.p) }} picked={now.c} onPick={(c) => setNow({ p: now.p, c })} big /></div>
          <button type="button" disabled={!canHang} onClick={() => hang([now])} className="btn-sun mt-7 min-h-14 w-full px-9 text-lg sm:w-auto"><Plus className="size-5" aria-hidden="true" />{t("buildAddOne", { colour: now.c.name })}</button>
          <p className="for-mouse mt-3 text-sm text-hero-soft">{t("buildDrag")}</p>
        </div>
        <div className="rounded-sm bg-card p-6 text-ink md:col-span-2 xl:col-span-1">
          <h3 className="text-xl">{t("buildSet")}</h3>
          <p aria-live="polite" className="mb-6 mt-1 text-soft">{full ? t("buildFull") : set.length ? t("buildCount", { n: set.length, size }) : t("buildStart")}</p>
          <FreeBar subtotal={subtotal + total} freeMin={freeMin} />
          <button type="button" disabled={!set.length} onClick={addAll} className="btn-main mt-6 min-h-13 w-full">{set.length ? t("buildAdd", { price: money(total) }) : t("addToCart")}</button>
        </div>
      </div>
    </section>
  );
}
