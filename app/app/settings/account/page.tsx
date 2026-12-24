import Link from "next/link";
import { signOut } from "@/app/actions";
import { NotificationsCard } from "@/components/notifications-card";
import { SectionHead } from "@/components/section-tabs";
import { ThemePicker } from "@/components/theme";
import { db } from "@/lib/supabase";

export const metadata = { title: "Account" };

export default async function AccountSettings() {
  const { data } = await (await db()).auth.getClaims();
  return (
    <div className="space-y-4 md:space-y-6">
      <SectionHead section="Settings" current="/app/settings/account" />
      <div className="grid gap-4 md:gap-6 lg:grid-cols-2 lg:items-start">
        <section className="card space-y-4">
          <div><h2>Sign-in and security</h2><p className="break-words text-soft">{data?.claims.email}</p></div>
          <Link href="/login/forgot" className="btn-plain w-full">Change password by email</Link>
          <form action={signOut}><button className="btn-plain w-full">Sign out</button></form>
        </section>
        <NotificationsCard />
        <section className="card space-y-3"><h2>Appearance</h2><ThemePicker /></section>
      </div>
    </div>
  );
}
