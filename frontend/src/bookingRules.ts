import type { CampusTime } from "./campusTime";
import { CLOSING_HOUR, OPENING_HOUR } from "./config";

export const MAX_BOOKING_HOURS = 2; // BR-B05
export const MAX_DAYS_AHEAD = 7; // BR-B04

// What the booking form holds, in campus time: "2026-12-28", "10:00" and "12:00"
export type BookingSlot = { date: string; startTime: string; endTime: string };
export type SlotErrors = Partial<BookingSlot>;

const MINUTES_PER_HOUR = 60;
const DATE_LENGTH = "2026-12-28".length;

function toHourText(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

export const OPENS_AT = toHourText(OPENING_HOUR);
export const CLOSES_AT = toHourText(CLOSING_HOUR);

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * MINUTES_PER_HOUR + minutes;
}

// The last day that can be booked when today is `today`
export function getLastBookingDay(today: string): string {
  const day = new Date(`${today}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + MAX_DAYS_AHEAD);
  return day.toISOString().slice(0, DATE_LENGTH);
}

// Dates and times can be compared as text, because they always have the same number of digits
export function isBookableDay(date: string, today: string): boolean {
  return today <= date && date <= getLastBookingDay(today);
}

function findDateError(date: string, today: string): string | undefined {
  if (date === "") return "Please choose a date.";
  if (date < today) return "You can't book a day in the past.";
  if (!isBookableDay(date, today)) return `You can only book up to ${MAX_DAYS_AHEAD} days ahead.`;
}

function findStartError({ date, startTime }: BookingSlot, now: CampusTime): string | undefined {
  if (startTime === "") return "Please choose a start time.";
  if (startTime < OPENS_AT || startTime >= CLOSES_AT) {
    return `Rooms can only be booked between ${OPENS_AT} and ${CLOSES_AT}.`;
  }
  if (date === now.date && startTime < now.time) return "You can't book a time in the past.";
  // Seven days ahead is counted to the minute, so the last day ends at the current time
  if (date === getLastBookingDay(now.date) && startTime > now.time) {
    return `You can only book up to ${MAX_DAYS_AHEAD} days ahead, so until ${now.time} on this day.`;
  }
}

function findEndError({ startTime, endTime }: BookingSlot): string | undefined {
  if (endTime === "") return "Please choose an end time.";
  if (endTime > CLOSES_AT) return `Rooms can only be booked until ${CLOSES_AT}.`;
  if (startTime === "") return;
  if (endTime <= startTime) return "The end time must be after the start time.";
  if (toMinutes(endTime) - toMinutes(startTime) > MAX_BOOKING_HOURS * MINUTES_PER_HOUR) {
    return `A booking can be at most ${MAX_BOOKING_HOURS} hours long.`;
  }
}

// Finds mistakes before anything is sent. The server checks the same rules again, and also the
// ones that need the database, such as classes and free seats.
export function validateSlot(slot: BookingSlot, now: CampusTime): SlotErrors {
  const errors: SlotErrors = {};
  const dateError = findDateError(slot.date, now.date);
  const startError = findStartError(slot, now);
  const endError = findEndError(slot);
  if (dateError) errors.date = dateError;
  if (startError) errors.startTime = startError;
  if (endError) errors.endTime = endError;
  return errors;
}
