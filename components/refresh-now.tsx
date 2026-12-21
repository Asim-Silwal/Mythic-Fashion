"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Reloads the page's data once, e.g. after Pick & Drop moved the order while it was loading */
export function RefreshNow() {
  const router = useRouter();
  useEffect(() => { router.refresh(); }, [router]);
  return null;
}
