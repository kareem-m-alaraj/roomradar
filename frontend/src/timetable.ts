import type { ScheduleEntry, SchedulePeriod } from "./types";

// What is chosen above the table. null means every room, every day or every period.
export type TimetableFilterValues = {
  period: SchedulePeriod | null;
  roomId: number | null;
  dayOfWeek: number | null; // 1 = Monday … 7 = Sunday, as in the API
};

export const NO_TIMETABLE_FILTERS: TimetableFilterValues = {
  period: null,
  roomId: null,
  dayOfWeek: null,
};

const SUNDAY = 7;

// A weekly class has a weekday. An exam has a date, so its weekday is worked out.
function getEntryDay({ dayOfWeek, date }: ScheduleEntry): number | null {
  if (date === null) return dayOfWeek;
  // JavaScript counts Sunday as 0
  return new Date(`${date}T00:00:00Z`).getUTCDay() || SUNDAY;
}

// BR-F04: an entry has to pass every filter that is set
export function filterEntries(
  entries: ScheduleEntry[],
  { period, roomId, dayOfWeek }: TimetableFilterValues,
): ScheduleEntry[] {
  return entries.filter(
    (entry) =>
      (period === null || entry.period === period) &&
      (roomId === null || entry.roomId === roomId) &&
      (dayOfWeek === null || getEntryDay(entry) === dayOfWeek),
  );
}
