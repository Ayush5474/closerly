"use client";

import { useMemo, useSyncExternalStore } from "react";

function subscribe(cb: () => void) {
  window.addEventListener("popstate", cb);
  return () => window.removeEventListener("popstate", cb);
}

/**
 * The page address's ?query values, without making the page wait for them.
 * Unlike useSearchParams, the pre-built HTML can show the whole form at once
 * (the values are filled in as soon as the scripts run), so the page doesn't jump.
 */
export function useUrlParams(): URLSearchParams {
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
  return useMemo(() => new URLSearchParams(search), [search]);
}
