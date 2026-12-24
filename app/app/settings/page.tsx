import { Download } from "lucide-react";
import { saveShop, setBalance, signOut } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ThemePicker } from "@/components/theme";
import { CopyField } from "@/components/copy-field";
import { NotificationsCard } from "@/components/notifications-card";
import { pndConfig } from "@/lib/pnd";
import { Field, Head, Rupees } from "@/components/ui";
import { rs } from "@/lib/format";
import { db, load } from "@/lib/supabase";
import type { Account, Business } from "@/lib/types";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const d = await db();
  const [shop, customers, balances] = await Promise.all([
    load<Business>(d.from("businesses").select("*").single()),
    d.from("customers").select("id", { count: "exact", head: true }).then((r) => r.count ?? 0),
    load<{ account: Account; balance: number }[]>(d.from("account_balances").select("*")),
  ]);
  return (
    <div className="space-y-4">
      <Head title="Settings" />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="space-y-4">
      <section className="card space-y-4">
        <h2>Shown on your bills</h2>
        <ActionForm action={saveShop} submit="Save shop details" hidden={{ business: shop.id }} done="Saved." key={JSON.stringify(shop)}>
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
      <NotificationsCard />
      {pndConfig() && (
        <section className="card space-y-3" aria-labelledby="sync-title">
          <h2 id="sync-title">Pick &amp; Drop status updates</h2>
          <p className="text-soft">Once set up, Pick &amp; Drop tells the app when a parcel is picked up, delivered or returned, and the order moves by itself. Delivered COD cash shows as ready to withdraw.</p>
          <CopyField label="Webhook URL" path={`/api/pnd/webhook?key=${shop.pnd_webhook_key}`} secret="key=" />
          <ol className="list-decimal space-y-1 pl-5 text-sm text-soft">
            <li>In your Pick &amp; Drop dashboard, open <strong className="text-ink">Webhook Integration</strong>.</li>
            <li>Under Status Change Event Webhook, paste this address as the <strong className="text-ink">Base URL</strong>. For the Webhook Secret, type any word you like.</li>
            <li>Switch it from Disabled to on, then press <strong className="text-ink">Save</strong>.</li>
          </ol>
          <p className="text-sm text-soft">Keep this address private: it can move your orders. Orders also update when you open them.</p>
        </section>
      )}
      <section className="card hidden space-y-3 md:block"><h2>Appearance</h2><ThemePicker /></section>
      <form action={signOut} className="hidden md:block"><button className="btn-plain w-full">Sign out</button></form>
      </div>
      <div className="space-y-4">
      {(["my_bank", "pd_available"] as const).map((a) => {
        const now = balances.find((b) => b.account === a)!.balance;
        const name = a === "my_bank" ? "My Bank" : "Pick & Drop (available)";
        return (
          <section key={a} className="card space-y-4">
            <h2>{name}: {rs(now)}</h2>
            <p className="text-soft">Type the real balance to set your starting amount or fix a difference. The change is added to your transaction list.</p>
            <ActionForm action={setBalance} submit="Update balance" hidden={{ account: a }} done="Balance updated."
              confirm={{ title: `Update ${name}?`, body: "The difference is recorded as a transaction.", yes: "Update" }}>
              <Rupees label="Real balance" name="balance" required />
              <Field label="Note (optional)" name="note" />
            </ActionForm>
          </section>
        );
      })}
      </div>
      </div>
    </div>
  );
}
