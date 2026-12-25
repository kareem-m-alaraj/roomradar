import assert from "node:assert/strict";
import { test } from "node:test";
import type { Booking, GroupPurpose, NewBooking, NewRoom, Room, RoomWithStatus } from "../src/types";
import {
  ADMIN,
  ENGINEERING_CLUB,
  MONDAY,
  NOW,
  STUDENT_ONE,
  STUDENT_TWO,
  expectStatus,
  getClassmateEmail,
  logIn,
  sendRequest,
  utc,
} from "./helpers";

const student = await logIn(STUDENT_ONE);
const otherStudent = await logIn(STUDENT_TWO);
const club = await logIn(ENGINEERING_CLUB);
const admin = await logIn(ADMIN);

const memberEmails = Array.from({ length: 9 }, (_, index) => getClassmateEmail(index + 1));

// Times are in UTC, one hour behind campus time
function seat(roomId: number, start: string, end: string, date = MONDAY): NewBooking {
  return { roomId, type: "seat", start: utc(date, start), end: utc(date, end) };
}

function group(
  roomId: number,
  start: string,
  end: string,
  groupSize: number,
  purpose: GroupPurpose,
  emails?: string[],
): NewBooking {
  const booking = { ...seat(roomId, start, end), type: "room" as const, groupSize, purpose };
  return emails ? { ...booking, memberEmails: emails } : booking;
}

function book(token: string, body: NewBooking) {
  return expectStatus<Booking>(201, "POST", "/bookings", { token, body });
}

async function expectRefused(status: number, token: string, body: Partial<NewBooking>, reason?: RegExp) {
  const { error } = await expectStatus(status, "POST", "/bookings", { token, body });
  if (reason) assert.match(error, reason);
}

function getMyBookings(token: string) {
  return expectStatus<Booking[]>(200, "GET", "/bookings/me", { token });
}

test("incomplete requests are refused", async () => {
  await expectStatus(401, "POST", "/bookings", { body: seat(18, "11:00", "12:00") });
  await expectStatus(401, "GET", "/bookings/me");
  await expectRefused(400, student, { roomId: 18 });
  await expectRefused(404, student, seat(99, "11:00", "12:00"));
});

test("a booking needs a possible time", async () => {
  await expectRefused(400, student, seat(18, "12:00", "11:00"), /after the start/);
  await expectRefused(400, student, seat(18, "11:00", "13:01"), /at most 2 hours/);
  await expectRefused(400, student, seat(18, "11:00", "12:00", "2026-12-10"), /in the past/);
  await expectRefused(400, student, seat(18, "11:00", "12:00", "2026-12-27"), /7 days ahead/);
  await expectRefused(400, student, seat(18, "06:00", "07:30"), /between 8:00 and 20:00/);
  await expectRefused(400, student, seat(18, "18:30", "19:30"), /between 8:00 and 20:00/);
});

test("rooms with a class or out of service can't be booked", async () => {
  await expectRefused(409, student, seat(1, "09:30", "10:30"), /CS101/);
  await expectRefused(409, student, seat(13, "11:00", "12:00"), /out of service/);
});

test("the role decides what can be booked", async () => {
  await expectRefused(403, student, seat(14, "11:00", "12:00"));
  await expectRefused(403, student, group(5, "11:00", "12:00", 12, "group-study", memberEmails));
  await expectRefused(403, club, group(5, "11:00", "12:00", 12, "club-meeting"));
  await expectRefused(403, club, seat(18, "11:00", "12:00"));
  await expectRefused(403, student, group(18, "11:00", "12:00", 12, "official", memberEmails));
});

test("a whole-room booking needs a purpose, a group size and student members", async () => {
  const slot = { ...seat(18, "11:00", "12:00"), type: "room" as const };
  await expectRefused(400, student, { ...slot, groupSize: 12 }, /purpose/);
  await expectRefused(400, student, { ...slot, purpose: "group-study" }, /group size/);
  await expectRefused(400, student, group(18, "11:00", "12:00", 9, "group-study", memberEmails), /at least 10/);
  await expectRefused(400, student, group(18, "11:00", "12:00", 23, "group-study", memberEmails), /too big/);
  await expectRefused(400, student, group(18, "11:00", "12:00", 12, "group-study"), /at least 9 other/);

  const withClubEmail = [...memberEmails.slice(1), "gdg@student.ius.edu.ba"];
  await expectRefused(400, student, group(18, "11:00", "12:00", 12, "group-study", withClubEmail), /student email/);
});

