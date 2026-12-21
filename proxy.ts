import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Keeps the login fresh and sends signed-out visitors to /login.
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
  const { data: { user } } = await supabase.auth.getUser();
  const onLogin = req.nextUrl.pathname === "/login";
  if (!user && !onLogin) return go("/login");
  if (user && onLogin) return go("/dashboard");
  return res;

  function go(path: string) {
    const r = NextResponse.redirect(new URL(path, req.url));
    res.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  }
}

// Logo and icon files stay public, so the sign-in page and browser tab can show them
export const config = { matcher: ["/((?!_next/|brand/|icon.png|apple-icon.png|manifest.webmanifest).*)"] };
