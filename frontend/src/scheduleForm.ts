import type { ClassKind, NewScheduleEntry, ScheduleEntry, SchedulePeriod } from "./types";

export const PERIOD_LABELS: Record<SchedulePeriod, string> = {
  normal: "Normal",
  midterm: "Midterm",
  final: "Final",
};

export const PERIODS = Object.keys(PERIOD_LABELS) as SchedulePeriod[];

// 1 = Monday … 7 = Sunday, as in the API
export const DAYS: { value: number; label: string }[] = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
  { value: 7, label: "Sunday" },
];

// What the form holds. A class is either on a day of every week or on one date (BR-S03).
export type ScheduleFormValues = {
  courseCode: string;
  title: string;
  roomId: string;
  kind: ClassKind;
  period: SchedulePeriod;
  isWeekly: boolean;
  dayOfWeek: string;
  date: string;
  startTime: string;
  endTime: string;
  lecturer: string;
};

export type ScheduleFormErrors = Partial<Record<keyof ScheduleFormValues, string>>;

// Starts with the period and the room that the list is showing
export function getEmptyEntry(period: SchedulePeriod, roomId: string): ScheduleFormValues {
  return {
    courseCode: "",
    title: "",
    roomId,
    kind: "lecture",
    period,
    isWeekly: true,
    dayOfWeek: "",
    date: "",
    startTime: "",
    endTime: "",
    lecturer: "",
  };
}

export function toScheduleFormValues(entry: ScheduleEntry): ScheduleFormValues {
  return {
    ...entry,
    roomId: String(entry.roomId),
    isWeekly: entry.dayOfWeek !== null,
    dayOfWeek: entry.dayOfWeek === null ? "" : String(entry.dayOfWeek),
    date: entry.date ?? "",
    lecturer: entry.lecturer ?? "",
  };
}

// The API wants a day or a date, and null for the other one
export function toNewScheduleEntry(values: ScheduleFormValues): NewScheduleEntry {
  return {
    roomId: Number(values.roomId),
    courseCode: values.courseCode.trim(),
    title: values.title.trim(),
    kind: values.kind,
    period: values.period,
    dayOfWeek: values.isWeekly ? Number(values.dayOfWeek) : null,
    date: values.isWeekly ? null : values.date,
    startTime: values.startTime,
    endTime: values.endTime,
    lecturer: values.lecturer.trim(),
  };
}

export function validateScheduleEntry(values: ScheduleFormValues): ScheduleFormErrors {
  const errors: ScheduleFormErrors = {};
  if (values.courseCode.trim() === "") errors.courseCode = "Please enter a course code.";
  if (values.title.trim() === "") errors.title = "Please enter a title.";
  if (values.roomId === "") errors.roomId = "Please choose a room.";
  if (values.isWeekly && values.dayOfWeek === "") errors.dayOfWeek = "Please choose a day.";
  if (!values.isWeekly && values.date === "") errors.date = "Please choose a date.";
  if (values.startTime === "") errors.startTime = "Please choose a start time.";
  if (values.endTime === "") {
    errors.endTime = "Please choose an end time.";
  } else if (values.endTime <= values.startTime) {
    // "09:00" and "11:50" can be compared as text, because they always have two digits
    errors.endTime = "The end time must be after the start time.";
  }
  return errors;
}

// Weekly classes first, from Monday to Sunday, then one-time entries by date
export function compareEntries(a: ScheduleEntry, b: ScheduleEntry): number {
  const afterSunday = DAYS.length + 1;
  return (
    (a.dayOfWeek ?? afterSunday) - (b.dayOfWeek ?? afterSunday) ||
    (a.date ?? "").localeCompare(b.date ?? "") ||
    a.startTime.localeCompare(b.startTime)
  );
}

// BR-B11, BR-S05: what the server did to the bookings that were in the way
export function describeCancelled(count: number): string {
  if (count === 0) return "No bookings were cancelled.";
  return count === 1 ? "1 booking was cancelled." : `${count} bookings were cancelled.`;
}
