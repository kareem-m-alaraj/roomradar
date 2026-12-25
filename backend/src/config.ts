import type { BookingType, GroupPurpose, Role, RoomType } from "./types";

export const PORT = Number(process.env.PORT ?? 3001);

// "HH:mm" class times and opening hours are campus local time, wherever the server runs.
export const CAMPUS_TIME_ZONE = "Europe/Sarajevo";
process.env.TZ = CAMPUS_TIME_ZONE;

export const OPENING_HOUR = 8; // BR-A05
export const CLOSING_HOUR = 20; // BR-A05
export const MAX_BOOKING_HOURS = 2; // BR-B05
export const MAX_ACTIVE_BOOKINGS = 2; // BR-B05
export const MAX_DAYS_AHEAD = 7; // BR-B04
export const CHECK_IN_WINDOW_MINUTES = 15; // BR-B08
export const MIN_GROUP_SIZE = 10; // BR-B12
export const MIN_MEMBER_EMAILS = MIN_GROUP_SIZE - 1; // BR-B16: the organiser is the last member
export const MAX_ACTIVE_ROOM_BOOKINGS = 1; // BR-B15
export const FILLING_THRESHOLD = 0.7; // BR-A04

// BR-U01: clubs use the student domain too, so the club list decides who is a club
export const STUDENT_EMAIL_DOMAIN = "student.ius.edu.ba";
export const ADMIN_EMAILS = ["admin@campus.example"];

export const MIN_PASSWORD_LENGTH = 8; // BR-U01

// BR-B17: which roles may make which booking type in which room type.
// Record<RoomType, …> makes TypeScript check that every room type is covered.
export const BOOKING_POLICY: Record<RoomType, Record<BookingType, Role[]>> = {
  "classroom": { seat: ["student"], room: ["student", "club", "admin"] },
  "computer-lab": { seat: ["student"], room: ["admin"] },
  "amphitheatre": { seat: [], room: ["club", "admin"] },
};

// BR-B17: the purpose of a whole-room booking must match the role.
export const PURPOSE_BY_ROLE: Record<Role, GroupPurpose> = {
  student: "group-study",
  club: "club-meeting",
  admin: "official",
};
