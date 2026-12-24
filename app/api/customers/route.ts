import { NextResponse } from "next/server";
import { csvFile } from "@/lib/csv";
import { db } from "@/lib/supabase";

// Your customer list as a spreadsheet file (opens in Excel or Google Sheets), for promotions
export async function GET() {
  const d = await db();
  const { data, error } = await d.from("customers").select("name, phone, address, orders, first_order_at, last_order_at").order("last_order_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 401 });
  const day = (t: string) => t.slice(0, 10);
  return csvFile(`mythic-customers-${new Date().toISOString().slice(0, 10)}`, [["Name", "Phone", "Location", "Orders", "First order", "Last order"],
    ...(data ?? []).map((c) => [c.name, c.phone, c.address, c.orders, day(c.first_order_at), day(c.last_order_at)])]);
}
