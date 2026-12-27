import { CAMPUS_TIME_ZONE } from "./config";

// A day and a time on campus, as the date and time fields use them
export type CampusTime = { date: string; time: string }; // "2026-12-28" and "11:00"

const MINUTE_LENGTH = "2026-12-28T11:00".length;

// Swedish writes dates as "2026-12-28 11:00:00", which is almost the ISO format
function toCampusClock(date: Date): string {
  return date.toLocaleString("sv-SE", { timeZone: CAMPUS_TIME_ZONE }).replace(" ", "T");
}

// Turns a UTC time from the API into the day and time on campus
export function toCampusTime(isoTime: string): CampusTime {
  const [date, time] = toCampusClock(new Date(isoTime)).slice(0, MINUTE_LENGTH).split("T");
  return { date, time };
}

export function getCampusNow(): CampusTime {
  return toCampusTime(new Date().toISOString());
}

// The API wants UTC. Campus is one hour ahead of UTC in winter and two in summer, so the
// difference is measured for this day instead of written down as a number.
export function toUtc({ date, time }: CampusTime): string {
  const asIfUtc = new Date(`${date}T${time}:00Z`);
  const campusClock = new Date(`${toCampusClock(asIfUtc)}Z`);
  const difference = campusClock.getTime() - asIfUtc.getTime();
  return new Date(asIfUtc.getTime() - difference).toISOString();
}

// "Monday 28 December"
export function describeDay(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

// "Monday 28 December at 11:00"
export function describeCampusTime({ date, time }: CampusTime): string {
  return `${describeDay(date)} at ${time}`;
}

// "26 December 2026", for a time from the API
export function describeDate(isoTime: string): string {
  return new Date(isoTime).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: CAMPUS_TIME_ZONE,
  });
}
