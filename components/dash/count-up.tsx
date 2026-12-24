"use client";

import { useEffect, useRef, useState } from "react";
import { rs } from "@/lib/format";

/** A number that runs from its old value to its new one when it changes. The first value shows at once. */
export function CountUp({ value, money }: { value: number; money?: boolean }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const a = from.current, began = performance.now();
    if (a === value) return;
    let frame = 0;
    const step = (t: number) => {
      const p = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.min(1, (t - began) / 600);
      from.current = Math.round(a + (value - a) * (1 - (1 - p) ** 3));
      setShown(from.current);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{money ? rs(shown) : shown.toLocaleString("en-IN")}</>;
}
