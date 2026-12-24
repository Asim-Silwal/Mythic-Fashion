const bar = "rounded-2xl bg-line";
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse space-y-4 md:space-y-6">
      <div className="h-11 w-48 rounded-xl bg-line" /><div className={`h-64 xl:h-36 ${bar}`} />
      <div className="grid gap-4 md:gap-6 xl:grid-cols-3"><div className={`h-96 xl:order-2 ${bar}`} /><div className={`h-96 xl:col-span-2 ${bar}`} /></div>
    </div>
  );
}
