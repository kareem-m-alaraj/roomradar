import { getNow } from "../clock";
import { getUpToDateStatus } from "../services/bookingRules";
import type { RuleError } from "../services/bookingRules";
import type {
  Booking,
  BookingStatus,
  BookingType,
  Facility,
  GroupPurpose,
  NewBooking,
  Room,
  RoomType,
} from "../types";
import { db } from "./connection";

export type CreateBookingResult =
  | { status: "success"; booking: Booking }
  | { status: "refused"; error: RuleError };

type BookingRow = {
  id: number;
  roomId: number;
  userId: number;
  type: BookingType;
  groupSize: number | null;
  purpose: GroupPurpose | null;
  memberEmails: string; // a JSON list
  start: string;
  end: string;
  status: BookingStatus;
  createdAt: string;
};

type BookingWithRoomRow = BookingRow & {
  roomName: string;
  roomCode: string;
  buildingId: number;
  floor: number;
  roomType: RoomType;
  capacity: number;
  facilities: string; // a JSON list
  faculty: string;
  description: string | null;
  isOutOfService: number; // 0 or 1
};

// "end" is a reserved word in SQL, so it needs quotes
const BOOKING_COLUMNS = `
  bookings.id, bookings.room_id AS roomId, bookings.user_id AS userId, bookings.type,
  bookings.group_size AS groupSize, bookings.purpose,
  (SELECT json_group_array(email) FROM booking_members WHERE booking_id = bookings.id) AS memberEmails,
  bookings.start_at AS start, bookings.end_at AS "end", bookings.status,
  bookings.created_at AS createdAt`;

const ROOM_COLUMNS = `
  rooms.name AS roomName, rooms.code AS roomCode, rooms.building_id AS buildingId, rooms.floor,
  rooms.type AS roomType, rooms.capacity,
  (SELECT json_group_array(facility) FROM room_facilities WHERE room_id = rooms.id) AS facilities,
  rooms.faculty, rooms.description, rooms.is_out_of_service AS isOutOfService`;

// --- From database rows to the app's types ---

function toBooking(row: BookingRow): Booking {
  const memberEmails = JSON.parse(row.memberEmails) as string[];
  return {
    id: row.id,
    roomId: row.roomId,
    userId: row.userId,
    type: row.type,
    groupSize: row.groupSize ?? undefined,
    purpose: row.purpose ?? undefined,
    memberEmails: memberEmails.length > 0 ? memberEmails : undefined,
    start: row.start,
    end: row.end,
    status: row.status,
    createdAt: row.createdAt,
  };
}

function toBookingWithRoom(row: BookingWithRoomRow): Booking & { room: Room } {
  return {
    ...toBooking(row),
    room: {
      id: row.roomId,
      name: row.roomName,
      code: row.roomCode,
      buildingId: row.buildingId,
      floor: row.floor,
      type: row.roomType,
      capacity: row.capacity,
      facilities: JSON.parse(row.facilities) as Facility[],
      faculty: row.faculty,
      description: row.description ?? undefined,
      isOutOfService: row.isOutOfService === 1,
    },
  };
}

// --- Reading ---

function findBookings(): Booking[] {
  return db
    .prepare<[], BookingRow>(`SELECT ${BOOKING_COLUMNS} FROM bookings ORDER BY id`)
    .all()
    .map(toBooking);
}

function findBookingById(id: number): Booking | undefined {
  const row = db
    .prepare<[number], BookingRow>(`SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = ?`)
    .get(id);
  return row && toBooking(row);
}

function saveStatus(id: number, status: BookingStatus): void {
  db.prepare("UPDATE bookings SET status = ? WHERE id = ?").run(status, id);
}

// Runs before every read, so missed check-ins are released without a background job
const refreshBookingStatuses = db.transaction(() => {
  const now = getNow();
  for (const booking of findBookings()) {
    const status = getUpToDateStatus(booking, now);
    if (status !== booking.status) saveStatus(booking.id, status);
  }
});

export async function getBookings(): Promise<Booking[]> {
  refreshBookingStatuses.immediate();
  return findBookings();
}

export async function getBookingById(id: number): Promise<Booking | undefined> {
  refreshBookingStatuses.immediate();
  return findBookingById(id);
}

export async function getBookingsByUser(userId: number): Promise<(Booking & { room: Room })[]> {
  refreshBookingStatuses.immediate();
  return db
    .prepare<[number], BookingWithRoomRow>(
      `SELECT ${BOOKING_COLUMNS}, ${ROOM_COLUMNS}
       FROM bookings
       JOIN rooms ON rooms.id = bookings.room_id
       WHERE bookings.user_id = ?
       ORDER BY bookings.id`,
    )
    .all(userId)
    .map(toBookingWithRoom);
}

// --- Saving ---

function insertBooking(userId: number, newBooking: NewBooking): number {
  const result = db
    .prepare(
      `INSERT INTO bookings (room_id, user_id, type, group_size, purpose, start_at, end_at, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
    )
    .run(
      newBooking.roomId,
      userId,
      newBooking.type,
      newBooking.groupSize ?? null,
      newBooking.purpose ?? null,
      newBooking.start,
      newBooking.end,
      getNow().toISOString(),
    );
  const bookingId = Number(result.lastInsertRowid);

  const insertMember = db.prepare("INSERT INTO booking_members (booking_id, email) VALUES (?, ?)");
  // The Set skips an email that was entered twice
  for (const email of new Set(newBooking.memberEmails)) {
    insertMember.run(bookingId, email);
  }
  return bookingId;
}

// The check and the save are one transaction: either everything is saved or nothing is.
const checkAndSaveBooking = db.transaction(
  (
    userId: number,
    newBooking: NewBooking,
    findConflict: (currentBookings: Booking[]) => RuleError | null,
  ): CreateBookingResult => {
    refreshBookingStatuses();
    const error = findConflict(findBookings());
    if (error) return { status: "refused", error };

    const booking = findBookingById(insertBooking(userId, newBooking));
    if (!booking) throw new Error("The new booking could not be read back.");
    return { status: "success", booking };
  },
);

// "immediate" locks writing before the check starts, so a second booking has to wait
// and then sees the first one. That way two students can't both take the last seat.
export async function createBooking(
  userId: number,
  newBooking: NewBooking,
  findConflict: (currentBookings: Booking[]) => RuleError | null,
): Promise<CreateBookingResult> {
  return checkAndSaveBooking.immediate(userId, newBooking, findConflict);
}

const cancelAll = db.transaction((ids: number[]) => {
  for (const id of ids) saveStatus(id, "cancelled");
});

export async function cancelBookings(ids: number[]): Promise<void> {
  cancelAll.immediate(ids);
}

export async function updateBookingStatus(
  id: number,
  status: BookingStatus,
): Promise<Booking | undefined> {
  saveStatus(id, status);
  return findBookingById(id);
}
