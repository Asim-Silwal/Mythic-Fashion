"use client";

import { Collapsible, CollapsibleGroup } from "@astryxdesign/core/Collapsible";
import { ShopTheme } from "./theme";

/** Short answers, one open at a time */
export function Faq({ items }: { items: readonly (readonly [question: string, answer: string])[] }) {
  return (
    <ShopTheme><CollapsibleGroup type="single" hasDividers density="spacious" className="shop-faq">
      {items.map(([q, a]) => <Collapsible key={q} value={q} trigger={<span className="text-lg font-semibold">{q}</span>}><p className="max-w-prose text-soft">{a}</p></Collapsible>)}
    </CollapsibleGroup></ShopTheme>
  );
}
