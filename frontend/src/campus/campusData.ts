// The rooms on the 3D map. A room is linked to the booking system by its code.
//
// Every floor has the same 13 places ("slots") around the atrium:
//
//        b1  b2  b3  b4  b5        back of the building
//        l1                r1
//      (stairs)  atrium  (stairs)
//        l2                r2
//        f1  f2  ENTRANCE  f3  f4  front, facing the plaza

export type BuildingCode = "A" | "B";

export type Slot =
  | "b1" | "b2" | "b3" | "b4" | "b5"
  | "l1" | "l2" | "r1" | "r2"
  | "f1" | "f2" | "f3" | "f4";

export type Furniture =
  | "classroom" | "computers" | "studio" | "library" | "meeting"
  | "amphitheatre" | "court" | "fitness" | "office" | "office-wing";

// Two small rooms can share one slot. A third one needs its own measurements in floorPlan.ts.
type Half = "first" | "second" | "third";

export type PlacedRoom = {
  id: string; // "A-1b2": building, floor and first slot
  building: BuildingCode;
  floor: number;
  slots: Slot[]; // a big room covers several slots
  half?: Half;
  name: string;
  code?: string; // the same code as in the booking system
  furniture: Furniture;
};

export const BUILDING_CODES: BuildingCode[] = ["A", "B"];
export const FLOORS = [3, 2, 1, 0, -1];

export const FLOOR_NAMES: Record<number, string> = {
  3: "Third floor",
  2: "Second floor",
  1: "First floor",
  0: "Ground floor",
  [-1]: "Lower level",
};

const ALL_SLOTS: Slot[] = [
  "b1", "b2", "b3", "b4", "b5", "l1", "l2", "r1", "r2", "f1", "f2", "f3", "f4",
];

