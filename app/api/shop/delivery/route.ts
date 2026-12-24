import { NextResponse, type NextRequest } from "next/server";
import { findDelivery, PndError, pndRateCached } from "@/lib/pnd";

// For the checkout: is this area inside the Valley, and Pick & Drop's charge to it
export async function GET(req: NextRequest) {
  const label = (req.nextUrl.searchParams.get("area") ?? "").slice(0, 200);
  try {
    const d = await findDelivery(label);
    if (!d) return NextResponse.json({ error: "Choose your area from the list." }, { status: 400 });
    const rate = await pndRateCached(d.branch, d.area).catch(() => null);
    return NextResponse.json({ ...d, rate });
  } catch (e) {
    return NextResponse.json({ error: e instanceof PndError ? "Could not reach the courier. Please try again." : "Could not check delivery" }, { status: 502 });
  }
}
