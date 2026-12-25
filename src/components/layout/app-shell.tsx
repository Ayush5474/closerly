import type { ReactNode } from "react";

import { AppGate } from "@/components/layout/app-gate";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Sidebar } from "@/components/layout/sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { OfflineBanner } from "@/features/pwa/offline-banner";
import { TrialBanner } from "@/features/workspace/trial-banner";

/** Logged-in layout: sidebar on desktop, bottom navigation on phones (brief, hard rule 5). */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <AppGate>
      <div className="flex min-h-dvh w-full">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <TrialBanner />
          <OfflineBanner />
          <main className="flex-1 px-4 py-5 pb-24 md:px-8 md:py-8 md:pb-8">{children}</main>
        </div>
        <BottomNav />
      </div>
    </AppGate>
  );
}
