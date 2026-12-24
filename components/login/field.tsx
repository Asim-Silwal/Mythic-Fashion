"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type ComponentProps } from "react";

/** A field whose label moves up out of the way. Passwords get an eye button to show what was typed. */
export function TagField({ label, type = "text", ...props }: { label: string } & Omit<ComponentProps<"input">, "placeholder" | "id">) {
  const id = useId(), secret = type === "password";
  const [shown, setShown] = useState(false);
  return (
    <div className="tag-field">
      <input id={id} type={secret && shown ? "text" : type} placeholder=" " autoCapitalize="none" autoCorrect="off" spellCheck={false} {...props} className={secret ? "pr-14" : undefined} />
      <label htmlFor={id}>{label}</label>
      {secret && (
        <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label={shown ? "Hide password" : "Show password"}>
          {shown ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
        </button>
      )}
    </div>
  );
}
