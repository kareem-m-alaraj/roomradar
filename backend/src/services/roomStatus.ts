import { getBookings, getSchedule, getSettings } from "../database";
import type { Room, RoomWithStatus } from "../types";
import { addStatusToRoom } from "./availability";

// Loads what the status calculation needs once, then applies it to every room
export async function addStatusToRooms(rooms: Room[], at: Date): Promise<RoomWithStatus[]> {
  const { currentPeriod } = await getSettings();
  const schedule = await getSchedule({ period: currentPeriod });
  const bookings = await getBookings();
  return rooms.map((room) => addStatusToRoom(room, schedule, bookings, at));
}