// The codes come from the university's timetable and from the door signs in its virtual tour.
// The door numbers go around the atrium: from l2 along the front, then the right side, the back
// and the left side. The first and second floors were checked on campus, with the evacuation plans
// on the walls. Other rooms without a door sign in the tour were placed by their number, so
// their exact place still has to be checked.
const NAMED_ROOMS: Omit<PlacedRoom, "id">[] = [
  { building: "A", floor: -1, slots: ["b2", "b3"], name: "Architecture Fabrication Lab", furniture: "studio" },
  { building: "A", floor: -1, slots: ["b4"], code: "A B.16", name: "VACD Drawing Studio", furniture: "studio" },
  { building: "A", floor: -1, slots: ["b5"], name: "Siemens and Embedded Lab", furniture: "computers" },
  { building: "A", floor: -1, slots: ["r1"], code: "A B.9", name: "Control Lab", furniture: "computers" },
  { building: "A", floor: -1, slots: ["r2"], code: "A B.13", name: "Counseling Centre", furniture: "office" },
  { building: "A", floor: -1, slots: ["f2"], code: "A B.1", name: "VACD Multimedia Studio", furniture: "studio" },
  { building: "A", floor: -1, slots: ["f3"], name: "VACD Computer Lab", furniture: "computers" },
  { building: "A", floor: -1, slots: ["f4"], code: "A B.2", name: "EE Lab", furniture: "computers" },
  { building: "A", floor: 0, slots: ["b2"], name: "IUS Art Gallery", furniture: "studio" },
  { building: "A", floor: 0, slots: ["b3"], code: "A G.15", name: "Conference Room", furniture: "meeting" },
  { building: "A", floor: 0, slots: ["b4", "b5"], code: "A G.14", name: "Red Amphitheatre", furniture: "amphitheatre" },
  { building: "A", floor: 0, slots: ["l1"], code: "A G.24", name: "Student Affairs Office", furniture: "office" },
  { building: "A", floor: 0, slots: ["l2"], code: "A G.27", name: "Drawing Studio", furniture: "studio" },
  { building: "A", floor: 0, slots: ["f2"], code: "A G.30", name: "Senate Room", furniture: "meeting" },
  { building: "A", floor: 0, slots: ["f3"], name: "International Relations Office", furniture: "office" },
  { building: "A", floor: 1, slots: ["l2"], code: "A F1.3", name: "Computer Lab", furniture: "computers" },
  { building: "A", floor: 1, slots: ["f1"], half: "first", code: "A F1.4", name: "Computer Lab", furniture: "computers" },
  { building: "A", floor: 1, slots: ["f1"], half: "second", name: "Offices", furniture: "office-wing" },
  { building: "A", floor: 1, slots: ["f1"], half: "third", name: "Office", furniture: "office" },
  { building: "A", floor: 1, slots: ["f2"], code: "A F1.10", name: "Classroom", furniture: "classroom" },
  { building: "A", floor: 1, slots: ["f3"], code: "A F1.11", name: "Classroom", furniture: "classroom" },
  { building: "A", floor: 1, slots: ["f4"], half: "first", code: "A F1.17", name: "Classroom", furniture: "classroom" },
  { building: "A", floor: 1, slots: ["f4"], half: "second", name: "Offices F1.13 to F1.16", furniture: "office-wing" },
  { building: "A", floor: 1, slots: ["f4"], half: "third", name: "Office", furniture: "office" },
  { building: "A", floor: 1, slots: ["r2"], code: "A F1.18", name: "Cisco Networking Academy", furniture: "computers" },
  { building: "A", floor: 1, slots: ["r1"], code: "A F1.23", name: "Classroom", furniture: "classroom" },
  { building: "A", floor: 1, slots: ["b5"], code: "A F1.24", name: "Amphitheatre I", furniture: "amphitheatre" },
  { building: "A", floor: 1, slots: ["b4"], code: "A F1.25", name: "Classroom", furniture: "classroom" },
  { building: "A", floor: 1, slots: ["b3"], code: "A F1.26", name: "Classroom", furniture: "classroom" },
  { building: "A", floor: 1, slots: ["b1", "b2"], name: "Engineering Faculty Offices", furniture: "office-wing" },
  { building: "A", floor: 1, slots: ["l1"], name: "IT Center", furniture: "office" },
  { building: "A", floor: 2, slots: ["l2"], code: "A F2.3", name: "Anatomy Lab", furniture: "studio" },
  { building: "A", floor: 2, slots: ["f2"], half: "first", code: "A F2.4", name: "Office", furniture: "office" },
  { building: "A", floor: 2, slots: ["f2"], half: "second", code: "A F2.5", name: "Office", furniture: "office" },
  { building: "A", floor: 2, slots: ["f3"], half: "first", code: "A F2.6", name: "Office", furniture: "office" },
  { building: "A", floor: 2, slots: ["f3"], half: "second", code: "A F2.7", name: "Office", furniture: "office" },
  { building: "A", floor: 2, slots: ["r2"], code: "A F2.8", name: "Architecture Studio", furniture: "studio" },
  { building: "A", floor: 2, slots: ["r1"], code: "A F2.13", name: "Classroom", furniture: "classroom" },
  { building: "A", floor: 2, slots: ["b5"], code: "A F2.14", name: "Amphitheatre II", furniture: "amphitheatre" },
  { building: "A", floor: 2, slots: ["b4"], code: "A F2.15", name: "Classroom", furniture: "classroom" },
  { building: "A", floor: 2, slots: ["b3"], code: "A F2.16", name: "Architecture Studio", furniture: "studio" },
  { building: "A", floor: 2, slots: ["b1", "b2"], name: "Law Faculty Offices", furniture: "office-wing" },
  { building: "A", floor: 2, slots: ["l1"], name: "Faculty of Law", furniture: "office" },
  { building: "A", floor: 3, slots: ["r1"], code: "A F3.7", name: "Small Architecture Studio", furniture: "studio" },
  { building: "A", floor: 3, slots: ["b5"], code: "A F3.8", name: "Big Architecture Studio", furniture: "studio" },
  { building: "A", floor: 3, slots: ["b4"], code: "A F3.9", name: "Architecture Assistants", furniture: "office" },
  { building: "A", floor: 3, slots: ["b3"], code: "A F3.10", name: "Architecture Classroom", furniture: "classroom" },
  { building: "A", floor: 3, slots: ["b1", "b2"], name: "Offices", furniture: "office-wing" },
  { building: "A", floor: 3, slots: ["l1"], name: "Offices", furniture: "office" },
  { building: "A", floor: 3, slots: ["l2"], name: "Offices", furniture: "office" },
  { building: "A", floor: 3, slots: ["r2"], name: "Offices", furniture: "office" },
  { building: "B", floor: -1, slots: ["l2"], code: "B B.3", name: "ELS Classroom", furniture: "classroom" },
  { building: "B", floor: -1, slots: ["f2"], code: "B B.6", name: "ELS Classroom", furniture: "classroom" },
  { building: "B", floor: -1, slots: ["b2", "b3"], code: "B B.19", name: "Sports Hall 2", furniture: "court" },
  { building: "B", floor: -1, slots: ["b4"], name: "Fitness Room", furniture: "fitness" },
  { building: "B", floor: 1, slots: ["l2"], code: "B F1.1", name: "Graduate Seminar Room", furniture: "classroom" },
  { building: "B", floor: 1, slots: ["f1"], half: "first", code: "B F1.2", name: "Econ Lab", furniture: "computers" },
  { building: "B", floor: 1, slots: ["f1"], half: "second", name: "Offices", furniture: "office-wing" },
  { building: "B", floor: 1, slots: ["f2"], code: "B F1.8", name: "Classroom", furniture: "classroom" },
  { building: "B", floor: 1, slots: ["f3"], half: "first", code: "B F1.9", name: "Classroom", furniture: "classroom" },
  { building: "B", floor: 1, slots: ["f3"], half: "second", code: "B F1.10", name: "Art Studio", furniture: "studio" },
  { building: "B", floor: 1, slots: ["f4"], half: "first", code: "B F1.16", name: "Classroom", furniture: "classroom" },
  { building: "B", floor: 1, slots: ["f4"], half: "second", name: "Offices", furniture: "office-wing" },
  { building: "B", floor: 1, slots: ["r2"], code: "B F1.17", name: "Classroom", furniture: "classroom" },
  { building: "B", floor: 1, slots: ["r1"], code: "B F1.22", name: "Classroom", furniture: "classroom" },
  { building: "B", floor: 1, slots: ["b5"], code: "B F1.23", name: "Amphitheatre I", furniture: "amphitheatre" },
  { building: "B", floor: 1, slots: ["b4"], code: "B F1.24", name: "MAC Studio", furniture: "computers" },
  { building: "B", floor: 1, slots: ["b3"], code: "B F1.25", name: "Software Lab", furniture: "computers" },
  { building: "B", floor: 1, slots: ["b1", "b2"], name: "Business Faculty Offices", furniture: "office-wing" },
  { building: "B", floor: 1, slots: ["l1"], code: "B F1.35", name: "Conference Room", furniture: "meeting" },
  { building: "B", floor: 2, slots: ["l2"], code: "B F2.1", name: "Classroom", furniture: "classroom" },
  { building: "B", floor: 2, slots: ["f1"], half: "first", code: "B F2.2", name: "Classroom", furniture: "classroom" },
  { building: "B", floor: 2, slots: ["f1"], half: "second", name: "Offices", furniture: "office" },
  { building: "B", floor: 2, slots: ["f2"], code: "B F2.4", name: "Classroom", furniture: "classroom" },
  { building: "B", floor: 2, slots: ["f3"], half: "first", code: "B F2.5", name: "Classroom", furniture: "classroom" },
  { building: "B", floor: 2, slots: ["f3"], half: "second", code: "B F2.6", name: "Classroom", furniture: "classroom" },
  { building: "B", floor: 2, slots: ["f4"], half: "first", code: "B F2.8", name: "Classroom", furniture: "classroom" },
  { building: "B", floor: 2, slots: ["f4"], half: "second", name: "Offices", furniture: "office" },
  { building: "B", floor: 2, slots: ["r2"], name: "Education Faculty Office", furniture: "office" },
  { building: "B", floor: 2, slots: ["r1"], code: "B F2.14", name: "Classroom", furniture: "classroom" },
  { building: "B", floor: 2, slots: ["b5"], code: "B F2.15", name: "Amphitheatre II", furniture: "amphitheatre" },
  { building: "B", floor: 2, slots: ["b4"], code: "B F2.16", name: "Classroom", furniture: "classroom" },
  { building: "B", floor: 2, slots: ["b3"], code: "B F2.17", name: "Film and Media Studio", furniture: "studio" },
  { building: "B", floor: 2, slots: ["b1", "b2"], name: "Arts and Social Sciences Offices", furniture: "office-wing" },
  { building: "B", floor: 2, slots: ["l1"], code: "B F2.27", name: "Creative Writing and Translation Studio", furniture: "studio" },
  { building: "B", floor: 3, slots: ["l2"], half: "first", code: "B F3.30", name: "Library: Thesis Room", furniture: "library" },
  { building: "B", floor: 3, slots: ["l2"], half: "second", code: "B F3.1", name: "Library: ELS Reading Room", furniture: "library" },
  { building: "B", floor: 3, slots: ["f1"], code: "B F3.2", name: "Library: Group Study Room", furniture: "library" },
  { building: "B", floor: 3, slots: ["f2", "f3", "f4"], code: "B F3.3", name: "Library: Main Reading Room", furniture: "library" },
  { building: "B", floor: 3, slots: ["r2"], code: "B F3.6", name: "Library: PhD Study Room", furniture: "library" },
  { building: "B", floor: 3, slots: ["l1"], name: "Finance Office", furniture: "office" },
];

