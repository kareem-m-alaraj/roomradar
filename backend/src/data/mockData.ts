import { getNow } from "../clock";
import { ADMIN_EMAILS, STUDENT_EMAIL_DOMAIN } from "../config";
import { hashPassword } from "../services/passwords";
import type {
  Account,
  Booking,
  Building,
  Club,
  Facility,
  Review,
  Room,
  RoomNote,
  ScheduleEntry,
  Settings,
  UserProfile,
} from "../types";
import { addDays, addHours, atTime, getDayOfWeek, toDateString } from "../utils";
import { clubDirectory } from "./clubs";

const ENGINEERING = "Engineering and Natural Sciences";
const BUSINESS = "Business and Administration";
const ARTS = "Arts and Social Sciences";

const STUDENT_ONE_ID = 1;
const STUDENT_TWO_ID = 2;
const ENGINEERING_CLUB_ID = 3;
const DEBATE_CLUB_ID = 4;
const ADMIN_ID = 5;

// Seed times are relative to the moment the server starts, so the demo always looks alive.
const now = getNow();
const currentHour = new Date(now);
currentHour.setMinutes(0, 0, 0);

// --- Users ---

const demoUsers: UserProfile[] = [
  { id: STUDENT_ONE_ID, name: "Student One", email: `student.one@${STUDENT_EMAIL_DOMAIN}`, faculty: ENGINEERING },
  { id: STUDENT_TWO_ID, name: "Student Two", email: `student.two@${STUDENT_EMAIL_DOMAIN}`, faculty: BUSINESS },
  { id: ENGINEERING_CLUB_ID, name: "IUS Engineering Club (IEC)", email: `iec@${STUDENT_EMAIL_DOMAIN}` },
  { id: DEBATE_CLUB_ID, name: "IUS Debate Club", email: `debateclub@${STUDENT_EMAIL_DOMAIN}` },
  { id: ADMIN_ID, name: "Campus Admin", email: ADMIN_EMAILS[0], faculty: ENGINEERING },
];

// One student takes one seat, so the busy rooms below need enough students to fill them.
const CLASSMATE_COUNT = 43;
const classmates: UserProfile[] = Array.from({ length: CLASSMATE_COUNT }, (_, index) => ({
  id: demoUsers.length + index + 1,
  name: `Classmate ${index + 1}`,
  email: `classmate${index + 1}@${STUDENT_EMAIL_DOMAIN}`,
  faculty: [ENGINEERING, BUSINESS, ARTS][index % 3],
}));

// Demo accounts only. Every account gets its own salt, so the stored hashes are all different.
const DEMO_PASSWORD = "CampusDemo2026";

export const accounts: Account[] = await Promise.all(
  [...demoUsers, ...classmates].map(async (user) => ({
    ...user,
    passwordHash: await hashPassword(DEMO_PASSWORD),
  })),
);

export const clubs: Club[] = clubDirectory.map((club, index) => ({ id: index + 1, ...club }));

// --- Buildings and rooms ---

export const buildings: Building[] = [
  { id: 1, name: "Building A", code: "A", floors: 3 },
  { id: 2, name: "Building B", code: "B", floors: 3 },
  { id: 3, name: "Building C", code: "C", floors: 2 },
];

const BASIC: Facility[] = ["whiteboard", "sockets"];
const STANDARD: Facility[] = ["projector", "whiteboard", "sockets"];
const PREMIUM: Facility[] = ["projector", "whiteboard", "sockets", "air-conditioning"];
const LAB: Facility[] = ["projector", "whiteboard", "sockets", "air-conditioning", "computers"];
const HALL: Facility[] = ["projector", "sockets", "air-conditioning"];

