import { NextResponse } from "next/server";
import { prefCookie, PREFS, type Pref } from "@/lib/prefs";

export async function POST(req: Request) {
  const { key, value } = (await req.json().catch(() => ({}))) as { key?: string; value?: unknown };
  if (!key || !Object.hasOwn(PREFS, key) || typeof value !== "string" || !PREFS[key as Pref].test(value)) return new NextResponse(null, { status: 400 });
  const res = new NextResponse(null, { status: 204 });
  res.cookies.set(prefCookie(key as Pref), value, { path: "/", maxAge: 31536000, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  return res;
}
