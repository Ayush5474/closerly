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
};

// Roles are not wired yet (Phase 1). Later each item will say which roles can see it.
export const appNav: NavItem[] = [
  { label: "My Day", href: "/app/my-day", icon: CalendarCheck, mobile: true },
  { label: "Dashboard", href: "/app/dashboard", icon: LayoutDashboard },
  { label: "Leads", href: "/app/leads", icon: UserSquare2, mobile: true },
  { label: "Pipeline", href: "/app/pipeline", icon: KanbanSquare, mobile: true },
  { label: "Activities", href: "/app/activities", icon: Activity, mobile: true },
  { label: "Visits", href: "/app/visits", icon: MapPin },
  { label: "Notifications", href: "/app/notifications", icon: Bell },
  { label: "Team", href: "/app/team", icon: Users },
  { label: "Reports", href: "/app/reports", icon: BarChart3 },
  { label: "Settings", href: "/app/settings", icon: Settings },
];
