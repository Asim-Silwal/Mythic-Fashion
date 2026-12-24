"use client";

import { ImagePlus, Star, Trash2, X } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { colourPhoto, editPhoto, uploadPhoto } from "@/app/actions";
import { MAX_PHOTOS } from "@/lib/shop";

/** The photo itself could not be opened (as opposed to failing to save) */
export class PhotoReadError extends Error {}

/** Opens a photo for drawing, trying the browser’s ways one after another */
async function open(file: File): Promise<{ img: CanvasImageSource; w: number; h: number; done: () => void }> {
  for (const opts of [{ imageOrientation: "from-image" } as ImageBitmapOptions, undefined]) {
    try { const b = await createImageBitmap(file, opts); return { img: b, w: b.width, h: b.height, done: () => b.close() }; } catch {}
  }
  const url = URL.createObjectURL(file);
  try {
    const el = new Image(); el.src = url; await el.decode();
    return { img: el, w: el.naturalWidth, h: el.naturalHeight, done: () => URL.revokeObjectURL(url) };
  } catch { URL.revokeObjectURL(url); throw new PhotoReadError("unreadable"); }
}

/** Makes a photo at most `max` px on its longest side, as WebP (or JPEG where the browser can’t make WebP) */
export async function shrink(file: File, max = 1200): Promise<File> {
  let src;
  try { src = await open(file); } catch (e) {
    // A photo this browser can’t draw is still fine to send as it is, if it is a usual kind and not too big
    if (["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= 5 * 1024 * 1024) return file;
    throw e;
  }
  const s = Math.min(1, max / Math.max(src.w, src.h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(src.w * s)); c.height = Math.max(1, Math.round(src.h * s));
  c.getContext("2d")!.drawImage(src.img, 0, 0, c.width, c.height);
  src.done();
  const blob = (await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.82)));
  const out = blob?.type === "image/webp" ? blob : await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.82));
  if (!out) throw new PhotoReadError("unreadable");
  return new File([out], out.type === "image/webp" ? "photo.webp" : "photo.jpg", { type: out.type });
}

/** What to tell the owner when a photo did not go up */
export function photoError(e: unknown) {
  return e instanceof PhotoReadError
    ? "Could not open that photo. Use a JPG, PNG or WebP. iPhone HEIC photos: share them as JPG first."
    : "Could not save the photo. Reload the page, then try again.";
}

export function ProductPhotos({ product, name, photos }: { product: string; name: string; photos: { path: string; url: string }[] }) {
  const [busy, start] = useTransition();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const room = MAX_PHOTOS - photos.length;

  function add(files: FileList | null) {
    const list = [...(files ?? [])].slice(0, room);
    if (!list.length) return;
    setError("");
    start(async () => {
      for (const [i, file] of list.entries()) {
        setNote(list.length > 1 ? `Adding photo ${i + 1} of ${list.length}…` : "Adding photo…");
        try {
          const f = new FormData();
          f.set("product", product);
          f.set("photo", await shrink(file));
          const r = await uploadPhoto({}, f);
          if (r.error) { setError(r.error); break; }
        } catch (e) { setError(photoError(e)); break; }
      }
      setNote("");
      if (input.current) input.current.value = "";
    });
  }

  function edit(path: string, what: "cover" | "remove") {
    setError("");
    start(async () => {
      const f = new FormData();
      f.set("product", product); f.set("path", path); f.set("do", what);
      const r = await editPhoto({}, f);
      if (r.error) setError(r.error);
    });
  }

  return (
    <div className="space-y-3">
      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.path} className="relative overflow-hidden rounded-xl bg-sunken">
              <img src={p.url} alt={`${name}, photo ${i + 1}`} className="aspect-square w-full object-cover" loading="lazy" />
              {i === 0
                ? <span className="absolute left-1.5 top-1.5 rounded-full bg-card px-2 py-0.5 text-xs font-semibold text-brand-ink">Card photo</span>
                : <button type="button" disabled={busy} onClick={() => edit(p.path, "cover")} aria-label={`Use photo ${i + 1} as the card photo`}
                    className="press absolute left-1 top-1 grid size-11 place-items-center rounded-full text-ink"><span className="grid size-8 place-items-center rounded-full bg-card/90"><Star className="size-4" aria-hidden="true" /></span></button>}
              <button type="button" disabled={busy} onClick={() => edit(p.path, "remove")} aria-label={`Remove photo ${i + 1}`}
                className="press absolute right-1 top-1 grid size-11 place-items-center rounded-full text-bad"><span className="grid size-8 place-items-center rounded-full bg-card/90"><Trash2 className="size-4" aria-hidden="true" /></span></button>
            </li>
          ))}
        </ul>
      )}
      {room > 0 && (
        <label className={`btn-plain w-full ${busy ? "pointer-events-none opacity-60" : ""}`}>
          <ImagePlus className="size-5" aria-hidden="true" />{note || (photos.length ? "Add more photos" : "Add photos")}
          <input ref={input} type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={(e) => add(e.target.files)} />
        </label>
      )}
      <p className="text-sm text-soft">{photos.length ? "The first photo shows on the product card. Tap the star to make another photo the first." : "Square photos look best."} Up to {MAX_PHOTOS} photos.</p>
      {error && <p role="alert" className="rounded-xl bg-bad-soft px-3.5 py-3 text-sm font-medium text-bad">{error}</p>}
      <span aria-live="polite" className="sr-only">{note}</span>
    </div>
  );
}

