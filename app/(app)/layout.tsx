import { Nav } from "@/components/nav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Nav />
      <main className="px-4 pb-32 pt-5 md:pl-68 md:pr-8 md:pb-12 md:pt-8"><div className="mx-auto max-w-6xl">{children}</div></main>
    </>
  );
}
