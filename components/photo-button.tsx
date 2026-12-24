"use client";

import { ImagePlus } from "lucide-react";
import { useRef, useState, useTransition, type ReactNode } from "react";
import type { Result } from "@/app/actions";
import { shrink } from "@/components/product-photos";

/** A button that picks one photo, makes it smaller in the browser, and sends it with `fields` to `action` */
export function PhotoButton({ action, fields = {}, max = 1200, children, className = "btn-plain w-full" }: {
  action: (prev: Result, f: FormData) => Promise<Result>;
  fields?: Record<string, string>; max?: number; children: ReactNode; className?: string;
}) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  function send(file: File) {
    setError("");
    start(async () => {
      try {
        const f = new FormData();
        Object.entries(fields).forEach(([k, v]) => f.set(k, v));
        f.set("photo", await shrink(file, max));
        const r = await action({}, f);
        if (r.error) setError(r.error);
      } catch { setError("Could not read that photo. Try a JPG or PNG."); }
      if (input.current) input.current.value = "";
    });
  }

  return (
    <div className="space-y-2">
      <label className={`${className} cursor-pointer ${busy ? "pointer-events-none opacity-60" : ""}`}>
        <ImagePlus className="size-5" aria-hidden="true" />{busy ? "Uploading photo…" : children}
        <input ref={input} type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { const x = e.target.files?.[0]; if (x) send(x); }} />
      </label>
      {error && <p role="alert" className="rounded-xl bg-bad-soft px-3.5 py-3 text-sm font-medium text-bad">{error}</p>}
    </div>
  );
}
