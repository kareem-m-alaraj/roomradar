import type { Building, Facility, NewRoom, Room, RoomType, RoomUpdate } from "../types";
import { db } from "./connection";

export type RoomFilters = {
  buildingId?: number;
  floor?: number;
  type?: RoomType;
  facilities?: Facility[];
  faculty?: string;
};

// SQLite has no lists, booleans or undefined, so these columns look different in the database
type RoomRow = Omit<Room, "facilities" | "description" | "isOutOfService"> & {
  facilities: string; // a JSON list
  description: string | null;
  isOutOfService: number; // 0 or 1
};

const SELECT_ROOMS = `
  SELECT id, name, code, building_id AS buildingId, floor, type, capacity, faculty, description,
         is_out_of_service AS isOutOfService,
         (SELECT json_group_array(facility) FROM room_facilities WHERE room_id = rooms.id) AS facilities
  FROM rooms`;

function toRoom(row: RoomRow): Room {
  return {
    ...row,
    facilities: JSON.parse(row.facilities) as Facility[],
    description: row.description ?? undefined,
    isOutOfService: row.isOutOfService === 1,
  };
}

// --- Buildings ---

export async function getBuildings(): Promise<Building[]> {
  return db.prepare<[], Building>("SELECT id, name, code, floors FROM buildings ORDER BY id").all();
}

export async function getBuildingById(id: number): Promise<Building | undefined> {
  return db
    .prepare<[number], Building>("SELECT id, name, code, floors FROM buildings WHERE id = ?")
    .get(id);
}

// --- Rooms ---

function findRoomById(id: number): Room | undefined {
  const row = db.prepare<[number], RoomRow>(`${SELECT_ROOMS} WHERE id = ?`).get(id);
  return row && toRoom(row);
}

// Every filter that is set adds one condition. The values are never part of the SQL text:
// each one gets a "?", so nobody can change the query from outside (SQL injection).
export async function getRooms(filters: RoomFilters = {}): Promise<Room[]> {
  const { buildingId, floor, type, facilities = [], faculty } = filters;
  const conditions: string[] = [];
  const values: (string | number)[] = [];

  function addCondition(condition: string, value: string | number | undefined): void {
    if (value === undefined) return;
    conditions.push(condition);
    values.push(value);
  }

  addCondition("building_id = ?", buildingId);
  addCondition("floor = ?", floor);
  addCondition("type = ?", type);
  addCondition("faculty = ? COLLATE NOCASE", faculty); // ignores capital letters
  for (const facility of facilities) {
    addCondition("id IN (SELECT room_id FROM room_facilities WHERE facility = ?)", facility);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  return db
    .prepare<(string | number)[], RoomRow>(`${SELECT_ROOMS} ${where} ORDER BY id`)
    .all(...values)
    .map(toRoom);
}

export async function getRoomById(id: number): Promise<Room | undefined> {
  return findRoomById(id);
}

function saveFacilities(roomId: number, facilities: Facility[]): void {
  db.prepare("DELETE FROM room_facilities WHERE room_id = ?").run(roomId);
  const insert = db.prepare("INSERT INTO room_facilities (room_id, facility) VALUES (?, ?)");
  // The Set skips a facility that was sent twice
  for (const facility of new Set(facilities)) insert.run(roomId, facility);
}

// A room and its facilities are in two tables, so they are saved in one transaction
const insertRoom = db.transaction((newRoom: NewRoom): number => {
  const result = db
    .prepare(
      `INSERT INTO rooms (building_id, name, code, floor, type, capacity, faculty, description, is_out_of_service)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      newRoom.buildingId,
      newRoom.name,
      newRoom.code,
      newRoom.floor,
      newRoom.type,
      newRoom.capacity,
      newRoom.faculty,
      newRoom.description ?? null,
      newRoom.isOutOfService ? 1 : 0,
    );
  const roomId = Number(result.lastInsertRowid);
  saveFacilities(roomId, newRoom.facilities);
  return roomId;
});

export async function createRoom(newRoom: NewRoom): Promise<Room> {
  const room = findRoomById(insertRoom.immediate(newRoom));
  if (!room) throw new Error("The new room could not be read back.");
  return room;
}

const saveRoomChanges = db.transaction((id: number, changes: RoomUpdate): void => {
  const currentRoom = findRoomById(id);
  if (!currentRoom) return;
  const room = { ...currentRoom, ...changes };
  db.prepare(
    `UPDATE rooms
     SET building_id = ?, name = ?, code = ?, floor = ?, type = ?, capacity = ?, faculty = ?,
         description = ?, is_out_of_service = ?
     WHERE id = ?`,
  ).run(
    room.buildingId,
    room.name,
    room.code,
    room.floor,
    room.type,
    room.capacity,
    room.faculty,
    room.description ?? null,
    room.isOutOfService ? 1 : 0,
    id,
  );
  saveFacilities(id, room.facilities);
});

export async function updateRoom(id: number, changes: RoomUpdate): Promise<Room | undefined> {
  saveRoomChanges.immediate(id, changes);
  return findRoomById(id);
}

// ON DELETE CASCADE also removes the room's classes, bookings, reviews and notes.
// Returns false when there was no room with this id.
export async function deleteRoom(id: number): Promise<boolean> {
  return db.prepare("DELETE FROM rooms WHERE id = ?").run(id).changes > 0;
}
