import type { Account, Club, NewAccount, NewClub, Session, UserProfile } from "../types";
import { db } from "./connection";

// SQLite stores a missing faculty as null, but the app's types leave it out
type WithNullFaculty<T extends UserProfile> = Omit<T, "faculty"> & { faculty: string | null };

// --- Users ---

// Doesn't select the password hash, so it can't end up in a response by accident
export async function getUserById(id: number): Promise<UserProfile | undefined> {
  const row = db
    .prepare<[number], WithNullFaculty<UserProfile>>(
      "SELECT id, name, email, faculty FROM users WHERE id = ?",
    )
    .get(id);
  return row && { ...row, faculty: row.faculty ?? undefined };
}

// Includes the password hash: only for checking the password at login
export async function getAccountByEmail(email: string): Promise<Account | undefined> {
  const row = db
    .prepare<[string], WithNullFaculty<Account>>(
      "SELECT id, name, email, faculty, password_hash AS passwordHash FROM users WHERE email = ?",
    )
    .get(email);
  return row && { ...row, faculty: row.faculty ?? undefined };
}

export async function createAccount(newAccount: NewAccount): Promise<Account> {
  const { name, email, passwordHash, faculty } = newAccount;
  const result = db
    .prepare("INSERT INTO users (name, email, password_hash, faculty) VALUES (?, ?, ?, ?)")
    .run(name, email, passwordHash, faculty ?? null);
  return { id: Number(result.lastInsertRowid), ...newAccount };
}

export async function updatePasswordHash(userId: number, passwordHash: string): Promise<void> {
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, userId);
}

// --- Sessions ---

export async function createSession(token: string, session: Session): Promise<void> {
  db.prepare("INSERT INTO sessions (token, user_id, role) VALUES (?, ?, ?)").run(
    token,
    session.userId,
    session.role,
  );
}

export async function getSession(token: string): Promise<Session | undefined> {
  return db
    .prepare<[string], Session>("SELECT user_id AS userId, role FROM sessions WHERE token = ?")
    .get(token);
}

export async function deleteSession(token: string): Promise<void> {
  db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

// Signs the user out everywhere except where they are now
export async function deleteOtherSessions(userId: number, currentToken: string): Promise<void> {
  db.prepare("DELETE FROM sessions WHERE user_id = ? AND token <> ?").run(userId, currentToken);
}

export async function deleteAllSessions(userId: number): Promise<void> {
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

// --- Clubs ---

export async function getClubs(): Promise<Club[]> {
  return db.prepare<[], Club>("SELECT id, name, email FROM clubs ORDER BY id").all();
}

export async function getClubByEmail(email: string): Promise<Club | undefined> {
  return db
    .prepare<[string], Club>("SELECT id, name, email FROM clubs WHERE email = ?")
    .get(email);
}

export async function createClub(newClub: NewClub): Promise<Club> {
  const result = db
    .prepare("INSERT INTO clubs (name, email) VALUES (?, ?)")
    .run(newClub.name, newClub.email);
  return { id: Number(result.lastInsertRowid), ...newClub };
}

// Returns false when there was no club with this id
export async function deleteClub(id: number): Promise<boolean> {
  return db.prepare("DELETE FROM clubs WHERE id = ?").run(id).changes > 0;
}
