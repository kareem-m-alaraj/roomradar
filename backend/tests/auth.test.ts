import assert from "node:assert/strict";
import { test } from "node:test";
import type { User } from "../src/types";
import {
  ADMIN,
  DEBATE_CLUB,
  ENGINEERING_CLUB,
  PASSWORD,
  STUDENT_ONE,
  STUDENT_TWO,
  expectStatus,
  getClassmateEmail,
  logIn,
} from "./helpers";

type LoginResult = { user: User; token: string };

const NEW_PASSWORD = "12345678"; // exactly the shortest length that is allowed

function signIn(email: string) {
  return expectStatus<LoginResult>(200, "POST", "/auth/login", {
    body: { email, password: PASSWORD },
  });
}

test("login ignores spaces and capitals in the email and gives a new random token", async () => {
  const first = await signIn(" Student.One@student.ius.edu.ba ");
  const second = await signIn(STUDENT_ONE);
  assert.equal(first.user.email, STUDENT_ONE);
  assert.match(first.token, /^[0-9a-f]{64}$/);
  assert.notEqual(first.token, second.token);
  assert.ok(!("passwordHash" in first.user), "the password hash is never sent");
});

test("the email decides the role", async () => {
  assert.equal((await signIn(STUDENT_ONE)).user.role, "student");
  assert.equal((await signIn(ADMIN)).user.role, "admin");
  assert.equal((await signIn("DebateClub@student.ius.edu.ba")).user.role, "club");
  const { user: club } = await signIn(ENGINEERING_CLUB);
  assert.equal(club.role, "club");
  assert.equal(club.faculty, undefined, "a club has no faculty");
});

test("a wrong email and a wrong password get the same answer", async () => {
  const wrongPassword = await expectStatus(401, "POST", "/auth/login", {
    body: { email: STUDENT_ONE, password: "nope" },
  });
  const wrongEmail = await expectStatus(401, "POST", "/auth/login", {
    body: { email: "nobody@student.ius.edu.ba", password: PASSWORD },
  });
  assert.deepEqual(wrongPassword, wrongEmail);
});

test("login refuses incomplete requests", async () => {
  await expectStatus(400, "POST", "/auth/login", { body: { email: STUDENT_ONE } });
  await expectStatus(400, "POST", "/auth/login", { body: { email: "x", password: "y" } });
  await expectStatus(400, "POST", "/auth/login", { body: "{broken" });
  await expectStatus(400, "POST", "/auth/login");
});

test("/auth/me returns the signed-in user", async () => {
  const user = await expectStatus<User>(200, "GET", "/auth/me", { token: await logIn(STUDENT_ONE) });
  assert.equal(user.email, STUDENT_ONE);
  assert.ok(!("passwordHash" in user), "the password hash is never sent");
  await expectStatus(401, "GET", "/auth/me", { token: "made-up-token" });
  await expectStatus(401, "GET", "/auth/me");
});

test("logout ends only this session", async () => {
  const laptop = await logIn(STUDENT_ONE);
  const phone = await logIn(STUDENT_ONE);
  await expectStatus(204, "POST", "/auth/logout", { token: laptop });
  await expectStatus(401, "GET", "/auth/me", { token: laptop });
  await expectStatus(401, "POST", "/auth/logout", { token: laptop });
  await expectStatus(200, "GET", "/auth/me", { token: phone });
});

test("a refused password change keeps the old password", async () => {
  const token = await logIn(DEBATE_CLUB);
  const change = (currentPassword?: string, newPassword?: string) => ({
    token,
    body: { currentPassword, newPassword },
  });
  await expectStatus(401, "PATCH", "/auth/password", {
    body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
  });
  const wrong = await expectStatus(400, "PATCH", "/auth/password", change("nope", NEW_PASSWORD));
  assert.equal(wrong.error, "The current password is wrong.");
  await expectStatus(400, "PATCH", "/auth/password", change(PASSWORD, "1234567"));
  await expectStatus(400, "PATCH", "/auth/password", change(undefined, NEW_PASSWORD));
  await logIn(DEBATE_CLUB);
});

test("after a password change only the new password works", async () => {
  const email = getClassmateEmail(1);
  await expectStatus(204, "PATCH", "/auth/password", {
    token: await logIn(email),
    body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
  });
  await expectStatus(401, "POST", "/auth/login", { body: { email, password: PASSWORD } });
  await logIn(email, NEW_PASSWORD);
});

test("changing the password ends only the user's other sessions", async () => {
  const laptop = await logIn(STUDENT_ONE);
  const phone = await logIn(STUDENT_ONE);
  const otherUser = await logIn(STUDENT_TWO);

  await expectStatus(400, "PATCH", "/auth/password", {
    token: laptop,
    body: { currentPassword: "wrong-password", newPassword: NEW_PASSWORD },
  });
  await expectStatus(200, "GET", "/auth/me", { token: phone }); // a failed change ends no session

  await expectStatus(204, "PATCH", "/auth/password", {
    token: laptop,
    body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
  });
  await expectStatus(401, "GET", "/auth/me", { token: phone });
  await expectStatus(200, "GET", "/auth/me", { token: laptop });
  await expectStatus(200, "GET", "/auth/me", { token: otherUser });
});
