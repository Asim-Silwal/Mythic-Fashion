import Link from "next/link";
import { NewOrder } from "@/components/new-order";
import { Empty, Head } from "@/components/ui";
import { db, load } from "@/lib/supabase";
import { pndBranches, pndConfig, pndPickupBranch } from "@/lib/pnd";
import type { Colour, Product } from "@/lib/types";

export const metadata = { title: "New order" };

export default async function Page() {
  const pnd = !!pndConfig();
  // Start loading Pick & Drop's lists now so the first area search and charge are quick
  if (pnd) { pndBranches().catch(() => {}); pndPickupBranch().catch(() => {}); }
  const products = await load<(Product & { product_colours: Colour[] })[]>((await db()).from("products").select("*, product_colours(*)").eq("active", true)
    .order("sort").order("created_at").order("sort", { referencedTable: "product_colours" }).order("name", { referencedTable: "product_colours" }));
  return (
    <div className="space-y-4">
      <Head title="New order" />
      {products.length ? <NewOrder products={products} pnd={pnd} /> : <Empty>Add a product first. <Link className="link" href="/app/products/new">Add a product</Link></Empty>}
    </div>
  );
}
