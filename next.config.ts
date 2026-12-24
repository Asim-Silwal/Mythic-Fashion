import type { NextConfig } from "next";

// The app moved under /app (the shop will live at the main address).
// Old links, bookmarks and the installed home-screen app still land on the right page.
const MOVED = "dashboard|orders|accounts|ads|expenses|more|products|settings|withdrawals";

const config: NextConfig = {
  turbopack: { root: __dirname },
  agentRules: false,
  // Product photos are made small in the browser first; this leaves room for a large one
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  async redirects() {
    return [{ source: `/:page(${MOVED})/:rest*`, destination: "/app/:page/:rest*", permanent: false }];
  },
};
export default config;
