import { randomBytes } from "node:crypto";
import { ADMIN_EMAILS, STUDENT_EMAIL_DOMAIN } from "../config";
import {
  createAccount,
  createSession,
  deleteOtherSessions,
  getAccountByEmail,
  getClubByEmail,
  getUserById,
  updatePasswordHash,
} from "../database";
import type { Account, NewClub, Role, User } from "../types";
import { normalizeEmail } from "../utils";
import { hashPassword, verifyPassword } from "./passwords";

export type SignInResult = { user: User; token: string };

const TOKEN_BYTES = 32;
const TEMPORARY_PASSWORD_BYTES = 9; // becomes 12 characters

// Compared against when the email is unknown, so both kinds of failed login take equally long
const unknownAccountHash = await hashPassword(randomBytes(TOKEN_BYTES).toString("hex"));

// BR-U01: the only place that decides which role an email has
export async function getRoleFromEmail(email: string): Promise<Role | null> {
  const normalizedEmail = normalizeEmail(email);
  if (ADMIN_EMAILS.includes(normalizedEmail)) return "admin";
  if (await getClubByEmail(normalizedEmail)) return "club";
  if (normalizedEmail.endsWith(`@${STUDENT_EMAIL_DOMAIN}`)) return "student";
  return null;
}

export async function findStudentEmails(emails: string[]): Promise<string[]> {
  const roles = await Promise.all(emails.map(getRoleFromEmail));
  return emails.filter((_, index) => roles[index] === "student");
}

// Returns null for a wrong email and for a wrong password, so nobody can find out which it was.
// The role is saved in the session: a change to the club list counts from the next login.
export async function signIn(
  email: string,
  password: string,
): Promise<SignInResult | null> {
  const account = await getAccountByEmail(email);
  const isPasswordCorrect = await verifyPassword(
    password,
    account?.passwordHash ?? unknownAccountHash,
  );
  if (!account || !isPasswordCorrect) return null;

  return startSession(account);
}

export async function startSession({ id, email }: Account): Promise<SignInResult | null> {
  const profile = await getUserById(id);
  const role = await getRoleFromEmail(email);
  if (!profile || !role) return null;

  const token = randomBytes(TOKEN_BYTES).toString("hex");
  await createSession(token, { userId: id, role });
  return { user: { ...profile, role }, token };
}

// Returns false when the current password is wrong. A change signs the user out everywhere else,
// so someone who knew the old password can't stay signed in.
export async function changePassword(
  user: User,
  currentPassword: string,
  newPassword: string,
  currentToken: string,
): Promise<boolean> {
  const account = await getAccountByEmail(user.email);
  if (!account || !(await verifyPassword(currentPassword, account.passwordHash))) return false;
  await updatePasswordHash(account.id, await hashPassword(newPassword));
  await deleteOtherSessions(account.id, currentToken);
  return true;
}

// BR-U01: gives a new club an account. The temporary password is returned once and only its hash
// is stored. Returns null when the account already exists: it keeps its own password.
export async function createClubAccount(club: NewClub): Promise<string | null> {
  if (await getAccountByEmail(club.email)) return null;
  const temporaryPassword = randomBytes(TEMPORARY_PASSWORD_BYTES).toString("base64url");
  await createAccount({
    name: club.name,
    email: club.email,
    passwordHash: await hashPassword(temporaryPassword),
  });
  return temporaryPassword;
}
