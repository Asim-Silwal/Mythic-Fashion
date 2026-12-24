import { NextResponse, type NextRequest } from "next/server";
import { RESET_COOKIE } from "@/lib/reset";
import { db } from "@/lib/supabase";

// The link in the reset email lands here. Its code works once, and only in the browser that asked for it.
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const { error } = code ? await (await db()).auth.exchangeCodeForSession(code) : { error: true };
  if (error) return NextResponse.redirect(new URL("/login/forgot?expired=1", req.url));
  const res = NextResponse.redirect(new URL("/login/new-password", req.url));
  res.cookies.set(RESET_COOKIE, "1", { path: "/", maxAge: 900, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  return res;
}
