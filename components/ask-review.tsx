"use client";

import { Check, MessageSquareHeart } from "lucide-react";
import { useState } from "react";
import { copyText } from "@/components/share-tracking";

/** Copies a message, in Nepali then English, with the customer's review link, to paste into WhatsApp or Messenger */
export function AskReview({ token, customer, shop, compact }: { token: string; customer: string; shop: string; compact?: boolean }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);

  async function copy() {
    const url = `${location.origin}/review/${token}`;
    const first = customer.trim().split(/\s+/)[0];
    const text = `नमस्ते ${first}! ${shop} बाट मोजा मगाउनुभएकोमा धन्यवाद। मोजा कस्तो लाग्यो? ३० सेकेन्डमा बताइदिनुहोस्, फोटो पनि थप्न सक्नुहुन्छ: ${url}\n\n`
      + `Hi ${first}! Thank you for ordering from ${shop}. How are your socks? Tell us in 30 seconds, and add a photo if you like: ${url}`;
    const ok = await copyText(text);
    setCopied(ok ? "yes" : "no");
    if (ok) navigator.vibrate?.(8);
    setTimeout(() => setCopied(null), 2500);
  }

  return (
    <button type="button" onClick={copy} className={compact ? "btn-plain min-h-11 shrink-0 px-3 text-sm" : "btn-sun w-full"}>
      {copied === "yes" ? <Check className="size-5" aria-hidden="true" /> : <MessageSquareHeart className="size-5" aria-hidden="true" />}
      <span aria-live="polite">{copied === "yes" ? (compact ? "Copied" : "Copied. Paste it in WhatsApp") : copied === "no" ? "Copy failed" : compact ? "Copy review link" : "Ask for a review: copy message"}</span>
    </button>
  );
}
