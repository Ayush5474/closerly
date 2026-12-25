"use client";

import { Download, Share, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { isIos, isStandalone, useInstallPrompt } from "@/features/pwa/install-store";

const DISMISS_KEY = "closerly.installHintDismissed";

function wasDismissed() {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem(DISMISS_KEY) === "1";
}

/** "Install Closerly on your phone", shown on My Day until installed or closed. */
export function InstallHint() {
  const { canPrompt, justInstalled, install } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(wasDismissed);

  const ios = isIos();
  if (dismissed || justInstalled || isStandalone() || (!canPrompt && !ios)) return null;

  function close() {
    window.localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  }

  return (
    <Card className="border-primary/30 bg-accent py-4">
      <CardContent className="flex items-start gap-3 px-4">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-medium text-accent-foreground">Install Closerly on your phone</p>
          {ios ? (
            <p className="text-sm text-accent-foreground/80">
              Tap <Share className="inline size-4 align-text-bottom" aria-label="Share" /> Share,
              then <strong>Add to Home Screen</strong>. It opens full screen, like an app.
            </p>
          ) : (
            <p className="text-sm text-accent-foreground/80">
              Open it from your home screen, full screen, like any other app.
            </p>
          )}
          {canPrompt ? (
            <Button size="sm" className="mt-2" onClick={install}>
              <Download className="size-4" /> Install app
            </Button>
          ) : null}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label="Close install tip"
          onClick={close}
        >
          <X className="size-4" />
        </Button>
      </CardContent>
    </Card>
  );
}
