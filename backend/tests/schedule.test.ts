import assert from "node:assert/strict";
import { test } from "node:test";
import type { Booking, NewScheduleEntry, RoomNote, ScheduleEntry } from "../src/types";
import { ADMIN, STUDENT_ONE, TUESDAY, WEDNESDAY, expectStatus, getClassmateEmail, logIn, utc } from "./helpers";

type ScheduleChange = { entry: ScheduleEntry; cancelledBookings: number };

const admin = await logIn(ADMIN);
const student = await logIn(STUDENT_ONE);

function add(body: Partial<NewScheduleEntry>) {
  return expectStatus<ScheduleChange>(201, "POST", "/schedule", { token: admin, body });
}

function change(id: number, body: Partial<NewScheduleEntry>) {
  return expectStatus<ScheduleChange>(200, "PUT", `/schedule/${id}`, { token: admin, body });
}

async function getNoteTexts(roomId: number): Promise<string[]> {
  const notes = await expectStatus<RoomNote[]>(200, "GET", `/rooms/${roomId}/notes`);
  return notes.map((note) => note.text);
}

test("the schedule can be filtered", async () => {
  await expectStatus(200, "GET", "/schedule");
  const lectures = await expectStatus<ScheduleEntry[]>(200, "GET", "/schedule?roomId=1&dayOfWeek=1&kind=lecture");
  assert.deepEqual(lectures.map((entry) => entry.courseCode), ["CS101"]);
  const exams = await expectStatus<ScheduleEntry[]>(200, "GET", "/schedule?period=final&dayOfWeek=1");
  assert.ok(exams.some((entry) => entry.courseCode === "CS412"), "an exam is found by the weekday of its date");
  await expectStatus(400, "GET", "/schedule?dayOfWeek=8");
});

test("only admins can change the schedule, and classes can't clash", async () => {
  const body: NewScheduleEntry = {
    roomId: 4, courseCode: "T1", title: "Test", kind: "lecture", period: "normal",
    dayOfWeek: 2, date: null, startTime: "09:00", endTime: "10:00",
  };
  await expectStatus(401, "POST", "/schedule", { body });
  await expectStatus(403, "POST", "/schedule", { token: student, body });
  await expectStatus(400, "POST", "/schedule", { token: admin, body: { ...body, endTime: "08:00" } });
  await expectStatus(400, "POST", "/schedule", { token: admin, body: { ...body, dayOfWeek: null } });
  await expectStatus(400, "POST", "/schedule", { token: admin, body: { ...body, roomId: 99 } });

  const { entry, cancelledBookings } = await add(body);
  assert.equal(cancelledBookings, 0);
  const overlapping = { ...body, startTime: "09:30" };
  await expectStatus(409, "POST", "/schedule", { token: admin, body: overlapping });
  await expectStatus(409, "POST", "/schedule", {
    token: admin,
    body: { ...overlapping, dayOfWeek: null, date: TUESDAY },
  });

  const path = `/schedule/${entry.id}`;
  assert.equal((await change(entry.id, { endTime: "10:30" })).entry.endTime, "10:30");
  await expectStatus(409, "PUT", path, { token: admin, body: { roomId: 2 } }); // room 2 has a class then
  await expectStatus(400, "PUT", path, { token: admin, body: { startTime: "25:00" } });
  await expectStatus(404, "PUT", "/schedule/999", { token: admin, body: { title: "x" } });
  await expectStatus(403, "PUT", path, { token: student, body: { title: "x" } });

  await expectStatus(403, "DELETE", path, { token: student });
  await expectStatus(204, "DELETE", path, { token: admin });
  await expectStatus(404, "DELETE", path, { token: admin });
});

test("a new or moved class cancels the bookings it clashes with", async () => {
  const students = await Promise.all([33, 34, 35, 36, 37].map((number) => logIn(getClassmateEmail(number))));
  const [firstStudent, , , laterStudent, otherRoomStudent] = students;
  const seat = (roomId: number, start: string, end: string) => ({
    roomId, type: "seat", start: utc(WEDNESDAY, start), end: utc(WEDNESDAY, end),
  });
  const book = (token: string, body: ReturnType<typeof seat>) =>
    expectStatus<Booking>(201, "POST", "/bookings", { token, body });
  const getStatusOf = async (token: string, id: number) => {
    const bookings = await expectStatus<Booking[]>(200, "GET", "/bookings/me", { token });
    return bookings.find((booking) => booking.id === id)?.status;
  };

  // 11:00 UTC is 12:00 on campus, when the class below starts
  const [clashing] = await Promise.all(
    students.slice(0, 3).map((token) => book(token, seat(18, "11:00", "12:00"))),
  );
  const rightAfterClass = await book(laterStudent, seat(18, "13:00", "14:00"));
  await book(otherRoomStudent, seat(10, "11:00", "12:00"));

  const body: NewScheduleEntry = {
    roomId: 18, courseCode: "CS412", title: "Web", kind: "tutorial", period: "normal",
    dayOfWeek: 3, date: null, startTime: "12:00", endTime: "14:00",
  };
  const otherPeriod = await add({ ...body, period: "final" });
  assert.equal(otherPeriod.cancelledBookings, 0, "a class in another period cancels nothing");
  await expectStatus(204, "DELETE", `/schedule/${otherPeriod.entry.id}`, { token: admin });

  const added = await add(body);
  assert.equal(added.cancelledBookings, 3);
  assert.ok((await getNoteTexts(18)).includes("CS412 tutorial added Wed 12:00–14:00, 3 bookings cancelled"));
  assert.equal(await getStatusOf(firstStudent, clashing.id), "cancelled");
  assert.equal(await getStatusOf(laterStudent, rightAfterClass.id), "active");
  await expectStatus(409, "POST", "/bookings", { token: firstStudent, body: seat(18, "11:00", "12:00") });

  const noteCount = (await getNoteTexts(18)).length;
  await change(added.entry.id, { title: "Web Apps" });
  assert.equal((await getNoteTexts(18)).length, noteCount, "a new title is not worth a note");

  const moved = await change(added.entry.id, { roomId: 10 });
  assert.equal(moved.cancelledBookings, 1);
  assert.ok((await getNoteTexts(10)).includes("CS412 tutorial moved to Wed 12:00–14:00, 1 booking cancelled"));

  await book(firstStudent, seat(18, "11:00", "12:00")); // the room is free again
  const oneTime = await add({
    ...body, dayOfWeek: null, date: WEDNESDAY, startTime: "12:30", endTime: "13:00",
  });
  assert.equal(oneTime.cancelledBookings, 1, "a one-time class cancels bookings too");
});
