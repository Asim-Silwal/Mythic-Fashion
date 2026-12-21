"use client";

import { useState } from "react";
import { createExpense, logTopup } from "@/app/actions";
import { useEarlyInput } from "@/lib/early-input";
import { rs } from "@/lib/format";
import { ActionForm } from "./action-form";
import { Toggle } from "./charts/base";
import { Field, Rupees } from "./ui";

const PLATFORMS = ["Meta", "TikTok", "Google", "Other"];
const dec = (s: string) => { const n = Number(s.replace(/,/g, "")); return Number.isFinite(n) && n > 0 ? n : 0; };

export function TopupForm({ today, lastRate }: { today: string; lastRate: string }) {
  const [money, setMoney] = useState<"usd" | "npr">("usd");
  const [usd, setUsd] = useState(""), [rate, setRate] = useState(lastRate), [extra, setExtra] = useState("");
  const [platform, setPlatform] = useState("Meta");
  useEarlyInput({ usd: setUsd, rate: setRate, extra: setExtra });
  // Same rounding as the database: cents times rate
  const converted = Math.round((Math.round(dec(usd) * 100) * Math.round(dec(rate) * 100)) / 10000);
  const total = converted + Math.round(dec(extra));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2>Load ad money</h2><Toggle label="Currency" options={[["usd", "US dollars"], ["npr", "Rupees"]] as const} value={money} onChange={setMoney} /></div>
      {money === "npr" ? (
        <ActionForm action={createExpense} submit="Save ad spend" done="Ad spend saved." hidden={{ category: "ads" }}>
          <div className="grid grid-cols-2 gap-3"><Rupees label="Amount paid" name="amount" required /><Field label="Date" name="date" type="date" defaultValue={today} max={today} required /></div>
          <Field label="Note (optional)" name="note" placeholder="Who or what you paid for" />
        </ActionForm>
      ) : (
        <ActionForm action={logTopup} done="Top-up saved." onDone={() => { setUsd(""); setExtra(""); }} submit={total ? `Save top-up, ${rs(total)}` : "Save top-up"}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Dollars loaded" prefix="$" name="usd" inputMode="decimal" autoComplete="off" placeholder="10" value={usd} onChange={(e) => setUsd(e.target.value)} required />
            <Field label="Rate for $1" prefix="Rs" name="rate" inputMode="decimal" autoComplete="off" placeholder="147.90" value={rate} onChange={(e) => setRate(e.target.value)} required />
          </div>
          <div className="rounded-2xl bg-sun-soft p-4 text-sun-ink" aria-live="polite">
            <p className="text-sm">{dec(usd) && dec(rate) ? `$${usd} × ${rate}${dec(extra) ? ` + ${rs(Math.round(dec(extra)))} charge` : ""}` : "Leaves My Bank"}</p>
            <p className="figure mt-1.5 text-3xl">{rs(total)}</p>
          </div>
          <fieldset><legend className="label">Platform</legend><div className="grid grid-cols-4 gap-2">
            {PLATFORMS.map((p) => <label key={p} className="pick text-sm"><input type="radio" className="sr-only" name="platform" value={p} checked={platform === p} onChange={() => setPlatform(p)} />{p}</label>)}
          </div></fieldset>
          <div className="grid grid-cols-2 gap-3">
            <Rupees label="Bank charge or tax" name="extra" placeholder="0" value={extra} onChange={(e) => setExtra(e.target.value)} />
            <Field label="Date" name="date" type="date" defaultValue={today} max={today} required />
          </div>
          <Field label="Note (optional)" name="note" placeholder="Campaign name" />
        </ActionForm>
      )}
    </div>
  );
}
