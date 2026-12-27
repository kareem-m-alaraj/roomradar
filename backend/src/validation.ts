// Checks data that comes from outside (request bodies and query strings).
import { getNow } from "./clock";
import { CODE_LENGTH, MAX_NAME_LENGTH, MIN_PASSWORD_LENGTH, STUDENT_EMAIL_DOMAIN } from "./config";
import type { RoomFilters, ScheduleFilters } from "./database";
import type {
  BookingType,
  ClassKind,
  Facility,
  GroupPurpose,
  NewBooking,
  NewClub,
  NewReview,
  NewRoom,
  NewScheduleEntry,
  RoomType,
  SchedulePeriod,
  Settings,
} from "./types";
import { normalizeEmail } from "./utils";

export type Validated<T> = { status: "success"; data: T } | { status: "error"; message: string };

// Returns what is wrong with a value, or null when it is fine
type FieldCheck = (value: unknown) => string | null;

const ROOM_TYPES: RoomType[] = ["classroom", "computer-lab", "amphitheatre"];
const FACILITIES: Facility[] = ["projector", "whiteboard", "sockets", "air-conditioning", "computers"];
const CLASS_KINDS: ClassKind[] = ["lecture", "tutorial", "exam"];
const PERIODS: SchedulePeriod[] = ["normal", "midterm", "final"];
const BOOKING_TYPES: BookingType[] = ["seat", "room"];
const PURPOSES: GroupPurpose[] = ["group-study", "club-meeting", "official"];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_PATTERN = new RegExp(`^\\d{${CODE_LENGTH}}$`);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/;
const DATE_LENGTH = "YYYY-MM-DD".length;

// --- Checks for single values ---

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOneOf<T extends string>(options: T[], value: unknown): value is T {
  return options.some((option) => option === value);
}

// JavaScript turns "2026-02-30" into 2 March, so check that the date comes back unchanged
function isRealDate(isoDateTime: string): boolean {
  const date = new Date(isoDateTime);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, DATE_LENGTH) === isoDateTime.slice(0, DATE_LENGTH)
  );
}

function isIsoDateTime(value: unknown): value is string {
  return typeof value === "string" && ISO_PATTERN.test(value) && isRealDate(value);
}

function isPositiveInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) > 0;
}

function isEmail(value: unknown): value is string {
  return typeof value === "string" && EMAIL_PATTERN.test(value.trim());
}

const checkText: FieldCheck = (value) =>
  typeof value === "string" && value.trim() !== "" ? null : "must be a non-empty text";

const checkOptionalText: FieldCheck = (value) =>
  typeof value === "string" ? null : "must be a text";

const checkPositiveInteger: FieldCheck = (value) =>
  isPositiveInteger(value) ? null : "must be a whole number above 0";

const checkBoolean: FieldCheck = (value) =>
  typeof value === "boolean" ? null : "must be true or false";

const checkTime: FieldCheck = (value) =>
  typeof value === "string" && TIME_PATTERN.test(value) ? null : 'must be a time like "09:30"';

const checkDayOfWeek: FieldCheck = (value) =>
  value === null || (isPositiveInteger(value) && value <= 7)
    ? null
    : "must be a number from 1 (Monday) to 7 (Sunday), or null";

const checkDate: FieldCheck = (value) =>
  value === null || (typeof value === "string" && DATE_PATTERN.test(value) && isRealDate(value))
    ? null
    : 'must be a real date like "2026-12-28", or null';

const checkIsoDateTime: FieldCheck = (value) =>
  isIsoDateTime(value) ? null : 'must be a UTC time like "2026-12-28T10:00:00.000Z"';

const checkRating: FieldCheck = (value) =>
  isPositiveInteger(value) && value <= 5 ? null : "must be a whole number from 1 to 5";

const checkFacilities: FieldCheck = (value) =>
  Array.isArray(value) && value.every((item) => isOneOf(FACILITIES, item))
    ? null
    : `must be a list with any of: ${FACILITIES.join(", ")}`;

