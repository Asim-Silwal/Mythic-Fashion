"use client";

import { Camera, Heart, Star, X } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { submitReview } from "@/app/track/actions";
import { shrink } from "@/components/product-photos";

const WORDS = ["", "Not happy", "Could be better", "Okay", "Good", "Love them"];

/** Stars, a few words and an optional photo, on the tracking page once the parcel has arrived */
export function ReviewForm({ token }: { token: string }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [reading, setReading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [state, send, pending] = useActionState(async (prev: { error?: string; ok?: boolean }, f: FormData) => {
    f.set("rating", String(rating));
    if (photo) f.set("photo", photo.file); else f.delete("photo");
    return submitReview(prev, f);
  }, {});

  async function pick(file?: File) {
    if (!file) return;
    setReading(true);
    try { const s = await shrink(file, 1200); setPhoto({ file: s, url: URL.createObjectURL(s) }); } catch {}
    setReading(false);
    if (input.current) input.current.value = "";
  }

  if (state.ok) return (
    <section className="card mt-8 text-center" role="status">
      <Heart className="mx-auto size-8 text-brand-ink" aria-hidden="true" />
      <p className="mt-2 font-display text-lg font-semibold">Thank you for your review</p>
      <p className="text-soft">It helps other people choose, and it helps a small shop like ours a lot.</p>
    </section>
  );

  const shown = hover || rating;
  return (
    <form action={send} className="card mt-8 space-y-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <h2 className="font-display text-lg font-semibold">How are your socks?</h2>
        <p className="text-sm text-soft">Your first name and area show with your review once the shop checks it.</p>
      </div>
      <fieldset>
        <legend className="sr-only">Your rating</legend>
        <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="press grid size-12 cursor-pointer place-items-center rounded-full" onMouseEnter={() => setHover(n)}>
              <input type="radio" name="stars" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <Star className={`size-8 ${n <= shown ? "text-[var(--viz-ads)]" : "text-line"}`} fill={n <= shown ? "currentColor" : "none"} aria-hidden="true" />
              <span className="sr-only">{n} {n === 1 ? "star" : "stars"}</span>
            </label>
          ))}
          <span className="ml-2 text-sm font-semibold text-soft" aria-live="polite">{WORDS[shown]}</span>
        </div>
      </fieldset>
      <label className="block"><span className="label">A few words (optional)</span>
        <textarea name="body" rows={3} maxLength={600} className="field py-3" placeholder="How do they feel? How was delivery?" /></label>
      <div className="flex items-center gap-3">
        {photo ? (
          <span className="relative">
            <img src={photo.url} alt="Your photo" className="size-20 rounded-xl object-cover" />
            <button type="button" onClick={() => setPhoto(null)} aria-label="Remove photo" className="absolute -right-2 -top-2 grid size-8 place-items-center rounded-full bg-card shadow-[var(--shadow)]"><X className="size-4" aria-hidden="true" /></button>
          </span>
        ) : (
          <label className={`btn-plain ${reading ? "pointer-events-none opacity-60" : ""}`}>
            <Camera className="size-5" aria-hidden="true" />{reading ? "Reading photo…" : "Add a photo (optional)"}
            <input ref={input} type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        )}
      </div>
      {state.error && <p role="alert" className="rounded-xl bg-bad-soft px-3.5 py-3 text-sm font-medium text-bad">{state.error}</p>}
      <button className="btn-main w-full" disabled={pending || !rating}>{pending ? "Sending…" : "Send review"}</button>
    </form>
  );
}
