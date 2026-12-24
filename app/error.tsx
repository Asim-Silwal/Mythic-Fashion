"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main data-theme="light" data-shop className="flex min-h-dvh flex-col items-center justify-center bg-paper px-5 text-center text-ink" style={{ colorScheme: "light" }}>
      <img src="/brand/mark.png" alt="" width={56} height={56} className="size-14 rounded-xl" />
      <h1 className="mt-6">This page did not load</h1>
      <p className="mt-2 max-w-sm text-soft">Check your connection, then try again. Your cart is saved on this device.</p>
      <button type="button" onClick={reset} className="btn-main mt-6">Try again</button>
    </main>
  );
}
