import { Download } from "lucide-react";
import { MoneyPanel } from "@/components/dash/money";
import { PeriodPicker } from "@/components/period-picker";
import { SectionHead } from "@/components/section-tabs";
import { periodRange, showDay, today } from "@/lib/format";
import { loadMoney } from "@/lib/overview";

export const metadata = { title: "Finances" };

export default async function Finances({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const r = periodRange(await searchParams), dates: Record<string, string> = r.period === "custom" ? { period: "custom", from: r.from, to: r.to } : { period: r.period };
  const money = await loadMoney(r);
  return (
    <div className="space-y-4 md:space-y-6">
      <SectionHead section="Finances" current="/app/finances" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1"><PeriodPicker base="/app/finances" period={r.period} from={r.from} to={r.to} today={today()} /></div>
        <a href={`/api/report?${new URLSearchParams(dates)}`} download className="btn-plain"><Download className="size-5" aria-hidden="true" />Report</a>
      </div>
      <section aria-label="Profit and cash" className="card"><MoneyPanel m={money} dates={r.from === r.to ? showDay(r.from) : `${showDay(r.from)} to ${showDay(r.to)}`} /></section>
    </div>
  );
}
