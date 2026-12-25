import type { MetadataRoute } from "next";

import { brand } from "@/config/brand";
import { env } from "@/lib/env";

// Needed for the static export: the manifest is written once at build time.
export const dynamic = "force-static";

/** Lets phones install Closerly from the browser ("Add to Home screen"). */
export default function manifest(): MetadataRoute.Manifest {
  const base = env.basePath;
  return {
    id: `${base}/`,
    name: brand.name,
    short_name: brand.name,
    description: brand.description,
    start_url: `${base}/app/`,
    scope: `${base}/`,
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: brand.colors.themeColor,
    icons: [
      { src: `${base}/icons/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${base}/icons/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: `${base}/icons/maskable-512.png`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