test("nobody can be in two places at once, and students can have two bookings", async () => {
  await book(student, seat(18, "11:00", "12:00"));
  await expectRefused(409, student, seat(18, "11:30", "12:30"));
  await expectRefused(409, student, seat(12, "11:30", "12:30"), /already have another booking at this time/);
  await expectRefused(409, student, group(17, "11:00", "12:00", 12, "group-study", memberEmails));
  await expectRefused(409, club, group(18, "11:30", "12:30", 12, "club-meeting"), /seats are already booked/);

  await book(student, group(17, "12:00", "14:00", 12, "group-study", memberEmails)); // back to back
  const reserved = await expectStatus<RoomWithStatus>(200, "GET", `/rooms/17?at=${utc(MONDAY, "12:30")}`);
  assert.equal(reserved.status, "reserved");
  await expectRefused(409, await logIn(getClassmateEmail(21)), seat(17, "13:00", "14:00"), /reserved by a group/);

  await expectRefused(400, student, group(15, "15:00", "16:00", 12, "group-study", memberEmails), /1 active whole-room/);
  await expectRefused(400, student, seat(15, "15:00", "16:00"), /2 active bookings/);
});

test("clubs can book an amphitheatre, and admins several rooms at the same time", async () => {
  await book(club, group(14, "11:00", "12:00", 40, "club-meeting"));
  await expectRefused(409, club, group(12, "11:30", "12:30", 12, "club-meeting"), /already have another booking/);

  await book(admin, group(5, "11:00", "12:00", 3, "official"));
  await book(admin, group(16, "11:00", "12:00", 3, "official"));
  await expectRefused(409, admin, group(16, "11:00", "12:00", 3, "official"), /reserved by a group/);
});

test("a booking can be cancelled only by its owner and only once", async () => {
  const owner = await logIn(getClassmateEmail(33));
  const { id } = await book(owner, seat(18, "15:00", "16:00"));
  await expectStatus(401, "PATCH", `/bookings/${id}/cancel`);
  await expectStatus(403, "PATCH", `/bookings/${id}/cancel`, { token: otherStudent });
  await expectStatus(404, "PATCH", "/bookings/9999/cancel", { token: owner });
  await expectStatus(400, "PATCH", "/bookings/x/cancel", { token: owner });

  const cancelled = await expectStatus<Booking>(200, "PATCH", `/bookings/${id}/cancel`, { token: owner });
  assert.equal(cancelled.status, "cancelled");
  await expectStatus(409, "PATCH", `/bookings/${id}/cancel`, { token: owner });
  await book(owner, seat(12, "15:00", "16:00")); // the cancelled booking no longer counts
});

test("a booking that has started can't be cancelled", async () => {
  const running = (await getMyBookings(club)).find(({ status }) => status === "checked-in");
  await expectStatus(409, "PATCH", `/bookings/${running?.id}/cancel`, { token: club });
});

test("check-in is open for 15 minutes from the start, only for the owner", async () => {
  const early = await logIn(getClassmateEmail(34));
  const { id } = await book(early, seat(18, "15:00", "16:00"));
  const { error } = await expectStatus(409, "PATCH", `/bookings/${id}/check-in`, { token: early });
  assert.match(error, /from the start of your booking until 15 minutes after/);
  await expectStatus(403, "PATCH", `/bookings/${id}/check-in`, { token: otherStudent });
  await expectStatus(404, "PATCH", "/bookings/9999/check-in", { token: early });

  const startingNow = (await getMyBookings(otherStudent)).find(({ start }) => start === NOW);
  const checkedIn = await expectStatus<Booking>(200, "PATCH", `/bookings/${startingNow?.id}/check-in`, {
    token: otherStudent,
  });
  assert.equal(checkedIn.status, "checked-in");
  await expectStatus(409, "PATCH", `/bookings/${startingNow?.id}/check-in`, { token: otherStudent });
});

test("when 12 students want the last seat at once, only one gets it", async () => {
  const tinyRoom: NewRoom = {
    name: "Tiny", code: "A-399", buildingId: 1, floor: 3, type: "classroom",
    capacity: 1, facilities: [], faculty: "Test", isOutOfService: false,
  };
  const { id } = await expectStatus<Room>(201, "POST", "/rooms", { token: admin, body: tinyRoom });
  const emails = Array.from({ length: 12 }, (_, index) => getClassmateEmail(index + 21));
  const tokens = await Promise.all(emails.map((email) => logIn(email)));

  const body = seat(id, "07:00", "08:00");
  const answers = await Promise.all(
    tokens.map((token) => sendRequest("POST", "/bookings", { token, body })),
  );
  const statusCodes = answers.map((res) => res.status);
  assert.equal(statusCodes.filter((code) => code === 201).length, 1);
  assert.equal(statusCodes.filter((code) => code === 409).length, 11);
});
