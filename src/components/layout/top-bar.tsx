"use client";

import { BrandLogo } from "@/components/layout/brand-logo";
import { NotificationBell } from "@/features/notifications/bell";

/** Header row. On phones it shows the logo; on desktop the logo is in the sidebar. */
export function TopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur md:h-16 md:px-6">
      <BrandLogo href="/app" className="md:hidden" />
      <div className="hidden md:block" />
      <NotificationBell />
    </header>
  );
}
