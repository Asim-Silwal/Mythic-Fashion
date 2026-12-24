"use client";

import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { useState } from "react";
import { TAG, type ProductTag } from "@/lib/shop";
import type { StoreProduct } from "@/lib/store";
import { useT } from "./lang";
import { ProductGrid } from "./product";
import { ShopTheme } from "./theme";

type Sort = "shop" | "low" | "high";

/** A product list with quick filters for the tags the shop has really given its products, and sorting on the shop pages */
export function ProductTabs({ products, sortable }: { products: StoreProduct[]; sortable?: boolean }) {
  const { t } = useT();
  const [tag, setTag] = useState<ProductTag | null>(null);
  const [sort, setSort] = useState<Sort>("shop");
  // Filters only help once there is something to narrow down
  const tags = products.length < 5 ? [] : (Object.keys(TAG) as ProductTag[]).filter((k) => products.some((p) => p.tag === k));
  const list = tag ? products.filter((p) => p.tag === tag) : products;
  const shown = sort === "shop" ? list : [...list].sort((a, b) => (sort === "low" ? a.price - b.price : b.price - a.price));
  const canSort = sortable && products.length > 1;
  return (
    <>
      {(tags.length > 0 || canSort) && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          {tags.length > 0 && (
            <ShopTheme><SegmentedControl label={t("filter")} size="lg" value={tag ?? "all"} onChange={(v) => setTag(v === "all" ? null : v as ProductTag)} className="shop-segments">
              {(["all", ...tags] as const).map((k) => <SegmentedControlItem key={k} value={k} label={k === "all" ? t("filterAll") : t(`tag_${k}`)} />)}
            </SegmentedControl></ShopTheme>
          )}
          {canSort && (
            <div className="ml-auto w-44">
              <ShopTheme><Selector label={t("sort")} isLabelHidden size="lg" value={sort} onChange={(v) => setSort(v as Sort)}
                options={[{ value: "shop", label: t("sortShop") }, { value: "low", label: t("sortLow") }, { value: "high", label: t("sortHigh") }]} /></ShopTheme>
            </div>
          )}
        </div>
      )}
      <ProductGrid products={shown} />
    </>
  );
}
