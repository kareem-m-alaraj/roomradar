import assert from "node:assert/strict";
import { test } from "node:test";
import type { Review } from "../src/types";
import { ADMIN, ENGINEERING_CLUB, STUDENT_ONE, STUDENT_TWO, expectStatus, getClassmateEmail, logIn } from "./helpers";

const body = { rating: 4 };

const student = await logIn(STUDENT_ONE);
const otherStudent = await logIn(STUDENT_TWO);
const club = await logIn(ENGINEERING_CLUB);
const admin = await logIn(ADMIN);

test("everyone can read the reviews of a room", async () => {
  assert.equal((await expectStatus<Review[]>(200, "GET", "/rooms/1/reviews")).length, 2);
  await expectStatus(404, "GET", "/rooms/99/reviews");
});

test("a review needs a finished booking in the room", async () => {
  await expectStatus(401, "POST", "/rooms/18/reviews", { body });
  await expectStatus(400, "POST", "/rooms/18/reviews", { token: student, body: { rating: 6 } });
  await expectStatus(404, "POST", "/rooms/99/reviews", { token: student, body });
  await expectStatus(403, "POST", "/rooms/2/reviews", { token: student, body });
  await expectStatus(403, "POST", "/rooms/12/reviews", { token: club, body });

  const sittingThereNow = await logIn(getClassmateEmail(2));
  const { error } = await expectStatus(403, "POST", "/rooms/4/reviews", { token: sittingThereNow, body });
  assert.match(error, /has ended/, "a booking that is still running isn't enough");
});

test("admins can't write reviews", async () => {
  const { error } = await expectStatus(403, "POST", "/rooms/18/reviews", { token: admin, body });
  assert.match(error, /Only student and club accounts/);
});

test("a club can review a room once", async () => {
  const review = await expectStatus<Review>(201, "POST", "/rooms/11/reviews", { token: club, body });
  assert.equal(review.userName, "IUS Engineering Club (IEC)");
  await expectStatus(409, "POST", "/rooms/11/reviews", { token: club, body });
});

test("a review can be edited by its author and deleted by its author or an admin", async () => {
  const { id } = await expectStatus<Review>(201, "POST", "/rooms/18/reviews", { token: student, body });
  await expectStatus(409, "POST", "/rooms/18/reviews", { token: student, body });

  const edited = await expectStatus<Review>(200, "PUT", `/reviews/${id}`, { token: student, body: { rating: 2 } });
  assert.equal(edited.rating, 2);
  await expectStatus(403, "PUT", `/reviews/${id}`, { token: otherStudent, body: { rating: 2 } });
  await expectStatus(400, "PUT", `/reviews/${id}`, { token: student, body: { rating: "5" } });
  await expectStatus(404, "PUT", "/reviews/99", { token: student, body: { rating: 2 } });

  await expectStatus(401, "DELETE", `/reviews/${id}`);
  await expectStatus(403, "DELETE", `/reviews/${id}`, { token: otherStudent });
  await expectStatus(204, "DELETE", `/reviews/${id}`, { token: admin });
  await expectStatus(404, "DELETE", `/reviews/${id}`, { token: admin });

  const own = await expectStatus<Review>(201, "POST", "/rooms/18/reviews", { token: student, body });
  await expectStatus(204, "DELETE", `/reviews/${own.id}`, { token: student });
});
