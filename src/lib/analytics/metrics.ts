import { subDays } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import type { CategoryRow, TaskRow } from "@/types/database";

export interface AnalyticsSummary {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  completionRate: number;
  carriedForwardTasks: number;
  totalCarriedCount: number;
  streakDays: number;
  bestWeekday: string;
  bestHourLabel: string;
}

export interface AnalyticsMetricsPayload {
  rangeDays: number;
  summary: AnalyticsSummary;
  completionTrend: Array<{ date: string; label: string; completed: number; created: number }>;
  byWeekday: Array<{ day: string; completed: number }>;
  byHour: Array<{ hour: string; completed: number }>;
  byCategory: Array<{ name: string; color: string; completed: number; open: number }>;
}

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function dateKeyInTz(iso: string, timezone: string): string {
  const zoned = toZonedTime(new Date(iso), timezone);
  const y = zoned.getFullYear();
  const m = String(zoned.getMonth() + 1).padStart(2, "0");
  const d = String(zoned.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeAnalyticsMetrics(
  tasks: TaskRow[],
  categories: CategoryRow[],
  timezone = "UTC",
  rangeDays = 14,
  referenceNow = new Date()
): AnalyticsMetricsPayload {
  const activeTasks = tasks.filter((t) => !t.deleted_at);
  const completedTasks = activeTasks.filter((t) => t.status === "completed");
  const pendingTasks = activeTasks.filter(
    (t) => t.status === "todo" || t.status === "in_progress"
  );
  const carriedForwardTasks = activeTasks.filter((t) => t.carried_count > 0);
  const totalCarriedCount = activeTasks.reduce(
    (sum, t) => sum + (t.carried_count || 0),
    0
  );

  // Daily trend over [now - rangeDays + 1 .. now]
  const trendMap = new Map<string, { label: string; completed: number; created: number }>();
  for (let i = rangeDays - 1; i >= 0; i -= 1) {
    const dayDate = subDays(referenceNow, i);
    const key = dateKeyInTz(dayDate.toISOString(), timezone);
    const zoned = toZonedTime(dayDate, timezone);
    const label = zoned.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    trendMap.set(key, { label, completed: 0, created: 0 });
  }

  const weekdayCounts = new Array<number>(7).fill(0);
  const hourCounts = new Array<number>(24).fill(0);
  const completedDaysSet = new Set<string>();

  for (const t of activeTasks) {
    const createdKey = dateKeyInTz(t.created_at, timezone);
    const createdEntry = trendMap.get(createdKey);
    if (createdEntry) {
      createdEntry.created += 1;
    }

    if (t.status === "completed" && t.completed_at) {
      const doneKey = dateKeyInTz(t.completed_at, timezone);
      completedDaysSet.add(doneKey);
      const doneEntry = trendMap.get(doneKey);
      if (doneEntry) {
        doneEntry.completed += 1;
      }

      const zonedDone = toZonedTime(new Date(t.completed_at), timezone);
      const wd = zonedDone.getDay();
      const hr = zonedDone.getHours();
      weekdayCounts[wd] = (weekdayCounts[wd] ?? 0) + 1;
      hourCounts[hr] = (hourCounts[hr] ?? 0) + 1;
    }
  }

  // Consecutive completion streak ending today or yesterday
  let streakDays = 0;
  for (let offset = 0; offset < 365; offset += 1) {
    const k = dateKeyInTz(subDays(referenceNow, offset).toISOString(), timezone);
    if (completedDaysSet.has(k)) {
      streakDays += 1;
    } else if (offset === 0) {
      // Allow today not finished yet if yesterday had completions
      continue;
    } else {
      break;
    }
  }

  const bestWeekdayIdx = weekdayCounts.reduce(
    (best, count, idx) => (count > (weekdayCounts[best] ?? -1) ? idx : best),
    1
  );
  const bestHourIdx = hourCounts.reduce(
    (best, count, idx) => (count > (hourCounts[best] ?? -1) ? idx : best),
    9
  );
  const bestHourLabel =
    hourCounts[bestHourIdx] === 0
      ? "—"
      : `${String(bestHourIdx).padStart(2, "0")}:00`;

  const catLookup = new Map<string, CategoryRow>();
  for (const c of categories) {
    catLookup.set(c.id, c);
  }

  const catStats = new Map<
    string,
    { name: string; color: string; completed: number; open: number }
  >();
  for (const t of activeTasks) {
    const cat = t.category_id ? catLookup.get(t.category_id) : undefined;
    const key = cat?.id ?? "__uncategorized";
    const entry = catStats.get(key) ?? {
      name: cat?.name ?? "Uncategorized",
      color: cat?.color ?? "#64748b",
      completed: 0,
      open: 0,
    };
    if (t.status === "completed") {
      entry.completed += 1;
    } else if (t.status === "todo" || t.status === "in_progress") {
      entry.open += 1;
    }
    catStats.set(key, entry);
  }

  return {
    rangeDays,
    summary: {
      totalTasks: activeTasks.length,
      completedTasks: completedTasks.length,
      pendingTasks: pendingTasks.length,
      completionRate:
        activeTasks.length > 0
          ? Math.round((completedTasks.length / activeTasks.length) * 100)
          : 0,
      carriedForwardTasks: carriedForwardTasks.length,
      totalCarriedCount,
      streakDays,
      bestWeekday:
        weekdayCounts[bestWeekdayIdx] === 0
          ? "—"
          : (WEEKDAY_NAMES[bestWeekdayIdx] ?? "Mon"),
      bestHourLabel,
    },
    completionTrend: Array.from(trendMap.entries()).map(([date, val]) => ({
      date,
      ...val,
    })),
    byWeekday: WEEKDAY_NAMES.map((day, idx) => ({
      day,
      completed: weekdayCounts[idx] ?? 0,
    })),
    byHour: hourCounts.map((completed, hr) => ({
      hour: `${String(hr).padStart(2, "0")}h`,
      completed,
    })),
    byCategory: Array.from(catStats.values()).sort(
      (a, b) => b.completed + b.open - (a.completed + a.open)
    ),
  };
}
