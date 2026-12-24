"use client";

import dynamic from "next/dynamic";

// Small line drawings that answer the pointer. Only fetched by the pages that show one, and only decoration.
export const EmptyBasket = dynamic(() => import("@lucasmarkes/hairline/react").then((m) => m.Basket), { ssr: false });
export const LostPage = dynamic(() => import("@lucasmarkes/hairline/react").then((m) => m.Query), { ssr: false });