export const rooms: Room[] = [
  { id: 1, name: "Room A-101", code: "A-101", buildingId: 1, floor: 1, type: "classroom", capacity: 40, facilities: STANDARD, faculty: ENGINEERING, description: "Bright classroom next to the main entrance.", isOutOfService: false },
  { id: 2, name: "Room A-102", code: "A-102", buildingId: 1, floor: 1, type: "classroom", capacity: 30, facilities: BASIC, faculty: ENGINEERING, isOutOfService: false },
  { id: 3, name: "Amphitheatre A-103", code: "A-103", buildingId: 1, floor: 1, type: "amphitheatre", capacity: 120, facilities: HALL, faculty: ENGINEERING, description: "Large hall with tiered seating and a stage.", isOutOfService: false },
  { id: 4, name: "Room A-201", code: "A-201", buildingId: 1, floor: 2, type: "classroom", capacity: 20, facilities: BASIC, faculty: ENGINEERING, description: "Small and quiet, popular for studying.", isOutOfService: false },
  { id: 5, name: "Computer Lab A-204", code: "A-204", buildingId: 1, floor: 2, type: "computer-lab", capacity: 30, facilities: LAB, faculty: ENGINEERING, description: "Lab with 30 desktop computers.", isOutOfService: false },
  { id: 6, name: "Room A-301", code: "A-301", buildingId: 1, floor: 3, type: "classroom", capacity: 24, facilities: PREMIUM, faculty: ENGINEERING, isOutOfService: false },
  { id: 7, name: "Room A-302", code: "A-302", buildingId: 1, floor: 3, type: "classroom", capacity: 36, facilities: STANDARD, faculty: ENGINEERING, isOutOfService: false },
  { id: 8, name: "Room B-101", code: "B-101", buildingId: 2, floor: 1, type: "classroom", capacity: 60, facilities: PREMIUM, faculty: BUSINESS, description: "Large classroom with movable desks.", isOutOfService: false },
  { id: 9, name: "Room B-102", code: "B-102", buildingId: 2, floor: 1, type: "classroom", capacity: 30, facilities: STANDARD, faculty: BUSINESS, isOutOfService: false },
  { id: 10, name: "Room B-201", code: "B-201", buildingId: 2, floor: 2, type: "classroom", capacity: 45, facilities: STANDARD, faculty: BUSINESS, isOutOfService: false },
  { id: 11, name: "Room B-202", code: "B-202", buildingId: 2, floor: 2, type: "classroom", capacity: 25, facilities: PREMIUM, faculty: BUSINESS, description: "Good for group work, with round tables.", isOutOfService: false },
  { id: 12, name: "Room B-301", code: "B-301", buildingId: 2, floor: 3, type: "classroom", capacity: 50, facilities: STANDARD, faculty: BUSINESS, isOutOfService: false },
  { id: 13, name: "Room B-302", code: "B-302", buildingId: 2, floor: 3, type: "classroom", capacity: 35, facilities: BASIC, faculty: BUSINESS, description: "Closed while the heating is repaired.", isOutOfService: true },
  { id: 14, name: "Amphitheatre C-101", code: "C-101", buildingId: 3, floor: 1, type: "amphitheatre", capacity: 100, facilities: HALL, faculty: ARTS, isOutOfService: false },
  { id: 15, name: "Room C-102", code: "C-102", buildingId: 3, floor: 1, type: "classroom", capacity: 40, facilities: STANDARD, faculty: ARTS, isOutOfService: false },
  { id: 16, name: "Computer Lab C-103", code: "C-103", buildingId: 3, floor: 1, type: "computer-lab", capacity: 25, facilities: LAB, faculty: ARTS, description: "Design lab with large screens.", isOutOfService: false },
  { id: 17, name: "Room C-201", code: "C-201", buildingId: 3, floor: 2, type: "classroom", capacity: 30, facilities: PREMIUM, faculty: ARTS, isOutOfService: false },
  { id: 18, name: "Room C-202", code: "C-202", buildingId: 3, floor: 2, type: "classroom", capacity: 22, facilities: BASIC, faculty: ARTS, description: "Quiet corner room with a view of the park.", isOutOfService: false },
];

// --- Schedule ---

