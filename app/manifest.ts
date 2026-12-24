import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    // id keeps the already installed app the same app; scope "/" keeps the shop pages (checkout too) inside its window
    id: "/dashboard", scope: "/",
    name: "Mythic Essentials", short_name: "Mythic", start_url: "/app/dashboard", display: "standalone",
    background_color: "#000000", theme_color: "#000000",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
