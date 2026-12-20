import {
  Briefcase,
  CheckSquare,
  Mail,
  MessageCircle,
  Phone,
  Presentation,
  type LucideIcon,
} from "lucide-react";

export const activityTypes = [
  { value: "call", label: "Call", icon: Phone },
  { value: "whatsapp", label: "WhatsApp", icon: MessageCircle },
  { value: "email", label: "Email", icon: Mail },
  { value: "meeting", label: "Meeting", icon: Briefcase },
  { value: "demo", label: "Demo", icon: Presentation },
  { value: "task", label: "Task", icon: CheckSquare },
] as const satisfies readonly { value: string; label: string; icon: LucideIcon }[];

export type ActivityType = (typeof activityTypes)[number]["value"];

export const typeInfo = (t: string) => activityTypes.find((x) => x.value === t) ?? activityTypes[5];

export const activityTabs = [
  { value: "today", label: "Today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "overdue", label: "Overdue" },
  { value: "completed", label: "Completed" },
  { value: "calls", label: "Call log" },
] as const;

export type ActivityTab = (typeof activityTabs)[number]["value"];

export const ACTIVITY_PAGE_SIZE = 25;

/** 125 -> "2m 5s" */
export function formatDuration(sec: number | null | undefined): string {
  if (sec == null) return "";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m ? `${m}m ${s}s` : `${s}s`;
}
