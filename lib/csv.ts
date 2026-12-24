import { NextResponse } from "next/server";

const cell = (v: unknown) => {
  const s = String(v ?? "");
  const safe = typeof v !== "number" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; // stops a spreadsheet treating it as a formula
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** A spreadsheet file to download (opens in Excel or Google Sheets) */
export function csvFile(name: string, rows: unknown[][]) {
  return new NextResponse("\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
