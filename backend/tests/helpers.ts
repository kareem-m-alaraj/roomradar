import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, mock } from "node:test";

// Friday 16:05 on campus: a weekday inside the opening hours. The dates below follow from it.
export const NOW = "2026-12-11T15:05:00.000Z";
export const MONDAY = "2026-12-14";
export const TUESDAY = "2026-12-15";
export const WEDNESDAY = "2026-12-16";

export const PASSWORD = "CampusDemo2026";
export const STUDENT_ONE = "student.one@student.ius.edu.ba";
export const STUDENT_TWO = "student.two@student.ius.edu.ba";
export const ENGINEERING_CLUB = "iec@student.ius.edu.ba";
export const DEBATE_CLUB = "debateclub@student.ius.edu.ba";
export const ADMIN = "admin@campus.example";

// Set before the server is imported. Port 0 means "any free port", so a running
// development server is never touched. Node runs every test file in its own process,
// so each file gets its own server and its own database in memory, filled with the mock data.
process.env.TEST_NOW = NOW;
process.env.PORT = "0";
process.env.DB_FILE = ":memory:";
// Empty values win over backend/.env, so the tests never send a real email
process.env.EMAIL_USER = "";
process.env.EMAIL_APP_PASSWORD = "";
// The request log would hide the test results. Emails are printed there too (see getLastEmail).
const consoleLog = mock.method(console, "log", () => {});

export function getLastEmail(address: string): string | undefined {
  return consoleLog.mock.calls
    .map((call) => String((call.arguments as unknown[])[0]))
    .filter((text) => text.startsWith(`Email to ${address}:`))
    .at(-1);
}

const { insertMockData } = await import("./mockDatabase");
insertMockData();

const { server } = await import("../src/server");
if (!server.listening) await new Promise((resolve) => server.once("listening", resolve));
const apiUrl = `http://localhost:${(server.address() as AddressInfo).port}/api`;

after(() => server.close());

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type RequestOptions = { token?: string; body?: unknown };
type ErrorBody = { error: string };

// A string body is sent as it is, so a test can send broken JSON
export function sendRequest(
  method: Method,
  path: string,
  { token, body }: RequestOptions = {},
): Promise<Response> {
  const headers = new Headers();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (body !== undefined) headers.set("Content-Type", "application/json");
  return fetch(`${apiUrl}${path}`, {
    method,
    headers,
    body: body === undefined || typeof body === "string" ? body : JSON.stringify(body),
  });
}

// Sends a request, checks the status code and returns the JSON answer
export async function expectStatus<T = ErrorBody>(
  status: number,
  method: Method,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const res = await sendRequest(method, path, options);
  const text = await res.text();
  assert.equal(res.status, status, `${method} ${path} ${JSON.stringify(options.body)}: ${text}`);
  return (text === "" ? undefined : JSON.parse(text)) as T;
}

export async function logIn(email: string, password = PASSWORD): Promise<string> {
  const body = { email, password };
  const { token } = await expectStatus<{ token: string }>(200, "POST", "/auth/login", { body });
  return token;
}

export function getClassmateEmail(number: number): string {
  return `classmate${number}@student.ius.edu.ba`;
}

// Campus time is one hour ahead of UTC on these winter dates: 11:00 UTC is 12:00 on campus
export function utc(date: string, time: string): string {
  return `${date}T${time}:00.000Z`;
}
