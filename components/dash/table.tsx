"use client";

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Package, Search } from "lucide-react";
import { useState, type ReactNode } from "react";
import { photoUrl } from "@/lib/shop";

/** Search, sort and pages for a table whose rows are already on the page */
export function useTable<T, K extends string>(rows: T[], { text, by, first, size }: { text: (row: T) => string; by: Record<K, (row: T) => number | string>; first: [NoInfer<K>, 1 | -1]; size: number }) {
  const [q, setQ] = useState(""), [[key, dir], setSort] = useState<[K, 1 | -1]>(first), [at, setAt] = useState(0);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = rows.filter((r) => { const t = text(r).toLowerCase(); return words.every((w) => t.includes(w)); })
    .sort((a, b) => { const x = by[key](a), y = by[key](b); return (typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y)) * dir; });
  const pages = Math.max(1, Math.ceil(found.length / size)), page = Math.min(at, pages - 1);
  return {
    q, find: (v: string) => { setQ(v); setAt(0); }, key, dir, page, pages, go: setAt, size, total: found.length, view: found.slice(page * size, (page + 1) * size),
    // Names start from A, numbers from the biggest
    sort: (k: K) => { setSort(k === key ? [k, dir === 1 ? -1 : 1] : [k, rows.length && typeof by[k](rows[0]) === "string" ? 1 : -1]); setAt(0); },
  };
}
type Table<K extends string> = { key: K; dir: 1 | -1; sort: (k: K) => void };

export function Th<K extends string>({ t, k, children, className = "", right }: { t: Table<K>; k: K; children: ReactNode; className?: string; right?: boolean }) {
  const on = t.key === k, Icon = !on ? ChevronsUpDown : t.dir === 1 ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={on ? (t.dir === 1 ? "ascending" : "descending") : "none"} className={`${right ? "text-right" : "text-left"} ${className}`}>
      <button type="button" onClick={() => t.sort(k)} className={`inline-flex min-h-11 items-center gap-1 font-semibold hover:text-ink ${on ? "text-ink" : ""}`}>{children}<Icon className={`size-3.5 ${on ? "" : "opacity-50"}`} aria-hidden="true" /></button>
    </th>
  );
}

export const Find = ({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) => (
  <label className="relative block w-full sm:w-64">
    <span className="sr-only">{label}</span>
    <Search className="pointer-events-none absolute left-3.5 top-3 size-5 text-soft" aria-hidden="true" />
    <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} className="field min-h-11 py-1.5 pl-11 text-sm" />
  </label>
);

export function Pager({ t, noun }: { t: { page: number; pages: number; total: number; size: number; go: (n: number) => void }; noun: string }) {
  if (t.pages < 2) return null;
  const move = "press grid size-11 place-items-center rounded-xl border border-line hover:bg-card disabled:opacity-35";
  return (
    <div className="flex items-center justify-between gap-3 pt-3 text-sm text-soft">
      <p role="status">{t.page * t.size + 1} to {Math.min(t.total, (t.page + 1) * t.size)} of {t.total} {noun}</p>
      <div className="flex gap-2">
        <button type="button" className={move} disabled={!t.page} onClick={() => t.go(t.page - 1)} aria-label={`Earlier ${noun}`}><ChevronLeft className="size-5" aria-hidden="true" /></button>
        <button type="button" className={move} disabled={t.page === t.pages - 1} onClick={() => t.go(t.page + 1)} aria-label={`More ${noun}`}><ChevronRight className="size-5" aria-hidden="true" /></button>
      </div>
    </div>
  );
}

export const Thumb = ({ photo, className }: { photo: string | null; className: string }) =>
  photo ? <img src={photoUrl(photo)} alt="" loading="lazy" className={`${className} shrink-0 rounded-xl bg-sunken object-cover`} />
    : <span className={`${className} grid shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink`}><Package className="size-5" aria-hidden="true" /></span>;

/** A section's heading: what it is, what it says, and what you can do there */
export const SectionHead = ({ title, about, children }: { title: string; about: ReactNode; children?: ReactNode }) => (
  <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
    <div><h2 className="text-[1.75rem] leading-tight tracking-[-0.02em]">{title}</h2><p className="mt-1 text-soft">{about}</p></div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </div>
);
