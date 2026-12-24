import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { ProductForm } from "@/components/product-form";
import { Head } from "@/components/ui";

export const metadata = { title: "Add product" };

export default function NewProduct() {
  return (
    <div className="max-w-2xl space-y-4">
      <div><Link href="/app/products" className="back"><ChevronLeft className="size-5" aria-hidden="true" />Products</Link><Head title="Add product" /></div>
      <section className="card space-y-4"><h2>Basic information and pricing</h2><ProductForm /></section>
      <p className="text-sm text-soft">Next you add photos, colours and stock.</p>
    </div>
  );
}
