import { ProductsPanel } from "@/components/dash/products";
import { PeriodPicker } from "@/components/period-picker";
import { SectionHead } from "@/components/section-tabs";
import { periodRange, today } from "@/lib/format";
import { loadGoods, LOW_STOCK } from "@/lib/overview";
import { db, load } from "@/lib/supabase";
import type { Colour, Product } from "@/lib/types";

export const metadata = { title: "Product sales" };

export default async function ProductSales({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const r = periodRange(await searchParams);
  const rows = await load<(Product & { created_at: string; product_colours: Colour[] })[]>((await db()).from("products").select("*, product_colours(*)").order("sort").order("created_at"));
  const goods = (await loadGoods(r, rows)).filter((g) => g.active || g.pieces > 0);
  return (
    <div className="space-y-4 md:space-y-6">
      <SectionHead section="Products" current="/app/products/sales" />
      <PeriodPicker base="/app/products/sales" period={r.period} from={r.from} to={r.to} today={today()} />
      <section aria-label="Sales by product" className="card"><ProductsPanel goods={goods} low={LOW_STOCK} /></section>
    </div>
  );
}
