// MADE UP for the demo: these bookings and reviews are not from real students.
import { CLOSING_HOUR, OPENING_HOUR, STUDENT_EMAIL_DOMAIN } from "../config";
import { checkBookingConflicts, checkBookingRequest } from "../services/bookingRules";
import type { Booking, NewBooking, NewReview, Role, Room, ScheduleEntry, User } from "../types";
import { addDays, addHours, addMinutes, getDayOfWeek, overlaps } from "../utils";
import { db } from "./connection";

type VisitPlan = {
  email: string;
  thisWeek: number[]; // hours of each visit
  earlierWeeks: number[]; // the first visit was one week ago, the second two weeks ago, …
};

type SlotRequest = Pick<NewBooking, "type" | "groupSize" | "purpose"> & {
  email: string;
  role: Role;
  hours: number;
  days: Date[]; // the days to try, best one first
};

const STUDENT_ONE = `student.one@${STUDENT_EMAIL_DOMAIN}`;
const STUDENT_TWO = `student.two@${STUDENT_EMAIL_DOMAIN}`;
const CLASSMATE_ONE = `classmate1@${STUDENT_EMAIL_DOMAIN}`;
const CLASSMATE_TWO = `classmate2@${STUDENT_EMAIL_DOMAIN}`;
const CLASSMATE_THREE = `classmate3@${STUDENT_EMAIL_DOMAIN}`;
const ENGINEERING_CLUB = `iec@${STUDENT_EMAIL_DOMAIN}`;

// Every student has a different total, so the usage report has something to compare
const VISIT_PLANS: VisitPlan[] = [
  { email: STUDENT_ONE, thisWeek: [2, 2, 1.5], earlierWeeks: [2, 1] },
  { email: STUDENT_TWO, thisWeek: [2, 1.5], earlierWeeks: [2, 2, 2] },
  { email: CLASSMATE_ONE, thisWeek: [2], earlierWeeks: [1.5] },
  { email: CLASSMATE_TWO, thisWeek: [1], earlierWeeks: [2, 2, 2, 1] },
  { email: CLASSMATE_THREE, thisWeek: [], earlierWeeks: [2, 1, 1.5] },
];

const SAMPLE_REVIEWS: (NewReview & { email: string })[] = [
  { email: STUDENT_ONE, rating: 5, comment: "Quiet and easy to find. I got a lot done." },
  { email: STUDENT_TWO, rating: 4, comment: "Good place to study between classes." },
  { email: CLASSMATE_TWO, rating: 3, comment: "Fine for an hour, but a bit noisy." },
];

const DAYS_PER_WEEK = 7;
const FRIDAY = 5;
const HOURS_BOOKED_IN_ADVANCE = 2;
const CLUB_MEETING_SIZE = 15;
const START_HOURS = Array.from(
  { length: CLOSING_HOUR - OPENING_HOUR },
  (_, index) => OPENING_HOUR + index,
);

// --- What is already in the database ---

function findUser(email: string, role: Role): User {
  const user = db
    .prepare<[string], Pick<User, "id" | "name" | "email">>(
      "SELECT id, name, email FROM users WHERE email = ?",
    )
    .get(email);
  if (!user) throw new Error(`The demo account ${email} is missing.`);
  return { ...user, role };
}

function findRooms(): Room[] {
  return db
    .prepare<[], Omit<Room, "facilities" | "isOutOfService"> & { isOutOfService: number }>(
      `SELECT id, name, code, building_id AS buildingId, floor, type, capacity, faculty,
              is_out_of_service AS isOutOfService
       FROM rooms ORDER BY id`,
    )
    .all()
    .map((room) => ({ ...room, facilities: [], isOutOfService: room.isOutOfService === 1 }));
}

function findCurrentSchedule(): ScheduleEntry[] {
  return db
    .prepare<[], ScheduleEntry>(
      `SELECT id, room_id AS roomId, course_code AS courseCode, title, kind, period,
              day_of_week AS dayOfWeek, date, start_time AS startTime, end_time AS endTime
       FROM schedule_entries
       WHERE period = (SELECT current_period FROM settings)`,
    )
    .all();
}

// --- Days ---

function getMonday(day: Date): Date {
  const monday = addDays(day, 1 - getDayOfWeek(day));
  monday.setHours(0, 0, 0, 0);
  return monday;
}

// Monday to Friday of the week that started `weeksAgo` weeks before this one
function getWeekdays(now: Date, weeksAgo: number): Date[] {
  const monday = addDays(getMonday(now), -weeksAgo * DAYS_PER_WEEK);
  return Array.from({ length: FRIDAY }, (_, index) => addDays(monday, index));
}

function getNextWeekdays(now: Date): Date[] {
  return Array.from({ length: DAYS_PER_WEEK }, (_, index) => addDays(now, index + 1)).filter(
    (day) => getDayOfWeek(day) <= FRIDAY,
  );
}

// Starts the list at another place, so the bookings don't all get the same day, hour and room
function rotate<T>(items: T[], steps: number): T[] {
  const start = steps % items.length;
  return [...items.slice(start), ...items.slice(0, start)];
}

// --- Bookings ---

