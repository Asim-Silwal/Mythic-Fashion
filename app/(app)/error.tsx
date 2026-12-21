"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card mx-auto max-w-md space-y-4 py-10 text-center">
      <h1>This page could not load</h1>
      <p className="text-soft">Check your internet connection. Nothing you saved earlier is lost.</p>
      <button className="btn-main" onClick={reset}>Try again</button>
    </div>
  );
}
