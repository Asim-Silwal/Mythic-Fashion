import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Keeps the login fresh and sends signed-out visitors to /login (except on the shop pages).
export async function proxy(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return new NextResponse("Setup needed: copy .env.example to .env.local, add your Supabase URL and key, then restart.", { status: 503 });

  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  // getClaims checks the sign-in token locally against Supabase's public key (cached),
  // instead of a network round trip to Supabase on every page. Expired tokens are still refreshed.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims?.sub;
  const path = req.nextUrl.pathname;
  const onLogin = path === "/login";
  const open = onLogin || path === "/login/forgot" || path === "/login/reset"; // asking for, and opening, a password reset link
  if (!user && !open && !isShop(path)) return go("/login");
  if (user && onLogin) return go("/app/dashboard");
  return res;

  function go(path: string) {
    const r = NextResponse.redirect(new URL(path, req.url));
    res.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  }
}

/** The shop website: open to everyone. The owner's session still refreshes here, for the owner preview. */
function isShop(path: string) {
  return path === "/" || path === "/shop" || path.startsWith("/shop/") || path.startsWith("/p/") || path === "/checkout"
    || path.startsWith("/api/shop/");
}

// Logo and icon files stay public, so the sign-in page and browser tab can show them.
// Customer tracking and review pages (/track/..., /review/...) are public too: each link has its own secret code.
// So is the Pick & Drop webhook (/api/pnd/webhook): it checks its own secret key.
// Google Search Console reads its verification file (/google….html) without signing in.
export const config = { matcher: ["/((?!_next/|brand/|track/|review/|api/pnd/webhook|google[0-9a-f]+\\.html|sw.js|icon.png|apple-icon.png|manifest.webmanifest).*)"] };
