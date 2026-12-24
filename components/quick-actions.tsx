import { ClipboardPlus, PackagePlus, ReceiptText, Warehouse } from "lucide-react";
import Link from "next/link";

const ACTIONS = [
  ["/app/orders/new", "Create order", ClipboardPlus], ["/app/products/new", "Add product", PackagePlus],
  ["/app/products?show=low", "Update stock", Warehouse], ["/app/expenses", "Record expense", ReceiptText],
] as const;

export function QuickActions() {
  return (
    <nav aria-label="Quick actions">
      <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-4">
        {ACTIONS.map(([href, label, Icon]) => (
          <li key={href}><Link href={href} className="press flex min-h-13 items-center gap-3 rounded-xl border border-line bg-card px-3.5 text-sm font-semibold hover:border-[var(--viz-base)] sm:text-base">
            <Icon className="size-5 shrink-0 text-brand-ink" aria-hidden="true" />{label}</Link></li>
        ))}
      </ul>
    </nav>
  );
}
