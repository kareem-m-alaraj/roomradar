import { getNow } from "../clock";
import { cancelBookings, createNote, getBookings, getSchedule, getSettings } from "../database";
import type { Booking, ScheduleEntry, SchedulePeriod } from "../types";
import {
  describePeriodChange,
  describeScheduleChange,
  findBookingsToCancel,
} from "./scheduleRules";

// BR-B11: cancels every current booking that clashes with one of these classes
async function cancelClashingBookings(entries: ScheduleEntry[]): Promise<Booking[]> {
  const clashingBookings = findBookingsToCancel(entries, await getBookings(), getNow());
  await cancelBookings(clashingBookings.map((booking) => booking.id));
  return clashingBookings;
}

// BR-B11, BR-S04: makes room for a new or moved class and tells people about it with a room note.
// Returns how many bookings were cancelled.
export async function applyScheduleChange(
  entry: ScheduleEntry,
  action: "added" | "moved to" | "updated",
  adminId: number,
): Promise<number> {
  const { currentPeriod } = await getSettings();
  // A class from another period doesn't take place now, so it doesn't clash with anything
  const cancelled = await cancelClashingBookings(entry.period === currentPeriod ? [entry] : []);

  // Fixing a title or a lecturer isn't news for the people who use the room
  if (action !== "updated" || cancelled.length > 0) {
    const text = describeScheduleChange(entry, action, cancelled.length);
    await createNote(entry.roomId, adminId, text);
  }
  return cancelled.length;
}

// BR-S05: makes room for all classes and exams of the new period, with one note per affected room.
// Returns how many bookings were cancelled.
export async function applyPeriodChange(period: SchedulePeriod, adminId: number): Promise<number> {
  const cancelled = await cancelClashingBookings(await getSchedule({ period }));
  const affectedRoomIds = new Set(cancelled.map((booking) => booking.roomId));
  for (const roomId of affectedRoomIds) {
    const cancelledInRoom = cancelled.filter((booking) => booking.roomId === roomId);
    await createNote(roomId, adminId, describePeriodChange(period, cancelledInRoom.length));
  }
  return cancelled.length;
}
