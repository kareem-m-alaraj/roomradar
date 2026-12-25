import {
  BOOKING_POLICY,
  CHECK_IN_WINDOW_MINUTES,
  CLOSING_HOUR,
  MAX_ACTIVE_BOOKINGS,
  MAX_ACTIVE_ROOM_BOOKINGS,
  MAX_BOOKING_HOURS,
  MAX_DAYS_AHEAD,
  MIN_GROUP_SIZE,
  MIN_MEMBER_EMAILS,
  OPENING_HOUR,
  PURPOSE_BY_ROLE,
} from "../config";
import type {
  Booking,
  BookingStatus,
  NewBooking,
  Role,
  Room,
  RoomType,
  ScheduleEntry,
  User,
} from "../types";
import { addDays, addHours, addMinutes } from "../utils";
import {
  findClassInSlot,
  getBookingsInSlot,
  getOpeningTimes,
  getPeakOccupancy,
  isCurrentBooking,
} from "./availability";

export type RuleError = { status: 400 | 403 | 409; message: string };

// Every rule returns the problem it found, or null when the booking is fine.
type RuleResult = RuleError | null;

const ROLE_LABELS: Record<Role, string> = {
  student: "Student accounts",
  club: "Club accounts",
  admin: "Admin accounts",
};

const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  "classroom": "a classroom",
  "computer-lab": "a computer lab",
  "amphitheatre": "an amphitheatre",
};

// BR-B17: who can book what, by room type and role
export function checkBookingPolicy(booking: NewBooking, room: Room, role: Role): RuleResult {
  if (BOOKING_POLICY[room.type][booking.type].includes(role)) return null;
  const action = booking.type === "seat" ? "book single seats in" : "book the whole of";
  return {
    status: 403,
    message: `${ROLE_LABELS[role]} can't ${action} ${ROOM_TYPE_LABELS[room.type]}.`,
  };
}

// BR-B17: the purpose must match the role
export function checkPurpose(booking: NewBooking, role: Role): RuleResult {
  if (booking.type === "seat") return null;
  if (!booking.purpose) {
    return { status: 400, message: "Please choose a purpose for the whole-room booking." };
  }
  if (booking.purpose === PURPOSE_BY_ROLE[role]) return null;
  return {
    status: 403,
    message: `${ROLE_LABELS[role]} can only book a whole room for the purpose "${PURPOSE_BY_ROLE[role]}".`,
  };
}

// BR-B12: group size between the minimum and the capacity (no minimum for admins, BR-B17)
export function checkGroupSize(booking: NewBooking, room: Room, role: Role): RuleResult {
  if (booking.type === "seat") return null;
  if (booking.groupSize === undefined) {
    return { status: 400, message: "Please enter the group size for the whole-room booking." };
  }
  if (role !== "admin" && booking.groupSize < MIN_GROUP_SIZE) {
    return {
      status: 400,
      message: `A whole-room booking needs a group of at least ${MIN_GROUP_SIZE} people.`,
    };
  }
  if (booking.groupSize > room.capacity) {
    return {
      status: 400,
      message: `The group is too big: ${room.name} has ${room.capacity} seats.`,
    };
  }
  return null;
}

// BR-B16: a student lists the other group members by student email.
// `studentEmails` are the listed emails that belong to students (club emails look the same).
export function checkMemberEmails(
  booking: NewBooking,
  user: User,
  studentEmails: string[],
): RuleResult {
  if (booking.type === "seat" || user.role !== "student") return null;
  const otherMembers = new Set(booking.memberEmails);
  otherMembers.delete(user.email);
  if ([...otherMembers].some((email) => !studentEmails.includes(email))) {
    return { status: 400, message: "Every group member must be listed with a student email." };
  }
  if (otherMembers.size < MIN_MEMBER_EMAILS) {
    return {
      status: 400,
      message: `Please list the student emails of at least ${MIN_MEMBER_EMAILS} other group members.`,
    };
  }
  return null;
}

// BR-B02, BR-B05: the end is after the start, and the booking isn't too long
export function checkDuration(start: Date, end: Date): RuleResult {
  if (end <= start) {
    return { status: 400, message: "The end time must be after the start time." };
  }
  if (end > addHours(start, MAX_BOOKING_HOURS)) {
    return { status: 400, message: `A booking can be at most ${MAX_BOOKING_HOURS} hours long.` };
  }
  return null;
}

// BR-B04: not in the past and not too far ahead
export function checkBookingDate(start: Date, now: Date): RuleResult {
  // Compare whole minutes, so that "book from now" isn't refused a few seconds later
  const currentMinute = new Date(now);
  currentMinute.setSeconds(0, 0);
  if (start < currentMinute) {
    return { status: 400, message: "You can't book a time in the past." };
  }
  if (start > addDays(now, MAX_DAYS_AHEAD)) {
    return { status: 400, message: `You can only book up to ${MAX_DAYS_AHEAD} days ahead.` };
  }
  return null;
}

// BR-A05: inside campus opening hours
export function checkOpeningHours(start: Date, end: Date): RuleResult {
  const { opensAt, closesAt } = getOpeningTimes(start);
  if (start >= opensAt && end <= closesAt) return null;
  return {
    status: 400,
    message: `Rooms can only be booked between ${OPENING_HOUR}:00 and ${CLOSING_HOUR}:00.`,
  };
}

// BR-R06: rooms that are out of service can't be booked
export function checkRoomInService(room: Room): RuleResult {
  if (!room.isOutOfService) return null;
  return { status: 409, message: `${room.name} is out of service and can't be booked.` };
}

