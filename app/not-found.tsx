import Link from "next/link";

export const metadata = { title: "Page not found" };

/** For links outside the shop's own pages, most often a tracking link that was not copied whole */
export default function NotFound() {
  return (
    <main data-theme="light" data-shop className="flex min-h-dvh flex-col items-center justify-center bg-paper px-5 text-center text-ink" style={{ colorScheme: "light" }}>
      <img src="/brand/mark.png" alt="" width={56} height={56} className="size-14 rounded-xl" />
      <h1 className="mt-6">We can&rsquo;t find this page</h1>
      <p className="mt-2 max-w-sm text-soft">If you followed a tracking link, check that all of it was copied, or open it again from the message we sent.</p>
      <Link href="/" className="btn-main mt-6">Go to the shop</Link>
    </main>
  );
}
