import { addDays, addMonths, format, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export const periods = [
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "last_month", label: "Last month" },
] as const;
export type Period = (typeof periods)[number]["value"];

export type Range = { from: string; to: string };

/** Today's calendar date in the workspace's timezone, as a plain local date. */
function localToday(timeZone: string, now: Date): Date {
  return parseISO(formatInTimeZone(now, timeZone, "yyyy-MM-dd"));
}

/** Local calendar date (yyyy-MM-dd) at midnight in the workspace's timezone -> ISO time. */
function zonedMidnight(day: Date, timeZone: string): string {
  return fromZonedTime(`${format(day, "yyyy-MM-dd")}T00:00:00`, timeZone).toISOString();
}

/** Start (inclusive) and end (exclusive) of a period, in the workspace's timezone. Weeks start on Monday. */
export function periodRange(period: Period, timeZone: string, now = new Date()): Range {
  const today = localToday(timeZone, now);
  let start: Date;
  let end: Date;
  switch (period) {
    case "today":
      start = today;
      end = addDays(today, 1);
      break;
    case "week":
      start = startOfWeek(today, { weekStartsOn: 1 });
      end = addDays(start, 7);
      break;
    case "month":
      start = startOfMonth(today);
      end = addMonths(start, 1);
      break;
    case "last_month":
      end = startOfMonth(today);
      start = addMonths(end, -1);
      break;
  }
  return { from: zonedMidnight(start, timeZone), to: zonedMidnight(end, timeZone) };
}

/** Two <input type="date"> values (inclusive) -> a range in the workspace's timezone. */
export function dateInputRange(fromDay: string, toDay: string, timeZone: string): Range | null {
  if (!fromDay || !toDay || toDay < fromDay) return null;
  return {
    from: zonedMidnight(parseISO(fromDay), timeZone),
    to: zonedMidnight(addDays(parseISO(toDay), 1), timeZone),
  };
}

/** The first and last calendar day of a period, for pre-filling date inputs. */
export function periodDays(period: Period, timeZone: string, now = new Date()) {
  const r = periodRange(period, timeZone, now);
  return {
    from: formatInTimeZone(new Date(r.from), timeZone, "yyyy-MM-dd"),
    to: formatInTimeZone(addDays(new Date(r.to), -1), timeZone, "yyyy-MM-dd"),
  };
}
