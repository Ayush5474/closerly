import Link from "next/link";

import { brand } from "@/config/brand";
import { env } from "@/lib/env";
import { cn } from "@/lib/utils";

export function BrandLogo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2 font-semibold", className)}>
      {/* Plain <img>: next/image optimisation is off for static export. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${env.basePath}${brand.logo}`} alt="" width={28} height={28} className="size-7" />
      <span className="text-lg tracking-tight">{brand.name}</span>
    </Link>
  );
}