const checkEmail: FieldCheck = (value) =>
  isEmail(value) ? null : "must be a valid email address";

const checkEmailList: FieldCheck = (value) =>
  Array.isArray(value) && value.every(isEmail) ? null : "must be a list of valid email addresses";

function checkOneOf(options: string[]): FieldCheck {
  return (value) => (isOneOf(options, value) ? null : `must be one of: ${options.join(", ")}`);
}

// --- Request bodies ---

// Record<keyof …> makes TypeScript complain if a field has no check
const roomChecks: Record<keyof NewRoom, FieldCheck> = {
  name: checkText,
  code: checkText,
  buildingId: checkPositiveInteger,
  floor: checkPositiveInteger,
  type: checkOneOf(ROOM_TYPES),
  capacity: checkPositiveInteger,
  facilities: checkFacilities,
  faculty: checkText,
  description: checkOptionalText,
  isOutOfService: checkBoolean,
};

const scheduleChecks: Record<keyof NewScheduleEntry, FieldCheck> = {
  roomId: checkPositiveInteger,
  courseCode: checkText,
  title: checkText,
  kind: checkOneOf(CLASS_KINDS),
  period: checkOneOf(PERIODS),
  dayOfWeek: checkDayOfWeek,
  date: checkDate,
  startTime: checkTime,
  endTime: checkTime,
  lecturer: checkOptionalText,
};

const bookingChecks: Record<keyof NewBooking, FieldCheck> = {
  roomId: checkPositiveInteger,
  type: checkOneOf(BOOKING_TYPES),
  start: checkIsoDateTime,
  end: checkIsoDateTime,
  groupSize: checkPositiveInteger,
  purpose: checkOneOf(PURPOSES),
  memberEmails: checkEmailList,
};

const reviewChecks: Record<keyof NewReview, FieldCheck> = {
  rating: checkRating,
  comment: checkOptionalText,
};

const clubChecks: Record<keyof NewClub, FieldCheck> = {
  name: checkText,
  email: checkEmail,
};

const settingsChecks: Record<keyof Settings, FieldCheck> = {
  currentPeriod: checkOneOf(PERIODS),
};

// Keeps only the known fields, so a request can't set things like `id` or `userId`
function checkFields<T>(
  body: unknown,
  checks: Record<keyof T & string, FieldCheck>,
): Validated<Partial<T>> {
  if (!isObject(body)) {
    return { status: "error", message: "The request body must be a JSON object." };
  }
  const data: Record<string, unknown> = {};
  for (const [field, check] of Object.entries<FieldCheck>(checks)) {
    const value = body[field];
    if (value === undefined) continue;
    const problem = check(value);
    if (problem) return { status: "error", message: `"${field}" ${problem}.` };
    data[field] = typeof value === "string" ? value.trim() : value;
  }
  return { status: "success", data: data as Partial<T> };
}

function parseNew<T>(
  body: unknown,
  checks: Record<keyof T & string, FieldCheck>,
  optionalFields: (keyof T & string)[],
): Validated<T> {
  const result = checkFields<T>(body, checks);
  if (result.status === "error") return result;
  const requiredFields = (Object.keys(checks) as (keyof T & string)[]).filter(
    (field) => !optionalFields.includes(field),
  );
  const missingField = requiredFields.find((field) => result.data[field] === undefined);
  if (missingField) return { status: "error", message: `"${missingField}" is required.` };
  return { status: "success", data: result.data as T };
}

function parseChanges<T>(
  body: unknown,
  checks: Record<keyof T & string, FieldCheck>,
): Validated<Partial<T>> {
  const result = checkFields<T>(body, checks);
  if (result.status === "success" && Object.keys(result.data).length === 0) {
    return {
      status: "error",
      message: `Send at least one field to change: ${Object.keys(checks).join(", ")}.`,
    };
  }
  return result;
}

export function parseNewRoom(body: unknown): Validated<NewRoom> {
  return parseNew<NewRoom>(body, roomChecks, ["description"]);
}

