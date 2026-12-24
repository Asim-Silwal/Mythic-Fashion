export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse space-y-4">
      <div className="h-14 w-56 rounded-xl bg-line" /><div className="h-13 w-full rounded-xl bg-line" />
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_19rem]"><div className="h-[36rem] rounded-3xl bg-hero" /><div className="space-y-3">{[1, 2, 3, 4, 5].map((n) => <div key={n} className="h-14 rounded-xl bg-line" />)}</div></div>
    </div>
  );
}
