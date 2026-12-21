import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/supabase";
import { PndError, searchAreas } from "@/lib/pnd";

// Suggestions for the "Delivery area" box when sending to Pick & Drop
export async function GET(req: NextRequest) {
  const user = (await (await db()).auth.getClaims()).data?.claims?.sub;
  if (!user) return NextResponse.json({ error: "Please sign in again" }, { status: 401 });
  try {
    return NextResponse.json({ areas: await searchAreas(req.nextUrl.searchParams.get("q") ?? "") });
  } catch (e) {
    return NextResponse.json({ error: e instanceof PndError ? e.message : "Could not load areas" }, { status: 502 });
  }
}
