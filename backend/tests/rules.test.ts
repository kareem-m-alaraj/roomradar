// Checks the exact limits of the rules directly, with a different "now" for each case.
// The other files test the API, where the time is fixed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { accounts, bookings, rooms, schedule } from "../src/data/mockData";
import {
  addStatusToRoom,
  computeRoomStatus,
  findClassInSlot,
  getPeakOccupancy,
  isCampusOpen,
  isClassRunning,
} from "../src/services/availability";
import { checkCheckIn, getUpToDateStatus, hasPastBooking } from "../src/services/bookingRules";
import { hashPassword, verifyPassword } from "../src/services/passwords";
import { findBookingsToCancel } from "../src/services/scheduleRules";
import type { Booking, BookingStatus } from "../src/types";

// A Monday in winter, when campus time is one hour ahead of UTC
function at(time: string): Date {
  return new Date(`2026-12-14T${time}:00.000Z`);
}

function createBooking(start: string, end: string, status: BookingStatus = "active"): Booking {
  return {
    id: 1, roomId: 1, userId: 9, type: "seat", status,
    start: at(start).toISOString(), end: at(end).toISOString(), createdAt: at("07:00").toISOString(),
  };
}

test("a missed check-in releases the booking after 15 minutes", () => {
  const getStatus = (status: BookingStatus, now: string) =>
    getUpToDateStatus(createBooking("10:00", "11:00", status), at(now));
  assert.equal(getStatus("active", "10:15"), "active");
  assert.equal(getStatus("active", "10:16"), "no-show");
  assert.equal(getStatus("checked-in", "10:59"), "checked-in");
  assert.equal(getStatus("checked-in", "11:00"), "completed");
  assert.equal(getStatus("cancelled", "12:00"), "cancelled");
});

test("check-in is open from the start until 15 minutes after it", () => {
  const isOpen = (now: string) => checkCheckIn(createBooking("10:00", "11:00"), at(now)) === null;
  assert.deepEqual(
    ["09:45", "09:59", "10:00", "10:15", "10:16"].map(isOpen),
    [false, false, true, true, false],
  );
});

test("back-to-back bookings share a seat, overlapping ones don't", () => {
  const getPeak = (...inSlot: Booking[]) => getPeakOccupancy(inSlot, at("10:00"), at("12:00"));
  assert.equal(getPeak(createBooking("10:00", "11:00"), createBooking("11:00", "12:00")), 1);
  assert.equal(getPeak(createBooking("10:00", "11:30"), createBooking("11:00", "12:00")), 2);
  assert.equal(getPeak(createBooking("10:00", "11:00", "no-show")), 0);
});

test("a room is filling from 70% and full at 100%", () => {
  const room = { ...rooms[0], capacity: 10 };
  const getStatus = (count: number) => {
    const seats = Array.from({ length: count }, () => createBooking("12:00", "13:00"));
    return computeRoomStatus(room, [], seats, at("12:00")).status;
  };
  assert.deepEqual([6, 7, 9, 10].map(getStatus), ["free", "filling", "filling", "full"]);
});

test("class times and opening hours are campus time", () => {
  const isRunning = (now: string) => isClassRunning(schedule[0], at(now)); // Monday 09:00–11:00
  assert.deepEqual(["07:59", "08:00", "10:00"].map(isRunning), [false, true, false]);
  assert.equal(addStatusToRoom(rooms[0], schedule, [], at("07:00")).nextClassAt, at("08:00").toISOString());
  const isOpen = (now: string) => isCampusOpen(at(now));
  assert.deepEqual(["06:59", "07:00", "18:59", "19:00"].map(isOpen), [false, true, true, false]);
});

test("a class cancels only current bookings, once each, and not after it has ended", () => {
  const entry = { ...schedule[0], startTime: "12:00", endTime: "13:00" }; // 11:00–12:00 UTC
  const checkedIn = [createBooking("11:30", "13:00", "checked-in")];
  assert.equal(findBookingsToCancel([entry], checkedIn, at("11:45")).length, 1);
  assert.equal(findBookingsToCancel([entry, entry], checkedIn, at("11:45")).length, 1);
  assert.equal(findBookingsToCancel([entry], checkedIn, at("12:00")).length, 0);
  const completed = [createBooking("11:00", "12:00", "completed")];
  assert.equal(findBookingsToCancel([entry], completed, at("10:00")).length, 0);
});

test("only a finished booking in the same room allows a review", () => {
  const canReview = (status: BookingStatus, now = "11:00", roomId = 1) =>
    hasPastBooking([createBooking("10:00", "11:00", status)], roomId, at(now));
  assert.equal(canReview("completed"), true);
  assert.equal(canReview("active"), true);
  assert.equal(canReview("checked-in", "10:59"), false);
  assert.equal(canReview("cancelled"), false);
  assert.equal(canReview("no-show"), false);
  assert.equal(canReview("completed", "12:00", 2), false);
});

test("passwords are stored as salted hashes", async () => {
  const [first, second] = await Promise.all([hashPassword("abc"), hashPassword("abc")]);
  assert.notEqual(first, second);
  assert.equal(await verifyPassword("abc", first), true);
  assert.equal(await verifyPassword("abC", first), false);
  assert.equal(new Set(accounts.map((account) => account.passwordHash)).size, accounts.length);
  assert.ok(!JSON.stringify(accounts).includes("CampusDemo"));
});

test("the mock data is consistent", () => {
  assert.equal(new Set(rooms.map((room) => room.code)).size, rooms.length);
  for (const { id, roomId, start, end } of bookings) {
    const classes = schedule.filter((entry) => entry.roomId === roomId && entry.period === "normal");
    assert.equal(findClassInSlot(classes, new Date(start), new Date(end)), undefined, `booking ${id}`);
  }
});
