"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

/** A read-only address with a Copy button. `path` is added to this site's address. */
export function CopyField({ label, path }: { label: string; path: string }) {
  const [url, setUrl] = useState(path);
  const [copied, setCopied] = useState(false);
  useEffect(() => setUrl(location.origin + path), [path]);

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
        <input className="field min-w-0 flex-1 font-mono text-sm" readOnly value={url} onFocus={(e) => e.target.select()} aria-label={label} />
        <button type="button" onClick={copy} className="btn-plain shrink-0 px-4">
          {copied ? <Check className="size-5" aria-hidden="true" /> : <Copy className="size-5" aria-hidden="true" />}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
    </div>
  );
}
