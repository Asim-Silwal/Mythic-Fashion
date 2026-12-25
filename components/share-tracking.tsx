"use client";

import { Check, Copy, Share } from "lucide-react";
import { useState } from "react";

/** Copies text. Uses the clipboard API, and falls back to a hidden text box for browsers that block it. */
export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const box = document.createElement("textarea");
  box.value = text;
  box.setAttribute("readonly", "");
  box.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px"; // 16px stops iOS zooming in
  document.body.appendChild(box);
  box.select();
  box.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch {}
  box.remove();
  return ok;
}

/** The customer's tracking message: Share opens the phone's share menu, Copy puts it on the clipboard. */
export function ShareTracking({ token, customer }: { token: string; orderLabel?: string; customer: string }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);

  const message = () => {
    const url = `${location.origin}/track/${token}`;
    const first = customer.trim().split(/\s+/)[0];
    return `Hey ${first || "there"},\nYour order has been confirmed and you can track your order here: ${url}\n\nThank you!`;
  };

  async function copy() {
    const ok = await copyText(message());
    setCopied(ok ? "yes" : "no");
    if (ok) navigator.vibrate?.(8);
    setTimeout(() => setCopied(null), 2500);
  }

  async function share() {
    if (!navigator.share) return copy();
    try { await navigator.share({ text: message() }); }
    catch (e) { if ((e as Error).name !== "AbortError") await copy(); }
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      <button type="button" onClick={share} className="btn-plain whitespace-nowrap max-sm:px-2"><Share className="size-5" aria-hidden="true" />Share link</button>
      <button type="button" onClick={copy} className="btn-plain whitespace-nowrap max-sm:px-2">
        {copied === "yes" ? <Check className="size-5" aria-hidden="true" /> : <Copy className="size-5" aria-hidden="true" />}
        <span aria-live="polite">{copied === "yes" ? "Copied" : copied === "no" ? "Copy failed" : "Copy message"}</span>
      </button>
    </div>
  );
}
