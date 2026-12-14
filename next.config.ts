import type { NextConfig } from "next";

// GitHub Pages serves the site from /<repo-name>, so the path prefix comes from the
// environment. Leave NEXT_PUBLIC_BASE_PATH empty for local development.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  // Static export: `npm run build` writes plain HTML/CSS/JS into the `out/` folder.
  // This means no API routes, server actions, middleware/proxy, cookies or redirects.
  output: "export",
  basePath,
  // `/app/leads` is written as `/app/leads/index.html`, which GitHub Pages serves well.
  trailingSlash: true,
  // The default image optimizer needs a server, so it is turned off for static hosting.
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
