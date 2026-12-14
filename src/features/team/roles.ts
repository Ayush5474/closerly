import type { Role } from "@/features/workspace/workspace-provider";

export const roleOptions: { value: Role; label: string; help: string }[] = [
  {
    value: "executive",
    label: "Executive",
    help: "Sees only leads, deals and visits assigned to them.",
  },
  {
    value: "manager",
    label: "Manager",
    help: "Sees their own data and their team's. Can assign work.",
  },
  { value: "admin", label: "Admin", help: "Full access: users, settings, all data and billing." },
];

export const roleLabel: Record<Role, string> = {
  admin: "Admin",
  manager: "Manager",
  executive: "Executive",
};