// The next date (today included) that falls on this weekday, so exams are always coming up
function getNextWeekday(dayOfWeek: number): string {
  const daysAhead = (dayOfWeek - getDayOfWeek(now) + 7) % 7;
  return toDateString(addDays(now, daysAhead));
}

// Rooms 4, 6, 11, 12 and 18 have no classes, so the seat bookings below never clash.
const entries: Omit<ScheduleEntry, "id">[] = [
  // Normal period: repeats every week
  { roomId: 1, courseCode: "CS101", title: "Introduction to Programming", kind: "lecture", period: "normal", dayOfWeek: 1, date: null, startTime: "09:00", endTime: "11:00", lecturer: "Lecturer A" },
  { roomId: 1, courseCode: "CS101", title: "Introduction to Programming", kind: "tutorial", period: "normal", dayOfWeek: 3, date: null, startTime: "13:00", endTime: "15:00", lecturer: "Assistant A" },
  { roomId: 1, courseCode: "MATH101", title: "Calculus I", kind: "lecture", period: "normal", dayOfWeek: 5, date: null, startTime: "10:00", endTime: "12:00", lecturer: "Lecturer B" },
  { roomId: 2, courseCode: "MATH201", title: "Linear Algebra", kind: "lecture", period: "normal", dayOfWeek: 2, date: null, startTime: "09:00", endTime: "12:00", lecturer: "Lecturer B" },
  { roomId: 2, courseCode: "MATH201", title: "Linear Algebra", kind: "tutorial", period: "normal", dayOfWeek: 4, date: null, startTime: "15:00", endTime: "17:00", lecturer: "Assistant B" },
  { roomId: 3, courseCode: "PHY101", title: "General Physics", kind: "lecture", period: "normal", dayOfWeek: 1, date: null, startTime: "12:00", endTime: "15:00", lecturer: "Lecturer C" },
  { roomId: 3, courseCode: "PHY101", title: "General Physics", kind: "lecture", period: "normal", dayOfWeek: 4, date: null, startTime: "09:00", endTime: "11:00", lecturer: "Lecturer C" },
  { roomId: 5, courseCode: "CS412", title: "Web Application Development", kind: "tutorial", period: "normal", dayOfWeek: 2, date: null, startTime: "13:00", endTime: "15:00", lecturer: "Assistant A" },
  { roomId: 5, courseCode: "CS310", title: "Databases", kind: "tutorial", period: "normal", dayOfWeek: 3, date: null, startTime: "09:00", endTime: "11:00", lecturer: "Assistant C" },
  { roomId: 5, courseCode: "CS310", title: "Databases", kind: "tutorial", period: "normal", dayOfWeek: 5, date: null, startTime: "14:00", endTime: "16:00", lecturer: "Assistant C" },
  { roomId: 7, courseCode: "CS412", title: "Web Application Development", kind: "lecture", period: "normal", dayOfWeek: 1, date: null, startTime: "15:00", endTime: "18:00", lecturer: "Lecturer D" },
  { roomId: 7, courseCode: "CS310", title: "Databases", kind: "lecture", period: "normal", dayOfWeek: 4, date: null, startTime: "11:00", endTime: "14:00", lecturer: "Lecturer D" },
  { roomId: 8, courseCode: "BUS101", title: "Principles of Management", kind: "lecture", period: "normal", dayOfWeek: 1, date: null, startTime: "10:00", endTime: "13:00", lecturer: "Lecturer E" },
  { roomId: 8, courseCode: "ECON101", title: "Microeconomics", kind: "lecture", period: "normal", dayOfWeek: 3, date: null, startTime: "10:00", endTime: "13:00", lecturer: "Lecturer F" },
  { roomId: 8, courseCode: "ECON101", title: "Microeconomics", kind: "tutorial", period: "normal", dayOfWeek: 5, date: null, startTime: "12:00", endTime: "14:00", lecturer: "Assistant F" },
  { roomId: 9, courseCode: "BUS210", title: "Marketing", kind: "lecture", period: "normal", dayOfWeek: 2, date: null, startTime: "14:00", endTime: "17:00", lecturer: "Lecturer E" },
  { roomId: 9, courseCode: "BUS210", title: "Marketing", kind: "tutorial", period: "normal", dayOfWeek: 5, date: null, startTime: "09:00", endTime: "11:00", lecturer: "Assistant E" },
  { roomId: 10, courseCode: "BUS220", title: "Accounting", kind: "lecture", period: "normal", dayOfWeek: 2, date: null, startTime: "08:00", endTime: "10:00", lecturer: "Lecturer G" },
  { roomId: 10, courseCode: "BUS220", title: "Accounting", kind: "tutorial", period: "normal", dayOfWeek: 4, date: null, startTime: "16:00", endTime: "18:00", lecturer: "Assistant G" },
  { roomId: 14, courseCode: "PSY101", title: "Introduction to Psychology", kind: "lecture", period: "normal", dayOfWeek: 3, date: null, startTime: "14:00", endTime: "17:00", lecturer: "Lecturer H" },
  { roomId: 14, courseCode: "HIS101", title: "World History", kind: "lecture", period: "normal", dayOfWeek: 5, date: null, startTime: "09:00", endTime: "12:00", lecturer: "Lecturer I" },
  { roomId: 15, courseCode: "PSY101", title: "Introduction to Psychology", kind: "tutorial", period: "normal", dayOfWeek: 1, date: null, startTime: "13:00", endTime: "15:00", lecturer: "Assistant H" },
  { roomId: 16, courseCode: "ART205", title: "Digital Design", kind: "tutorial", period: "normal", dayOfWeek: 2, date: null, startTime: "10:00", endTime: "13:00", lecturer: "Lecturer J" },
  { roomId: 17, courseCode: "ENG110", title: "Academic Writing", kind: "lecture", period: "normal", dayOfWeek: 4, date: null, startTime: "10:00", endTime: "12:00", lecturer: "Lecturer K" },
  // Midterm and final periods: one-time exams on a date
  { roomId: 1, courseCode: "CS101", title: "Introduction to Programming – Midterm", kind: "exam", period: "midterm", dayOfWeek: null, date: getNextWeekday(1), startTime: "09:00", endTime: "11:00", lecturer: "Lecturer A" },
  { roomId: 3, courseCode: "PHY101", title: "General Physics – Midterm", kind: "exam", period: "midterm", dayOfWeek: null, date: getNextWeekday(2), startTime: "12:00", endTime: "14:00", lecturer: "Lecturer C" },
  { roomId: 8, courseCode: "BUS101", title: "Principles of Management – Midterm", kind: "exam", period: "midterm", dayOfWeek: null, date: getNextWeekday(3), startTime: "10:00", endTime: "12:00", lecturer: "Lecturer E" },
  { roomId: 3, courseCode: "CS412", title: "Web Application Development – Final", kind: "exam", period: "final", dayOfWeek: null, date: getNextWeekday(1), startTime: "10:00", endTime: "13:00", lecturer: "Lecturer D" },
  { roomId: 14, courseCode: "PSY101", title: "Introduction to Psychology – Final", kind: "exam", period: "final", dayOfWeek: null, date: getNextWeekday(3), startTime: "09:00", endTime: "11:00", lecturer: "Lecturer H" },
  { roomId: 8, courseCode: "ECON101", title: "Microeconomics – Final", kind: "exam", period: "final", dayOfWeek: null, date: getNextWeekday(5), startTime: "14:00", endTime: "16:00", lecturer: "Lecturer F" },
];

