"use client";

import { Camera, Check, ChevronLeft, Heart, PenLine, RefreshCw, Star, X } from "lucide-react";
import { useMemo, useRef, useState, useTransition } from "react";
import { submitReviewSteps } from "@/app/track/actions";
import { shrink } from "@/components/product-photos";
import { BETTER, LIKED, writeReview, type Pick, type Recommend, type ReviewLang } from "@/lib/review-writer";

// The customer's review, one card at a time: stars, what they liked (or what could be better), would they recommend us,
// photos, then a review written from their answers that they confirm or change. Nepali first, with English a tap away.

const T = {
  ne: {
    switch: "English", step: "चरण {n} / ५", back: "पछाडि", next: "अगाडि", skip: "छोड्नुहोस्",
    hi: "नमस्ते {name}!", hiNoName: "नमस्ते!",
    starsTitle: "मोजा कस्तो लाग्यो?", starsHint: "ताराहरूमा थिच्नुहोस्",
    words: ["", "मन परेन", "अझ राम्रो हुन सक्थ्यो", "ठिकै छ", "राम्रो छ", "एकदमै मन पर्‍यो"],
    likedTitle: "के मन पर्‍यो?", betterTitle: "के सुधार गर्न सकिन्छ?", manyHint: "एक वा धेरै छान्नुहोस्",
    picks: { quality: "क्वालिटी", comfort: "आराम", fit: "साइज", delivery: "डेलिभरी सेवा", price: "मूल्य" } as Record<Pick, string>,
    other: "अन्य", otherLabel: "आफ्नै शब्दमा लेख्नुहोस्", otherHolder: "जे भन्न मन छ…",
    recTitle: "हामीलाई अरूलाई सिफारिस गर्नुहुन्छ?",
    rec: { yes: "हो, साथी र परिवारलाई", maybe: "सायद", no: "होइन" } as Record<Recommend, string>,
    photoTitle: "फोटो थप्न चाहनुहुन्छ?", photoHint: "मोजा लगाएको फोटो भए झनै राम्रो। बढीमा ३ वटा।", addPhoto: "फोटो थप्नुहोस्", reading: "फोटो पढ्दै…", removePhoto: "फोटो हटाउनुहोस्",
    draftTitle: "तपाईंको समीक्षा यस्तो भयो", draftHint: "ठिक छ भने पठाउनुहोस्। नत्र अर्को तरिकाले लेख्न वा आफैं सच्याउन सक्नुहुन्छ।",
    ok: "हो, ठिक छ, पठाउनुहोस्", again: "अर्को तरिकाले लेख्नुहोस्", edit: "आफैं सच्याउनुहोस्", sending: "पठाउँदै…",
    doneTitle: "धन्यवाद, {name}!", doneText: "तपाईंको समीक्षा पुग्यो। यसले हामीजस्तो सानो पसललाई धेरै मद्दत गर्छ।",
    note: "तपाईंको पहिलो नाम र ठाउँ समीक्षासँगै देखिन सक्छ। फोन नम्बर कहिल्यै देखिँदैन।",
  },
  en: {
    switch: "नेपाली", step: "Step {n} of 5", back: "Back", next: "Next", skip: "Skip",
    hi: "Hi {name}!", hiNoName: "Hi there!",
    starsTitle: "How are your socks?", starsHint: "Tap the stars",
    words: ["", "Not happy", "Could be better", "Okay", "Good", "Love them"],
    likedTitle: "What did you like?", betterTitle: "What could we do better?", manyHint: "Pick one or more",
    picks: { quality: "Quality", comfort: "Comfort", fit: "Size and fit", delivery: "Delivery service", price: "Price" } as Record<Pick, string>,
    other: "Other", otherLabel: "Write it in your own words", otherHolder: "Anything you want to say…",
    recTitle: "Would you recommend us?",
    rec: { yes: "Yes, to friends and family", maybe: "Maybe", no: "No" } as Record<Recommend, string>,
    photoTitle: "Do you want to add photos?", photoHint: "A photo of the socks on is even better. Up to 3.", addPhoto: "Add a photo", reading: "Reading photo…", removePhoto: "Remove photo",
    draftTitle: "Here is your review", draftHint: "Send it if it sounds right. Or have it written another way, or change it yourself.",
    ok: "Yes, that’s right, send it", again: "Write it another way", edit: "Change it myself", sending: "Sending…",
    doneTitle: "Thank you, {name}!", doneText: "Your review is in. It helps a small shop like ours a lot.",
    note: "Your first name and area may show with your review. Your phone number never does.",
  },
};

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

