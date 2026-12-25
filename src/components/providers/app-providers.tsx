"use client";

import type { ReactNode } from "react";
import { Toaster } from "sonner";

import { QueryProvider } from "@/components/providers/query-provider";
import { AuthProvider } from "@/features/auth/auth-provider";
import { ServiceWorker } from "@/features/pwa/service-worker";
import { WorkspaceProvider } from "@/features/workspace/workspace-provider";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <AuthProvider>
        <WorkspaceProvider>{children}</WorkspaceProvider>
      </AuthProvider>
      <Toaster position="top-center" richColors closeButton />
      <ServiceWorker />
    </QueryProvider>
  );
}