export const schedule: ScheduleEntry[] = entries.map((entry, index) => ({
  id: index + 1,
  ...entry,
}));

// --- Bookings ---

const SEED_BOOKING_HOURS = 2;

const runningNow = {
  start: currentHour.toISOString(),
  end: addHours(currentHour, SEED_BOOKING_HOURS).toISOString(),
  status: "checked-in",
  createdAt: addHours(currentHour, -3).toISOString(),
} as const;

// Each busy room gets its own classmates, because a student can't sit in two rooms at once
function createSeatBookings(
  roomId: number,
  firstClassmate: number,
  count: number,
): Omit<Booking, "id">[] {
  return classmates
    .slice(firstClassmate, firstClassmate + count)
    .map((classmate) => ({ roomId, userId: classmate.id, type: "seat", ...runningNow }));
}

function createPastBooking(roomId: number, userId: number, daysAgo: number): Omit<Booking, "id"> {
  const day = addDays(now, -daysAgo);
  return {
    roomId,
    userId,
    type: "seat",
    start: atTime(day, "18:00").toISOString(),
    end: atTime(day, "19:30").toISOString(),
    status: "completed",
    createdAt: atTime(day, "12:00").toISOString(),
  };
}

// Starts together with the server, so check-in is open for the first minutes
const startsNow = new Date(now);
startsNow.setSeconds(0, 0);
const tomorrow = addDays(now, 1);

