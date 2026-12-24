"use client";

import { Banknote, Minus, Plus, RefreshCw, Share2, Truck, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { photoUrl } from "@/lib/shop";
import { useSheetDrag } from "@/lib/sheet-drag";
import type { StoreColour, StoreProduct } from "@/lib/store";
import { freeGap, useCart } from "./cart";
import { useT } from "./lang";

const firstInStock = (p: StoreProduct) => p.colours.find((c) => c.stock > 0) ?? p.colours[0];

/** The photos to show for a colour: its own photo first, then the product's photos */
function photosFor(p: StoreProduct, c?: StoreColour) {
  const list = c?.photo ? [c.photo, ...p.photos] : p.photos;
  return [...new Set(list)];
}

function Swatches({ p, picked, onPick, big, onMore, limit = 99 }: { p: StoreProduct; picked?: StoreColour; onPick: (c: StoreColour) => void; big?: boolean; onMore?: () => void; limit?: number }) {
  // A card shows a few dots (at most `limit` items, "+N" included) so every card lines up; the pop-up shows them all
  let shown = big || p.colours.length <= limit ? p.colours : p.colours.slice(0, limit - 1);
  // The chosen colour always shows, even when it is further down the list
  if (picked && !shown.some((c) => c.id === picked.id)) shown = [...shown.slice(0, -1), picked];
  const extra = p.colours.length - shown.length;
  const { t, num } = useT();
  return (
    <div role="radiogroup" aria-label={t("colourOf", { name: p.name })} className={big ? "flex flex-wrap gap-2" : "-mx-2 flex"}>
      {shown.map((c) => {
        const on = c.id === picked?.id, out = c.stock < 1;
        return big ? (
          <button key={c.id} type="button" role="radio" aria-checked={on} onClick={() => onPick(c)}
            className={`press inline-flex min-h-11 items-center gap-2 rounded-full border py-1 pl-1.5 pr-3.5 text-sm font-semibold ${on ? "border-brand-ink bg-brand-soft text-brand-ink" : "border-line bg-card"} ${out ? "text-soft" : ""}`}>
            <span className={`size-7 rounded-full border border-ink/15 ${out ? "opacity-40" : ""}`} style={{ background: c.hex }} aria-hidden="true" />
            {c.name}{out && <span className="font-normal"> · {t("soldOutLower")}</span>}
          </button>
        ) : (
          <button key={c.id} type="button" role="radio" aria-checked={on} aria-label={`${c.name}${out ? `, ${t("soldOutLower")}` : ""}`} onClick={() => onPick(c)}
            className="press grid size-11 place-items-center rounded-full">
            <span className={`relative size-7 rounded-full border border-ink/15 ${out ? "opacity-35" : ""}`}
              style={{ background: c.hex, boxShadow: on ? "0 0 0 2px var(--card), 0 0 0 4px var(--brand)" : undefined }}>
              {out && <span className="absolute left-1/2 top-1/2 h-px w-8 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-ink/60" aria-hidden="true" />}
            </span>
          </button>
        );
      })}
      {extra > 0 && <button type="button" onClick={onMore} aria-label={t("seeAllColours", { n: p.colours.length })} className="press grid h-11 min-w-11 place-items-center rounded-full px-1 text-sm font-semibold text-soft">+{num(extra)}</button>}
    </div>
  );
}

/** One product card in a list: tap the photo for details, pick a colour, add to cart */
export function ProductCard({ p, onOpen, priority }: { p: StoreProduct; onOpen: (p: StoreProduct, c?: StoreColour) => void; priority?: boolean }) {
  const { add } = useCart();
  const { t, money } = useT();
  const [picked, setPicked] = useState<StoreColour | undefined>(firstInStock(p));
  // The card photo the owner chose shows first; a colour’s own photo shows once the customer taps that colour
  const [tapped, setTapped] = useState(false);
  const photo = (tapped ? photosFor(p, picked)[0] : p.photos[0]) ?? photosFor(p, picked)[0];
  const pick = (c: StoreColour) => { setPicked(c); setTapped(true); };
  const soldOut = !p.colours.some((c) => c.stock > 0);
  const canAdd = !!picked && picked.stock > 0;
  return (
    <article data-snow className="@container flex flex-col overflow-hidden rounded-[1.25rem] bg-card shadow-[var(--shadow)]">
      <button type="button" onClick={() => onOpen(p, picked)} className="group relative block aspect-square overflow-hidden bg-sunken" aria-label={t("seeDetails", { name: p.name })}>
        {photo && <img key={photo} src={photoUrl(photo)} alt="" loading={priority ? "eager" : "lazy"} className="size-full object-cover" style={{ animation: "fade 250ms ease-out" }} />}
        {p.tag && <span className="absolute left-3 top-3 rounded-full bg-card px-2.5 py-1 text-xs font-bold text-brand-ink">{t(`tag_${p.tag}`)}</span>}
        {!p.on_website && <span className="absolute right-3 top-3 rounded-full bg-ink px-2.5 py-1 text-xs font-bold text-paper">{t("notLive")}</span>}
      </button>
      <div className="flex flex-1 flex-col gap-1 p-4 pt-3">
        <h3 className="text-[1.0625rem] font-semibold leading-snug"><button type="button" onClick={() => onOpen(p, picked)} className="text-left hover:underline">{p.name}</button></h3>
        {p.colours.length > 0 && <>
          <p className="text-sm text-soft">{t("colour")}: <span className="font-semibold text-ink">{picked?.name}</span>{picked && picked.stock > 0 && picked.stock <= 5 && <span className="text-sun-ink"> · {t("onlyLeft", { n: picked.stock })}</span>}</p>
          {/* Narrow cards (phones) fit 3 tap-sized items in a row, wider cards 5 */}
          <div className="@[15rem]:hidden"><Swatches p={p} picked={picked} onPick={pick} onMore={() => onOpen(p, picked)} limit={3} /></div>
          <div className="hidden @[15rem]:block"><Swatches p={p} picked={picked} onPick={pick} onMore={() => onOpen(p, picked)} limit={5} /></div>
        </>}
        <div className="mt-auto flex flex-col gap-2.5 border-t border-sunken pt-3 @[15rem]:flex-row @[15rem]:items-center @[15rem]:justify-between">
          <div className="leading-none"><span className="figure block text-[1.875rem] text-brand">{money(p.price)}</span><span className="text-xs text-soft">{t("perPairCod")}</span></div>
          <button type="button" disabled={!canAdd} onClick={() => picked && add(p, picked, 1)} className="btn-main w-full shrink-0 px-4 @[15rem]:w-auto">
            {soldOut || !canAdd ? t("soldOut") : t("addToCart")}
          </button>
        </div>
      </div>
    </article>
  );
}

/** Everything about one product: photos, colours, how many, add to cart. Used in the pop-up and on the product page. */
export function ProductDetail({ p, start, inDialog, close }: { p: StoreProduct; start?: StoreColour; inDialog?: boolean; close?: () => void }) {
  const { add, subtotal, freeMin, lines } = useCart();
  const { t, money, num } = useT();
  const [picked, setPicked] = useState<StoreColour | undefined>(start ?? firstInStock(p));
  const [qty, setQty] = useState(1);
  const photos = photosFor(p, picked);
  const [shown, setShown] = useState(0);
  useEffect(() => setShown(0), [picked?.id]);
  // What is left to add: the stock minus what this cart already holds
  const inCart = lines.find((l) => l.product.id === p.id && l.colour.id === picked?.id)?.qty ?? 0;
  const max = Math.max(0, (picked?.stock ?? 0) - inCart);
  useEffect(() => setQty((q) => Math.max(1, Math.min(q, max || 1))), [max]);
  const after = subtotal + qty * p.price, gap = freeGap(after, freeMin);
  const more = gap === null ? 0 : Math.ceil(gap / Math.max(1, p.price));

  async function share() {
    const url = `${location.origin}/p/${p.slug}`;
    try { await navigator.share?.({ title: p.name, url }); } catch {}
  }

  return (
    <div className={`grid gap-6 ${inDialog ? "md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : "md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-10"}`}>
      <div className="space-y-2.5">
        <div className="relative aspect-square overflow-hidden rounded-3xl bg-sunken">
          {photos[shown] && <img key={photos[shown]} src={photoUrl(photos[shown])} alt={`${p.name}${picked ? `, ${picked.name}` : ""}`} className="size-full object-cover" style={{ animation: "fade 250ms ease-out" }} />}
        </div>
        {photos.length > 1 && (
          <div className="grid grid-cols-5 gap-2">
            {photos.slice(0, 5).map((ph, i) => (
              <button key={ph} type="button" onClick={() => setShown(i)} aria-label={t("photoN", { n: i + 1 })} aria-current={i === shown}
                className={`press aspect-square overflow-hidden rounded-xl border-2 ${i === shown ? "border-brand" : "border-transparent"}`}>
                <img src={photoUrl(ph)} alt="" loading="lazy" className="size-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4">
        {p.tag && <span className="self-start rounded-full bg-sun-soft px-2.5 py-1 text-xs font-bold text-sun-ink">{t(`tag_${p.tag}`)}</span>}
        {inDialog
          ? <h2 id="qv-title" className="pr-12 text-[1.875rem] font-bold leading-[1.1] tracking-[-0.022em]">{p.name}</h2>
          : <h1>{p.name}</h1>}
        <p className="flex items-baseline gap-2"><span className="figure text-[2.75rem] text-brand">{money(p.price)}</span><span className="text-soft">{t("perPair")}</span></p>

        {p.colours.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-semibold">{t("colour")}: {picked?.name}
              {picked && <span className="font-normal text-soft"> · {picked.stock < 1 ? t("soldOutLower") : picked.stock <= 5 ? <span className="text-sun-ink">{t("onlyLeft", { n: picked.stock })}</span> : t("inStock")}</span>}</p>
            <Swatches p={p} picked={picked} onPick={(c) => { setPicked(c); setQty((q) => Math.max(1, Math.min(q, c.stock))); }} big />
          </div>
        )}

        <div className="flex items-center gap-3">
          <div className="flex h-13 items-center rounded-xl border border-line bg-card">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label={t("oneLess")} className="press grid h-13 w-12 place-items-center rounded-l-xl disabled:opacity-35"><Minus className="size-5" aria-hidden="true" /></button>
            <span className="w-8 text-center text-lg font-bold tabular-nums" aria-live="polite" aria-label={t("nPairs", { n: qty })}>{num(qty)}</span>
            <button type="button" onClick={() => setQty((q) => Math.min(max, q + 1))} disabled={qty >= max} aria-label={t("oneMore")} className="press grid h-13 w-12 place-items-center rounded-r-xl disabled:opacity-35"><Plus className="size-5" aria-hidden="true" /></button>
          </div>
          <button type="button" disabled={!picked || max < 1} onClick={() => { if (picked) { add(p, picked, qty); close?.(); } }} className="btn-sun min-h-13 flex-1 text-[1.0625rem]">
            {!picked || picked.stock < 1 ? t("soldOut") : max < 1 ? t("allInCart") : t("addN", { n: qty, price: money(qty * p.price) })}
          </button>
        </div>

        {max > 0 && <p className="rounded-xl bg-brand-soft px-3.5 py-3 text-sm font-semibold text-brand-ink">
          {gap === null ? t("freeThis") : t("addMore", { n: more, pairs: more === 1 ? t("pair") : t("pairs"), min: money(freeMin) })}
        </p>}

        <ul className="divide-y divide-sunken overflow-hidden rounded-xl bg-card text-sm sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {([[Banknote, t("whyCod"), t("codShort")], [Truck, t("whyNepal"), t("nepalShort")], [RefreshCw, t("whyExchange"), t("exchangeShort")]] as const).map(([Icon, title, d]) => (
            <li key={title} className="flex items-center gap-3 p-3 sm:block">
              <Icon className="size-5 shrink-0 text-brand-ink sm:mb-1" aria-hidden="true" />
              <span><strong className="block">{title}</strong><span className="text-soft">{d}</span></span>
            </li>
          ))}
        </ul>

        {p.description && <div className="border-t border-line pt-4"><h2 className="mb-1.5 text-base">{t("details")}</h2><p className="whitespace-pre-line text-soft">{p.description}</p></div>}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm">
          {inDialog ? <Link href={`/p/${p.slug}`} className="link inline-flex min-h-11 items-center">{t("openFull")}</Link> : <span />}
          <button type="button" onClick={share} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand-ink"><Share2 className="size-4" aria-hidden="true" />{t("share")}</button>
        </div>
      </div>
    </div>
  );
}

/** A grid of product cards; tapping one opens its details in a pop-up over the list */
export function ProductGrid({ products }: { products: StoreProduct[] }) {
  const [open, setOpen] = useState<{ p: StoreProduct; c?: StoreColour } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useSheetDrag(dialog);
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  const close = () => dialog.current?.close();
  const { t } = useT();

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {products.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} onOpen={(p, c) => setOpen({ p, c })} />)}
      </div>
      <dialog ref={dialog} aria-labelledby="qv-title" onClose={() => setOpen(null)}
        className="bg-paper p-5 text-ink md:m-auto md:w-[min(64rem,calc(100vw-3rem))] md:rounded-3xl md:p-7">
        {open && <>
          <button type="button" onClick={close} aria-label={t("close")} className="press absolute right-4 top-4 z-10 grid size-11 place-items-center rounded-full bg-card md:right-6 md:top-6"><X className="size-5" aria-hidden="true" /></button>
          <ProductDetail key={open.p.id} p={open.p} start={open.c} inDialog close={close} />
        </>}
      </dialog>
    </>
  );
}
