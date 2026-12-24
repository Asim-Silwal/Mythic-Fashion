"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";

const EVENT = "app:toast";
/** A short message at the bottom of the admin pages */
export const toast = (text: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: text }));

export function Toaster() {
  const [now, setNow] = useState<{ text: string; id: number }>();
  useEffect(() => {
    let timer = 0;
    const show = (e: Event) => {
      setNow({ text: (e as CustomEvent<string>).detail, id: Date.now() });
      clearTimeout(timer);
      timer = window.setTimeout(() => setNow(undefined), 3000);
    };
    window.addEventListener(EVENT, show);
    return () => { window.removeEventListener(EVENT, show); clearTimeout(timer); };
  }, []);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-28 z-40 flex justify-center px-4 md:bottom-8 print:hidden">
      {now && <p key={now.id} className="pop-in flex items-center gap-2 rounded-xl border border-line bg-card px-4 py-3 text-sm font-semibold" style={{ boxShadow: "var(--sheet-shadow)" }}><Check className="size-4 text-good" aria-hidden="true" />{now.text}</p>}
    </div>
  );
}
