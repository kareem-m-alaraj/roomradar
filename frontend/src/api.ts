import type {
  Booking,
  Building,
  ClassKind,
  Club,
  Facility,
  FetchResult,
  NewBooking,
  NewReview,
  NewRoom,
  NewScheduleEntry,
  Review,
  Room,
  RoomNote,
  RoomStatus,
  RoomType,
  RoomUpdate,
  RoomWithStatus,
  ScheduleEntry,
  SchedulePeriod,
  Settings,
  User,
} from "./types";

const API_URL = "/api";
const TOKEN_KEY = "campus-space-token";
const HTTP_UNAUTHORIZED = 401;
const HTTP_NO_CONTENT = 204;
const UNKNOWN_ERROR = "Something went wrong. Please try again.";
const NETWORK_ERROR = "We can't reach the server. Check your connection and try again.";

// --- Token ---

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

// AuthContext sets this, so that any request can report that the session has ended
let handleSessionEnd: () => void = () => {};

export function setSessionEndHandler(handler: () => void): void {
  handleSessionEnd = handler;
}

// --- Fetching ---

type ApiOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
};

function getErrorMessage(body: unknown): string {
  if (typeof body === "object" && body !== null && "error" in body) {
    if (typeof body.error === "string") return body.error;
  }
  return UNKNOWN_ERROR;
}

// Never throws: the caller always gets a FetchResult and has to check its status
export async function apiFetch<T>(
  path: string,
  { method = "GET", body }: ApiOptions = {},
): Promise<FetchResult<T>> {
  const token = getToken();
  const headers = new Headers();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (body !== undefined) headers.set("Content-Type", "application/json");

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return { status: "error", message: NETWORK_ERROR };
  }

  // Without a token, 401 is only a failed login. If the token has changed since the request
  // was sent, the answer is about an old session and the new one must stay.
  if (res.status === HTTP_UNAUTHORIZED && token && token === getToken()) handleSessionEnd();

  try {
    const responseBody: unknown = res.status === HTTP_NO_CONTENT ? undefined : await res.json();
    if (!res.ok) {
      return { status: "error", message: getErrorMessage(responseBody), httpStatus: res.status };
    }
    return { status: "success", data: responseBody as T };
  } catch {
    // The answer wasn't JSON, for example when the proxy can't reach the backend
    return { status: "error", message: UNKNOWN_ERROR, httpStatus: res.status };
  }
}

type QueryValue = string | number | boolean | string[] | undefined;

// Leaves out empty filters: { type: "classroom", floor: undefined } becomes "?type=classroom"
function toQuery(params: Record<string, QueryValue>): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && String(value) !== "") query.set(name, String(value));
  }
  return query.size > 0 ? `?${query}` : "";
}

// --- Auth ---

