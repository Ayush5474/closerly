import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

/** Start and end (exclusive) of "today" in the workspace's timezone, as ISO strings. */
export function todayRange(timeZone: string, now = new Date()) {
  const day = formatInTimeZone(now, timeZone, "yyyy-MM-dd");
  const start = fromZonedTime(`${day}T00:00:00`, timeZone);
  return { start: start.toISOString(), end: addDays(start, 1).toISOString() };
}

/** ISO time -> value for <input type="datetime-local"> in the workspace's timezone. */
export function toLocalInput(iso: string | null | undefined, timeZone: string): string {
  if (!iso) return "";
  return formatInTimeZone(new Date(iso), timeZone, "yyyy-MM-dd'T'HH:mm");
}

/** <input type="datetime-local"> value (workspace timezone) -> ISO time. */
export function fromLocalInput(value: string, timeZone: string): string | null {
  if (!value) return null;
  return fromZonedTime(value, timeZone).toISOString();
}

/** A sensible default due time: the next full hour, in the workspace's timezone. */
export function nextHourInput(timeZone: string, now = new Date()): string {
  const d = new Date(now.getTime() + 60 * 60 * 1000);
  return `${formatInTimeZone(d, timeZone, "yyyy-MM-dd'T'HH")}:00`;
}

/** "Today, 5:00 pm" / "Tomorrow, 11:00 am" / "24 Dec, 11:00 am" in the workspace's timezone. */
export function formatDue(iso: string, timeZone: string, now = new Date()): string {
  const day = formatInTimeZone(new Date(iso), timeZone, "yyyy-MM-dd");
  const today = formatInTimeZone(now, timeZone, "yyyy-MM-dd");
  const tomorrow = formatInTimeZone(addDays(now, 1), timeZone, "yyyy-MM-dd");
  const yesterday = formatInTimeZone(addDays(now, -1), timeZone, "yyyy-MM-dd");
  const time = formatInTimeZone(new Date(iso), timeZone, "h:mm a").toLowerCase();
  if (day === today) return `Today, ${time}`;
  if (day === tomorrow) return `Tomorrow, ${time}`;
  if (day === yesterday) return `Yesterday, ${time}`;
  return `${formatInTimeZone(new Date(iso), timeZone, "d MMM")}, ${time}`;
}