export function parseRoomChanges(body: unknown): Validated<Partial<NewRoom>> {
  return parseChanges<NewRoom>(body, roomChecks);
}

export function parseNewScheduleEntry(body: unknown): Validated<NewScheduleEntry> {
  return parseNew<NewScheduleEntry>(body, scheduleChecks, ["lecturer"]);
}

export function parseScheduleChanges(body: unknown): Validated<Partial<NewScheduleEntry>> {
  return parseChanges<NewScheduleEntry>(body, scheduleChecks);
}

export function parseNewReview(body: unknown): Validated<NewReview> {
  return parseNew<NewReview>(body, reviewChecks, ["comment"]);
}

export function parseReviewChanges(body: unknown): Validated<Partial<NewReview>> {
  return parseChanges<NewReview>(body, reviewChecks);
}

export function parseSettingsChanges(body: unknown): Validated<Partial<Settings>> {
  return parseChanges<Settings>(body, settingsChecks);
}

export function parseNewBooking(body: unknown): Validated<NewBooking> {
  const result = parseNew<NewBooking>(body, bookingChecks, ["groupSize", "purpose", "memberEmails"]);
  if (result.status === "error") return result;

  const booking = result.data;
  const hasGroupFields = booking.groupSize ?? booking.purpose ?? booking.memberEmails;
  if (booking.type === "seat" && hasGroupFields !== undefined) {
    return {
      status: "error",
      message: "Group size, purpose and member emails are only for whole-room bookings.",
    };
  }
  return {
    status: "success",
    data: {
      ...booking,
      start: new Date(booking.start).toISOString(),
      end: new Date(booking.end).toISOString(),
      memberEmails: booking.memberEmails?.map(normalizeEmail),
    },
  };
}

export function parseNewClub(body: unknown): Validated<NewClub> {
  const result = parseNew<NewClub>(body, clubChecks, []);
  if (result.status === "error") return result;
  return {
    status: "success",
    data: { ...result.data, email: normalizeEmail(result.data.email) },
  };
}

export function parseLogin(body: unknown): Validated<{ email: string; password: string }> {
  if (!isObject(body) || !isEmail(body.email)) {
    return { status: "error", message: "Please enter a valid email address." };
  }
  if (typeof body.password !== "string" || body.password === "") {
    return { status: "error", message: "Please enter your password." };
  }
  // The password is not trimmed, because spaces can be part of it
  return {
    status: "success",
    data: { email: normalizeEmail(body.email), password: body.password },
  };
}

export function parsePasswordChange(
  body: unknown,
): Validated<{ currentPassword: string; newPassword: string }> {
  if (!isObject(body) || typeof body.currentPassword !== "string" || body.currentPassword === "") {
    return { status: "error", message: "Please enter your current password." };
  }
  if (typeof body.newPassword !== "string" || body.newPassword.length < MIN_PASSWORD_LENGTH) {
    return {
      status: "error",
      message: `The new password must have at least ${MIN_PASSWORD_LENGTH} characters.`,
    };
  }
  return {
    status: "success",
    data: { currentPassword: body.currentPassword, newPassword: body.newPassword },
  };
}

type SignUp = { name: string; email: string; password: string };
type CodeEntry = { requestId: string; code: string };

export function parseSignUp(body: unknown): Validated<SignUp> {
  if (!isObject(body) || typeof body.name !== "string" || body.name.trim() === "") {
    return { status: "error", message: "Please enter your name." };
  }
  const name = body.name.trim();
  if (name.length > MAX_NAME_LENGTH) {
    return { status: "error", message: `The name can have at most ${MAX_NAME_LENGTH} characters.` };
  }
  if (!isEmail(body.email) || !normalizeEmail(body.email).endsWith(`@${STUDENT_EMAIL_DOMAIN}`)) {
    return {
      status: "error",
      message: `Please use your IUS student email, which ends with @${STUDENT_EMAIL_DOMAIN}.`,
    };
  }
  if (typeof body.password !== "string" || body.password.length < MIN_PASSWORD_LENGTH) {
    return {
      status: "error",
      message: `The password must have at least ${MIN_PASSWORD_LENGTH} characters.`,
    };
  }
  return {
    status: "success",
    data: { name, email: normalizeEmail(body.email), password: body.password },
  };
}

