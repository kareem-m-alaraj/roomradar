import type { EmailCode } from "../types";
import { addHours, addMinutes } from "../utils";
import { db } from "./connection";

type CodeLimits = {
  validMinutes: number;
  attempts: number;
  waitSeconds: number;
  maxPerHour: number;
};

// Returns false when this email got a code too recently or too often. Checking and saving are
// one transaction, so many requests at the same time can't get around the limits.
const insertWithinLimits = db.transaction((code: EmailCode, now: Date, limits: CodeLimits) => {
  // Rows are kept for an hour, also when they have expired, because they count for the limit
  db.prepare("DELETE FROM email_codes WHERE created_at <= ?").run(addHours(now, -1).toISOString());

  const recent = db
    .prepare<[string], { count: number; latest: string | null }>(
      "SELECT COUNT(*) AS count, MAX(created_at) AS latest FROM email_codes WHERE email = ?",
    )
    .get(code.email);
  const waitUntil = recent?.latest && addMinutes(new Date(recent.latest), limits.waitSeconds / 60);
  if (recent && recent.count >= limits.maxPerHour) return false;
  if (waitUntil && now < waitUntil) return false;

  const account = code.purpose === "sign-up" ? code : null;
  db.prepare(
    `INSERT INTO email_codes
       (id, purpose, email, code_hash, name, password_hash, attempts_left, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    code.id,
    code.purpose,
    code.email,
    code.codeHash,
    account?.name ?? null,
    account?.passwordHash ?? null,
    limits.attempts,
    now.toISOString(),
    addMinutes(now, limits.validMinutes).toISOString(),
  );
  return true;
});

export async function createEmailCode(
  code: EmailCode,
  now: Date,
  limits: CodeLimits,
): Promise<boolean> {
  return insertWithinLimits.immediate(code, now, limits);
}

// Uses up one attempt before the code is checked, so guesses sent at the same time all count.
// Returns undefined when the code is unknown, has expired or has no attempts left.
export async function takeCodeAttempt<P extends EmailCode["purpose"]>(
  id: string,
  purpose: P,
  now: Date,
): Promise<Extract<EmailCode, { purpose: P }> | undefined> {
  return db
    .prepare<[string, string, string], Extract<EmailCode, { purpose: P }>>(
      `UPDATE email_codes SET attempts_left = attempts_left - 1
       WHERE id = ? AND purpose = ? AND expires_at > ? AND attempts_left > 0
       RETURNING id, purpose, email, code_hash AS codeHash, name, password_hash AS passwordHash`,
    )
    .get(id, purpose, now.toISOString());
}

export async function deleteEmailCode(id: string): Promise<void> {
  db.prepare("DELETE FROM email_codes WHERE id = ?").run(id);
}

// After a correct code no other code for this email may work.
// Returns false when the codes were already used.
export async function useUpEmailCodes(email: string): Promise<boolean> {
  return db.prepare("DELETE FROM email_codes WHERE email = ?").run(email).changes > 0;
}
