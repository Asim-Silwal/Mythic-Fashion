"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import { toast } from "./toaster";
import type { Result } from "@/app/actions";
import { uuid } from "@/lib/format";
import { useSheetDrag } from "@/lib/sheet-drag";

type Props = {
  action: (prev: Result, data: FormData) => Promise<Result>;
  children?: ReactNode;
  submit: ReactNode;
  submitClass?: string;
  /** Button text while the action runs */
  busy?: string;
  className?: string;
  /** When set, a dialog asks this question before anything is saved */
  confirm?: { title: string; body: ReactNode; yes: string };
  hidden?: Record<string, string>;
  disabled?: boolean;
  done?: string;
  onDone?: () => void;
  /** After a successful save, fold away the section (<details>) the form sits in */
  closeOnDone?: boolean;
};

export function ActionForm({ action, children, submit, busy = "Saving…", submitClass = "btn-main w-full", className = "space-y-4", confirm, hidden, disabled, done, onDone, closeOnDone }: Props) {
  const form = useRef<HTMLFormElement>(null);
  // Fold the section away as soon as the save succeeds: the page refresh that follows may rebuild this form
  const [state, run, pending] = useActionState(async (prev: Result, data: FormData) => {
    const r = await action(prev, data);
    if (r.ok && !done) toast("Saved");
    if (r.ok && closeOnDone) form.current?.closest("details")?.removeAttribute("open");
    return r;
  }, {});
  const dialog = useRef<HTMLDialogElement>(null);
  useSheetDrag(dialog);
  // Same id until the save succeeds, so a retry or double tap never records twice
  const id = useRef("");

  useEffect(() => {
    if (!state.ok) return;
    id.current = "";
    form.current?.reset();
    onDone?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.ok]);

  function send() {
    dialog.current?.close();
    const data = new FormData(form.current!);
    id.current ||= uuid();
    data.set("id", id.current);
    startTransition(() => run(data));
  }

  return (
    <form ref={form} className={className} onSubmit={(e) => {
      e.preventDefault();
      if (pending) return;
      if (confirm) dialog.current?.showModal(); else send();
    }}>
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      {state.error && <p role="alert" className="rounded-xl bg-bad-soft px-3.5 py-3 text-sm font-medium text-bad">{state.error}</p>}
      {done && state.ok && !pending ? <p role="status" className="rounded-xl bg-good-soft px-3.5 py-3 text-sm font-medium text-good">{done}</p> : null}
      <button className={submitClass} disabled={pending || disabled}>{pending ? busy : submit}</button>
      {confirm && (
        <dialog ref={dialog} className="bg-card p-5 text-ink md:m-auto md:w-[min(26rem,calc(100vw-2rem))] md:rounded-3xl">
          <h2 className="text-xl">{confirm.title}</h2>
          <div className="mt-2 text-soft">{confirm.body}</div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button type="button" className="btn-plain" onClick={() => dialog.current?.close()}>Go back</button>
            <button type="button" className="btn-main" onClick={send}>{confirm.yes}</button>
          </div>
        </dialog>
      )}
    </form>
  );
}
