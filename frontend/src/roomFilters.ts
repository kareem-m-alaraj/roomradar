import type { Facility, RoomType, RoomWithStatus } from "./types";

export type SortOrder = "code" | "free-seats" | "closest-floor";

export type RoomFilterValues = {
  type: RoomType | null; // null means every type, and the same for building, floor and faculty
  buildingId: number | null;
  floor: number | null;
  faculty: string | null;
  facilities: Facility[]; // a room needs all of them
  onlyAvailable: boolean;
  sortBy: SortOrder;
};

export const NO_FILTERS: RoomFilterValues = {
  type: null,
  buildingId: null,
  floor: null,
  faculty: null,
  facilities: [],
  onlyAvailable: false,
  sortBy: "code",
};

export function isAvailable(room: RoomWithStatus): boolean {
  return room.status === "free" || room.status === "filling";
}

// Nobody can take a seat in a room that is closed, reserved or in class
function countFreeSeats(room: RoomWithStatus): number {
  return isAvailable(room) ? room.capacity - room.occupancy : 0;
}

// BR-F04: a room has to pass every filter that is set
export function filterRooms(rooms: RoomWithStatus[], filters: RoomFilterValues): RoomWithStatus[] {
  const { type, buildingId, floor, faculty, facilities, onlyAvailable } = filters;
  return rooms.filter(
    (room) =>
      (type === null || room.type === type) &&
      (buildingId === null || room.buildingId === buildingId) &&
      (floor === null || room.floor === floor) &&
      (faculty === null || room.faculty === faculty) &&
      facilities.every((facility) => room.facilities.includes(facility)) &&
      (!onlyAvailable || isAvailable(room)),
  );
}

// `numeric` puts "A F1.4" before "A F1.10"
function compareCodes(a: RoomWithStatus, b: RoomWithStatus): number {
  return a.code.localeCompare(b.code, "en", { numeric: true });
}

// BR-F05: rooms with the same value are sorted by code, so the order never jumps around
const COMPARE: Record<SortOrder, (a: RoomWithStatus, b: RoomWithStatus) => number> = {
  "code": compareCodes,
  "free-seats": (a, b) => countFreeSeats(b) - countFreeSeats(a) || compareCodes(a, b),
  "closest-floor": (a, b) => Math.abs(a.floor) - Math.abs(b.floor) || compareCodes(a, b),
};

// sort() changes the array itself, so it gets a copy
export function sortRooms(rooms: RoomWithStatus[], sortBy: SortOrder): RoomWithStatus[] {
  return [...rooms].sort(COMPARE[sortBy]);
}
