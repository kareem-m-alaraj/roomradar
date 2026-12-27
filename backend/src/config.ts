import { existsSync } from "node:fs";
import path from "node:path";
import type { BookingType, GroupPurpose, Role, RoomType } from "./types";

// Secrets such as the email password are in backend/.env, which is never committed
const ENV_FILE = path.join(import.meta.dirname, "../.env");
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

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
export const MAX_NAME_LENGTH = 80;

// The Gmail account that sends the codes. Without it, the codes are printed in the terminal.
export const EMAIL_USER = process.env.EMAIL_USER ?? "";
// Google shows app passwords in groups of four letters, but the spaces are not part of them
export const EMAIL_APP_PASSWORD = (process.env.EMAIL_APP_PASSWORD ?? "").replaceAll(" ", "");

// Six digits are easy to guess, so every code has few tries and every email gets few codes
export const CODE_LENGTH = 6;
export const CODE_VALID_MINUTES = 15;
export const MAX_CODE_ATTEMPTS = 5;
export const CODE_WAIT_SECONDS = 60;
export const MAX_CODES_PER_HOUR = 5;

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
