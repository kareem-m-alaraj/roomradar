export type Role = "student" | "club" | "admin"; // BR-U01: emails on the club list are clubs

export type RoomType = "classroom" | "computer-lab" | "amphitheatre"; // BR-R03 (no seminar rooms)

export type Facility = "projector" | "whiteboard" | "sockets" | "air-conditioning" | "computers"; // BR-R04 (TBD)

export type RoomStatus = "free" | "filling" | "full" | "reserved" | "in-class" | "closed"; // BR-A04, BR-B14

export type BookingType = "seat" | "room"; // BR-B01

export type GroupPurpose = "group-study" | "club-meeting" | "official"; // BR-B12, BR-B17

export type SchedulePeriod = "normal" | "midterm" | "final"; // BR-A06, BR-S05

export type ClassKind = "lecture" | "tutorial" | "exam";

export type BookingStatus = "active" | "checked-in" | "completed" | "cancelled" | "no-show";

export type User = {
  id: number;
  name: string;
  email: string;
  role: Role;
  faculty?: string; // not set for club accounts
};

export type Building = {
  id: number;
  name: string;   // real names filled in after the map session (BR-R05)
  code: string;
  floors: number;
};

export type Room = {
  id: number;
  name: string;
  code: string;
  buildingId: number;
  floor: number;
  type: RoomType;
  capacity: number;
  facilities: Facility[];
  faculty: string;
  description?: string;
  isOutOfService: boolean; // BR-R06
};

export type RoomWithStatus = Room & {
  occupancy: number;            // BR-A03 live counter
  status: RoomStatus;
  currentClass?: ScheduleEntry; // set when status is "in-class"
  nextClassAt?: string;         // ISO, next class today
};

export type ScheduleEntry = {
  id: number;
  roomId: number;
  courseCode: string;
  title: string;
  kind: ClassKind;
  period: SchedulePeriod;
  dayOfWeek: number | null; // 1 = Monday … 7 = Sunday, for weekly classes (BR-S03)
  date: string | null;      // "YYYY-MM-DD", for one-time entries such as exams
  startTime: string;        // "HH:mm"
  endTime: string;          // "HH:mm"
  lecturer?: string;
};

export type Booking = {
  id: number;
  roomId: number;
  userId: number;
  type: BookingType;
  groupSize?: number;        // room bookings only, <= capacity; >= MIN_GROUP_SIZE for students and clubs
  purpose?: GroupPurpose;    // room bookings only
  memberEmails?: string[];   // room bookings only (BR-B16, proposed)
  start: string; // ISO
  end: string;   // ISO
  status: BookingStatus;
  createdAt: string;
};

export type Review = {
  id: number;
  roomId: number;
  userId: number;
  userName: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment?: string;
  createdAt: string;
};

export type RoomNote = {
  id: number;
  roomId: number;
  authorId: number;
  text: string;      // e.g. "CS412 tutorial moved to A-204 this week" (BR-S04)
  createdAt: string;
};

export type Club = {
  id: number;
  name: string;  // "IUS Engineering Club (IEC)"
  email: string; // "iec@student.ius.edu.ba" (BR-U01: this list decides who is a club)
};

export type Settings = {
  currentPeriod: SchedulePeriod;
};

// Form / request types (utility types from the TS lecture)
export type NewBooking = Pick<Booking, "roomId" | "type" | "start" | "end" | "groupSize" | "purpose" | "memberEmails">;
export type NewReview = Pick<Review, "rating" | "comment">;
export type NewRoom = Omit<Room, "id">;
export type RoomUpdate = Partial<NewRoom>;
export type NewScheduleEntry = Omit<ScheduleEntry, "id">;

// Front-end fetch result (discriminated union)
export type FetchResult<T> =
  | { status: "success"; data: T }
  | { status: "error"; message: string; httpStatus?: number }; // no httpStatus when the server can't be reached
