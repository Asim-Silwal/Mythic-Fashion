import { NextResponse, type NextRequest } from "next/server";
import type { Day } from "@/components/charts/trend";
import { csvFile } from "@/lib/csv";
import { periodRange } from "@/lib/format";
import { db } from "@/lib/supabase";
import type { Totals } from "@/lib/types";

const COLS = [["revenue", "Sales"], ["product_cost", "Product cost"], ["delivery_cost", "Delivery you paid"], ["packaging", "Packaging"], ["ads", "Ad spend"],
  ["fees", "Withdrawal fees"], ["other", "Other"], ["net_profit", "Net profit"], ["delivered", "Orders delivered"], ["returned", "Orders returned"]] as const;

// The dashboard's numbers for the chosen dates as a spreadsheet file: totals, each day, then each product
export async function GET(req: NextRequest) {
  const r = periodRange(Object.fromEntries(req.nextUrl.searchParams));
  const { data, error } = await (await db()).rpc("dashboard", { p_from: r.from, p_to: r.to, p_prev_from: r.prevFrom, p_prev_to: r.prevTo, p_chart_from: r.from });
  if (error) return NextResponse.json({ error: error.message }, { status: 401 });
  const x = data as { now: Totals; prev: Totals; daily: Day[]; products: { name: string; pieces: number; revenue: number; margin: number }[] };
  return csvFile(`mythic-report-${r.from}-to-${r.to}`, [
    ["Amounts in rupees", `${r.from} to ${r.to}`, `${r.prevFrom} to ${r.prevTo}`],
    ...COLS.map(([k, label]) => [label, x.now[k], x.prev[k]]),
    [], ["Day", ...COLS.map(([, label]) => label)], ...x.daily.map((d) => [d.day, ...COLS.map(([k]) => d[k])]),
    [], ["Product", "Pieces", "Sales before discounts", "Margin before other costs"], ...x.products.map((p) => [p.name, p.pieces, p.revenue, p.margin]),
  ]);
}
