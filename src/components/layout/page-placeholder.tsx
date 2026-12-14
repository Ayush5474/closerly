import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Props = {
  title: string;
  description: string;
  /** Which phase builds the real screen. */
  phase: number;
  /** What the finished screen will contain (from the brief). */
  comingSoon: string[];
  children?: ReactNode;
};

/** Temporary page body used until each module is built. */
export function PagePlaceholder({ title, description, phase, comingSoon, children }: Props) {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <Badge variant="secondary">Built in Phase {phase}</Badge>
        </div>
        <p className="text-muted-foreground">{description}</p>
      </div>
      {children}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">What will be here</CardTitle>
          <CardDescription>Placeholder page. Nothing is saved yet.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {comingSoon.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
