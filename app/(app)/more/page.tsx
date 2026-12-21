import { ChevronRight, LogOut } from "lucide-react";
import { signOut } from "@/app/actions";
import { MoreLinks } from "@/components/more-links";
import { ThemePicker } from "@/components/theme";
import { Head } from "@/components/ui";

export const metadata = { title: "More" };

export default function More() {
  return (
    <div className="max-w-xl space-y-4">
      <Head title="More" />
      <MoreLinks chevron={<ChevronRight className="size-5 text-soft" aria-hidden="true" />} />
      <section className="card space-y-3"><h2>Appearance</h2><ThemePicker /></section>
      <form action={signOut}><button className="btn-plain w-full"><LogOut className="size-5" aria-hidden="true" />Sign out</button></form>
    </div>
  );
}