export function ReviewSteps({ token, name, shop }: { token: string; name: string; shop: string }) {
  const [lang, setLang] = useState<ReviewLang>("ne");
  const t = T[lang];
  const [step, setStep] = useState(1);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [otherOn, setOtherOn] = useState(false);
  const [other, setOther] = useState("");
  const [recommend, setRecommend] = useState<Recommend | "">("");
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [reading, setReading] = useState(false);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [edited, setEdited] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const happy = rating >= 4;
  const options = happy ? LIKED : BETTER;
  const draft = useMemo(() => writeReview({ rating, picks, other: otherOn ? other : "", recommend, lang }, seed), [rating, picks, otherOn, other, recommend, lang, seed]);
  const review = edited ?? draft;

  function rate(n: number) {
    // Changing between happy and unhappy changes the list, so earlier picks no longer apply
    if ((n >= 4) !== (rating >= 4)) setPicks([]);
    setRating(n); setEdited(null);
  }
  const toggle = (p: Pick) => { setPicks((l) => (l.includes(p) ? l.filter((x) => x !== p) : [...l, p])); setEdited(null); };

  async function addPhotos(list: FileList | null) {
    if (!list) return;
    setReading(true);
    const room = 3 - photos.length, next: { file: File; url: string }[] = [];
    for (const file of Array.from(list).slice(0, room)) {
      try { const s = await shrink(file, 1200); next.push({ file: s, url: URL.createObjectURL(s) }); } catch {}
    }
    setPhotos((p) => [...p, ...next].slice(0, 3));
    setReading(false);
    if (input.current) input.current.value = "";
  }

  function send() {
    setError("");
    const f = new FormData();
    f.set("token", token); f.set("rating", String(rating)); f.set("body", review.trim());
    f.set("other", otherOn ? other : ""); f.set("recommend", recommend);
    picks.forEach((p) => f.append("picks", p));
    photos.forEach((p) => f.append("photos", p.file));
    start(async () => {
      const r = await submitReviewSteps(f);
      if (r.ok) setDone(true); else setError(r.error ?? "");
    });
  }

  const first = name.trim().split(/\s+/)[0];
  const header = (
    <header className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mark.png" alt="" width={40} height={40} className="size-10 rounded-xl bg-black object-contain p-1" />
        <p className="font-display text-lg font-semibold">{shop}</p>
      </div>
      <button type="button" onClick={() => setLang(lang === "ne" ? "en" : "ne")} lang={lang === "ne" ? "en" : "ne"} className="btn-plain min-h-11 px-4 text-sm">{t.switch}</button>
    </header>
  );

  if (done) return (
    <main lang={lang} className="mx-auto min-h-dvh max-w-md px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      {header}
      <section role="status" className="card mt-10 text-center">
        <Heart className="mx-auto size-10 text-brand-ink" aria-hidden="true" />
        <h1 className="mt-3 font-display text-2xl font-semibold">{fill(t.doneTitle, { name: first || "" }).replace(", !", "!")}</h1>
        <p className="mt-2 text-soft">{t.doneText}</p>
      </section>
    </main>
  );

  const shown = hover || rating;
  const canNext = step === 1 ? rating > 0 : step === 2 ? picks.length > 0 || (otherOn && other.trim().length > 0) : step === 3 ? recommend !== "" : true;

  return (
    <main lang={lang} className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      {header}

      <div className="mt-8 flex items-center justify-between gap-3">
        {step > 1
          ? <button type="button" onClick={() => setStep(step - 1)} className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-soft"><ChevronLeft className="size-5" aria-hidden="true" />{t.back}</button>
          : <p className="font-semibold">{first ? fill(t.hi, { name: first }) : t.hiNoName}</p>}
        <p className="text-sm text-soft">{fill(t.step, { n: lang === "ne" ? "१२३४५"[step - 1] : step })}</p>
      </div>
      <div className="mt-3 grid grid-cols-5 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`h-1.5 rounded-full ${n <= step ? "bg-brand" : "bg-line"}`} />)}
      </div>

      <section key={step} className="card mt-6 space-y-5" style={{ animation: "fade 220ms ease-out" }} aria-live="polite">
        {step === 1 && (
          <fieldset>
            <legend className="font-display text-2xl font-semibold">{t.starsTitle}</legend>
            <p className="mt-1 text-soft">{t.starsHint}</p>
            <div className="mt-5 flex items-center justify-center gap-1" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="press grid size-14 cursor-pointer place-items-center rounded-full" onMouseEnter={() => setHover(n)}>
                  <input type="radio" name="stars" value={n} checked={rating === n} onChange={() => rate(n)} className="sr-only" />
                  <Star className={`size-10 ${n <= shown ? "text-[var(--viz-ads)]" : "text-line"}`} fill={n <= shown ? "currentColor" : "none"} aria-hidden="true" />
                  <span className="sr-only">{n}</span>
                </label>
              ))}
            </div>
            <p className="mt-3 min-h-6 text-center font-semibold text-soft">{t.words[shown]}</p>
          </fieldset>
        )}

        {step === 2 && (
          <fieldset>
            <legend className="font-display text-2xl font-semibold">{happy ? t.likedTitle : t.betterTitle}</legend>
            <p className="mt-1 text-soft">{t.manyHint}</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {options.map((p) => {
                const on = picks.includes(p);
                return (
                  <button key={p} type="button" onClick={() => toggle(p)} aria-pressed={on}
                    className={`press relative flex min-h-20 items-center justify-center rounded-2xl border-2 px-3 text-center font-semibold transition-colors ${on ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-card"}`}>
                    {on && <Check className="absolute right-2 top-2 size-4" strokeWidth={3} aria-hidden="true" />}{t.picks[p]}
                  </button>
                );
              })}
              <button type="button" onClick={() => { setOtherOn(!otherOn); setEdited(null); }} aria-pressed={otherOn}
                className={`press col-span-2 flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 px-3 font-semibold transition-colors ${otherOn ? "border-brand bg-brand-soft text-brand-ink" : "border-dashed border-line bg-card"}`}>
                <PenLine className="size-5" aria-hidden="true" />{t.other}
              </button>
            </div>
            {otherOn && (
              <label className="mt-4 block"><span className="label">{t.otherLabel}</span>
                <textarea autoFocus rows={3} maxLength={300} value={other} onChange={(e) => { setOther(e.target.value); setEdited(null); }} placeholder={t.otherHolder} className="field py-3" /></label>
            )}
          </fieldset>
        )}

        {step === 3 && (
          <fieldset>
            <legend className="font-display text-2xl font-semibold">{t.recTitle}</legend>
            <div className="mt-5 grid gap-3">
              {(["yes", "maybe", "no"] as Recommend[]).map((r) => (
                <button key={r} type="button" aria-pressed={recommend === r} onClick={() => { setRecommend(r); setEdited(null); setStep(4); }}
                  className={`press flex min-h-14 items-center justify-between rounded-2xl border-2 px-4 text-left font-semibold transition-colors ${recommend === r ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-card"}`}>
                  {t.rec[r]}{recommend === r && <Check className="size-5" strokeWidth={3} aria-hidden="true" />}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {step === 4 && (
          <div>
            <h2 className="font-display text-2xl font-semibold">{t.photoTitle}</h2>
            <p className="mt-1 text-soft">{t.photoHint}</p>
            <div className="mt-5 grid grid-cols-3 gap-3">
              {photos.map((p, i) => (
                <span key={p.url} className="relative">
                  <img src={p.url} alt="" className="aspect-square w-full rounded-xl object-cover" />
                  <button type="button" onClick={() => setPhotos((l) => l.filter((_, j) => j !== i))} aria-label={t.removePhoto}
                    className="absolute -right-2 -top-2 grid size-9 place-items-center rounded-full bg-card shadow-[var(--shadow)]"><X className="size-4" aria-hidden="true" /></button>
                </span>
              ))}
              {photos.length < 3 && (
                <label className={`press grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed border-line text-center text-sm font-semibold text-soft ${reading ? "pointer-events-none opacity-60" : ""}`}>
                  <span><Camera className="mx-auto mb-1 size-6" aria-hidden="true" />{reading ? t.reading : t.addPhoto}</span>
                  <input ref={input} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => addPhotos(e.target.files)} />
                </label>
              )}
            </div>
          </div>
        )}

        {step === 5 && (
          <div>
            <h2 className="font-display text-2xl font-semibold">{t.draftTitle}</h2>
            <p className="mt-1 text-soft">{t.draftHint}</p>
            <div className="mt-4 flex gap-0.5" aria-label={`${rating} / 5`}>
              {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`size-5 ${n <= rating ? "text-[var(--viz-ads)]" : "text-line"}`} fill={n <= rating ? "currentColor" : "none"} aria-hidden="true" />)}
            </div>
            {editing
              ? <textarea autoFocus rows={5} maxLength={600} value={review} onChange={(e) => setEdited(e.target.value)} className="field mt-3 py-3" aria-label={t.edit} />
              : <blockquote className="mt-3 rounded-2xl bg-sunken p-4 text-lg leading-relaxed">{review}</blockquote>}
            {photos.length > 0 && <div className="mt-3 flex gap-2">{photos.map((p) => <img key={p.url} src={p.url} alt="" className="size-14 rounded-lg object-cover" />)}</div>}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button type="button" onClick={() => { setEdited(null); setEditing(false); setSeed((s) => s + 7919); }} className="btn-plain px-2 text-sm"><RefreshCw className="size-4" aria-hidden="true" />{t.again}</button>
              <button type="button" onClick={() => setEditing(true)} disabled={editing} className="btn-plain px-2 text-sm"><PenLine className="size-4" aria-hidden="true" />{t.edit}</button>
            </div>
            <p className="mt-4 text-sm text-soft">{t.note}</p>
          </div>
        )}
      </section>

      {error && <p role="alert" className="mt-4 rounded-xl bg-bad-soft px-3.5 py-3 text-sm font-medium text-bad">{error}</p>}

      <div className="mt-auto pt-6">
        {step === 5
          ? <button type="button" onClick={send} disabled={pending || !review.trim()} className="btn-main w-full">{pending ? t.sending : t.ok}</button>
          : step === 4
            ? <button type="button" onClick={() => setStep(5)} className="btn-main w-full">{photos.length ? t.next : t.skip}</button>
            : step !== 3 && <button type="button" onClick={() => setStep(step + 1)} disabled={!canNext} className="btn-main w-full">{t.next}</button>}
      </div>
    </main>
  );
}