// The front of the two top floors of A is an open roof, so there are no rooms
const ROOF_SLOTS: Slot[] = ["f1", "f2", "f3", "f4"];

export function hasRoofInFront(building: BuildingCode, floor: number): boolean {
  return building === "A" && floor >= 2;
}

export const UNKNOWN_ROOM_NAME = "Unknown room";

function createId(building: BuildingCode, floor: number, slot: Slot, half?: Half) {
  return `${building}${floor}${slot}${half ?? ""}`;
}

// Named rooms first, then a plain room in every slot whose door sign we haven't seen
function createFloorRooms(building: BuildingCode, floor: number): PlacedRoom[] {
  const namedRooms = NAMED_ROOMS.filter(
    (room) => room.building === building && room.floor === floor,
  );
  const usedSlots = namedRooms.flatMap((room) => room.slots);
  if (hasRoofInFront(building, floor)) usedSlots.push(...ROOF_SLOTS);
  const unknownRooms = ALL_SLOTS.filter((slot) => !usedSlots.includes(slot)).map(
    (slot): PlacedRoom => ({
      id: createId(building, floor, slot),
      building,
      floor,
      slots: [slot],
      name: UNKNOWN_ROOM_NAME,
      furniture: "classroom",
    }),
  );
  return [
    ...namedRooms.map((room) => ({
      ...room,
      id: createId(building, floor, room.slots[0], room.half),
    })),
    ...unknownRooms,
  ];
}

export const placedRooms: PlacedRoom[] = BUILDING_CODES.flatMap((building) =>
  FLOORS.flatMap((floor) => createFloorRooms(building, floor)),
);
