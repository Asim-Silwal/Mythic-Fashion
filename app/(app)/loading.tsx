export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse space-y-4">
      <div className="h-10 w-40 rounded-xl bg-line" /><div className="h-44 rounded-2xl bg-line" />
      <div className="h-28 rounded-2xl bg-line" /><div className="h-28 rounded-2xl bg-line" />
    </div>
  );
}
