import Link from "next/link";

import { BrandLogo } from "@/components/layout/brand-logo";
import { SupabaseStatus } from "@/components/layout/supabase-status";
import { Button } from "@/components/ui/button";
import { brand } from "@/config/brand";

export default function HomePage() {
  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <BrandLogo />
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{brand.description}</h1>
        <p className="text-muted-foreground">{brand.tagline}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/signup">Start free 14-day trial</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/login">Log in</Link>
        </Button>
      </div>
      <Link
        href="/app/my-day"
        className="text-sm text-muted-foreground underline underline-offset-4"
      >
        Preview the app screens (Phase 0)
      </Link>
      <SupabaseStatus />
    </div>
  );
}
