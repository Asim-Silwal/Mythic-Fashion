import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Fraunces, Gluten } from "next/font/google";

const head = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-head", display: "swap" });
// The shop's warm, soft serif for headings and prices (the app keeps Bricolage)
// The chunky, hand-cut display for the shop's one giant word
const chunk = Gluten({ subsets: ["latin"], weight: "900", variable: "--font-chunk", display: "swap", preload: false });
const warm = Fraunces({ subsets: ["latin"], variable: "--font-warm", display: "swap", axes: ["SOFT", "opsz"], preload: false });

export const metadata: Metadata = { title: { default: "Mythic Essentials", template: "%s · Mythic Essentials" }, robots: { index: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#12392c" };

// Runs before the first paint so dark mode never flashes white
const theme = `try{var t=localStorage.theme;document.documentElement.dataset.theme=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${head.variable} ${warm.variable} ${chunk.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: theme }} /></head>
      <body>{children}</body>
    </html>
  );
}
