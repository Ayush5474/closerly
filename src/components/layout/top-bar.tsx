import { Bell } from "lucide-react";
import Link from "next/link";

import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";

/** Header row. On phones it shows the logo; on desktop the logo is in the sidebar. */
export function TopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur md:h-16 md:px-6">
      <BrandLogo href="/app/my-day" className="md:hidden" />
      <div className="hidden text-sm text-muted-foreground md:block">
        Trial banner and workspace name arrive in Phase 1.
      </div>
      <Button asChild variant="ghost" size="icon" aria-label="Notifications">
        <Link href="/app/notifications">
          <Bell className="size-5" />
        </Link>
      </Button>
    </header>
  );
}
