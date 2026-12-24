import { cookies } from "next/headers";
import { Shell } from "@/components/shell";
import { prefCookie } from "@/lib/prefs";
import { db } from "@/lib/supabase";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const d = await db();
  const [{ data: shop }, { data: login }, jar] = await Promise.all([d.from("businesses").select("name").limit(1).maybeSingle(), d.auth.getClaims(), cookies()]);
  return (
    <Shell shop={{ name: shop?.name ?? "Mythic Essentials", email: login?.claims.email ?? "" }} folded={jar.get(prefCookie("nav"))?.value === "small"}>{children}</Shell>
  );
}