export function login(email: string, password: string) {
  return apiFetch<{ user: User; token: string }>("/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

// Sends a code to the email. The account is created when the code comes back with verifySignUp.
export function signUp(name: string, email: string, password: string) {
  return apiFetch<{ requestId: string }>("/auth/signup", {
    method: "POST",
    body: { name, email, password },
  });
}

export function verifySignUp(requestId: string, code: string) {
  return apiFetch<{ user: User; token: string }>("/auth/signup/verify", {
    method: "POST",
    body: { requestId, code },
  });
}

export function requestPasswordReset(email: string) {
  return apiFetch<{ requestId: string }>("/auth/forgot-password", {
    method: "POST",
    body: { email },
  });
}

export function resetPassword(requestId: string, code: string, newPassword: string) {
  return apiFetch<void>("/auth/reset-password", {
    method: "POST",
    body: { requestId, code, newPassword },
  });
}

export function logout() {
  return apiFetch<void>("/auth/logout", { method: "POST" });
}

export function getMe() {
  return apiFetch<User>("/auth/me");
}

export function changePassword(currentPassword: string, newPassword: string) {
  return apiFetch<void>("/auth/password", {
    method: "PATCH",
    body: { currentPassword, newPassword },
  });
}

// --- Buildings ---

export function getBuildings() {
  return apiFetch<Building[]>("/buildings");
}

export function getBuilding(id: number) {
  return apiFetch<Building & { rooms: RoomWithStatus[] }>(`/buildings/${id}`);
}

// --- Rooms ---

export type RoomFilters = {
  buildingId?: number;
  floor?: number;
  type?: RoomType;
  facilities?: Facility[];
  faculty?: string;
  at?: string; // ISO
  onlyAvailable?: boolean;
};

export type RoomStatusUpdate = { roomId: number; occupancy: number; status: RoomStatus };

export type RoomDetails = RoomWithStatus & { todaySchedule: ScheduleEntry[] };

export function getRooms(filters: RoomFilters = {}) {
  return apiFetch<RoomWithStatus[]>(`/rooms${toQuery(filters)}`);
}

export function getRoomStatuses(at?: string) {
  return apiFetch<RoomStatusUpdate[]>(`/rooms/status${toQuery({ at })}`);
}

export function getRoom(id: number, at?: string) {
  return apiFetch<RoomDetails>(`/rooms/${id}${toQuery({ at })}`);
}

export function createRoom(room: NewRoom) {
  return apiFetch<Room>("/rooms", { method: "POST", body: room });
}

export function updateRoom(id: number, changes: RoomUpdate) {
  return apiFetch<Room>(`/rooms/${id}`, { method: "PUT", body: changes });
}

export function deleteRoom(id: number) {
  return apiFetch<void>(`/rooms/${id}`, { method: "DELETE" });
}

// --- Schedule ---

export type ScheduleFilters = {
  roomId?: number;
  period?: SchedulePeriod;
  dayOfWeek?: number;
  kind?: ClassKind;
};

export type ScheduleChange = { entry: ScheduleEntry; cancelledBookings: number };

export function getSchedule(filters: ScheduleFilters = {}) {
  return apiFetch<ScheduleEntry[]>(`/schedule${toQuery(filters)}`);
}

export function createScheduleEntry(entry: NewScheduleEntry) {
  return apiFetch<ScheduleChange>("/schedule", { method: "POST", body: entry });
}

export function updateScheduleEntry(id: number, changes: Partial<NewScheduleEntry>) {
  return apiFetch<ScheduleChange>(`/schedule/${id}`, { method: "PUT", body: changes });
}

export function deleteScheduleEntry(id: number) {
  return apiFetch<void>(`/schedule/${id}`, { method: "DELETE" });
}

// --- Bookings ---

export type BookingWithRoom = Booking & { room: Room };

export function getMyBookings() {
  return apiFetch<BookingWithRoom[]>("/bookings/me");
}

export function createBooking(booking: NewBooking) {
  return apiFetch<Booking>("/bookings", { method: "POST", body: booking });
}

export function cancelBooking(id: number) {
  return apiFetch<Booking>(`/bookings/${id}/cancel`, { method: "PATCH" });
}

export function checkInBooking(id: number) {
  return apiFetch<Booking>(`/bookings/${id}/check-in`, { method: "PATCH" });
}

// --- Reviews ---

export function getReviews(roomId: number) {
  return apiFetch<Review[]>(`/rooms/${roomId}/reviews`);
}

export function createReview(roomId: number, review: NewReview) {
  return apiFetch<Review>(`/rooms/${roomId}/reviews`, { method: "POST", body: review });
}

export function updateReview(id: number, changes: Partial<NewReview>) {
  return apiFetch<Review>(`/reviews/${id}`, { method: "PUT", body: changes });
}

export function deleteReview(id: number) {
  return apiFetch<void>(`/reviews/${id}`, { method: "DELETE" });
}

// --- Room notes ---

export function getNotes(roomId: number) {
  return apiFetch<RoomNote[]>(`/rooms/${roomId}/notes`);
}

export function createNote(roomId: number, text: string) {
  return apiFetch<RoomNote>(`/rooms/${roomId}/notes`, { method: "POST", body: { text } });
}

export function deleteNote(id: number) {
  return apiFetch<void>(`/notes/${id}`, { method: "DELETE" });
}

// --- Clubs ---

export function getClubs() {
  return apiFetch<Club[]>("/clubs");
}

// temporaryPassword is null when the club already had an account
export function createClub(name: string, email: string) {
  return apiFetch<{ club: Club; temporaryPassword: string | null }>("/clubs", {
    method: "POST",
    body: { name, email },
  });
}

export function deleteClub(id: number) {
  return apiFetch<void>(`/clubs/${id}`, { method: "DELETE" });
}

// --- Settings ---

export function getSettings() {
  return apiFetch<Settings>("/settings");
}

export function updateSettings(changes: Partial<Settings>) {
  return apiFetch<{ settings: Settings; cancelledBookings: number }>("/settings", {
    method: "PATCH",
    body: changes,
  });
}
