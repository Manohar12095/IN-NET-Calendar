import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import type { TimeFormatSetting, WeekStartSetting } from "@/types/database";

const WEEK_START_DAY_MAP: Record<WeekStartSetting, 0 | 1 | 6> = {
  sunday: 0,
  monday: 1,
  saturday: 6,
};

export function getGreetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function getGreetingInTimezone(date: Date, timezone: string): string {
  const hour = Number(formatInTimeZone(date, timezone, "H"));
  return getGreetingForHour(Number.isNaN(hour) ? 12 : hour);
}

export function formatClockInTimezone(
  date: Date,
  timezone: string,
  timeFormat: TimeFormatSetting
): string {
  const pattern = timeFormat === "12h" ? "h:mm:ss a" : "HH:mm:ss";
  return formatInTimeZone(date, timezone, pattern);
}

export function getDateKeyInTimezone(date: Date, timezone: string): string {
  return formatInTimeZone(date, timezone, "yyyy-MM-dd");
}

export function parseMonthAnchorInTimezone(
  nowIso: string,
  timezone: string
): Date {
  const ymd = formatInTimeZone(new Date(nowIso), timezone, "yyyy-MM-dd");
  const [yStr, mStr] = ymd.split("-");
  const year = Number(yStr ?? 2026);
  const month = Number(mStr ?? 1) - 1;
  return new Date(year, month, 1);
}

export function getMiniCalendarDays(
  displayMonth: Date,
  weekStart: WeekStartSetting
): Date[] {
  const weekStartsOn = WEEK_START_DAY_MAP[weekStart];
  const start = startOfWeek(startOfMonth(displayMonth), { weekStartsOn });
  const end = endOfWeek(endOfMonth(displayMonth), { weekStartsOn });
  return eachDayOfInterval({ start, end });
}

export function getCalendarDayKey(day: Date): string {
  return format(day, "yyyy-MM-dd");
}
