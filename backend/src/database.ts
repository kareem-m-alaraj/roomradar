// The only file that touches the data. Every function is async, so the in-memory arrays
// can be replaced by real database queries without changing the rest of the app.
import { getNow } from "./clock";
import * as mockData from "./data/mockData";
import { getUpToDateStatus } from "./services/bookingRules";
import type { RuleError } from "./services/bookingRules";
import type {
  Account,
  Booking,
  BookingStatus,
  Building,
  ClassKind,
  Club,
  Facility,
  NewBooking,
  NewClub,
  NewReview,
  NewRoom,
  NewScheduleEntry,
  Review,
  Room,
  RoomNote,
  RoomType,
  RoomUpdate,
  ScheduleEntry,
  SchedulePeriod,
  Session,
  Settings,
  UserProfile,
} from "./types";

export type RoomFilters = {
  buildingId?: number;
  floor?: number;
  type?: RoomType;
  facilities?: Facility[];
  faculty?: string;
};

export type ScheduleFilters = {
  roomId?: number;
  period?: SchedulePeriod;
  kind?: ClassKind;
};

export type CreateBookingResult =
  | { status: "success"; booking: Booking }
  | { status: "refused"; error: RuleError };

type StoredReview = Omit<Review, "userName">;

let accounts: Account[] = [...mockData.accounts];
const sessions = new Map<string, Session>(); // the key is the token
let clubs: Club[] = [...mockData.clubs];
const buildings: Building[] = [...mockData.buildings];
let rooms: Room[] = [...mockData.rooms];
let schedule: ScheduleEntry[] = [...mockData.schedule];
let bookings: Booking[] = [...mockData.bookings];
let reviews: StoredReview[] = [...mockData.reviews];
let notes: RoomNote[] = [...mockData.notes];
let settings: Settings = { ...mockData.settings };

// Ids only go up, so a deleted id is never used again (like AUTO_INCREMENT)
const nextIds = {
  account: accounts.length + 1,
  club: clubs.length + 1,
  room: rooms.length + 1,
  schedule: schedule.length + 1,
  booking: bookings.length + 1,
  review: reviews.length + 1,
  note: notes.length + 1,
};

// --- Users ---

// Leaves out the password hash, so it can't end up in a response by accident
export async function getUserById(id: number): Promise<UserProfile | undefined> {
  const account = accounts.find((candidate) => candidate.id === id);
  if (!account) return undefined;
  const { passwordHash: _passwordHash, ...profile } = account;
  return profile;
}

// Includes the password hash: only for checking the password at login
export async function getAccountByEmail(email: string): Promise<Account | undefined> {
  return accounts.find((account) => account.email === email);
}

export async function createAccount(newAccount: Omit<Account, "id">): Promise<Account> {
  const account: Account = { id: nextIds.account++, ...newAccount };
  accounts.push(account);
  return account;
}

export async function updatePasswordHash(userId: number, passwordHash: string): Promise<void> {
  accounts = accounts.map((account) =>
    account.id === userId ? { ...account, passwordHash } : account,
  );
}

// --- Sessions ---

export async function createSession(token: string, session: Session): Promise<void> {
  sessions.set(token, session);
}

export async function getSession(token: string): Promise<Session | undefined> {
  return sessions.get(token);
}

export async function deleteSession(token: string): Promise<void> {
  sessions.delete(token);
}

export async function deleteOtherSessions(userId: number, currentToken: string): Promise<void> {
  for (const [token, session] of sessions) {
    if (session.userId === userId && token !== currentToken) sessions.delete(token);
  }
}

// --- Clubs ---

export async function getClubs(): Promise<Club[]> {
  return clubs;
}

export async function getClubByEmail(email: string): Promise<Club | undefined> {
  return clubs.find((club) => club.email === email);
}

export async function createClub(newClub: NewClub): Promise<Club> {
  const club: Club = { id: nextIds.club++, ...newClub };
  clubs.push(club);
  return club;
}

export async function deleteClub(id: number): Promise<boolean> {
  const countBefore = clubs.length;
  clubs = clubs.filter((club) => club.id !== id);
  return clubs.length < countBefore;
}

// --- Buildings ---

export async function getBuildings(): Promise<Building[]> {
  return buildings;
}

export async function getBuildingById(id: number): Promise<Building | undefined> {
  return buildings.find((building) => building.id === id);
}

// --- Rooms ---

export async function getRooms(filters: RoomFilters = {}): Promise<Room[]> {
  const { buildingId, floor, type, facilities = [], faculty } = filters;
  return rooms.filter(
    (room) =>
      (buildingId === undefined || room.buildingId === buildingId) &&
      (floor === undefined || room.floor === floor) &&
      (type === undefined || room.type === type) &&
      (faculty === undefined || room.faculty.toLowerCase() === faculty.toLowerCase()) &&
      facilities.every((facility) => room.facilities.includes(facility)),
  );
}

export async function getRoomById(id: number): Promise<Room | undefined> {
  return rooms.find((room) => room.id === id);
}

export async function createRoom(newRoom: NewRoom): Promise<Room> {
  const room: Room = { id: nextIds.room++, ...newRoom };
  rooms.push(room);
  return room;
}

export async function updateRoom(id: number, changes: RoomUpdate): Promise<Room | undefined> {
  rooms = rooms.map((room) => (room.id === id ? { ...room, ...changes } : room));
  return getRoomById(id);
}

// Also removes everything that belongs to the room (like ON DELETE CASCADE)
export async function deleteRoom(id: number): Promise<boolean> {
  if (!rooms.some((room) => room.id === id)) return false;
  rooms = rooms.filter((room) => room.id !== id);
  schedule = schedule.filter((entry) => entry.roomId !== id);
  bookings = bookings.filter((booking) => booking.roomId !== id);
  reviews = reviews.filter((review) => review.roomId !== id);
  notes = notes.filter((note) => note.roomId !== id);
  return true;
}

