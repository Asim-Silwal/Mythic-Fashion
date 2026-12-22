"use client";

import { Check, Share } from "lucide-react";
import { useState } from "react";

/** Shares a short personal message with the tracking link: the phone's share sheet where there is one, else copies it. */
export function ShareTracking({ token, orderLabel, customer }: { token: string; orderLabel: string; customer: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${location.origin}/track/${token}`;
    const first = customer.trim().split(/\s+/)[0];
    // The link sits inside the text, so every app (Messenger, Instagram, Viber, SMS) keeps it
    const message = `Hey ${first || "there"},\nYour order has been confirmed and you can track your order here: ${url}\n\nThank you!`;
    if (navigator.share) {
      try { await navigator.share({ title: `Track order ${orderLabel}`, text: message }); return; }
      catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    await navigator.clipboard.writeText(message);
    setCopied(true);
    navigator.vibrate?.(8);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button type="button" onClick={share} className="btn-plain w-full">
      {copied ? <Check className="size-5" aria-hidden="true" /> : <Share className="size-5" aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Message copied" : "Share tracking link"}</span>
    </button>
  );
}
