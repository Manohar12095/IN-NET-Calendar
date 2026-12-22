import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export interface BusyInterval {
  startUtc: string;
  endUtc: string;
}

export interface FreeSlot {
  startUtc: string;
  endUtc: string;
  durationMinutes: number;
}

export interface FindFreeSlotsInput {
  busyIntervals: BusyInterval[];
  rangeStartUtc: string;
  rangeEndUtc: string;
  timezone: string;
  durationMinutes: number;
  workdayStartHour?: number;
  workdayEndHour?: number;
  maxSlots?: number;
}

function mergeIntervals(
  intervals: Array<{ start: number; end: number }>
): Array<{ start: number; end: number }> {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: Array<{ start: number; end: number }> = [sorted[0]!];

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i]!;
    const last = merged[merged.length - 1]!;
    if (current.start <= last.end) {
      last.end = Math.max(last.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }
  return merged;
}

export function findFreeSlots({
  busyIntervals,
  rangeStartUtc,
  rangeEndUtc,
  timezone,
  durationMinutes,
  workdayStartHour = 8,
  workdayEndHour = 22,
  maxSlots = 20,
}: FindFreeSlotsInput): FreeSlot[] {
  const minMs = Math.max(5, durationMinutes) * 60_000;
  const globalStart = new Date(rangeStartUtc).getTime();
  const globalEnd = new Date(rangeEndUtc).getTime();
  if (globalEnd <= globalStart) return [];

  const mergedBusy = mergeIntervals(
    busyIntervals
      .map((b) => ({
        start: new Date(b.startUtc).getTime(),
        end: new Date(b.endUtc).getTime(),
      }))
      .filter((b) => b.end > b.start)
  );

  const slots: FreeSlot[] = [];
  const startDayStr = formatInTimeZone(
    new Date(globalStart),
    timezone,
    "yyyy-MM-dd"
  );
  let cursorDay = new Date(`${startDayStr}T12:00:00Z`);

  for (let dayCount = 0; dayCount < 31 && slots.length < maxSlots; dayCount++) {
    const ymd = cursorDay.toISOString().slice(0, 10);
    const startH = String(Math.max(0, Math.min(23, workdayStartHour))).padStart(
      2,
      "0"
    );
    const clampedEnd = Math.max(0, Math.min(24, workdayEndHour));
    const endDateStr =
      clampedEnd === 24
        ? addDays(cursorDay, 1).toISOString().slice(0, 10)
        : ymd;
    const endH = String(clampedEnd === 24 ? 0 : clampedEnd).padStart(2, "0");

    const dayStartMs = Math.max(
      globalStart,
      fromZonedTime(`${ymd} ${startH}:00:00`, timezone).getTime()
    );
    const dayEndMs = Math.min(
      globalEnd,
      fromZonedTime(`${endDateStr} ${endH}:00:00`, timezone).getTime()
    );

    if (dayStartMs >= globalEnd) break;

    if (dayEndMs - dayStartMs >= minMs) {
      let freeCursor = dayStartMs;
      for (const busy of mergedBusy) {
        if (busy.end <= freeCursor) continue;
        if (busy.start >= dayEndMs) break;

        if (busy.start - freeCursor >= minMs) {
          slots.push({
            startUtc: new Date(freeCursor).toISOString(),
            endUtc: new Date(busy.start).toISOString(),
            durationMinutes: Math.floor((busy.start - freeCursor) / 60_000),
          });
          if (slots.length >= maxSlots) break;
        }
        freeCursor = Math.max(freeCursor, busy.end);
      }

      if (slots.length < maxSlots && dayEndMs - freeCursor >= minMs) {
        slots.push({
          startUtc: new Date(freeCursor).toISOString(),
          endUtc: new Date(dayEndMs).toISOString(),
          durationMinutes: Math.floor((dayEndMs - freeCursor) / 60_000),
        });
      }
    }

    cursorDay = addDays(cursorDay, 1);
  }

  return slots;
}
