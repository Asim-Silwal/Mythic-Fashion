"use client";

import { useState, type ReactNode } from "react";
import { savePref } from "@/lib/prefs";
import { Nav, type Shop } from "./nav";
import { Toaster } from "./toaster";

/** The menu and the page beside it. The menu folds to icons, and stays that way next time. */
export function Shell({ shop, folded, children }: { shop: Shop; folded: boolean; children: ReactNode }) {
  const [small, setSmall] = useState(folded);
  const fold = () => { setSmall(!small); savePref("nav", small ? "wide" : "small"); };
  return (
    <>
      <Nav shop={shop} small={small} onFold={fold} />
      <main className={`px-4 pb-32 pt-5 transition-[padding] duration-300 ease-out md:pb-12 md:pr-8 md:pt-8 ${small ? "md:pl-28" : "md:pl-72"}`}><div className="mx-auto max-w-6xl">{children}</div></main>
      <Toaster />
    </>
  );
}
