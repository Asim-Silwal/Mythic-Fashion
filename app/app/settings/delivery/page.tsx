import { saveFreeDelivery } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { CopyField } from "@/components/copy-field";
import { SectionHead } from "@/components/section-tabs";
import { Rupees } from "@/components/ui";
import { rs } from "@/lib/format";
import { pndConfig } from "@/lib/pnd";
import { db, load } from "@/lib/supabase";
import type { Business } from "@/lib/types";

export const metadata = { title: "Delivery settings" };

export default async function DeliverySettings() {
  const shop = await load<Business & { free_delivery_min: number }>((await db()).from("businesses").select("*").single());
  return (
    <div className="space-y-4 md:space-y-6">
      <SectionHead section="Settings" current="/app/settings/delivery" />
      <div className="grid gap-4 md:gap-6 lg:grid-cols-2 lg:items-start">
      <section className="card space-y-3">
        <h2>Free delivery</h2>
        <ActionForm action={saveFreeDelivery} hidden={{ business: shop.id }} submit="Save" key={shop.free_delivery_min}>
          <Rupees label="Free in Kathmandu Valley from" name="free_delivery_min" defaultValue={shop.free_delivery_min} required
            hint={`Orders of ${rs(shop.free_delivery_min)} or more inside the Valley ship free. Outside the Valley, Pick & Drop's rate applies.`} />
        </ActionForm>
      </section>
      {pndConfig() ? (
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
      ) : (
        <section className="card space-y-2"><h2>Pick &amp; Drop</h2><p className="text-soft">Not connected. Add your Pick &amp; Drop API key in Vercel to book parcels and follow them from here.</p></section>
      )}
      </div>
    </div>
  );
}
