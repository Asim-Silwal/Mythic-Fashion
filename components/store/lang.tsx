"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useTransition, type ReactNode } from "react";
import { LANG_COOKIE, money, num, translate, type Key, type Lang } from "@/lib/i18n";

const LangContext = createContext<Lang>("en");

export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

/** Words, numbers and rupees in the visitor's language, for client components */
export function useT() {
  const lang = useContext(LangContext);
  return {
    lang,
    t: (k: Key, v?: Record<string, string | number>) => translate(lang, k, v),
    money: (n: number) => money(lang, n),
    num: (n: number) => num(lang, n),
  };
}

/** EN | नेपाली, remembered for a year */
export function LangSwitch() {
  const { lang, t } = useT();
  const router = useRouter();
  const [busy, start] = useTransition();
  const pick = (l: Lang) => {
    if (l === lang) return;
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    start(() => router.refresh());
  };
  const other: Lang = lang === "en" ? "ne" : "en";
  return (
    <>
      {/* Phones: one button that switches to the other language, so the shop name keeps its room */}
      <button type="button" lang={other} onClick={() => pick(other)} aria-label={`${t("language")}: ${other === "ne" ? "नेपाली" : "English"}`}
        className={`press min-h-11 rounded-xl bg-sunken px-3 text-sm font-semibold sm:hidden ${busy ? "opacity-60" : ""}`}>
        {other === "ne" ? "नेपाली" : "EN"}
      </button>
      <div role="group" aria-label={t("language")} className={`hidden rounded-xl bg-sunken p-1 text-sm font-semibold sm:flex ${busy ? "opacity-60" : ""}`}>
        {(["en", "ne"] as const).map((l) => (
          <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => pick(l)}
            className={`min-h-9 rounded-lg px-2.5 ${lang === l ? "bg-card text-ink shadow-[var(--shadow)]" : "text-soft"}`}>
            {l === "en" ? "EN" : "नेपाली"}
          </button>
        ))}
      </div>
    </>
  );
}
