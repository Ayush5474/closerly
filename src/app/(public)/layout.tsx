import type { ReactNode } from "react";

/** Layout for pages outside the app: home, login, sign-up, onboarding, invite. */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-muted/40 px-4 py-10">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
