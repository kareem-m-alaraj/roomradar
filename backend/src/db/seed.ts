// Fills an empty database with the campus, the Fall 2026 timetable, the clubs, the demo accounts
// and made-up bookings and reviews.
// Run it from the backend folder: npx tsx src/db/seed.ts
import { getNow } from "../clock";
import { campusBuildings, campusRooms } from "../data/campusRooms";
import { clubDirectory } from "../data/clubs";
import { fallSchedule } from "../data/fallSchedule";
import type { ScheduleSeed } from "../data/fallSchedule";
import { fallTutorials } from "../data/fallTutorials";
import { accounts } from "../data/mockData";
import { db } from "./connection";
import { insertSampleBookings, insertSampleReviews } from "./sampleBookings";

type CountRow = { count: number };

// The table names can't be a "?", so only these fixed names are allowed in the SQL text
type SeedTable =
  | "buildings"
  | "rooms"
  | "schedule_entries"
  | "clubs"
  | "users"
  | "bookings"
  | "reviews";

function countRows(table: SeedTable): number {
  const row = db.prepare<[], CountRow>(`SELECT COUNT(*) AS count FROM ${table}`).get();
  return row?.count ?? 0;
}

// A table that already has rows is left alone. So a second run adds no duplicates,
// and it doesn't undo what an admin has changed or deleted.
function seedIfEmpty(table: SeedTable, insertRows: () => void): void {
  if (countRows(table) === 0) insertRows();
}

function findIdByCode(table: "buildings" | "rooms", code: string): number {
  const row = db
    .prepare<[string], { id: number }>(`SELECT id FROM ${table} WHERE code = ?`)
    .get(code);
  if (!row) throw new Error(`"${code}" is missing from the table ${table}.`);
  return row.id;
}

function insertBuildings(): void {
  const insert = db.prepare("INSERT INTO buildings (name, code, floors) VALUES (?, ?, ?)");
  for (const { name, code, floors } of campusBuildings) insert.run(name, code, floors);
}

function insertRooms(): void {
  const insertRoom = db.prepare(
    `INSERT INTO rooms (building_id, name, code, floor, type, capacity, faculty, description, is_out_of_service)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertFacility = db.prepare(
    "INSERT INTO room_facilities (room_id, facility) VALUES (?, ?)",
  );
  for (const room of campusRooms) {
    const { lastInsertRowid: roomId } = insertRoom.run(
      findIdByCode("buildings", room.buildingCode),
      room.name,
      room.code,
      room.floor,
      room.type,
      room.capacity,
      room.faculty,
      room.description ?? null,
      room.isOutOfService ? 1 : 0,
    );
    for (const facility of room.facilities) insertFacility.run(roomId, facility);
  }
}

function insertSchedule(): void {
  const insert = db.prepare(
    `INSERT INTO schedule_entries
       (room_id, course_code, title, kind, period, day_of_week, date, start_time, end_time, lecturer)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const entries: ScheduleSeed[] = [...fallSchedule, ...fallTutorials];
  for (const entry of entries) {
    insert.run(
      findIdByCode("rooms", entry.roomCode),
      entry.courseCode,
      entry.title,
      entry.kind,
      entry.period,
      entry.dayOfWeek,
      entry.date,
      entry.startTime,
      entry.endTime,
      entry.lecturer ?? null,
    );
  }
}

function insertClubs(): void {
  const insert = db.prepare("INSERT INTO clubs (name, email) VALUES (?, ?)");
  for (const { name, email } of clubDirectory) insert.run(name, email);
}

// The passwords are already hashed in the mock data
function insertDemoAccounts(): void {
  const insert = db.prepare(
    "INSERT INTO users (name, email, password_hash, faculty) VALUES (?, ?, ?, ?)",
  );
  for (const { name, email, passwordHash, faculty } of accounts) {
    insert.run(name, email, passwordHash, faculty ?? null);
  }
}

// One transaction: if any row is refused, nothing is saved and the script can simply run again
const seedDatabase = db.transaction(() => {
  seedIfEmpty("buildings", insertBuildings);
  seedIfEmpty("rooms", insertRooms);
  seedIfEmpty("schedule_entries", insertSchedule);
  seedIfEmpty("clubs", insertClubs);
  seedIfEmpty("users", insertDemoAccounts);
  // The booking rules need rooms, classes and accounts, so these come last
  seedIfEmpty("bookings", () => insertSampleBookings(getNow()));
  seedIfEmpty("reviews", insertSampleReviews);
});

function countEntries(kind: ScheduleSeed["kind"]): number {
  const row = db
    .prepare<[string], CountRow>("SELECT COUNT(*) AS count FROM schedule_entries WHERE kind = ?")
    .get(kind);
  return row?.count ?? 0;
}

seedDatabase.immediate();
console.table({
  buildings: countRows("buildings"),
  rooms: countRows("rooms"),
  classes: countEntries("lecture"),
  tutorials: countEntries("tutorial"),
  clubs: countRows("clubs"),
  accounts: countRows("users"),
  bookings: countRows("bookings"),
  reviews: countRows("reviews"),
});
