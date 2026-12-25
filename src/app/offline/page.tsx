import { RefreshCw, WifiOff } from "lucide-react";
import type { Metadata } from "next";

import { BrandLogo } from "@/components/layout/brand-logo";

export const metadata: Metadata = { title: "You're offline" };

/** Shown by the service worker when a page can't load because there's no internet. */
export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <BrandLogo />
      <WifiOff className="size-10 text-muted-foreground" aria-hidden />
      <h1 className="text-2xl font-semibold">You&apos;re offline</h1>
      <p className="max-w-sm text-muted-foreground">
        Closerly needs the internet to load your leads and visits. Check your mobile data or Wi-Fi,
        then try again.
      </p>
      {/* A plain link to the same address: works even before any script has loaded. */}
      <a
        href=""
        className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
      >
        <RefreshCw className="size-4" aria-hidden /> Try again
      </a>
    </div>
  );
}
