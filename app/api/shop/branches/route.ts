import { NextResponse } from "next/server";
import { PndError, pndBranches } from "@/lib/pnd";

// Pick & Drop's branches and areas for the shop's checkout. Public: it is the courier's own list.
export async function GET() {
  try {
    const branches = (await pndBranches()).map((b) => ({ n: b.name, m: b.municipality, d: b.district, a: b.area }));
    return NextResponse.json({ branches }, { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch (e) {
    return NextResponse.json({ error: e instanceof PndError ? "Could not load delivery areas. Please try again." : "Could not load delivery areas" }, { status: 502 });
  }
}
