import { env } from "@/lib/env";

/** Full URL of a page in this app (used for links inside emails, e.g. password reset). */
export function absoluteUrl(path: string): string {
  // Pages are exported as folders (trailingSlash: true), so /invite becomes /invite/.
  // Adding the slash here avoids an extra redirect on GitHub Pages.
  const [pathname, query] = path.split("?");
  const withSlash = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const full = `${withSlash}${query ? `?${query}` : ""}`;
  if (typeof window === "undefined") return full;
  return `${window.location.origin}${env.basePath}${full}`;
}

/** Only allow redirects to our own pages (prevents open-redirect tricks via ?next=). */
export function safeNext(next: string | null | undefined, fallback = "/app"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\"))
    return fallback;
  return next;
}
