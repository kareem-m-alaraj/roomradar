import type { CampusTime } from "./campusTime";
import { CLOSING_HOUR, OPENING_HOUR } from "./config";
import type { GroupPurpose, Role } from "./types";

export const MAX_BOOKING_HOURS = 2; // BR-B05
export const MAX_DAYS_AHEAD = 7; // BR-B04
export const MIN_GROUP_SIZE = 10; // BR-B12
export const MIN_MEMBER_EMAILS = MIN_GROUP_SIZE - 1; // BR-B16: the organiser is the last member
export const STUDENT_EMAIL_DOMAIN = "student.ius.edu.ba"; // BR-U01

// BR-B17: nobody chooses a purpose, because every role has exactly one
export const PURPOSE_BY_ROLE: Record<Role, GroupPurpose> = {
  student: "group-study",
  club: "club-meeting",
  admin: "official",
};

// What the booking form holds, in campus time: "2026-12-28", "10:00" and "12:00"
export type BookingSlot = { date: string; startTime: string; endTime: string };
export type SlotErrors = Partial<BookingSlot>;
export type GroupErrors = { groupSize?: string; memberEmails?: string };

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

// --- Whole-room bookings ---

// BR-B12, BR-B17: admins have no minimum group size
export function getMinGroupSize(role: Role): number {
  return role === "admin" ? 1 : MIN_GROUP_SIZE;
}

// `groupSize` is the text from the number field, so it can be empty
function findGroupSizeError(groupSize: string, role: Role, capacity: number): string | undefined {
  const size = Number(groupSize);
  const minimum = getMinGroupSize(role);
  if (groupSize === "" || !Number.isInteger(size)) return "Please enter the group size as a whole number.";
  if (size > capacity) return `The group is too big: this room has ${capacity} seats.`;
  if (size < minimum) return `The group size must be at least ${minimum}.`;
}

// BR-B12, BR-B16: only students list the other members of their group
export function validateGroup(
  groupSize: string,
  memberEmails: string[],
  role: Role,
  capacity: number,
): GroupErrors {
  const errors: GroupErrors = {};
  const groupSizeError = findGroupSizeError(groupSize, role, capacity);
  if (groupSizeError) errors.groupSize = groupSizeError;
  if (role === "student" && memberEmails.length < MIN_MEMBER_EMAILS) {
    errors.memberEmails = `Please add the emails of at least ${MIN_MEMBER_EMAILS} other students.`;
  }
  return errors;
}

// The same person can be typed as "Ana@…" and "ana@…", so emails are compared in lower case
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const STUDENT_NAME_PATTERN = /^[^\s@]+$/;

// Checks one normalized email before it joins the list. Club emails have the same domain, and
// only the server knows the club list, so it refuses those when the booking is sent.
export function findMemberEmailError(
  email: string,
  memberEmails: string[],
  ownEmail: string,
): string | null {
  const [name, domain, ...rest] = email.split("@");
  if (!STUDENT_NAME_PATTERN.test(name) || domain !== STUDENT_EMAIL_DOMAIN || rest.length > 0) {
    return `Please enter a student email that ends with @${STUDENT_EMAIL_DOMAIN}.`;
  }
  if (email === normalizeEmail(ownEmail)) return "You are in the group already. Add the others.";
  if (memberEmails.includes(email)) return "This email is already in the list.";
  return null;
}
