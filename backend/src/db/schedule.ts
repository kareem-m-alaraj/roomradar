import type { ClassKind, NewScheduleEntry, ScheduleEntry, SchedulePeriod } from "../types";
import { db } from "./connection";

export type ScheduleFilters = {
  roomId?: number;
  period?: SchedulePeriod;
  kind?: ClassKind;
};

type ScheduleRow = Omit<ScheduleEntry, "lecturer"> & { lecturer: string | null };

const SELECT_SCHEDULE = `
  SELECT id, room_id AS roomId, course_code AS courseCode, title, kind, period,
         day_of_week AS dayOfWeek, date, start_time AS startTime, end_time AS endTime, lecturer
  FROM schedule_entries`;

function toScheduleEntry(row: ScheduleRow): ScheduleEntry {
  return { ...row, lecturer: row.lecturer ?? undefined };
}

function findEntryById(id: number): ScheduleEntry | undefined {
  const row = db.prepare<[number], ScheduleRow>(`${SELECT_SCHEDULE} WHERE id = ?`).get(id);
  return row && toScheduleEntry(row);
}

// A filter that isn't set is sent as null, and "NULL IS NULL" lets every row through
export async function getSchedule(filters: ScheduleFilters = {}): Promise<ScheduleEntry[]> {
  const { roomId = null, period = null, kind = null } = filters;
  return db
    .prepare<
      { roomId: number | null; period: string | null; kind: string | null },
      ScheduleRow
    >(
      `${SELECT_SCHEDULE}
       WHERE (@roomId IS NULL OR room_id = @roomId)
         AND (@period IS NULL OR period = @period)
         AND (@kind IS NULL OR kind = @kind)
       ORDER BY id`,
    )
    .all({ roomId, period, kind })
    .map(toScheduleEntry);
}

export async function getScheduleEntryById(id: number): Promise<ScheduleEntry | undefined> {
  return findEntryById(id);
}

export async function createScheduleEntry(newEntry: NewScheduleEntry): Promise<ScheduleEntry> {
  const result = db
    .prepare(
      `INSERT INTO schedule_entries
         (room_id, course_code, title, kind, period, day_of_week, date, start_time, end_time, lecturer)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      newEntry.roomId,
      newEntry.courseCode,
      newEntry.title,
      newEntry.kind,
      newEntry.period,
      newEntry.dayOfWeek,
      newEntry.date,
      newEntry.startTime,
      newEntry.endTime,
      newEntry.lecturer ?? null,
    );
  return { id: Number(result.lastInsertRowid), ...newEntry };
}

// Reading the old entry and saving the new one belong together, so they are one transaction
const saveEntryChanges = db.transaction((id: number, changes: Partial<NewScheduleEntry>): void => {
  const currentEntry = findEntryById(id);
  if (!currentEntry) return;
  const entry = { ...currentEntry, ...changes };
  db.prepare(
    `UPDATE schedule_entries
     SET room_id = ?, course_code = ?, title = ?, kind = ?, period = ?, day_of_week = ?, date = ?,
         start_time = ?, end_time = ?, lecturer = ?
     WHERE id = ?`,
  ).run(
    entry.roomId,
    entry.courseCode,
    entry.title,
    entry.kind,
    entry.period,
    entry.dayOfWeek,
    entry.date,
    entry.startTime,
    entry.endTime,
    entry.lecturer ?? null,
    id,
  );
});

export async function updateScheduleEntry(
  id: number,
  changes: Partial<NewScheduleEntry>,
): Promise<ScheduleEntry | undefined> {
  saveEntryChanges.immediate(id, changes);
  return findEntryById(id);
}

// Returns false when there was no entry with this id
export async function deleteScheduleEntry(id: number): Promise<boolean> {
  return db.prepare("DELETE FROM schedule_entries WHERE id = ?").run(id).changes > 0;
}
