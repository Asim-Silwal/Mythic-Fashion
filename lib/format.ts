const num = new Intl.NumberFormat("en-IN");

export function rs(n: number) {
  return `${n < 0 ? "−" : ""}Rs ${num.format(Math.abs(n))}`;
}

const TZ = "Asia/Kathmandu";

/** Today in Nepal as YYYY-MM-DD */
export function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function addDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Nepal calendar day of a timestamp */
export function dayOf(ts: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(ts));
}

export function showDay(day: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${day}T00:00:00Z`));
}

export function showTime(ts: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ })
    .format(new Date(ts));
}

export const orderNo = (n: number) => `ME-${String(n).padStart(4, "0")}`;

/** Short money for chart axes: 12K, 1.5L (lakh) */
export function short(n: number) {
  const a = Math.abs(n), sign = n < 0 ? "−" : "";
  const trim = (x: number) => String(Math.round(x * 10) / 10);
  return sign + (a >= 100000 ? `${trim(a / 100000)}L` : a >= 10000 ? `${trim(a / 1000)}K` : num.format(a));
}

export const usd = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

export const PERIODS = [["today", "Today"], ["week", "This week"], ["month", "This month"], ["last-month", "Last month"], ["year", "This year"]] as const;
export type Period = (typeof PERIODS)[number][0] | "custom";

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const monthStart = (day: string, back = 0) => {
  const d = new Date(`${day.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - back);
  return d.toISOString().slice(0, 10);
};
const isDay = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Dates for a dashboard period, the period to compare with, and where the chart starts. Weeks start on Sunday. */
export function periodRange(sp: { period?: string; from?: string; to?: string }) {
  const t = today();
  let period = (PERIODS.find(([p]) => p === sp.period)?.[0] ?? "month") as Period;
  let from = monthStart(t), to = t;
  if (sp.period === "custom" && isDay(sp.from) && isDay(sp.to)) {
    period = "custom";
    [from, to] = [sp.from!, sp.to!].sort();
    if (to > t) to = t;
    if (from > to) from = to;
    if (daysBetween(from, to) > 1095) from = addDays(to, -1095);
  } else if (period === "today") from = t;
  else if (period === "week") from = addDays(t, -new Date(`${t}T00:00:00Z`).getUTCDay());
  else if (period === "last-month") { from = monthStart(t, 1); to = addDays(monthStart(t), -1); }
  else if (period === "year") from = `${t.slice(0, 4)}-01-01`;

  const length = daysBetween(from, to) + 1;
  let prevTo = addDays(from, -1), prevFrom = addDays(from, -length);
  if (period === "month" || period === "last-month") {
    // Compare with the same days of the month before
    const end = prevTo;
    prevFrom = monthStart(from, 1);
    prevTo = period === "month" ? [addDays(prevFrom, length - 1), end].sort()[0] : end;
  }
  if (period === "week") [prevFrom, prevTo] = [addDays(from, -7), addDays(to, -7)];
  if (period === "year") {
    const last = (d: string) => `${Number(d.slice(0, 4)) - 1}${d.slice(4) === "-02-29" ? "-02-28" : d.slice(4)}`;
    [prevFrom, prevTo] = [last(from), last(to)];
  }
  const versus = { today: "yesterday", week: "the same days last week", month: "the same days last month", "last-month": "the month before", year: "the same days last year", custom: "the period before" }[period];
  return { period, from, to, prevFrom, prevTo, versus, chartFrom: length < 7 ? addDays(to, -13) : from };
}

/** crypto.randomUUID is missing on plain-http pages, e.g. when testing from a phone on the same Wi-Fi */
export function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
