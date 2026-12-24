import { Plus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProductList, type Item } from "@/components/product-list";
import { SectionHead } from "@/components/section-tabs";
import { LOW_STOCK } from "@/lib/overview";
import { db, load } from "@/lib/supabase";
import type { Colour, Product } from "@/lib/types";

export const metadata = { title: "Products" };

export default async function Products({ searchParams }: { searchParams: Promise<{ product?: string; add?: string; show?: string }> }) {
  const { product, add, show } = await searchParams;
  // Addresses from before each product had its own page
  if (product) redirect(`/app/products/${encodeURIComponent(product)}`);
  if (add) redirect("/app/products/new");
  const d = await db();
  const [rows, sold] = await Promise.all([
    load<(Product & { product_colours: Colour[] })[]>(d.from("products").select("*, product_colours(*)").order("active", { ascending: false }).order("sort").order("created_at")),
    load<{ id: string; pieces_sold: number }[]>(d.from("product_sales").select("id, pieces_sold")),
  ]);
  const pieces = new Map(sold.map((s) => [s.id, s.pieces_sold]));
  const items: Item[] = rows.map((p) => ({
    id: p.id, name: p.name, price: p.price_per_piece, active: p.active, published: p.on_website, sold: pieces.get(p.id) ?? 0,
    photo: p.photos[0] ?? p.product_colours.find((c) => c.photo)?.photo ?? null,
    colours: p.product_colours.length, stock: p.product_colours.reduce((n, c) => n + c.stock, 0),
    out: p.product_colours.filter((c) => !c.stock).length, low: p.product_colours.filter((c) => c.stock > 0 && c.stock <= LOW_STOCK).length,
  }));
  return (
    <div className="space-y-4 md:space-y-6">
      <SectionHead section="Products" current="/app/products"><Link href="/app/products/new" className="btn-main"><Plus className="size-5" aria-hidden="true" />Add product</Link></SectionHead>
      <ProductList items={items} first={show === "low" ? "low" : "all"} key={show} />
    </div>
  );
}
