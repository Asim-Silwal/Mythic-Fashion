import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/supabase";
import { findArea, PndError, pndRate } from "@/lib/pnd";

// Pick & Drop's delivery charge for an area picked as "AREA · BRANCH"
export async function GET(req: NextRequest) {
  const user = (await (await db()).auth.getClaims()).data?.claims?.sub;
  if (!user) return NextResponse.json({ error: "Please sign in again" }, { status: 401 });
  try {
    const area = await findArea(req.nextUrl.searchParams.get("area") ?? "");
    if (!area) return NextResponse.json({ error: "Pick a delivery area from the list." }, { status: 400 });
    return NextResponse.json({ ...area, amount: await pndRate(area.branch, area.area) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof PndError ? e.message : "Could not get the delivery charge" }, { status: 502 });
  }
}
