import type { Building, Facility, NewRoom, RoomType } from "../types";

// The building's id is only known in the database, so each room names its building by code
export type RoomSeed = Omit<NewRoom, "buildingId"> & { buildingCode: string };

type CampusRoom = Pick<RoomSeed, "code" | "buildingCode" | "floor" | "type" | "description"> & {
  isOutOfService?: boolean;
};

// NOT CONFIRMED: the real name of RC, its number of floors and the floor of each RC room.
// The database needs a floor, so 1 is used until we know the real one.
const UNCONFIRMED_FLOOR = 1;

export const campusBuildings: Omit<Building, "id">[] = [
  { name: "Building A", code: "A", floors: 3 },
  { name: "Building B", code: "B", floors: 2 },
  { name: "RC", code: "RC", floors: UNCONFIRMED_FLOOR },
];

// ESTIMATES, not real seat counts: replace them when the rooms have been counted
const ESTIMATED_CLASSROOM_CAPACITY = 40;
const ESTIMATED_COMPUTER_LAB_CAPACITY = 25;
const ESTIMATED_AMPHITHEATRE_CAPACITY = 100;

const ESTIMATED_CAPACITY: Record<RoomType, number> = {
  "classroom": ESTIMATED_CLASSROOM_CAPACITY,
  "computer-lab": ESTIMATED_COMPUTER_LAB_CAPACITY,
  "amphitheatre": ESTIMATED_AMPHITHEATRE_CAPACITY,
};

// Only what the room type tells us. Projectors, sockets and so on still have to be checked.
const KNOWN_FACILITIES: Record<RoomType, Facility[]> = {
  "classroom": [],
  "computer-lab": ["computers"],
  "amphitheatre": [],
};

const UNCONFIRMED_FACULTY = "Not confirmed";