// BR-B03: no overlap with a class or exam
export function checkClassClash(schedule: ScheduleEntry[], start: Date, end: Date): RuleResult {
  const clash = findClassInSlot(schedule, start, end);
  if (!clash) return null;
  return {
    status: 409,
    message: `The room is used for ${clash.courseCode} (${clash.kind}) from ${clash.startTime} to ${clash.endTime}.`,
  };
}

// BR-B05, BR-B15: limits on how many current bookings a student can have
export function checkBookingLimits(
  booking: NewBooking,
  userBookings: Booking[],
  role: Role,
): RuleResult {
  if (role !== "student") return null;
  const currentBookings = userBookings.filter(isCurrentBooking);
  const roomBookings = currentBookings.filter((current) => current.type === "room");
  if (booking.type === "room" && roomBookings.length >= MAX_ACTIVE_ROOM_BOOKINGS) {
    return {
      status: 400,
      message: `You can have at most ${MAX_ACTIVE_ROOM_BOOKINGS} active whole-room booking.`,
    };
  }
  if (currentBookings.length >= MAX_ACTIVE_BOOKINGS) {
    return {
      status: 400,
      message: `You can have at most ${MAX_ACTIVE_BOOKINGS} active bookings. Cancel one to book again.`,
    };
  }
  return null;
}

// BR-B18: students and clubs can't be in two places at once.
// Admins are exempt, because an official event can need several rooms.
export function checkOwnOverlap(
  booking: NewBooking,
  userBookings: Booking[],
  role: Role,
): RuleResult {
  if (role === "admin") return null;
  const start = new Date(booking.start);
  const end = new Date(booking.end);
  if (getBookingsInSlot(userBookings, start, end).length === 0) return null;
  return { status: 409, message: "You already have another booking at this time." };
}

// BR-B01, BR-B06, BR-B14: enough space left in the slot
export function checkRoomSpace(
  booking: NewBooking,
  room: Room,
  roomBookings: Booking[],
): RuleResult {
  const start = new Date(booking.start);
  const end = new Date(booking.end);
  const bookingsInSlot = getBookingsInSlot(roomBookings, start, end);

  if (bookingsInSlot.some((existing) => existing.type === "room")) {
    return { status: 409, message: "The room is reserved by a group at this time." };
  }
  if (booking.type === "room") {
    if (bookingsInSlot.length === 0) return null;
    return {
      status: 409,
      message: "The whole room can't be booked because seats are already booked at this time.",
    };
  }
  if (getPeakOccupancy(roomBookings, start, end) >= room.capacity) {
    return { status: 409, message: "The room is full at this time." };
  }
  return null;
}

// Everything that depends only on the request, the room and the timetable
export function checkBookingRequest(
  booking: NewBooking,
  room: Room,
  user: User,
  studentEmails: string[],
  schedule: ScheduleEntry[],
  now: Date,
): RuleResult {
  const start = new Date(booking.start);
  const end = new Date(booking.end);
  return (
    checkBookingPolicy(booking, room, user.role) ??
    checkPurpose(booking, user.role) ??
    checkGroupSize(booking, room, user.role) ??
    checkMemberEmails(booking, user, studentEmails) ??
    checkDuration(start, end) ??
    checkBookingDate(start, now) ??
    checkOpeningHours(start, end) ??
    checkRoomInService(room) ??
    checkClassClash(schedule, start, end)
  );
}

// BR-B06: everything that depends on other bookings, so it must be checked again at save time
export function checkBookingConflicts(
  booking: NewBooking,
  room: Room,
  user: User,
  allBookings: Booking[],
): RuleResult {
  const userBookings = allBookings.filter((existing) => existing.userId === user.id);
  const roomBookings = allBookings.filter((existing) => existing.roomId === room.id);
  return (
    checkBookingLimits(booking, userBookings, user.role) ??
    checkOwnOverlap(booking, userBookings, user.role) ??
    checkRoomSpace(booking, room, roomBookings)
  );
}

// BR-B07: a booking can be cancelled any time before it starts
export function checkCancellation(booking: Booking, now: Date): RuleResult {
  if (!isCurrentBooking(booking)) {
    return { status: 409, message: `This booking is already ${booking.status}.` };
  }
  if (new Date(booking.start) <= now) {
    return { status: 409, message: "This booking has already started and can't be cancelled." };
  }
  return null;
}

// BR-B08: check-in opens when the booking starts and closes a few minutes later
export function checkCheckIn(booking: Booking, now: Date): RuleResult {
  if (booking.status === "no-show") {
    return { status: 409, message: "The check-in time has passed and the booking was released." };
  }
  if (booking.status !== "active") {
    return { status: 409, message: `This booking is already ${booking.status}.` };
  }
  const start = new Date(booking.start);
  const closesAt = addMinutes(start, CHECK_IN_WINDOW_MINUTES);
  if (now >= start && now <= closesAt) return null;
  return {
    status: 409,
    message: `You can check in from the start of your booking until ${CHECK_IN_WINDOW_MINUTES} minutes after it.`,
  };
}

// BR-V02: a finished booking is the proof that someone used the room
export function hasPastBooking(userBookings: Booking[], roomId: number, now: Date): boolean {
  return userBookings.some(
    (booking) =>
      booking.roomId === roomId &&
      new Date(booking.end) <= now &&
      booking.status !== "cancelled" &&
      booking.status !== "no-show",
  );
}

// BR-B08: the status a booking should have by now. Missed check-ins release the seat.
export function getUpToDateStatus(booking: Booking, now: Date): BookingStatus {
  const hasEnded = new Date(booking.end) <= now;
  const checkInClosed = now > addMinutes(new Date(booking.start), CHECK_IN_WINDOW_MINUTES);
  if (booking.status === "checked-in" && hasEnded) return "completed";
  if (booking.status === "active" && (checkInClosed || hasEnded)) return "no-show";
  return booking.status;
}
