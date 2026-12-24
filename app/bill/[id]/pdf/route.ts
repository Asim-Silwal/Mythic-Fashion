import { NextResponse, type NextRequest } from "next/server";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { dayOf, orderNo, rs, showDay } from "@/lib/format";
import { coloursText, groupItems, pairs } from "@/lib/group-items";
import { billRows, collectLine, getLabel, labelFileName } from "@/lib/label";

// The parcel label as an A5 PDF. iPhones (above all the app opened from the Home Screen)
// often ignore the browser's print command; a PDF opens in the viewer, where Share → Print works.

const MM = 72 / 25.4;
const W = 148 * MM, H = 210 * MM, M = 8 * MM; // A5, 8 mm margins
const BLACK = rgb(0, 0, 0);

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const label = await getLabel((await params).id);
  if (!label) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const { o, shop, parcel } = label;

  const pdf = await PDFDocument.create();
  pdf.setTitle(labelFileName(o));
  let page = pdf.addPage([W, H]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // Helvetica can't draw every character (e.g. Devanagari): swap those for "?" instead of failing
  const clean = (s: string, f: PDFFont) => [...s.replace(/[−–—]/g, "-")].map((ch) => { try { f.encodeText(ch); return ch; } catch { return "?"; } }).join("");
  const text = (s: string, x: number, y: number, f: PDFFont, size: number) => page.drawText(clean(s, f), { x, y, size, font: f, color: BLACK });
  const width = (s: string, f: PDFFont, size: number) => f.widthOfTextAtSize(clean(s, f), size);
  const center = (s: string, y: number, f: PDFFont, size: number) => text(s, (W - width(s, f, size)) / 2, y, f, size);
  const wrap = (s: string, f: PDFFont, size: number, max: number) => {
    const lines: string[] = []; let line = "";
    for (const word of clean(s, f).split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && f.widthOfTextAtSize(next, size) > max) { lines.push(line); line = word; } else line = next;
    }
    return lines.length || line ? [...lines, line].filter(Boolean) : ["-"];
  };

  const left = M + 6 * MM, right = W - M - 6 * MM, inner = right - left;
  let y = H - M - 5 * MM;

  // Top row: order and date, logo, parcel code
  text(orderNo(o.order_no), left, y - 9, bold, 9);
  text(showDay(dayOf(o.created_at)), left, y - 20, regular, 9);
  if (parcel) {
    text("Parcel", right - width("Parcel", bold, 9), y - 9, bold, 9);
    text(parcel, right - width(parcel, regular, 9), y - 20, regular, 9);
  }
  const logoW = 30 * MM, logoH = logoW * 406 / 640;
  try {
    const png = await fetch(new URL("/brand/logo-black.png", req.url)).then((r) => r.arrayBuffer());
    page.drawImage(await pdf.embedPng(png), { x: (W - logoW) / 2, y: y - logoH, width: logoW, height: logoH });
  } catch {
    center(shop.name.toUpperCase(), y - 24, bold, 22);
  }
  y -= logoH + 5 * MM;

  // Delivered by / Received by
  const colW = (inner - 6 * MM) / 2;
  const person = (title: string, x: number, rows: [string, string][]) => {
    let py = y - 11;
    text(title.toUpperCase(), x, py, bold, 11);
    py -= 8;
    for (const [k, v] of rows) {
      const kw = width(`${k} `, bold, 10.5);
      const lines = wrap(v || "-", regular, 10.5, colW - kw);
      py -= 14;
      text(k, x, py, bold, 10.5);
      lines.forEach((l, i) => { if (i) py -= 13; text(l, x + kw, py, regular, 10.5); });
    }
    return py;
  };
  const a = person("Delivered by", left, [["Name:", shop.name], ["Location:", shop.address], ["Phone:", shop.phone]]);
  const b = person("Received by", left + colW + 6 * MM, [["Name:", o.customer_name], ["Location:", o.address], ["Phone:", o.phone]]);
  y = Math.min(a, b) - 5 * MM;

  // What the rider collects, between two rules
  const rule = (ry: number) => page.drawLine({ start: { x: left, y: ry }, end: { x: right, y: ry }, thickness: 1.5, color: BLACK });
  rule(y);
  center(collectLine(o, rs), y - 2.5 * MM - 12, bold, 13);
  y -= 2.5 * MM * 2 + 13;
  rule(y);

  // Thank-you note
  y -= 4 * MM + 10;
  center("THANK YOU FOR SHOPPING WITH US", y, bold, 10.5);
  y -= 16;
  center("PLEASE LEAVE US YOUR REVIEW AFTER USE", y, bold, 10.5);
  y -= 5 * MM;

  // Dashed frame around the label
  frame(page, M, y, W - 2 * M, H - M - y);

  // Under it, what to pack: one entry per product with its colours. A long order runs onto another page.
  const groups = groupItems(o.lines), x0 = M + 2 * MM, x1 = W - M - 2 * MM;
  const hair = (thickness: number, from = x0) => page.drawLine({ start: { x: from, y }, end: { x: x1, y }, thickness, color: BLACK });
  const room = (need: number) => { if (y - need < M) { page = pdf.addPage([W, H]); y = H - M; } };
  const money = (s: string, f: PDFFont, dy = 0) => text(s, x1 - width(s, f, 10), y - dy, f, 10);
  y -= 6 * MM + 9;
  text(`Order ${orderNo(o.order_no)}: ${pairs(groups.reduce((n, g) => n + g.quantity, 0))}`, x0, y, bold, 11);
  y -= 7;
  hair(1);
  for (const g of groups) {
    const names = wrap(`${g.quantity} × ${g.name}`, bold, 10, x1 - x0 - 80), colours = coloursText(g) ? wrap(coloursText(g), regular, 10, x1 - x0 - 80) : [];
    room((names.length + Math.max(1, colours.length)) * 13 + 12);
    y -= 14;
    money(rs(g.total), bold);
    if (g.price !== null) money(`${rs(g.price)} a pair`, regular, 13);
    [...names.map((l) => [l, bold] as const), ...colours.map((l) => [l, regular] as const)].forEach(([l, f], i) => { if (i) y -= 13; text(l, x0, y, f, 10); });
    if (names.length + colours.length < 2) y -= 13;
    y -= 6;
    hair(0.4);
  }
  const sums = billRows(o);
  room(sums.length * 14 + 10);
  y -= 2;
  for (const [k, v] of sums) {
    const f = k === "Total" ? bold : regular;
    if (k === "Total") { y -= 5; hair(1, x1 - 55 * MM); }
    y -= 13;
    text(k, x1 - 55 * MM, y, f, 10);
    money(v === "Free" ? v : rs(v), f);
  }

  const bytes = await pdf.save();
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${labelFileName(o)}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}

function frame(page: PDFPage, x: number, y: number, w: number, h: number) {
  page.drawRectangle({ x, y, width: w, height: h, borderColor: BLACK, borderWidth: 2, borderDashArray: [6, 4] });
}
