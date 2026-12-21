import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { PndError, pndBranches } from "@/lib/pnd";

// Every Pick & Drop branch with its areas, for the branch picker. Short keys keep it small.
export async function GET() {
  const user = (await (await db()).auth.getClaims()).data?.claims?.sub;
  if (!user) return NextResponse.json({ error: "Please sign in again" }, { status: 401 });
  try {
    const branches = (await pndBranches()).map((b) => ({ n: b.name, m: b.municipality, d: b.district, a: b.area }));
    return NextResponse.json({ branches }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof PndError ? e.message : "Could not load Pick & Drop branches" }, { status: 502 });
  }
}
