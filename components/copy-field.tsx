"use client";

import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** A read-only address with a Copy button. `path` is added to this site's address.
 *  With `secret`, the whole address is hidden like a password until Show is pressed; when shown,
 *  the box scrolls to the end so the secret part (from `secret`, e.g. "key=") is in view on a phone. */
export function CopyField({ label, path, secret }: { label: string; path: string; secret?: string }) {
  const [url, setUrl] = useState(path);
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState(!secret);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => setUrl(location.origin + path), [path]);
  useEffect(() => { if (shown && secret && box.current) box.current.scrollLeft = box.current.scrollWidth; }, [shown, secret, url]);

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    navigator.vibrate?.(8);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div>
      <span className="label">{label}</span>
      <div className="flex gap-2">
        <input ref={box} className="field min-w-0 flex-1 font-mono text-sm" readOnly value={url} aria-label={label}
          type={shown ? "text" : "password"} autoComplete="off"
          onFocus={(e) => { if (shown) e.target.select(); }} />
        {secret && (
          <button type="button" onClick={() => setShown(!shown)} className="btn-plain shrink-0 px-3.5" aria-pressed={shown}
            aria-label={shown ? "Hide the secret key" : "Show the secret key"}>
            {shown ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
            <span>{shown ? "Hide" : "Show"}</span>
          </button>
        )}
        <button type="button" onClick={copy} className="btn-plain shrink-0 px-4">
          {copied ? <Check className="size-5" aria-hidden="true" /> : <Copy className="size-5" aria-hidden="true" />}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
    </div>
  );
}
