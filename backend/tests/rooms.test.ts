import assert from "node:assert/strict";
import { test } from "node:test";
import type { Building, NewRoom, Room, RoomStatus, RoomWithStatus } from "../src/types";
import { ADMIN, MONDAY, STUDENT_ONE, expectStatus, logIn, utc } from "./helpers";

type StatusUpdate = { roomId: number; occupancy: number; status: RoomStatus };

const ROOM_COUNT = 18;

const admin = await logIn(ADMIN);
const student = await logIn(STUDENT_ONE);

test("buildings can be listed and opened", async () => {
  assert.equal((await expectStatus<Building[]>(200, "GET", "/buildings")).length, 3);
  const building = await expectStatus<Building & { rooms: Room[] }>(200, "GET", "/buildings/1");
  assert.ok(building.rooms.length > 0 && building.rooms.every((room) => room.buildingId === 1));
  await expectStatus(404, "GET", "/buildings/99");
  await expectStatus(400, "GET", "/buildings/abc");
});

test("rooms can be filtered", async () => {
  assert.equal((await expectStatus<Room[]>(200, "GET", "/rooms")).length, ROOM_COUNT);

  const filters = "buildingId=1&type=classroom&facilities=projector,sockets&floor=1&onlyAvailable=true";
  const filtered = await expectStatus<Room[]>(200, "GET", `/rooms?${filters}`);
  assert.deepEqual(filtered.map((room) => room.code), ["A-101"]);

  const arts = await expectStatus<Room[]>(200, "GET", "/rooms?faculty=arts%20and%20social%20sciences");
  assert.ok(arts.length > 0 && arts.every((room) => room.faculty === "Arts and Social Sciences"));
});

test("unknown filter values are refused", async () => {
  await expectStatus(400, "GET", "/rooms?type=seminar");
  await expectStatus(400, "GET", "/rooms?facilities=pool");
  await expectStatus(400, "GET", "/rooms?at=2026-02-30T10:00:00Z");
  await expectStatus(400, "GET", "/rooms?onlyAvailable=yes");
  await expectStatus(400, "GET", "/rooms/status?at=x");
});

test("the status shows how busy a room is now", async () => {
  const statuses = await expectStatus<StatusUpdate[]>(200, "GET", "/rooms/status");
  const getStatus = (roomId: number) => statuses.find((status) => status.roomId === roomId);
  assert.deepEqual(getStatus(4), { roomId: 4, occupancy: 20, status: "full" });
  assert.deepEqual(getStatus(6), { roomId: 6, occupancy: 18, status: "filling" });
  assert.deepEqual(getStatus(11), { roomId: 11, occupancy: 18, status: "reserved" });
});

test("rooms are closed outside the opening hours (08:00–20:00 campus time)", async () => {
  const atClosing = await expectStatus<StatusUpdate[]>(200, "GET", `/rooms/status?at=${utc(MONDAY, "19:00")}`);
  assert.equal(atClosing.length, ROOM_COUNT);
  assert.ok(atClosing.every(({ status }) => status === "closed"));

  const early = await expectStatus<Room[]>(200, "GET", `/rooms?onlyAvailable=true&at=${utc(MONDAY, "06:59")}`);
  assert.deepEqual(early, []);
  const atOpening = await expectStatus<RoomWithStatus>(200, "GET", `/rooms/18?at=${utc(MONDAY, "07:00")}`);
  assert.equal(atOpening.status, "free");
});

test("a room with a class is in class", async () => {
  const room = await expectStatus<RoomWithStatus>(200, "GET", `/rooms/1?at=${utc(MONDAY, "08:30")}`);
  assert.equal(room.status, "in-class");
  assert.equal(room.currentClass?.courseCode, "CS101");
});

test("unknown rooms and addresses are refused", async () => {
  await expectStatus(404, "GET", "/rooms/99");
  await expectStatus(400, "GET", "/rooms/abc");
  await expectStatus(400, "GET", "/rooms/%zz");
  await expectStatus(404, "GET", "/nope");
});

test("only admins can add, change and delete rooms", async () => {
  const body: NewRoom = {
    name: "Test room", code: "A-398", buildingId: 1, floor: 3, type: "classroom",
    capacity: 5, facilities: [], faculty: "Test", isOutOfService: false,
  };
  await expectStatus(401, "POST", "/rooms", { body });
  await expectStatus(403, "POST", "/rooms", { token: student, body });
  await expectStatus(403, "PUT", "/rooms/1", { token: student, body: { capacity: 5 } });
  await expectStatus(403, "DELETE", "/rooms/1", { token: student });

  await expectStatus(400, "POST", "/rooms", { token: admin, body: { name: "x" } });
  await expectStatus(400, "POST", "/rooms", { token: admin, body: { ...body, floor: 4 } }); // has 3 floors
  const { id } = await expectStatus<Room>(201, "POST", "/rooms", { token: admin, body });

  const updated = await expectStatus<Room>(200, "PUT", `/rooms/${id}`, { token: admin, body: { capacity: 6 } });
  assert.equal(updated.capacity, 6);
  await expectStatus(400, "PUT", `/rooms/${id}`, { token: admin, body: {} });
  await expectStatus(404, "PUT", "/rooms/999", { token: admin, body: { capacity: 5 } });

  await expectStatus(204, "DELETE", `/rooms/${id}`, { token: admin });
  await expectStatus(404, "DELETE", `/rooms/${id}`, { token: admin });
});
