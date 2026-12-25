"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

// Set when the person taps Refresh. The page reloads only then: on a first visit the
// new service worker also takes control, and that must not reload the page mid-typing.
let refreshRequested = false;

import { Button } from "@/components/ui/button";
import { env } from "@/lib/env";

/**
 * Registers the service worker (production builds only) and shows a small bar when a
 * new version of Closerly has been published, so nobody keeps using an old copy.
 */
export function ServiceWorker() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let reg: ServiceWorkerRegistration | undefined;
    let reloading = false;

    const watch = (r: ServiceWorkerRegistration) => {
      // Only an update counts: on the first install there is no old version to replace.
      if (r.waiting && navigator.serviceWorker.controller) setWaiting(r.waiting);
      r.addEventListener("updatefound", () => {
        const next = r.installing;
        next?.addEventListener("statechange", () => {
          if (next.state === "installed" && navigator.serviceWorker.controller) setWaiting(next);
        });
      });
    };
    const onControllerChange = () => {
      if (!refreshRequested || reloading) return;
      reloading = true;
      window.location.reload();
    };
    // Check for a new version when the app comes back to the screen, and every 30 minutes.
    const check = () => {
      if (document.visibilityState === "visible") reg?.update().catch(() => {});
    };

    navigator.serviceWorker
      .register(`${env.basePath}/sw.js`, { scope: `${env.basePath}/` })
      .then((r) => {
        reg = r;
        watch(r);
      })
      .catch(() => {
        // No service worker (e.g. private mode): the app still works, just without offline screen.
      });
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    document.addEventListener("visibilitychange", check);
    const timer = window.setInterval(check, 30 * 60 * 1000);
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", check);
      window.clearInterval(timer);
    };
  }, []);

  if (!waiting) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-20 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-lg border bg-background p-3 shadow-lg md:bottom-4"
    >
      <span className="text-sm">A new version of Closerly is available.</span>
      <Button
        size="sm"
        onClick={() => {
          refreshRequested = true;
          waiting.postMessage("SKIP_WAITING");
        }}
      >
        <RefreshCw className="size-4" /> Refresh
      </Button>
    </div>
  );
}
