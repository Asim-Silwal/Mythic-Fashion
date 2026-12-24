"use client";

import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { photoUrl } from "@/lib/shop";
import { useSheetDrag } from "@/lib/sheet-drag";
import type { StoreColour, StoreProduct } from "@/lib/store";
import { useT } from "./lang";

type Saved = { p: string; c: string; q: number };
export type Line = { product: StoreProduct; colour: StoreColour; qty: number; key: string };

type Cart = {
  lines: Line[];
  pairs: number;
  subtotal: number;
  freeMin: number;
  add: (product: StoreProduct, colour: StoreColour, qty: number) => void;
  setQty: (key: string, qty: number) => void;
  openCart: () => void;
  clear: () => void;
  /** False until the saved cart has been read from this browser */
  ready: boolean;
};

const KEY = "mythic-cart-v1";
const CartContext = createContext<Cart | null>(null);

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
}

/** "Rs 412 away from free delivery" or null once the order is free to deliver */
export function freeGap(subtotal: number, freeMin: number) {
  return subtotal >= freeMin ? null : freeMin - subtotal;
}

export function CartProvider({ products, freeMin, children }: { products: StoreProduct[]; freeMin: number; children: ReactNode }) {
  const { t, money } = useT();
  const [saved, setSaved] = useState<Saved[]>([]);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<{ text: string; at: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useSheetDrag(dialog);

  // The cart lives in this browser, so it survives a refresh or coming back tomorrow
  useEffect(() => {
    try { setSaved(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(KEY, JSON.stringify(saved)); }, [saved, ready]);

  // Prices and stock always come from the shop as it is now, never from what was saved
  const lines = useMemo(() => saved.flatMap((s): Line[] => {
    const product = products.find((p) => p.id === s.p), colour = product?.colours.find((c) => c.id === s.c);
    if (!product || !colour || colour.stock < 1) return [];
    return [{ product, colour, qty: Math.min(s.q, colour.stock), key: `${s.p}:${s.c}` }];
  }), [saved, products]);
  const pairs = lines.reduce((n, l) => n + l.qty, 0);
  const subtotal = lines.reduce((n, l) => n + l.qty * l.product.price, 0);

  const add = useCallback((product: StoreProduct, colour: StoreColour, qty: number) => {
    setSaved((list) => {
      const i = list.findIndex((s) => s.p === product.id && s.c === colour.id);
      const q = Math.min(colour.stock, (i >= 0 ? list[i].q : 0) + qty);
      const next = i >= 0 ? list.map((s, j) => (j === i ? { ...s, q } : s)) : [...list, { p: product.id, c: colour.id, q }];
      const total = next.reduce((n, s) => {
        const p = products.find((x) => x.id === s.p);
        return n + (p ? p.price * s.q : 0);
      }, 0);
      const gap = freeGap(total, freeMin);
      setToast({ text: `${t("toastAdded", { colour: colour.name, name: product.name })} ${gap ? t("toastGap", { gap: money(gap) }) : t("toastFree")}`, at: Date.now() });
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, freeMin, t]);

  const setQty = useCallback((key: string, qty: number) => {
    setSaved((list) => list.flatMap((s) => (`${s.p}:${s.c}` === key ? (qty > 0 ? [{ ...s, q: qty }] : []) : [s])));
  }, []);

  const openCart = useCallback(() => { setToast(null); dialog.current?.showModal(); }, []);
  const clear = useCallback(() => setSaved([]), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const value = { lines, pairs, subtotal, freeMin, add, setQty, openCart, clear, ready };
  return (
    <CartContext.Provider value={value}>
      {children}
      <dialog ref={dialog} aria-labelledby="cart-title" className="bg-paper p-0 text-ink md:my-0 md:ml-auto md:mr-0 md:h-dvh md:max-h-dvh md:w-[26rem] md:rounded-l-3xl">
        <CartBody close={() => dialog.current?.close()} {...value} />
      </dialog>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {toast && (
          <div key={toast.at} className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl bg-brand p-3 pl-4 text-on-brand shadow-[var(--lg-shadow)]" style={{ animation: "rise 300ms var(--ease-out)" }}>
            <p className="flex-1 text-sm font-medium">{toast.text}</p>
            <button type="button" onClick={openCart} className="btn shrink-0 bg-sun px-4 text-on-sun">{t("viewCart")}</button>
          </div>
        )}
      </div>
    </CartContext.Provider>
  );
}

/** The free-delivery progress bar, used in the cart and on product pages */
export function FreeBar({ subtotal, freeMin }: { subtotal: number; freeMin: number }) {
  const { t, money } = useT();
  const gap = freeGap(subtotal, freeMin);
  const pct = Math.min(100, Math.round((subtotal / Math.max(1, freeMin)) * 100));
  return (
    <div>
      <p className="font-semibold">
        {gap === null ? <span className="text-good">{t("gotFree")}</span> : t("away", { gap: money(gap) })}
      </p>
      <div role="progressbar" aria-label={t("progress")} aria-valuemin={0} aria-valuemax={freeMin} aria-valuenow={Math.min(subtotal, freeMin)}
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-sunken">
        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: gap === null ? "var(--viz-profit)" : "var(--viz-ads)" }} />
      </div>
      <p className="mt-1.5 text-xs text-soft">{t("freeNote", { min: money(freeMin) })}</p>
    </div>
  );
}

function CartBody({ close, lines, pairs, subtotal, freeMin, setQty, add }: Cart & { close: () => void }) {
  const { t, money, num } = useT();
  const pairsWord = (n: number) => (n === 1 ? t("pair") : t("pairs"));
  // Suggest another colour of something already in the cart, while delivery isn't free yet
  const tip = useMemo(() => {
    if (freeGap(subtotal, freeMin) === null) return null;
    for (const l of lines) {
      const other = l.product.colours.find((c) => c.stock > 0 && !lines.some((x) => x.product.id === l.product.id && x.colour.id === c.id));
      if (other) return { product: l.product, colour: other };
    }
    return null;
  }, [lines, subtotal, freeMin]);
  const gap = freeGap(subtotal, freeMin);

  return (
    <div className="flex h-full max-h-[inherit] flex-col">
      <div className="flex items-center justify-between px-4 pb-3 pt-1 md:pt-5">
        <h2 id="cart-title" className="text-2xl">{t("yourCart")}{pairs > 0 && <span className="text-soft"> · {num(pairs)} {pairsWord(pairs)}</span>}</h2>
        <button type="button" onClick={close} aria-label={t("closeCart")} className="press grid size-11 place-items-center rounded-full bg-card"><X className="size-5" aria-hidden="true" /></button>
      </div>
      {lines.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center text-soft">
          <span className="grid size-14 place-items-center rounded-full bg-brand-soft text-brand-ink"><ShoppingBag className="size-7" aria-hidden="true" /></span>
          <p>{t("cartEmpty")}</p>
          <button type="button" onClick={close} className="btn-main mt-2">{t("keepShopping")}</button>
        </div>
      ) : (
        <>
          <div className="mx-4 rounded-2xl bg-card p-4"><FreeBar subtotal={subtotal} freeMin={freeMin} /></div>
          <ul className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
            {lines.map((l) => {
              const photo = l.colour.photo ?? l.product.photos[0];
              return (
                <li key={l.key} className="flex gap-3 rounded-2xl bg-card p-2.5">
                  {photo && <img src={photoUrl(photo)} alt="" className="size-20 shrink-0 rounded-xl object-cover" />}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">{l.product.name}</p>
                    <p className="flex items-center gap-1.5 text-sm text-soft"><span className="size-3 rounded-full border border-line" style={{ background: l.colour.hex }} aria-hidden="true" />{l.colour.name} · {t("aPairPrice", { price: money(l.product.price) })}</p>
                    <div className="mt-1 flex items-center justify-between">
                      <div className="flex items-center rounded-xl border border-line">
                        <button type="button" onClick={() => setQty(l.key, l.qty - 1)} aria-label={l.qty === 1 ? t("removeLine", { colour: l.colour.name, name: l.product.name }) : t("oneLessColour", { colour: l.colour.name })} className="press grid size-11 place-items-center rounded-l-xl">
                          {l.qty === 1 ? <Trash2 className="size-4 text-bad" aria-hidden="true" /> : <Minus className="size-4" aria-hidden="true" />}</button>
                        <span className="w-7 text-center font-bold tabular-nums" aria-label={t("nPairs", { n: l.qty })}>{num(l.qty)}</span>
                        <button type="button" onClick={() => setQty(l.key, l.qty + 1)} disabled={l.qty >= l.colour.stock} aria-label={t("oneMoreColour", { colour: l.colour.name })} className="press grid size-11 place-items-center rounded-r-xl disabled:opacity-35"><Plus className="size-4" aria-hidden="true" /></button>
                      </div>
                      <span className="figure text-lg">{money(l.qty * l.product.price)}</span>
                    </div>
                  </div>
                </li>
              );
            })}
            {tip && gap !== null && (
              <li className="flex items-center gap-3 rounded-2xl border border-dashed border-hero-soft p-3">
                <span className="size-10 shrink-0 rounded-xl border border-line" style={{ background: tip.colour.hex }} aria-hidden="true" />
                <div className="min-w-0 flex-1 text-sm"><p className="font-semibold text-brand-ink">{t("addToo", { colour: tip.colour.name })}</p><p className="text-soft">{tip.product.name} · {money(tip.product.price)}</p></div>
                <button type="button" onClick={() => add(tip.product, tip.colour, 1)} className="btn-plain min-h-11 shrink-0 px-4">{t("add")}</button>
              </li>
            )}
          </ul>
          <div className="border-t border-line bg-card px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
            <div className="flex items-end justify-between">
              <div className="text-sm text-soft"><p>{num(pairs)} {pairsWord(pairs)} · {gap === null ? <><span>{t("delivery")} </span><span className="font-semibold text-good">{t("deliveryFreeValley")}</span></> : t("deliveryAtCheckout")}</p><p>{t("payCash")}</p></div>
              <p className="figure text-3xl">{money(subtotal)}</p>
            </div>
            <Link href="/checkout" onClick={close} className="btn-sun mt-3 w-full text-lg">{t("checkoutCod")}</Link>
          </div>
        </>
      )}
    </div>
  );
}

/** The cart button in the header, with how many pairs are in it */
export function CartButton() {
  const { pairs, openCart } = useCart();
  const { t, num } = useT();
  return (
    <button type="button" onClick={openCart} aria-label={t("cartAria", { n: pairs, pairs: pairs === 1 ? t("pair") : t("pairs") })} className="press relative grid size-12 place-items-center rounded-xl border border-line bg-card">
      <ShoppingBag className="size-5" aria-hidden="true" />
      {pairs > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-sun px-1 text-xs font-bold text-on-sun">{num(pairs)}</span>}
    </button>
  );
}
