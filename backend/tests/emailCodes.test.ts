import assert from "node:assert/strict";
import { test } from "node:test";
import type { User } from "../src/types";
import {
  NOW,
  PASSWORD,
  STUDENT_ONE,
  STUDENT_TWO,
  expectStatus,
  getLastEmail,
  logIn,
} from "./helpers";

type CodeRequest = { requestId: string };

const NEW_PASSWORD = "12345678"; // exactly the shortest length that is allowed

function getCode(email: string): string {
  const code = getLastEmail(email)?.match(/code is (\d{6})/)?.[1];
  assert.ok(code, `${email} got a code`);
  return code;
}

function getWrongCode(email: string): string {
  return getCode(email) === "000000" ? "000001" : "000000";
}

function signUp(email: string, password = PASSWORD) {
  return expectStatus<CodeRequest>(202, "POST", "/auth/signup", {
    body: { name: " Test Student ", email, password },
  });
}

function forgotPassword(email: string) {
  return expectStatus<CodeRequest>(202, "POST", "/auth/forgot-password", { body: { email } });
}

// Moves the clock of the API forward for one test
async function atMinutesLater(minutes: number, run: () => Promise<void>): Promise<void> {
  process.env.TEST_NOW = new Date(Date.parse(NOW) + minutes * 60_000).toISOString();
  try {
    await run();
  } finally {
    process.env.TEST_NOW = NOW;
  }
}

test("the account exists only after the code from the email was entered", async () => {
  const email = "230000001@student.ius.edu.ba";
  const { requestId } = await signUp(" 230000001@Student.ius.edu.ba ");
  await expectStatus(401, "POST", "/auth/login", { body: { email, password: PASSWORD } });
  await expectStatus(400, "POST", "/auth/signup/verify", {
    body: { requestId, code: getWrongCode(email) },
  });

  const body = { requestId, code: getCode(email) };
  const result = await expectStatus<{ user: User; token: string }>(
    201,
    "POST",
    "/auth/signup/verify",
    { body },
  );
  assert.equal(result.user.name, "Test Student");
  assert.equal(result.user.email, email);
  assert.equal(result.user.role, "student");
  assert.ok(!("passwordHash" in result.user), "the password hash is never sent");
  await expectStatus(200, "GET", "/auth/me", { token: result.token });
  await logIn(email);
  await expectStatus(400, "POST", "/auth/signup/verify", { body }); // a code works once
});

test("sign-up refuses other emails, short passwords and missing names", async () => {
  const valid = { name: "Test", email: "230000002@student.ius.edu.ba", password: NEW_PASSWORD };
  const wrongFields = [
    { email: "someone@gmail.com" },
    { email: "someone@ius.edu.ba" },
    { email: "someone@student.ius.edu.ba.example.com" },
    { email: "someone@notstudent.ius.edu.ba" },
    { password: "1234567" },
    { name: "  " },
    { name: "x".repeat(81) },
  ];
  for (const wrong of wrongFields) {
    await expectStatus(400, "POST", "/auth/signup", { body: { ...valid, ...wrong } });
  }
  await expectStatus(202, "POST", "/auth/signup", { body: valid });
});

test("signing up with a used email gives the same answer and changes nothing", async () => {
  const { requestId } = await signUp(STUDENT_ONE, "another-password");
  assert.match(requestId, /^[0-9a-f]{64}$/);
  assert.match(getLastEmail(STUDENT_ONE) ?? "", /already has an account/);
  await logIn(STUDENT_ONE);
});

test("a code stops working after five wrong tries", async () => {
  const email = "230000003@student.ius.edu.ba";
  const { requestId } = await signUp(email);
  const wrong = { requestId, code: getWrongCode(email) };
  for (let i = 0; i < 5; i++) {
    await expectStatus(400, "POST", "/auth/signup/verify", { body: wrong });
  }
  await expectStatus(400, "POST", "/auth/signup/verify", {
    body: { requestId, code: getCode(email) },
  });
});

test("a code expires after 15 minutes", async () => {
  const email = "230000004@student.ius.edu.ba";
  const { requestId } = await signUp(email);
  const body = { requestId, code: getCode(email) };
  await atMinutesLater(15, async () => {
    await expectStatus(400, "POST", "/auth/signup/verify", { body });
  });
  await atMinutesLater(14, async () => {
    await expectStatus(201, "POST", "/auth/signup/verify", { body });
  });
});

test("one email gets one code a minute and five an hour", async () => {
  const email = "230000005@student.ius.edu.ba";
  const body = { name: "Test", email, password: PASSWORD };
  await signUp(email);
  await expectStatus(429, "POST", "/auth/signup", { body });
  for (let minute = 1; minute <= 4; minute++) {
    await atMinutesLater(minute, async () => void (await signUp(email)));
  }
  await atMinutesLater(5, async () => void (await expectStatus(429, "POST", "/auth/signup", { body })));
  await atMinutesLater(61, async () => void (await signUp(email)));
});

test("a password reset ends every session and only the new password works", async () => {
  const token = await logIn(STUDENT_TWO);
  const { requestId } = await forgotPassword(STUDENT_TWO);
  const code = getCode(STUDENT_TWO);
  // A code for a reset can't be used for a sign-up
  await expectStatus(400, "POST", "/auth/signup/verify", { body: { requestId, code } });
  await expectStatus(400, "POST", "/auth/reset-password", {
    body: { requestId, code, newPassword: "1234567" },
  });
  await expectStatus(200, "GET", "/auth/me", { token });

  const body = { requestId, code, newPassword: NEW_PASSWORD };
  await expectStatus(204, "POST", "/auth/reset-password", { body });
  await expectStatus(401, "GET", "/auth/me", { token });
  await expectStatus(401, "POST", "/auth/login", {
    body: { email: STUDENT_TWO, password: PASSWORD },
  });
  await logIn(STUDENT_TWO, NEW_PASSWORD);
  await expectStatus(400, "POST", "/auth/reset-password", { body });
});

test("forgot password doesn't tell whether an email has an account", async () => {
  const email = "nobody@student.ius.edu.ba";
  const { requestId } = await forgotPassword(email);
  assert.match(requestId, /^[0-9a-f]{64}$/);
  assert.equal(getLastEmail(email), undefined);
});
