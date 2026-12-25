import type { Booking, NewScheduleEntry, ScheduleEntry, SchedulePeriod } from "../types";
import { atTime, getDayOfWeek, overlaps } from "../utils";
import { findClassInSlot, isCurrentBooking } from "./availability";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// The weekday of a weekly class, or of the date of a one-time entry
export function getEntryDay(entry: NewScheduleEntry): number | null {
  if (entry.date === null) return entry.dayOfWeek;
  return getDayOfWeek(new Date(`${entry.date}T00:00`));
}

// Returns what is wrong with the entry's day and times, or null when they are fine
export function findTimingProblem(entry: NewScheduleEntry): string | null {
  if ((entry.dayOfWeek === null) === (entry.date === null)) {
    return "Set either a day of the week (weekly class) or a date (one-time entry), and make the other null.";
  }
  if (entry.endTime <= entry.startTime) return "The end time must be after the start time.";
  return null;
}

function isSameDay(entryA: NewScheduleEntry, entryB: NewScheduleEntry): boolean {
  if (entryA.date !== null && entryB.date !== null) return entryA.date === entryB.date;
  return getEntryDay(entryA) === getEntryDay(entryB);
}

// Two entries clash when they need the same room at the same time in the same period
export function findScheduleClash(
  entry: NewScheduleEntry,
  otherEntries: ScheduleEntry[],
): ScheduleEntry | undefined {
  return otherEntries.find(
    (other) =>
      other.roomId === entry.roomId &&
      other.period === entry.period &&
      isSameDay(entry, other) &&
      overlaps(entry.startTime, entry.endTime, other.startTime, other.endTime),
  );
}

// True when a booking has to make way for a class (BR-B11).
// Checking each booking's own day covers every upcoming week of a weekly class,
// because nobody can book further ahead than MAX_DAYS_AHEAD.
function clashesWithClass(booking: Booking, entry: ScheduleEntry, now: Date): boolean {
  const start = new Date(booking.start);
  return (
    booking.roomId === entry.roomId &&
    isCurrentBooking(booking) &&
    findClassInSlot([entry], start, new Date(booking.end)) !== undefined &&
    atTime(start, entry.endTime) > now // today's class may already be over
  );
}

export function findBookingsToCancel(
  entries: ScheduleEntry[],
  bookings: Booking[],
  now: Date,
): Booking[] {
  return bookings.filter((booking) =>
    entries.some((entry) => clashesWithClass(booking, entry, now)),
  );
}

// True when the class now takes place somewhere else or at another time
export function hasMoved(before: ScheduleEntry, after: ScheduleEntry): boolean {
  return (
    before.roomId !== after.roomId ||
    before.period !== after.period ||
    before.dayOfWeek !== after.dayOfWeek ||
    before.date !== after.date ||
    before.startTime !== after.startTime ||
    before.endTime !== after.endTime
  );
}

function describeCancelled(count: number): string {
  return `${count} ${count === 1 ? "booking" : "bookings"} cancelled`;
}

// BR-S05: for example "Switched to the final schedule, 2 bookings cancelled"
export function describePeriodChange(period: SchedulePeriod, cancelledCount: number): string {
  return `Switched to the ${period} schedule, ${describeCancelled(cancelledCount)}`;
}

// BR-S04: for example "CS412 tutorial added Mon 10:00–12:00, 3 bookings cancelled"
export function describeScheduleChange(
  entry: ScheduleEntry,
  action: "added" | "moved to" | "updated",
  cancelledCount: number,
): string {
  const day = entry.dayOfWeek === null ? entry.date : DAY_NAMES[entry.dayOfWeek - 1];
  const period = entry.period === "normal" ? "" : ` (${entry.period} period)`;
  const change = `${entry.courseCode} ${entry.kind} ${action} ${day} ${entry.startTime}–${entry.endTime}${period}`;
  return cancelledCount === 0 ? change : `${change}, ${describeCancelled(cancelledCount)}`;
}
