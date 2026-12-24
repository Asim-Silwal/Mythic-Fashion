import Link from "next/link";
import { NewOrder } from "@/components/new-order";
import { Empty, Head } from "@/components/ui";
import { db, load } from "@/lib/supabase";
import { pndBranches, pndConfig, pndPickupBranch } from "@/lib/pnd";
import type { Product } from "@/lib/types";

export const metadata = { title: "New order" };

export default async function Page() {
  const pnd = !!pndConfig();
  // Start loading Pick & Drop's lists now so the first area search and charge are quick
  if (pnd) { pndBranches().catch(() => {}); pndPickupBranch().catch(() => {}); }
  const products = await load<Product[]>((await db()).from("products").select("*").eq("active", true).order("created_at").order("name", { ascending: false }));
  return (
    <div className="space-y-4">
      <Head title="New order" />
      {products.length ? <NewOrder products={products} pnd={pnd} /> : <Empty>Add a product first. <Link className="link" href="/app/products">Go to Products</Link></Empty>}
    </div>
  );
}