export function insertSampleBookings(now: Date): void {
  const rooms = findRooms();
  const schedule = findCurrentSchedule();
  const saved: Booking[] = [];
  const insert = db.prepare(
    `INSERT INTO bookings (room_id, user_id, type, group_size, purpose, start_at, end_at, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  // Uses the same rules as a real booking, checked at the moment it would have been made
  function isAllowed(booking: NewBooking, room: Room, user: User, createdAt: Date): boolean {
    const roomSchedule = schedule.filter((entry) => entry.roomId === room.id);
    // Bookings that were open at the same time: made before this one ended, and ended after it was made
    const currentBookings = saved
      .filter(
        (other) =>
          other.status !== "cancelled" &&
          overlaps(createdAt, new Date(booking.end), new Date(other.createdAt), new Date(other.end)),
      )
      .map((other): Booking => ({ ...other, status: "active" }));
    return (
      checkBookingRequest(booking, room, user, [], roomSchedule, createdAt) === null &&
      checkBookingConflicts(booking, room, user, currentBookings) === null
    );
  }

  // Saves the booking in the first free slot. Returns false when these days have none.
  function addBooking(request: SlotRequest, status: Booking["status"]): boolean {
    const { email, role, hours, days, type, groupSize, purpose } = request;
    const user = findUser(email, role);
    const isUpcoming = status === "active" || status === "cancelled";

    for (const day of days) {
      for (const hour of rotate(START_HOURS, saved.length * 3)) {
        const startTime = new Date(day);
        startTime.setHours(hour, 0, 0, 0);
        const endTime = addMinutes(startTime, hours * 60);
        if (!isUpcoming && endTime > now) continue; // a visit has to be over already
        const createdAt = isUpcoming ? now : addHours(startTime, -HOURS_BOOKED_IN_ADVANCE);
        const [start, end] = [startTime.toISOString(), endTime.toISOString()];

        for (const room of rotate(rooms, saved.length * 5)) {
          const booking: NewBooking = { roomId: room.id, type, groupSize, purpose, start, end };
          if (!isAllowed(booking, room, user, createdAt)) continue;
          const { lastInsertRowid } = insert.run(
            room.id,
            user.id,
            type,
            groupSize ?? null,
            purpose ?? null,
            start,
            end,
            status,
            createdAt.toISOString(),
          );
          saved.push({
            id: Number(lastInsertRowid),
            userId: user.id,
            ...booking,
            status,
            createdAt: createdAt.toISOString(),
          });
          return true;
        }
      }
    }
    return false;
  }

  function addSeat(email: string, hours: number, days: Date[], status: Booking["status"]): boolean {
    return addBooking({ email, role: "student", type: "seat", hours, days }, status);
  }

  function requireSlot(wasAdded: boolean): void {
    if (!wasAdded) throw new Error("There is no free slot for a sample booking.");
  }

  for (const { email, thisWeek, earlierWeeks } of VISIT_PLANS) {
    earlierWeeks.forEach((hours, index) => {
      const days = rotate(getWeekdays(now, index + 1), saved.length);
      requireSlot(addSeat(email, hours, days, "completed"));
    });
    for (const hours of thisWeek) {
      const days = rotate(getWeekdays(now, 0), saved.length);
      // Early on Monday nothing has happened yet this week, so the visit moves to last week
      requireSlot(
        addSeat(email, hours, days, "completed") ||
          addSeat(email, hours, getWeekdays(now, 1), "completed"),
      );
    }
  }

  const nextWeekdays = getNextWeekdays(now);
  requireSlot(addSeat(CLASSMATE_THREE, 1, getWeekdays(now, 1), "no-show"));
  requireSlot(addSeat(CLASSMATE_ONE, 1, nextWeekdays, "cancelled"));
  requireSlot(addSeat(STUDENT_ONE, 2, nextWeekdays, "active"));
  requireSlot(addSeat(STUDENT_TWO, 1, nextWeekdays, "active"));
  requireSlot(addSeat(STUDENT_TWO, 1.5, rotate(nextWeekdays, 1), "active"));
  requireSlot(
    addBooking(
      {
        email: ENGINEERING_CLUB,
        role: "club",
        type: "room",
        purpose: "club-meeting",
        groupSize: CLUB_MEETING_SIZE,
        hours: 2,
        days: nextWeekdays,
      },
      "active",
    ),
  );
}

// --- Reviews ---

// Each review is about the student's last finished visit, and is written when that visit ends
export function insertSampleReviews(): void {
  const findLastVisit = db.prepare<[number], { roomId: number; end: string }>(
    `SELECT room_id AS roomId, end_at AS "end" FROM bookings
     WHERE user_id = ? AND status = 'completed'
     ORDER BY end_at DESC LIMIT 1`,
  );
  const insert = db.prepare(
    "INSERT INTO reviews (room_id, user_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?)",
  );
  for (const { email, rating, comment } of SAMPLE_REVIEWS) {
    const user = findUser(email, "student");
    const visit = findLastVisit.get(user.id);
    if (visit) insert.run(visit.roomId, user.id, rating, comment ?? null, visit.end);
  }
}
