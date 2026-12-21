"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

const MODES = [["system", "Auto", Monitor], ["light", "Light", Sun], ["dark", "Dark", Moon]] as const;

export function ThemePicker() {
  const [mode, setMode] = useState<string>();
  useEffect(() => setMode(localStorage.theme ?? "system"), []);
  function choose(m: string) {
    setMode(m);
    if (m === "system") localStorage.removeItem("theme"); else localStorage.theme = m;
    const dark = m === "dark" || (m === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }
  return (
    <div className="seg w-full" role="group" aria-label="Appearance">
      {MODES.map(([m, label, Icon]) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => choose(m)}><Icon className="size-4" aria-hidden="true" />{label}</button>)}
    </div>
  );
}