/** The photo customers see when they pick this colour: one of the product’s photos, or a new one */
export function ColourPhoto({ colour, name, url, choices }: { colour: string; name: string; url: string | null; choices: { path: string; url: string }[] }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function send(what: { file: File } | { pick: string } | "remove") {
    setError("");
    start(async () => {
      try {
        const f = new FormData();
        f.set("colour", colour);
        if (what === "remove") f.set("do", "remove");
        else if ("pick" in what) f.set("pick", what.pick);
        else f.set("photo", await shrink(what.file));
        const r = await colourPhoto({}, f);
        if (r.error) setError(r.error); else setPicking(false);
      } catch (e) { setError(photoError(e)); }
      if (input.current) input.current.value = "";
    });
  }

  const upload = (
    <input ref={input} type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { const x = e.target.files?.[0]; if (x) send({ file: x }); }} />
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        {choices.length
          ? <button type="button" disabled={busy} onClick={() => setPicking((v) => !v)} aria-expanded={picking}
              className={`press relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-line bg-card text-soft ${busy ? "opacity-60" : ""}`}>
              {url ? <img src={url} alt={`${name} photo`} className="size-full object-cover" /> : <ImagePlus className="size-6" aria-hidden="true" />}
              <span className="sr-only">{url ? `Change the ${name} photo` : `Choose a photo for ${name}`}</span>
            </button>
          : <label className={`press relative grid size-16 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-line bg-card text-soft ${busy ? "pointer-events-none opacity-60" : ""}`}>
              {url ? <img src={url} alt={`${name} photo`} className="size-full object-cover" /> : <ImagePlus className="size-6" aria-hidden="true" />}
              <span className="sr-only">{url ? `Change the ${name} photo` : `Add a photo of ${name}`}</span>
              {upload}
            </label>}
        <div className="min-w-0 text-sm">
          <p className="font-semibold">{busy ? "Saving photo…" : url ? `${name} photo` : `Photo of ${name}`}</p>
          <p className="text-soft">{choices.length ? "Tap to pick one of this product’s photos or add a new one." : url ? "Tap the photo to change it." : "Shown when a customer picks this colour."}</p>
          {url && !busy && <button type="button" onClick={() => send("remove")} className="inline-flex min-h-11 items-center gap-1 font-semibold text-bad"><X className="size-4" aria-hidden="true" />Remove photo</button>}
        </div>
      </div>
      {picking && choices.length > 0 && (
        <div className="space-y-3 rounded-xl bg-sunken p-3">
          <p className="text-sm font-semibold">Use a photo you already added</p>
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {choices.map((c, i) => (
              <li key={c.path}>
                <button type="button" disabled={busy} onClick={() => send({ pick: c.path })}
                  className="press block w-full overflow-hidden rounded-lg border-2 border-transparent bg-card focus-visible:border-brand">
                  <img src={c.url} alt={`Use photo ${i + 1} for ${name}`} className="aspect-square w-full object-cover" loading="lazy" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <label className={`btn-plain flex-1 cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>
              <ImagePlus className="size-5" aria-hidden="true" />Add a new photo{upload}
            </label>
            <button type="button" className="btn-plain" disabled={busy} onClick={() => setPicking(false)}>Cancel</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="rounded-xl bg-bad-soft px-3.5 py-3 text-sm font-medium text-bad">{error}</p>}
    </div>
  );
}