const seedBookings: Omit<Booking, "id">[] = [
  ...createSeatBookings(4, 0, 20), // 20 of 20 seats: full
  ...createSeatBookings(6, 20, 18), // 18 of 24 seats: filling
  ...createSeatBookings(12, 38, 5), // 5 of 50 seats: free
  { roomId: 11, userId: ENGINEERING_CLUB_ID, type: "room", groupSize: 18, purpose: "club-meeting", ...runningNow },
  { roomId: 18, userId: STUDENT_TWO_ID, type: "seat", start: startsNow.toISOString(), end: addHours(startsNow, 1).toISOString(), status: "active", createdAt: now.toISOString() },
  { roomId: 18, userId: STUDENT_TWO_ID, type: "seat", start: atTime(tomorrow, "10:00").toISOString(), end: atTime(tomorrow, "11:30").toISOString(), status: "active", createdAt: now.toISOString() },
  // Finished visits: only students who used a room can review it
  createPastBooking(1, STUDENT_ONE_ID, 6),
  createPastBooking(18, STUDENT_ONE_ID, 4),
  createPastBooking(1, STUDENT_TWO_ID, 5),
  createPastBooking(4, classmates[0].id, 3),
  createPastBooking(6, classmates[1].id, 2),
  { ...createPastBooking(11, ENGINEERING_CLUB_ID, 3), type: "room", groupSize: 15, purpose: "club-meeting" },
];

export const bookings: Booking[] = seedBookings.map((booking, index) => ({
  id: index + 1,
  ...booking,
}));

// --- Reviews, notes and settings ---

// The author's name is looked up from `accounts`, as a database join would do
export const reviews: Omit<Review, "userName">[] = [
  { id: 1, roomId: 1, userId: STUDENT_ONE_ID, rating: 5, comment: "Lots of light and plenty of sockets.", createdAt: addDays(now, -5).toISOString() },
  { id: 2, roomId: 1, userId: STUDENT_TWO_ID, rating: 3, comment: "Nice room, but noisy near the entrance.", createdAt: addDays(now, -4).toISOString() },
  { id: 3, roomId: 4, userId: classmates[0].id, rating: 4, comment: "Very quiet. Come early, it fills up fast.", createdAt: addDays(now, -2).toISOString() },
  { id: 4, roomId: 6, userId: classmates[1].id, rating: 5, createdAt: addDays(now, -1).toISOString() },
];

export const notes: RoomNote[] = [
  { id: 1, roomId: 5, authorId: ADMIN_ID, text: "CS412 tutorial moved to C-103 this week.", createdAt: addDays(now, -1).toISOString() },
  { id: 2, roomId: 13, authorId: ADMIN_ID, text: "Closed until the heating is repaired.", createdAt: addDays(now, -2).toISOString() },
];

export const settings: Settings = { currentPeriod: "normal" };
