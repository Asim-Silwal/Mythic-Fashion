import { useEffect } from "react";

/** Picks up what was typed before the page finished loading, so live totals match the boxes. */
export function useEarlyInput(fields: Record<string, (v: string) => void>) {
  useEffect(() => {
    for (const [name, set] of Object.entries(fields)) {
      const el = document.querySelector<HTMLInputElement>(`main input[name="${name}"]`);
      if (el?.value) set(el.value);
    }
    // Runs once, when the page becomes interactive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
