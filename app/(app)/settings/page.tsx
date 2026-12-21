import { saveShop, setBalance, signOut } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ThemePicker } from "@/components/theme";
import { Field, Head, Rupees } from "@/components/ui";
import { rs } from "@/lib/format";
import { db, load } from "@/lib/supabase";
import type { Account, Business } from "@/lib/types";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const d = await db();
  const [shop, balances] = await Promise.all([
    load<Business>(d.from("businesses").select("*").single()),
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
