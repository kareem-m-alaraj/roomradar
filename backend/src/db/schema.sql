-- Room database (SQLite).
-- Safe to run on every start: existing tables and data are kept.
-- Date-times are ISO 8601 text in UTC, e.g. 2026-12-28T10:00:00.000Z.
-- Keeping one exact format means text comparison gives the right time order.
-- Class times are campus time, "HH:mm". Booleans are 0 or 1.
-- AUTOINCREMENT means the id of a deleted row is never used again.
-- Foreign keys only work after PRAGMA foreign_keys = ON (see connection.ts).

-- ---------- Accounts ----------

-- The role is not stored here: it is worked out from the email at login,
-- so the club list always decides who is a club.
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL, -- "salt:hash", never the real password
  faculty       TEXT           -- empty for club accounts
) STRICT;

-- Linked to users by email, not by a foreign key, because removing a club
-- from the list must not delete its account.
CREATE TABLE IF NOT EXISTS clubs (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE
) STRICT;

-- Here the role is stored: a change to the club list counts from the next login.
CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('student', 'club', 'admin'))
) STRICT;

-- Codes sent by email. A new account waits here and is only added to users
-- after the code was entered, so every student in users owns their email.
CREATE TABLE IF NOT EXISTS email_codes (
  id            TEXT PRIMARY KEY, -- random, only known to the browser that asked for the code
  purpose       TEXT NOT NULL CHECK (purpose IN ('sign-up', 'reset-password')),
  email         TEXT NOT NULL COLLATE NOCASE,
  code_hash     TEXT NOT NULL,    -- "salt:hash", never the real code
  name          TEXT,             -- only for sign-up
  password_hash TEXT,             -- only for sign-up
  attempts_left INTEGER NOT NULL,
  created_at    TEXT NOT NULL,
  expires_at    TEXT NOT NULL,
  CHECK (purpose <> 'sign-up' OR (name IS NOT NULL AND password_hash IS NOT NULL))
) STRICT;

-- ---------- Campus ----------

CREATE TABLE IF NOT EXISTS buildings (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  name   TEXT NOT NULL,
  code   TEXT NOT NULL UNIQUE,
  floors INTEGER NOT NULL CHECK (floors >= 1)
) STRICT;

CREATE TABLE IF NOT EXISTS rooms (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  building_id       INTEGER NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  name              TEXT NOT NULL,
  code              TEXT NOT NULL UNIQUE,
  floor             INTEGER NOT NULL,
  type              TEXT NOT NULL CHECK (type IN ('classroom', 'computer-lab', 'amphitheatre')),
  capacity          INTEGER NOT NULL CHECK (capacity > 0),
  faculty           TEXT NOT NULL,
  description       TEXT,
  is_out_of_service INTEGER NOT NULL DEFAULT 0 CHECK (is_out_of_service IN (0, 1))
) STRICT;

-- One row per facility, so rooms can be filtered by facility with plain SQL.
CREATE TABLE IF NOT EXISTS room_facilities (
  room_id  INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  facility TEXT NOT NULL CHECK (facility IN ('projector', 'whiteboard', 'sockets', 'air-conditioning', 'computers')),
  PRIMARY KEY (room_id, facility)
) STRICT;

-- ---------- Schedule ----------

CREATE TABLE IF NOT EXISTS schedule_entries (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id     INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  course_code TEXT NOT NULL,
  title       TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('lecture', 'tutorial', 'exam')),
  period      TEXT NOT NULL CHECK (period IN ('normal', 'midterm', 'final')),
  day_of_week INTEGER CHECK (day_of_week BETWEEN 1 AND 7), -- 1 = Monday
  date        TEXT CHECK (date LIKE '____-__-__'),
  start_time  TEXT NOT NULL CHECK (start_time GLOB '[0-2][0-9]:[0-5][0-9]'),
  end_time    TEXT NOT NULL CHECK (end_time GLOB '[0-2][0-9]:[0-5][0-9]'),
  lecturer    TEXT,
  CHECK (end_time > start_time AND end_time < '24:00'),
  -- Weekly classes have a day, one-time entries have a date, never both.
  CHECK ((day_of_week IS NULL) <> (date IS NULL))
) STRICT;

-- ---------- Bookings ----------

CREATE TABLE IF NOT EXISTS bookings (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id    INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       TEXT NOT NULL CHECK (type IN ('seat', 'room')),
  group_size INTEGER CHECK (group_size > 0),
  purpose    TEXT CHECK (purpose IN ('group-study', 'club-meeting', 'official')),
  start_at   TEXT NOT NULL CHECK (start_at LIKE '____-__-__T__:__:__.___Z'),
  end_at     TEXT NOT NULL CHECK (end_at LIKE '____-__-__T__:__:__.___Z'),
  status     TEXT NOT NULL DEFAULT 'active'
             CHECK (status IN ('active', 'checked-in', 'completed', 'cancelled', 'no-show')),
  created_at TEXT NOT NULL,
  CHECK (end_at > start_at),
  -- A seat has no group details; a whole-room booking needs both.
  CHECK (
    (type = 'seat' AND group_size IS NULL AND purpose IS NULL) OR
    (type = 'room' AND group_size IS NOT NULL AND purpose IS NOT NULL)
  )
) STRICT;

-- Emails of the other people in a whole-room booking.
CREATE TABLE IF NOT EXISTS booking_members (
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  email      TEXT NOT NULL COLLATE NOCASE,
  PRIMARY KEY (booking_id, email)
) STRICT;

-- ---------- Reviews and notes ----------

CREATE TABLE IF NOT EXISTS reviews (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id    INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (room_id, user_id) -- one review per account per room
) STRICT;

CREATE TABLE IF NOT EXISTS room_notes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id    INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  author_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text       TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;

-- ---------- Settings ----------

-- CHECK (id = 1) means the table can only ever hold one row.
CREATE TABLE IF NOT EXISTS settings (
  id             INTEGER PRIMARY KEY CHECK (id = 1),
  current_period TEXT NOT NULL DEFAULT 'normal' CHECK (current_period IN ('normal', 'midterm', 'final'))
) STRICT;

INSERT OR IGNORE INTO settings (id) VALUES (1);

-- ---------- Indexes for the most frequent lookups ----------

CREATE INDEX IF NOT EXISTS idx_rooms_building ON rooms (building_id);
CREATE INDEX IF NOT EXISTS idx_schedule_room ON schedule_entries (room_id, period);
CREATE INDEX IF NOT EXISTS idx_bookings_room_time ON bookings (room_id, start_at);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings (user_id);
CREATE INDEX IF NOT EXISTS idx_notes_room ON room_notes (room_id);
