import { cookies } from "next/headers";
import { isLang, LANG_COOKIE, money, translate, type Key, type Lang } from "@/lib/i18n";

/** The visitor's chosen language (English unless they picked नेपाली) */
export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : "en";
}

/** Words and rupees for a server page in the visitor's language */
export async function getT() {
  const lang = await getLang();
  return { lang, t: (k: Key, v?: Record<string, string | number>) => translate(lang, k, v), money: (n: number) => money(lang, n) };
}
