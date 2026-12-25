import { CLOSING_HOUR, FILLING_THRESHOLD, OPENING_HOUR } from "../config";
import type { Booking, Room, RoomStatus, RoomWithStatus, ScheduleEntry } from "../types";
import { atTime, getDayOfWeek, overlaps, toDateString } from "../utils";

type StatusResult = {
  status: RoomStatus;
  occupancy: number;
  currentClass?: ScheduleEntry;
};

// Campus opening and closing time on a given day (BR-A05)
export function getOpeningTimes(day: Date): { opensAt: Date; closesAt: Date } {
  const opensAt = new Date(day);
  opensAt.setHours(OPENING_HOUR, 0, 0, 0);
  const closesAt = new Date(day);
  closesAt.setHours(CLOSING_HOUR, 0, 0, 0);
  return { opensAt, closesAt };
}

export function isCampusOpen(at: Date): boolean {
  const { opensAt, closesAt } = getOpeningTimes(at);
  return opensAt <= at && at < closesAt;
}

// Weekly classes match on the weekday, one-time entries on the exact date (BR-S03)
export function isOnDay(entry: ScheduleEntry, day: Date): boolean {
  if (entry.date !== null) return entry.date === toDateString(day);
  return entry.dayOfWeek === getDayOfWeek(day);
}

export function isClassRunning(entry: ScheduleEntry, at: Date): boolean {
  return (
    isOnDay(entry, at) && atTime(at, entry.startTime) <= at && at < atTime(at, entry.endTime)
  );
}

export function getScheduleForDay(schedule: ScheduleEntry[], day: Date): ScheduleEntry[] {
  return schedule
    .filter((entry) => isOnDay(entry, day))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

// The class or exam that overlaps a time slot, if there is one
export function findClassInSlot(
  schedule: ScheduleEntry[],
  start: Date,
  end: Date,
): ScheduleEntry | undefined {
  return getScheduleForDay(schedule, start).find((entry) =>
    overlaps(start, end, atTime(start, entry.startTime), atTime(start, entry.endTime)),
  );
}

// Cancelled, completed and no-show bookings no longer take up space
export function isCurrentBooking(booking: Booking): boolean {
  return booking.status === "active" || booking.status === "checked-in";
}

export function getBookingsInSlot(bookings: Booking[], start: Date, end: Date): Booking[] {
  return bookings.filter(
    (booking) =>
      isCurrentBooking(booking) &&
      overlaps(start, end, new Date(booking.start), new Date(booking.end)),
  );
}

function getBookingsAt(bookings: Booking[], at: Date): Booking[] {
  return bookings.filter(
    (booking) =>
      isCurrentBooking(booking) && new Date(booking.start) <= at && at < new Date(booking.end),
  );
}

// The highest number of seats taken at any one moment in the slot.
// Counting every overlapping booking would be wrong: 10–11 and 11–12 share one seat.
export function getPeakOccupancy(bookings: Booking[], start: Date, end: Date): number {
  const seatBookings = getBookingsInSlot(bookings, start, end).filter(
    (booking) => booking.type === "seat",
  );
  // Occupancy only goes up when a booking starts, so these are the only moments to check
  const moments = [
    start,
    ...seatBookings.map((booking) => new Date(booking.start)).filter((time) => time > start),
  ];
  return Math.max(...moments.map((moment) => getBookingsAt(seatBookings, moment).length));
}

// `schedule` and `bookings` may cover many rooms; only this room's entries are used.
// `schedule` must already be limited to the current period (BR-A06).
export function computeRoomStatus(
  room: Room,
  schedule: ScheduleEntry[],
  bookings: Booking[],
  at: Date,
): StatusResult {
  if (room.isOutOfService || !isCampusOpen(at)) return { status: "closed", occupancy: 0 }; // BR-R06, BR-A05

  const currentClass = schedule.find(
    (entry) => entry.roomId === room.id && isClassRunning(entry, at),
  );
  if (currentClass) return { status: "in-class", occupancy: 0, currentClass }; // BR-A01

  const currentBookings = getBookingsAt(bookings, at).filter(
    (booking) => booking.roomId === room.id,
  );
  const roomBooking = currentBookings.find((booking) => booking.type === "room");
  if (roomBooking) return { status: "reserved", occupancy: roomBooking.groupSize ?? 0 }; // BR-B14

  const occupancy = currentBookings.length;
  if (occupancy >= room.capacity) return { status: "full", occupancy }; // BR-A02
  if (occupancy >= room.capacity * FILLING_THRESHOLD) return { status: "filling", occupancy }; // BR-A04
  return { status: "free", occupancy };
}

export function addStatusToRoom(
  room: Room,
  schedule: ScheduleEntry[],
  bookings: Booking[],
  at: Date,
): RoomWithStatus {
  const nextClass = getScheduleForDay(schedule, at).find(
    (entry) => entry.roomId === room.id && atTime(at, entry.startTime) > at,
  );
  return {
    ...room,
    ...computeRoomStatus(room, schedule, bookings, at),
    nextClassAt: nextClass && atTime(at, nextClass.startTime).toISOString(),
  };
}
