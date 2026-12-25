export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * MS_PER_MINUTE);
}

export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * MS_PER_HOUR);
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

// Same calendar day as `day`, at a local "HH:mm" time
export function atTime(day: Date, time: string): Date {
  const [hours, minutes] = time.split(":").map(Number);
  const result = new Date(day);
  result.setHours(hours, minutes, 0, 0);
  return result;
}

// Local calendar date as "YYYY-MM-DD" (toISOString would give the UTC date)
export function toDateString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// 1 = Monday … 7 = Sunday (JavaScript's getDay() starts at Sunday = 0)
export function getDayOfWeek(date: Date): number {
  return date.getDay() === 0 ? 7 : date.getDay();
}

// Back-to-back slots (10–11 and 11–12) don't overlap. Works for Dates and for "HH:mm" strings.
export function overlaps<T extends Date | string>(startA: T, endA: T, startB: T, endB: T): boolean {
  return startA < endB && startB < endA;
}
