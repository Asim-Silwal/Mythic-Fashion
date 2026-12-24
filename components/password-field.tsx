"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";

/** A password field with an eye button inside it that shows or hides what was typed. */
export function PasswordField({ label, ...props }: { label: string } & Omit<ComponentProps<"input">, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <label className="block min-w-0">
      <span className="label">{label}</span>
      <span className="relative block">
        <input className="field pr-14" type={shown ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} {...props} />
        <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown}
          aria-label={shown ? "Hide password" : "Show password"}
          className="press absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-xl text-soft hover:text-ink">
          {shown ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
        </button>
      </span>
    </label>
  );
}
