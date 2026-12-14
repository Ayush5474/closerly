import {
  Activity,
  BarChart3,
  Bell,
  CalendarCheck,
  KanbanSquare,
  LayoutDashboard,
  MapPin,
  Settings,
  Users,
  UserSquare2,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Shown in the phone bottom bar. The rest go under "More". */
  mobile?: boolean;
  /** Who sees this item. Omitted = everyone. */
  roles?: Role[];
};

type Role = "admin" | "manager" | "executive";

export const appNav: NavItem[] = [
  { label: "My Day", href: "/app/my-day", icon: CalendarCheck, mobile: true },
  {
    label: "Dashboard",
    href: "/app/dashboard",
    icon: LayoutDashboard,
    roles: ["admin", "manager"],
  },
  { label: "Leads", href: "/app/leads", icon: UserSquare2, mobile: true },
  { label: "Pipeline", href: "/app/pipeline", icon: KanbanSquare, mobile: true },
  { label: "Activities", href: "/app/activities", icon: Activity, mobile: true },
  { label: "Visits", href: "/app/visits", icon: MapPin },
  { label: "Notifications", href: "/app/notifications", icon: Bell },
  { label: "Team", href: "/app/team", icon: Users, roles: ["admin", "manager"] },
  { label: "Reports", href: "/app/reports", icon: BarChart3, roles: ["admin", "manager"] },
  { label: "Settings", href: "/app/settings", icon: Settings, roles: ["admin"] },
];

/** Menu items this role can see. */
export function navForRole(role: Role | null): NavItem[] {
  return appNav.filter((item) => !item.roles || (role !== null && item.roles.includes(role)));
}

/** Home page per role: executives start on My Day, admins and managers on the Dashboard. */
export function homeForRole(role: Role | null): string {
  return role === "executive" ? "/app/my-day" : "/app/dashboard";
}
