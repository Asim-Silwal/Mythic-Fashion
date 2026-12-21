"use client";

import { Check, Share } from "lucide-react";
import { useState } from "react";

/** Shares the customer's tracking link: the phone's share sheet where there is one, else copies it. */
export function ShareTracking({ token, orderLabel }: { token: string; orderLabel: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${location.origin}/track/${token}`;
    if (navigator.share) {
      try { await navigator.share({ title: `Track order ${orderLabel}`, text: `Track your order ${orderLabel} here:`, url }); return; }
      catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    navigator.vibrate?.(8);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button type="button" onClick={share} className="btn-plain w-full">
      {copied ? <Check className="size-5" aria-hidden="true" /> : <Share className="size-5" aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Link copied" : "Share tracking link"}</span>
    </button>
  );
}
