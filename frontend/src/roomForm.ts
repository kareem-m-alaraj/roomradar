import type { Building, Facility, NewRoom, Room, RoomType, RoomUpdate } from "./types";

// The backend refuses floors below 1, but the campus has rooms on floors 0 and -1
export const LOWEST_ACCEPTED_FLOOR = 1;

// What the form holds. Number fields and selects give text, which can also be empty.
export type RoomFormValues = {
  name: string;
  code: string;
  buildingId: string;
  floor: string;
  type: RoomType;
  capacity: string;
  facilities: Facility[];
  faculty: string;
  description: string;
  isOutOfService: boolean;
};

export type RoomFormErrors = Partial<Record<keyof RoomFormValues, string>>;

export const EMPTY_ROOM: RoomFormValues = {
  name: "",
  code: "",
  buildingId: "",
  floor: "",
  type: "classroom",
  capacity: "",
  facilities: [],
  faculty: "",
  description: "",
  isOutOfService: false,
};

export function toRoomFormValues(room: Room): RoomFormValues {
  return {
    ...room,
    buildingId: String(room.buildingId),
    floor: String(room.floor),
    capacity: String(room.capacity),
    description: room.description ?? "",
  };
}

export function toNewRoom(values: RoomFormValues): NewRoom {
  return {
    name: values.name.trim(),
    code: values.code.trim(),
    buildingId: Number(values.buildingId),
    floor: Number(values.floor),
    type: values.type,
    capacity: Number(values.capacity),
    facilities: values.facilities,
    faculty: values.faculty.trim(),
    description: values.description.trim(),
    isOutOfService: values.isOutOfService,
  };
}

// The floors that the server accepts in this building. A room that is already on floor 0 or -1
// keeps its own floor as an extra option.
export function getFloorOptions(building: Building | undefined, room: Room | null): number[] {
  if (!building) return [];
  const floors = Array.from({ length: building.floors }, (_, index) => index + LOWEST_ACCEPTED_FLOOR);
  return room && room.floor < LOWEST_ACCEPTED_FLOOR ? [room.floor, ...floors] : floors;
}

// `otherRooms` leaves out the room that is being edited, so it can keep its own code
export function validateRoom(values: RoomFormValues, otherRooms: Room[]): RoomFormErrors {
  const errors: RoomFormErrors = {};
  const code = values.code.trim();
  const capacity = Number(values.capacity);

  if (values.name.trim() === "") errors.name = "Please enter a name.";
  if (code === "") {
    errors.code = "Please enter a code.";
  } else if (otherRooms.some((room) => room.code === code)) {
    // Checked here because the server only answers "Something went wrong" to a code that is taken
    errors.code = "Another room already has this code.";
  }
  if (values.buildingId === "") errors.buildingId = "Please choose a building.";
  if (values.floor === "") errors.floor = "Please choose a floor.";
  if (!Number.isSafeInteger(capacity) || capacity < 1) {
    errors.capacity = "Please enter a whole number above 0.";
  }
  if (values.faculty.trim() === "") errors.faculty = "Please enter a faculty.";
  return errors;
}

// Lists are compared as sorted text, because the order of the facilities means nothing
function toComparableText(value: NewRoom[keyof NewRoom]): string {
  return Array.isArray(value) ? [...value].sort().join() : String(value ?? "");
}

// Only the fields that are different. An untouched floor 0 or -1 is never sent, so the server
// has no reason to refuse the other changes.
export function getRoomChanges(room: Room, edited: NewRoom): RoomUpdate {
  const fields = Object.keys(edited) as (keyof NewRoom)[];
  const changedFields = fields.filter(
    (field) => toComparableText(edited[field]) !== toComparableText(room[field]),
  );
  return Object.fromEntries(changedFields.map((field) => [field, edited[field]])) as RoomUpdate;
}
