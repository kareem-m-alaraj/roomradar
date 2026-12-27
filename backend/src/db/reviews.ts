import { getNow } from "../clock";
import type { NewReview, Review, RoomNote } from "../types";
import { db } from "./connection";

type ReviewRow = Omit<Review, "comment"> & { comment: string | null };

// The author's name is in the users table, so every review is joined with its author
const SELECT_REVIEWS = `
  SELECT reviews.id, reviews.room_id AS roomId, reviews.user_id AS userId, users.name AS userName,
         reviews.rating, reviews.comment, reviews.created_at AS createdAt
  FROM reviews
  JOIN users ON users.id = reviews.user_id`;

const SELECT_NOTES = `
  SELECT id, room_id AS roomId, author_id AS authorId, text, created_at AS createdAt
  FROM room_notes`;

function toReview(row: ReviewRow): Review {
  return { ...row, comment: row.comment ?? undefined };
}

function findReviewById(id: number): Review | undefined {
  const row = db.prepare<[number], ReviewRow>(`${SELECT_REVIEWS} WHERE reviews.id = ?`).get(id);
  return row && toReview(row);
}

// --- Reviews ---

export async function getReviewsByRoom(roomId: number): Promise<Review[]> {
  return db
    .prepare<[number], ReviewRow>(
      `${SELECT_REVIEWS} WHERE reviews.room_id = ? ORDER BY reviews.created_at DESC, reviews.id DESC`,
    )
    .all(roomId)
    .map(toReview);
}

export async function getReviewById(id: number): Promise<Review | undefined> {
  return findReviewById(id);
}

export async function createReview(
  roomId: number,
  userId: number,
  newReview: NewReview,
): Promise<Review> {
  const result = db
    .prepare(
      "INSERT INTO reviews (room_id, user_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?)",
    )
    .run(roomId, userId, newReview.rating, newReview.comment ?? null, getNow().toISOString());
  const review = findReviewById(Number(result.lastInsertRowid));
  if (!review) throw new Error("The new review could not be read back.");
  return review;
}

export async function updateReview(
  id: number,
  changes: Partial<NewReview>,
): Promise<Review | undefined> {
  // COALESCE keeps the old value when this field isn't part of the change
  db.prepare(
    "UPDATE reviews SET rating = COALESCE(?, rating), comment = COALESCE(?, comment) WHERE id = ?",
  ).run(changes.rating ?? null, changes.comment ?? null, id);
  return findReviewById(id);
}

// Returns false when there was no review with this id
export async function deleteReview(id: number): Promise<boolean> {
  return db.prepare("DELETE FROM reviews WHERE id = ?").run(id).changes > 0;
}

// --- Room notes ---

export async function getNotesByRoom(roomId: number): Promise<RoomNote[]> {
  return db
    .prepare<[number], RoomNote>(
      `${SELECT_NOTES} WHERE room_id = ? ORDER BY created_at DESC, id DESC`,
    )
    .all(roomId);
}

export async function createNote(
  roomId: number,
  authorId: number,
  text: string,
): Promise<RoomNote> {
  const createdAt = getNow().toISOString();
  const result = db
    .prepare("INSERT INTO room_notes (room_id, author_id, text, created_at) VALUES (?, ?, ?, ?)")
    .run(roomId, authorId, text, createdAt);
  return { id: Number(result.lastInsertRowid), roomId, authorId, text, createdAt };
}

// Returns false when there was no note with this id
export async function deleteNote(id: number): Promise<boolean> {
  return db.prepare("DELETE FROM room_notes WHERE id = ?").run(id).changes > 0;
}
