import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import express from "express";
import authRouter from "../src/routes/auth";

const EMAIL = "student.one@student.ius.edu.ba";
const OTHER_EMAIL = "student.two@student.ius.edu.ba";
const OLD_PASSWORD = "CampusDemo2026";
const NEW_PASSWORD = "a-new-password";

// Its own app on a free port, so the test never touches a running development server
const app = express();
app.use(express.json());
app.use("/api/auth", authRouter);
const server = app.listen(0);
await new Promise((resolve) => server.once("listening", resolve));
const authUrl = `http://localhost:${(server.address() as AddressInfo).port}/api/auth`;

after(() => server.close());

async function logIn(email: string): Promise<string> {
  const res = await fetch(`${authUrl}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: OLD_PASSWORD }),
  });
  assert.equal(res.status, 200);
  const { token } = (await res.json()) as { token: string };
  return token;
}

async function changePassword(token: string, currentPassword: string): Promise<number> {
  const res = await fetch(`${authUrl}/password`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ currentPassword, newPassword: NEW_PASSWORD }),
  });
  return res.status;
}

async function getMeStatus(token: string): Promise<number> {
  const res = await fetch(`${authUrl}/me`, { headers: { Authorization: `Bearer ${token}` } });
  return res.status;
}

test("changing the password ends only the user's other sessions", async () => {
  const laptop = await logIn(EMAIL);
  const phone = await logIn(EMAIL);
  const otherUser = await logIn(OTHER_EMAIL);

  assert.equal(await changePassword(laptop, "wrong-password"), 400);
  assert.equal(await getMeStatus(phone), 200, "a failed change ends no session");

  assert.equal(await changePassword(laptop, OLD_PASSWORD), 204);
  assert.equal(await getMeStatus(phone), 401, "the other device is signed out");
  assert.equal(await getMeStatus(laptop), 200, "the current device stays signed in");
  assert.equal(await getMeStatus(otherUser), 200, "other users stay signed in");
});
