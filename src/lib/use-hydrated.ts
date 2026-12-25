"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * False in the pre-built HTML, true once the app's scripts are running.
 * Forms keep their submit button disabled until then: on a slow phone, tapping
 * "Log in" before the scripts load would otherwise send the form the old-fashioned
 * way and put the email and password in the page address.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
