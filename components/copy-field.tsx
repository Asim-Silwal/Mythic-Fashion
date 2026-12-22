"use client";

import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";

/** A read-only address with a Copy button. `path` is added to this site's address.
 *  With `secret`, everything from `secret` onwards (e.g. "key=") is hidden until Show is pressed. */
export function CopyField({ label, path, secret }: { label: string; path: string; secret?: string }) {
  const [url, setUrl] = useState(path);
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState(!secret);
  useEffect(() => setUrl(location.origin + path), [path]);

  const cut = secret ? url.indexOf(secret) : -1;
  const visible = shown || cut < 0 ? url : url.slice(0, cut + secret!.length) + "•".repeat(12);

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
        <input className="field min-w-0 flex-1 font-mono text-sm" readOnly value={visible} aria-label={label}
          onFocus={(e) => { if (shown) e.target.select(); }} />
        {secret && (
          <button type="button" onClick={() => setShown(!shown)} className="btn-plain shrink-0 px-3.5" aria-pressed={shown}
            aria-label={shown ? "Hide the secret key" : "Show the secret key"}>
            {shown ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
            <span className="hidden sm:inline">{shown ? "Hide" : "Show"}</span>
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