// --- Schedule ---

export async function getSchedule(filters: ScheduleFilters = {}): Promise<ScheduleEntry[]> {
  const { roomId, period, kind } = filters;
  return schedule.filter(
    (entry) =>
      (roomId === undefined || entry.roomId === roomId) &&
      (period === undefined || entry.period === period) &&
      (kind === undefined || entry.kind === kind),
  );
}

export async function getScheduleEntryById(id: number): Promise<ScheduleEntry | undefined> {
  return schedule.find((entry) => entry.id === id);
}

export async function createScheduleEntry(newEntry: NewScheduleEntry): Promise<ScheduleEntry> {
  const entry: ScheduleEntry = { id: nextIds.schedule++, ...newEntry };
  schedule.push(entry);
  return entry;
}

export async function updateScheduleEntry(
  id: number,
  changes: Partial<NewScheduleEntry>,
): Promise<ScheduleEntry | undefined> {
  schedule = schedule.map((entry) => (entry.id === id ? { ...entry, ...changes } : entry));
  return getScheduleEntryById(id);
}

export async function deleteScheduleEntry(id: number): Promise<boolean> {
  const countBefore = schedule.length;
  schedule = schedule.filter((entry) => entry.id !== id);
  return schedule.length < countBefore;
}

// --- Bookings ---

// Runs before every read, so missed check-ins are released without a background job
function refreshBookingStatuses(): void {
  const now = getNow();
  bookings = bookings.map((booking) => ({ ...booking, status: getUpToDateStatus(booking, now) }));
}

export async function getBookings(): Promise<Booking[]> {
  refreshBookingStatuses();
  return bookings;
}

export async function getBookingById(id: number): Promise<Booking | undefined> {
  refreshBookingStatuses();
  return bookings.find((booking) => booking.id === id);
}

export async function getBookingsByUser(userId: number): Promise<(Booking & { room: Room })[]> {
  refreshBookingStatuses();
  return bookings
    .filter((booking) => booking.userId === userId)
    .flatMap((booking) => {
      const room = rooms.find((candidate) => candidate.id === booking.roomId);
      return room ? [{ ...booking, room }] : [];
    });
}

// `findConflict` runs on the newest bookings right before saving. There is no `await` between
// the check and the push, so two requests can't both take the last seat.
// With a real database, the check and the insert belong in one transaction.
export async function createBooking(
  userId: number,
  newBooking: NewBooking,
  findConflict: (currentBookings: Booking[]) => RuleError | null,
): Promise<CreateBookingResult> {
  refreshBookingStatuses();
  const error = findConflict(bookings);
  if (error) return { status: "refused", error };

  const booking: Booking = {
    id: nextIds.booking++,
    userId,
    ...newBooking,
    status: "active",
    createdAt: getNow().toISOString(),
  };
  bookings.push(booking);
  return { status: "success", booking };
}

export async function cancelBookings(ids: number[]): Promise<void> {
  bookings = bookings.map((booking) =>
    ids.includes(booking.id) ? { ...booking, status: "cancelled" } : booking,
  );
}

export async function updateBookingStatus(
  id: number,
  status: BookingStatus,
): Promise<Booking | undefined> {
  bookings = bookings.map((booking) => (booking.id === id ? { ...booking, status } : booking));
  return bookings.find((booking) => booking.id === id);
}

// --- Reviews ---

function addUserName(review: StoredReview): Review {
  const author = accounts.find((account) => account.id === review.userId);
  return { ...review, userName: author?.name ?? "Unknown user" };
}

export async function getReviewsByRoom(roomId: number): Promise<Review[]> {
  return reviews
    .filter((review) => review.roomId === roomId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(addUserName);
}

export async function getReviewById(id: number): Promise<Review | undefined> {
  const review = reviews.find((candidate) => candidate.id === id);
  return review && addUserName(review);
}

export async function createReview(
  roomId: number,
  userId: number,
  newReview: NewReview,
): Promise<Review> {
  const review: StoredReview = {
    id: nextIds.review++,
    roomId,
    userId,
    ...newReview,
    createdAt: getNow().toISOString(),
  };
  reviews.push(review);
  return addUserName(review);
}

export async function updateReview(
  id: number,
  changes: Partial<NewReview>,
): Promise<Review | undefined> {
  reviews = reviews.map((review) => (review.id === id ? { ...review, ...changes } : review));
  return getReviewById(id);
}

export async function deleteReview(id: number): Promise<boolean> {
  const countBefore = reviews.length;
  reviews = reviews.filter((review) => review.id !== id);
  return reviews.length < countBefore;
}

// --- Room notes ---

export async function getNotesByRoom(roomId: number): Promise<RoomNote[]> {
  return notes
    .filter((note) => note.roomId === roomId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createNote(
  roomId: number,
  authorId: number,
  text: string,
): Promise<RoomNote> {
  const note: RoomNote = {
    id: nextIds.note++,
    roomId,
    authorId,
    text,
    createdAt: getNow().toISOString(),
  };
  notes.push(note);
  return note;
}

export async function deleteNote(id: number): Promise<boolean> {
  const countBefore = notes.length;
  notes = notes.filter((note) => note.id !== id);
  return notes.length < countBefore;
}

// --- Settings ---

export async function getSettings(): Promise<Settings> {
  return settings;
}

export async function updateSettings(changes: Partial<Settings>): Promise<Settings> {
  settings = { ...settings, ...changes };
  return settings;
}
