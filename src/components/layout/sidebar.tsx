"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BrandLogo } from "@/components/layout/brand-logo";
import { isActivePath } from "@/components/layout/nav-utils";
import { navForRole } from "@/config/navigation";
import { UserMenu } from "@/features/auth/user-menu";
import { OrgSwitcher } from "@/features/workspace/org-switcher";
import { useWorkspace } from "@/features/workspace/workspace-provider";
import { cn } from "@/lib/utils";

/** Desktop navigation (hidden below the md breakpoint). */
export function Sidebar() {
  const pathname = usePathname();
  const { role } = useWorkspace();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card md:flex">
      <div className="flex h-16 items-center px-5">
        <BrandLogo href="/app" />
      </div>
      <div className="px-3 pb-2">
        <OrgSwitcher />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2" aria-label="Main">
        {navForRole(role).map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground",
                active && "bg-accent text-accent-foreground",
              )}
            >
              <item.icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t p-3">
        <UserMenu />
      </div>
    </aside>
  );
}
