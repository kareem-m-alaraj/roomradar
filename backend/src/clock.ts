// The only place that reads the current time. The tests set TEST_NOW (a UTC time such as
// "2026-12-11T15:05:00.000Z") to freeze it, so they pass at any time of day.
// Without TEST_NOW this is the real time.
export function getNow(): Date {
  const testNow = process.env.TEST_NOW;
  return testNow ? new Date(testNow) : new Date();
}
