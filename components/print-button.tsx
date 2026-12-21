"use client";

import { Printer } from "lucide-react";

// iPhones and iPads (above all the app opened from the Home Screen) often ignore window.print(),
// so there the button opens the label as a PDF: tap Share, then Print.
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function PrintButton({ pdf }: { pdf: string }) {
  function print() {
    if (isApple()) window.open(pdf, "_blank") ?? (location.href = pdf);
    else window.print();
  }
  return <button className="btn-main" onClick={print}><Printer className="size-5" aria-hidden="true" />Print bill</button>;
}
