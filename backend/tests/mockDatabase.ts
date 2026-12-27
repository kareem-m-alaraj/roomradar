import * as mockData from "../src/data/mockData";
import { db } from "../src/db/connection";

type Row = Record<string, string | number | null>;

function insertRow(table: string, row: Row): void {
  const columns = Object.keys(row);
  const placeholders = columns.map(() => "?").join(", ");
  db.prepare(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${placeholders})`).run(
    ...Object.values(row),
  );
}

// The tests know these made-up rooms, classes and bookings by their ids
export const insertMockData = db.transaction((): void => {
  for (const { id, name, email, passwordHash, faculty } of mockData.accounts) {
    insertRow("users", { id, name, email, password_hash: passwordHash, faculty: faculty ?? null });
  }
  for (const { id, name, email } of mockData.clubs) insertRow("clubs", { id, name, email });
  for (const { id, name, code, floors } of mockData.buildings) {
    insertRow("buildings", { id, name, code, floors });
  }
  for (const room of mockData.rooms) {
    insertRow("rooms", {
      id: room.id,
      building_id: room.buildingId,
      name: room.name,
      code: room.code,
      floor: room.floor,
      type: room.type,
      capacity: room.capacity,
      faculty: room.faculty,
      description: room.description ?? null,
      is_out_of_service: room.isOutOfService ? 1 : 0,
    });
    for (const facility of room.facilities) {
      insertRow("room_facilities", { room_id: room.id, facility });
    }
  }
  for (const entry of mockData.schedule) {
    insertRow("schedule_entries", {
      id: entry.id,
      room_id: entry.roomId,
      course_code: entry.courseCode,
      title: entry.title,
      kind: entry.kind,
      period: entry.period,
      day_of_week: entry.dayOfWeek,
      date: entry.date,
      start_time: entry.startTime,
      end_time: entry.endTime,
      lecturer: entry.lecturer ?? null,
    });
  }
  for (const booking of mockData.bookings) {
    insertRow("bookings", {
      id: booking.id,
      room_id: booking.roomId,
      user_id: booking.userId,
      type: booking.type,
      group_size: booking.groupSize ?? null,
      purpose: booking.purpose ?? null,
      start_at: booking.start,
      end_at: booking.end,
      status: booking.status,
      created_at: booking.createdAt,
    });
  }
  for (const review of mockData.reviews) {
    insertRow("reviews", {
      id: review.id,
      room_id: review.roomId,
      user_id: review.userId,
      rating: review.rating,
      comment: review.comment ?? null,
      created_at: review.createdAt,
    });
  }
  for (const note of mockData.notes) {
    insertRow("room_notes", {
      id: note.id,
      room_id: note.roomId,
      author_id: note.authorId,
      text: note.text,
      created_at: note.createdAt,
    });
  }
});
