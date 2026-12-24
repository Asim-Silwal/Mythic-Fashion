import { Download } from "lucide-react";
import { saveShop } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { SectionHead } from "@/components/section-tabs";
import { Field } from "@/components/ui";
import { db, load } from "@/lib/supabase";
import type { Business } from "@/lib/types";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const d = await db();
  const [shop, customers] = await Promise.all([
    load<Business>(d.from("businesses").select("*").single()),
    d.from("customers").select("id", { count: "exact", head: true }).then((r) => r.count ?? 0),
  ]);
  return (
    <div className="space-y-4 md:space-y-6">
      <SectionHead section="Settings" current="/app/settings" />
      <div className="grid gap-4 md:gap-6 lg:grid-cols-2 lg:items-start">
      <section className="card space-y-4">
        <div><h2>Store information</h2><p className="text-sm text-soft">Printed on your bills.</p></div>
        <ActionForm action={saveShop} submit="Save shop details" hidden={{ business: shop.id }} key={JSON.stringify(shop)}>
          <Field label="Shop name" name="name" defaultValue={shop.name} required />
          <Field label="Phone" name="phone" type="tel" defaultValue={shop.phone} />
          <Field label="Address" name="address" defaultValue={shop.address} />
        </ActionForm>
      </section>
      <section className="card space-y-3" aria-labelledby="customers-title">
        <h2 id="customers-title">Customers</h2>
        <p className="text-soft">{customers === 1 ? "1 customer" : `${customers} customers`} saved from your orders: name, phone and location. Kept even if you delete an order. Use it for offers and promotions.</p>
        <a href="/api/customers" download className="btn-plain w-full"><Download className="size-5" aria-hidden="true" />Download customer list</a>
      </section>
      </div>
    </div>
  );
}
