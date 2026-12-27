import type { BookingType, Role, RoomType } from "./types";

export const STATUS_POLL_SECONDS = 15; // BR-N01
export const CAMPUS_TIME_ZONE = "Europe/Sarajevo";
export const OPENING_HOUR = 8; // BR-A05
export const CLOSING_HOUR = 20; // BR-A05
export const TOAST_SECONDS = 5;
export const MIN_PASSWORD_LENGTH = 8; // BR-U01
export const MAX_NAME_LENGTH = 80;
export const STUDENT_EMAIL_DOMAIN = "student.ius.edu.ba"; // BR-U01
export const CODE_LENGTH = 6;
export const CHECK_IN_WINDOW_MINUTES = 15; // BR-B08
export const MAX_RATING = 5; // BR-V01
// The home page leaves these buildings out, because they have no place on the map yet
export const HIDDEN_BUILDING_CODES = ["RC"];

// BR-B17: which roles may make which booking type in which room type.
// Only decides what the page shows; the backend has the same table and checks every booking.
export const BOOKING_POLICY: Record<RoomType, Record<BookingType, Role[]>> = {
  "classroom": { seat: ["student"], room: ["student", "club", "admin"] },
  "computer-lab": { seat: ["student"], room: ["admin"] },
  "amphitheatre": { seat: [], room: ["club", "admin"] },
};
