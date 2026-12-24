/** How the owner likes the dashboard, kept in cookies on their device. Set through /api/prefs, so browsers keep them for the full year. */
export const PREFS = {
  nav: /^(small|wide)$/,
  board: /^(-?[a-z]+)(,-?[a-z]+){0,20}$/,
  period: /^[a-z-]{1,12}(:\d{4}-\d{2}-\d{2}:\d{4}-\d{2}-\d{2})?$/,
} as const;
export type Pref = keyof typeof PREFS;
export const prefCookie = (p: Pref) => `dash-${p}`;

/** True once the choice is saved */
export const savePref = (key: Pref, value: string) =>
  fetch("/api/prefs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key, value }) })
    .then((r) => r.status === 204, () => false);
