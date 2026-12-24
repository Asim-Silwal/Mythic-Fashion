"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { savePref } from "@/lib/prefs";
import { useSheetDrag } from "@/lib/sheet-drag";

type Part = { id: string; title: string; short: string; node: ReactNode };

/** The overview, then the dashboard's sections in the owner's own order, with a bar that stays in view to jump between them. `saved` is a list of ids; a "-" in front hides one. */
export function Board({ parts, saved, dates, children }: { parts: Part[]; saved: string; dates: ReactNode; children: ReactNode }) {
  const read = (s: string) => {
    const known = s.split(",").map((x) => ({ id: x.replace("-", ""), on: !x.startsWith("-") })).filter((x) => parts.some((p) => p.id === x.id));
    return [...known, ...parts.filter((p) => !known.some((k) => k.id === p.id)).map((p) => ({ id: p.id, on: true }))];
  };
  const [list, setList] = useState(() => read(saved));
  const [note, setNote] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useSheetDrag(dialog);
  const save = async (next: typeof list) => {
    setList(next);
    setNote((await savePref("board", next.map((x) => (x.on ? x.id : `-${x.id}`)).join(","))) ? "Saved on this device." : "Could not save. Check your connection, then try again.");
  };
  const move = (i: number, by: number) => { const next = [...list]; [next[i], next[i + by]] = [next[i + by], next[i]]; save(next); };
  const part = (id: string) => parts.find((p) => p.id === id)!;
  const on = list.filter((x) => x.on), ids = ["overview", ...on.map((x) => x.id)].join();
  const [here, setHere] = useState("overview");
  useEffect(() => {
    const look = () => setHere(ids.split(",").findLast((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? 1e4) < innerHeight * 0.4) ?? "overview");
    look();
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, [ids]);
  return (
    <>
      <div className="contents xl:sticky xl:top-0 xl:z-10 xl:-mx-8 xl:flex xl:items-center xl:justify-between xl:gap-4 xl:bg-paper/95 xl:px-8 xl:py-3 xl:backdrop-blur">
        <div className="order-1 xl:order-2">{dates}</div>
        <nav aria-label="On this page" className="sticky top-11 z-10 order-2 -mx-4 overflow-x-auto bg-paper/95 px-4 py-2 backdrop-blur md:top-0 md:mx-0 md:px-0 xl:static xl:order-1 xl:bg-transparent xl:p-0 xl:backdrop-blur-none" style={{ scrollbarWidth: "none" }}>
          <ul className="flex w-max gap-1">{[{ id: "overview", short: "Overview" }, ...on.map((x) => part(x.id))].map((p) => (
            <li key={p.id}><a href={`#${p.id}`} aria-current={here === p.id ? "true" : undefined} className="press inline-flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-semibold text-soft hover:text-ink aria-[current]:border-sun aria-[current]:text-ink">{p.short}</a></li>
          ))}</ul>
        </nav>
      </div>
      <div id="overview" className="dash-part order-3">{children}</div>
      {on.map(({ id }) => <section key={id} id={id} aria-label={part(id).title} className="dash-part order-3 border-t border-line py-8 md:py-10">{part(id).node}</section>)}
      {!on.length && <p className="order-3 py-10 text-center text-soft">The other sections are hidden. Choose Arrange at the top to bring some back.</p>}
      <dialog ref={dialog} id="arrange" aria-labelledby="arrange-title" onClick={(e) => e.target === dialog.current && dialog.current?.close()} className="bg-card p-5 text-ink md:m-auto md:w-[min(28rem,calc(100vw-2rem))] md:rounded-3xl">
        <h2 id="arrange-title" className="text-xl">Arrange the dashboard</h2>
        <p className="mt-1 text-sm text-soft">The overview always comes first. Untick a section to hide it, or use the arrows to move it.</p>
        <ul className="my-3 divide-y divide-line">
          {list.map((x, i) => (
            <li key={x.id} className="flex min-h-13 items-center gap-1">
              <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" className="size-5 accent-brand-ink" checked={x.on} onChange={() => save(list.map((y) => (y.id === x.id ? { ...y, on: !y.on } : y)))} />{part(x.id).title}</label>
              <button type="button" disabled={!i} onClick={() => move(i, -1)} aria-label={`Move ${part(x.id).title} up`} className="press grid size-11 place-items-center rounded-xl hover:bg-sunken disabled:opacity-30"><ArrowUp className="size-5" aria-hidden="true" /></button>
              <button type="button" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${part(x.id).title} down`} className="press grid size-11 place-items-center rounded-xl hover:bg-sunken disabled:opacity-30"><ArrowDown className="size-5" aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
        <p role="status" className="min-h-5 text-sm text-soft">{note}</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <button type="button" className="btn-plain" onClick={() => save(parts.map((p) => ({ id: p.id, on: true })))}>Start over</button>
          <button type="button" className="btn-main" onClick={() => dialog.current?.close()}>Done</button>
        </div>
      </dialog>
    </>
  );
}
