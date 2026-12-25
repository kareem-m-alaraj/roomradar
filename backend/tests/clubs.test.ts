import assert from "node:assert/strict";
import { test } from "node:test";
import type { Club, CreatedClub, User } from "../src/types";
import { ADMIN, DEBATE_CLUB, ENGINEERING_CLUB, PASSWORD, STUDENT_ONE, expectStatus, logIn } from "./helpers";

const NEW_CLUB_EMAIL = "testers@student.ius.edu.ba";

const admin = await logIn(ADMIN);
const student = await logIn(STUDENT_ONE);
const club = await logIn(ENGINEERING_CLUB);

function getClubs() {
  return expectStatus<Club[]>(200, "GET", "/clubs", { token: admin });
}

async function getRoleAtLogin(email: string, password = PASSWORD): Promise<string> {
  const token = await logIn(email, password);
  return (await expectStatus<User>(200, "GET", "/auth/me", { token })).role;
}

test("only admins can see and change the club list", async () => {
  assert.equal((await getClubs()).length, 39);
  await expectStatus(401, "GET", "/clubs");
  await expectStatus(403, "GET", "/clubs", { token: student });
  await expectStatus(403, "POST", "/clubs", { token: club, body: {} });
  await expectStatus(403, "DELETE", "/clubs/1", { token: student });
});

test("a new club needs a name and an unused student email", async () => {
  const add = (body: Partial<Club>) => ({ token: admin, body });
  await expectStatus(400, "POST", "/clubs", add({ name: "X", email: "x@gmail.com" }));
  await expectStatus(400, "POST", "/clubs", add({ email: "x@student.ius.edu.ba" }));
  await expectStatus(409, "POST", "/clubs", add({ name: "X", email: " IEC@student.ius.edu.ba " }));
});

test("a removed club becomes a student account at the next login", async () => {
  const openSession = await logIn(DEBATE_CLUB);
  const debateClub = (await getClubs()).find(({ email }) => email === DEBATE_CLUB);
  await expectStatus(204, "DELETE", `/clubs/${debateClub?.id}`, { token: admin });
  await expectStatus(404, "DELETE", `/clubs/${debateClub?.id}`, { token: admin });
  await expectStatus(400, "DELETE", "/clubs/x", { token: admin });

  const user = await expectStatus<User>(200, "GET", "/auth/me", { token: openSession });
  assert.equal(user.role, "club", "the open session keeps its role");
  assert.equal(await getRoleAtLogin(DEBATE_CLUB), "student");

  const added = await expectStatus<CreatedClub>(201, "POST", "/clubs", {
    token: admin,
    body: { name: "IUS Debate Club", email: "DebateClub@student.ius.edu.ba" },
  });
  assert.equal(added.club.email, DEBATE_CLUB, "saved in lower case");
  assert.equal(added.temporaryPassword, null, "an existing account keeps its password");
  assert.equal(await getRoleAtLogin(DEBATE_CLUB), "club");
});

test("a new club gets a temporary password that is shown once", async () => {
  const { club: newClub, temporaryPassword } = await expectStatus<CreatedClub>(201, "POST", "/clubs", {
    token: admin,
    body: { name: "Test Club", email: NEW_CLUB_EMAIL },
  });
  assert.equal(newClub.email, NEW_CLUB_EMAIL);
  assert.ok(temporaryPassword);
  assert.ok(!JSON.stringify(await getClubs()).includes(temporaryPassword));
  assert.equal(await getRoleAtLogin(NEW_CLUB_EMAIL, temporaryPassword), "club");

  await expectStatus(204, "PATCH", "/auth/password", {
    token: await logIn(NEW_CLUB_EMAIL, temporaryPassword),
    body: { currentPassword: temporaryPassword, newPassword: "longenough1" },
  });
  await expectStatus(401, "POST", "/auth/login", {
    body: { email: NEW_CLUB_EMAIL, password: temporaryPassword },
  });
  assert.equal(await getRoleAtLogin(NEW_CLUB_EMAIL, "longenough1"), "club");
});
