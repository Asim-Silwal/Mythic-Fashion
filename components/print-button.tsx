"use client";

import { Printer } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// On phones, Print bill opens the share menu with the label as an A5 PDF, so it can go to Print,
// WhatsApp, Files or a printer's app. (iPhones ignore window.print(), above all from the Home Screen.)
// The PDF is fetched when the page opens: the share menu must open straight from the tap.
const isPhone = () => /iPhone|iPad|iPod|Android/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

function useLabelFile(id: string, name: string) {
  const [file, setFile] = useState<File | null>(null);
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    if (!isPhone()) return;
    setPhone(true);
    let live = true;
    fetch(`/bill/${id}/pdf`).then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((b) => { const f = new File([b], `${name}.pdf`, { type: "application/pdf" }); if (live && navigator.canShare?.({ files: [f] })) setFile(f); })
      .catch(() => {});
    return () => { live = false; };
  }, [id, name]);
  return { file, phone };
}

async function share(file: File, name: string) {
  try { await navigator.share({ files: [file], title: name }); }
  catch (e) { if ((e as Error).name !== "AbortError") throw e; } // closing the menu is fine
}

const icon = <Printer className="size-5" aria-hidden="true" />;

/** On the label page: share the PDF on phones, the print window elsewhere */
export function PrintButton({ id, name }: { id: string; name: string }) {
  const { file, phone } = useLabelFile(id, name);
  const busy = useRef(false);
  async function print() {
    if (busy.current) return;
    busy.current = true;
    try {
      if (file) await share(file, name);
      else if (phone) window.open(`/bill/${id}/pdf`, "_blank") ?? (location.href = `/bill/${id}/pdf`);
      else window.print();
    } catch { location.href = `/bill/${id}/pdf`; }
    finally { busy.current = false; }
  }
  return <button className="btn-main" onClick={print}>{icon}Print bill</button>;
}

/** On the order page: share the PDF straight away on phones, else open the label page */
export function PrintBillLink({ id, name, className }: { id: string; name: string; className: string }) {
  const { file } = useLabelFile(id, name);
  return (
    <Link href={`/bill/${id}`} className={className}
      onClick={(e) => { if (!file) return; e.preventDefault(); share(file, name).catch(() => { location.href = `/bill/${id}`; }); }}>
      {icon}Print bill
    </Link>
  );
}