export function parseCodeEntry(body: unknown): Validated<CodeEntry> {
  if (!isObject(body) || typeof body.requestId !== "string") {
    return { status: "error", message: "Please ask for a new code." };
  }
  if (typeof body.code !== "string" || !CODE_PATTERN.test(body.code)) {
    return { status: "error", message: `Please enter the ${CODE_LENGTH} digits from the email.` };
  }
  return { status: "success", data: { requestId: body.requestId, code: body.code } };
}

export function parseForgotPassword(body: unknown): Validated<{ email: string }> {
  if (!isObject(body) || !isEmail(body.email)) {
    return { status: "error", message: "Please enter a valid email address." };
  }
  return { status: "success", data: { email: normalizeEmail(body.email) } };
}

export function parsePasswordReset(body: unknown): Validated<CodeEntry & { newPassword: string }> {
  const entry = parseCodeEntry(body);
  if (entry.status === "error") return entry;
  const newPassword = isObject(body) ? body.newPassword : undefined;
  if (typeof newPassword !== "string" || newPassword.length < MIN_PASSWORD_LENGTH) {
    return {
      status: "error",
      message: `The new password must have at least ${MIN_PASSWORD_LENGTH} characters.`,
    };
  }
  return { status: "success", data: { ...entry.data, newPassword } };
}

export function parseNote(body: unknown): Validated<{ text: string }> {
  if (!isObject(body) || typeof body.text !== "string" || body.text.trim() === "") {
    return { status: "error", message: "Please enter the text of the note." };
  }
  return { status: "success", data: { text: body.text.trim() } };
}

// --- Query strings ---

type Query = Record<string, unknown>;

// Turns numeric query values into numbers, so they can use the same checks as the body
function toNumber(value: unknown): unknown {
  return typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
}

export function parseAt(query: Query): Validated<Date> {
  if (query.at === undefined) return { status: "success", data: getNow() };
  if (!isIsoDateTime(query.at)) {
    return { status: "error", message: `"at" ${checkIsoDateTime(query.at)}.` };
  }
  return { status: "success", data: new Date(query.at) };
}

export function parseRoomFilters(query: Query): Validated<RoomFilters> {
  return checkFields<Required<RoomFilters>>(
    {
      buildingId: toNumber(query.buildingId),
      floor: toNumber(query.floor),
      type: query.type,
      facilities:
        typeof query.facilities === "string" ? query.facilities.split(",") : query.facilities,
      faculty: query.faculty,
    },
    {
      buildingId: checkPositiveInteger,
      floor: checkPositiveInteger,
      type: checkOneOf(ROOM_TYPES),
      facilities: checkFacilities,
      faculty: checkText,
    },
  );
}

export function parseOnlyAvailable(query: Query): Validated<boolean> {
  if (query.onlyAvailable === undefined) return { status: "success", data: false };
  if (query.onlyAvailable !== "true" && query.onlyAvailable !== "false") {
    return { status: "error", message: '"onlyAvailable" must be true or false.' };
  }
  return { status: "success", data: query.onlyAvailable === "true" };
}

export function parseScheduleFilters(
  query: Query,
): Validated<ScheduleFilters & { dayOfWeek?: number }> {
  return checkFields<Required<ScheduleFilters> & { dayOfWeek: number }>(
    {
      roomId: toNumber(query.roomId),
      period: query.period,
      dayOfWeek: toNumber(query.dayOfWeek),
      kind: query.kind,
    },
    {
      roomId: checkPositiveInteger,
      period: checkOneOf(PERIODS),
      dayOfWeek: checkDayOfWeek,
      kind: checkOneOf(CLASS_KINDS),
    },
  );
}
