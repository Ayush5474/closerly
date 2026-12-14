import Link from "next/link";
import type { ReactNode } from "react";

import { BrandLogo } from "@/components/layout/brand-logo";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Props = {
  title: string;
  description: string;
  phase: number;
  children?: ReactNode;
  links?: { href: string; label: string }[];
};

/** Temporary card used by login / sign-up / onboarding / invite until Phase 1. */
export function PublicPlaceholder({ title, description, phase, children, links = [] }: Props) {
  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        <BrandLogo />
      </div>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-xl">{title}</CardTitle>
            <Badge variant="secondary">Phase {phase}</Badge>
          </div>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {children}
          {links.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="text-primary underline underline-offset-4"
                >
                  {l.label}
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
