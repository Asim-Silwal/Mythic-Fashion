import "@astryxdesign/core/astryx.css";
import "@/lib/shop-theme/mythic.css";
import type { ReactNode } from "react";

/**
 * Puts one Astryx part in the shop's colours. Wrap the part, never a whole page: the theme restyles every plain
 * heading and paragraph inside it.
 * Astryx's own <Theme> is not used on purpose. It marks <html>, which recolours the rest of the shop and would
 * overwrite the owner app's light or dark setting. The built CSS only needs this attribute.
 * After changing theme.ts, run `astryx theme build lib/shop-theme/theme.ts`.
 */
export function ShopTheme({ children }: { children: ReactNode }) {
  return <div data-astryx-theme="mythic">{children}</div>;
}
