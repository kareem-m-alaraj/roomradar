import assert from "node:assert/strict";
import { test } from "node:test";
import type { RoomNote } from "../src/types";
import { ADMIN, STUDENT_ONE, expectStatus, logIn } from "./helpers";

const body = { text: "The projector is being repaired." };

const admin = await logIn(ADMIN);
const student = await logIn(STUDENT_ONE);

test("everyone can read the notes of a room", async () => {
  assert.equal((await expectStatus<RoomNote[]>(200, "GET", "/rooms/5/notes")).length, 1);
  await expectStatus(404, "GET", "/rooms/99/notes");
});

test("only admins can add and delete notes", async () => {
  await expectStatus(401, "POST", "/rooms/1/notes", { body });
  await expectStatus(403, "POST", "/rooms/1/notes", { token: student, body });
  await expectStatus(400, "POST", "/rooms/1/notes", { token: admin, body: { text: " " } });
  await expectStatus(404, "POST", "/rooms/99/notes", { token: admin, body });

  const note = await expectStatus<RoomNote>(201, "POST", "/rooms/1/notes", { token: admin, body });
  assert.equal(note.text, body.text);
  await expectStatus(403, "DELETE", `/notes/${note.id}`, { token: student });
  await expectStatus(204, "DELETE", `/notes/${note.id}`, { token: admin });
  await expectStatus(404, "DELETE", `/notes/${note.id}`, { token: admin });
});