// Floor 0 is the ground floor and -1 is the basement. The description is the room's special name.
// Rooms without a known type are classrooms for now.
// Science labs are out of service, so nobody can book a room with lab equipment.
const rooms: CampusRoom[] = [
  { code: "A B.1", buildingCode: "A", floor: -1, type: "classroom", description: "VACD Multimedia Studio" },
  { code: "A B.2", buildingCode: "A", floor: -1, type: "classroom", description: "EE Lab", isOutOfService: true },
  { code: "A B.16", buildingCode: "A", floor: -1, type: "classroom", description: "VACD Drawing Studio" },
  { code: "A G.27", buildingCode: "A", floor: 0, type: "classroom", description: "Drawing Studio" },
  { code: "A F1.3", buildingCode: "A", floor: 1, type: "computer-lab", description: "Computer Lab" },
  { code: "A F1.4", buildingCode: "A", floor: 1, type: "classroom", description: "Class/Laboratory" },
  { code: "A F1.10", buildingCode: "A", floor: 1, type: "classroom" },
  { code: "A F1.11", buildingCode: "A", floor: 1, type: "classroom" },
  { code: "A F1.17", buildingCode: "A", floor: 1, type: "classroom" },
  { code: "A F1.18", buildingCode: "A", floor: 1, type: "computer-lab", description: "Computer Lab" },
  { code: "A F1.23", buildingCode: "A", floor: 1, type: "classroom" },
  { code: "A F1.24", buildingCode: "A", floor: 1, type: "amphitheatre", description: "Amphitheater I" },
  { code: "A F1.25", buildingCode: "A", floor: 1, type: "classroom" },
  { code: "A F1.26", buildingCode: "A", floor: 1, type: "classroom" },
  { code: "A F2.3", buildingCode: "A", floor: 2, type: "classroom", description: "Anatomy Lab", isOutOfService: true },
  { code: "A F2.8", buildingCode: "A", floor: 2, type: "classroom", description: "Classroom" },
  { code: "A F2.13", buildingCode: "A", floor: 2, type: "classroom" },
  { code: "A F2.14", buildingCode: "A", floor: 2, type: "amphitheatre", description: "Amphitheater II" },
  { code: "A F2.15", buildingCode: "A", floor: 2, type: "classroom" },
  { code: "A F2.16", buildingCode: "A", floor: 2, type: "classroom", description: "Architecture Studio" },
  { code: "A F3.7", buildingCode: "A", floor: 3, type: "classroom", description: "Small Architecture Studio" },
  { code: "A F3.8", buildingCode: "A", floor: 3, type: "classroom", description: "Big Architecture Studio" },
  { code: "A F3.10", buildingCode: "A", floor: 3, type: "classroom", description: "Architecture Classroom" },
  { code: "B F1.2", buildingCode: "B", floor: 1, type: "classroom", description: "Class/ECON Lab" },
  { code: "B F1.8", buildingCode: "B", floor: 1, type: "classroom" },
  { code: "B F1.9", buildingCode: "B", floor: 1, type: "classroom" },
  { code: "B F1.10", buildingCode: "B", floor: 1, type: "classroom", description: "Class/ART Studio" },
  { code: "B F1.16", buildingCode: "B", floor: 1, type: "classroom" },
  { code: "B F1.17", buildingCode: "B", floor: 1, type: "classroom" },
  { code: "B F1.22", buildingCode: "B", floor: 1, type: "classroom" },
  { code: "B F1.23", buildingCode: "B", floor: 1, type: "amphitheatre", description: "Amphitheater I" },
  { code: "B F1.24", buildingCode: "B", floor: 1, type: "classroom", description: "MAC Studio" },
  { code: "B F1.25", buildingCode: "B", floor: 1, type: "computer-lab", description: "Computer Lab" },
  { code: "B F2.1", buildingCode: "B", floor: 2, type: "classroom" },
  { code: "B F2.2", buildingCode: "B", floor: 2, type: "classroom" },
  { code: "B F2.4", buildingCode: "B", floor: 2, type: "classroom" },
  { code: "B F2.5", buildingCode: "B", floor: 2, type: "classroom" },
  { code: "B F2.6", buildingCode: "B", floor: 2, type: "classroom" },
  { code: "B F2.8", buildingCode: "B", floor: 2, type: "classroom" },
  { code: "B F2.14", buildingCode: "B", floor: 2, type: "classroom" },
  { code: "B F2.15", buildingCode: "B", floor: 2, type: "amphitheatre", description: "Amphitheater II" },
  { code: "B F2.16", buildingCode: "B", floor: 2, type: "classroom" },
  { code: "B F2.17", buildingCode: "B", floor: 2, type: "classroom" },
  { code: "B F2.27", buildingCode: "B", floor: 2, type: "classroom", description: "Creative Writing and Translation Studio" },
  { code: "RC.G1", buildingCode: "RC", floor: UNCONFIRMED_FLOOR, type: "classroom", description: "GBE Laboratory I", isOutOfService: true },
  { code: "RC.G2", buildingCode: "RC", floor: UNCONFIRMED_FLOOR, type: "classroom", description: "GBE II", isOutOfService: true },
  { code: "RC.G3", buildingCode: "RC", floor: UNCONFIRMED_FLOOR, type: "classroom", description: "GBE III", isOutOfService: true },
  { code: "RC1.2", buildingCode: "RC", floor: UNCONFIRMED_FLOOR, type: "classroom", description: "Tutorial Room" },
  { code: "RC1.5", buildingCode: "RC", floor: UNCONFIRMED_FLOOR, type: "classroom", description: "Electronic Laboratory", isOutOfService: true },
];

export const campusRooms: RoomSeed[] = rooms.map((room) => ({
  ...room,
  name: `Room ${room.code}`,
  capacity: ESTIMATED_CAPACITY[room.type],
  facilities: KNOWN_FACILITIES[room.type],
  faculty: UNCONFIRMED_FACULTY,
  isOutOfService: room.isOutOfService ?? false,
}));
