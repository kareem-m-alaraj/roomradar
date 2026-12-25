import assert from "node:assert/strict";
import { test } from "node:test";
import type { Booking, RoomNote, Settings } from "../src/types";
import {
  ADMIN,
  DEBATE_CLUB,
  ENGINEERING_CLUB,
  MONDAY,
  STUDENT_ONE,
  expectStatus,
  getClassmateEmail,
  logIn,
  utc,
} from "./helpers";

type SettingsChange = { settings: Settings; cancelledBookings: number };

const admin = await logIn(ADMIN);

function switchPeriod(currentPeriod: Settings["currentPeriod"]) {
  return expectStatus<SettingsChange>(200, "PATCH", "/settings", { token: admin, body: { currentPeriod } });
}

async function getStatusOf(token: string, id: number) {
  const bookings = await expectStatus<Booking[]>(200, "GET", "/bookings/me", { token });
  return bookings.find((booking) => booking.id === id)?.status;
}

function meeting(start: string, end: string) {
  return {
    roomId: 3, type: "room", groupSize: 20, purpose: "club-meeting",
    start: utc(MONDAY, start), end: utc(MONDAY, end),
  };
}

test("only admins can change the period, and only to a known one", async () => {
  assert.deepEqual(await expectStatus<Settings>(200, "GET", "/settings"), { currentPeriod: "normal" });
  const body = { currentPeriod: "final" };
  await expectStatus(401, "PATCH", "/settings", { body });
  await expectStatus(403, "PATCH", "/settings", { token: await logIn(STUDENT_ONE), body });
  await expectStatus(400, "PATCH", "/settings", { token: admin, body: { currentPeriod: "summer" } });
});

test("switching the period cancels the bookings that clash with its classes and exams", async () => {
  const club = await logIn(ENGINEERING_CLUB);
  const otherClub = await logIn(DEBATE_CLUB);
  // The final exam in room 3 is on Monday, 09:00–12:00 UTC
  const clashing = await expectStatus<Booking>(201, "POST", "/bookings", { token: club, body: meeting("09:00", "10:30") });
  const later = await expectStatus<Booking>(201, "POST", "/bookings", { token: otherClub, body: meeting("14:00", "15:00") });

  assert.equal((await switchPeriod("normal")).cancelledBookings, 0, "the same period again changes nothing");
  assert.deepEqual(await switchPeriod("final"), {
    settings: { currentPeriod: "final" },
    cancelledBookings: 1,
  });
  assert.equal(await getStatusOf(club, clashing.id), "cancelled");
  assert.equal(await getStatusOf(otherClub, later.id), "active");

  const notes = await expectStatus<RoomNote[]>(200, "GET", "/rooms/3/notes");
  assert.deepEqual(notes.map((note) => note.text), ["Switched to the final schedule, 1 booking cancelled"]);
  assert.deepEqual(await expectStatus<RoomNote[]>(200, "GET", "/rooms/8/notes"), []);

  await expectStatus(409, "POST", "/bookings", { token: club, body: meeting("10:00", "11:00") });

  // Room 1 has a normal class at this time, which doesn't take place during the finals
  await expectStatus(201, "POST", "/bookings", {
    token: await logIn(getClassmateEmail(40)),
    body: { roomId: 1, type: "seat", start: utc(MONDAY, "08:00"), end: utc(MONDAY, "09:00") },
  });
  assert.equal((await switchPeriod("normal")).cancelledBookings, 1);
});
