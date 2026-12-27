// The furniture of a room. Each kind of room has one function, and every piece is a few boxes.
import type { Furniture } from "./campusData";
import type { RoomPlan } from "./floorPlan";
import { matte, PAINT } from "./materials";
import type { Paint } from "./materials";
import { scatter } from "./shapes";
import type { BoxList } from "./shapes";

const DESK = matte(0xe6c896);
const TABLE = matte(0xf7f7f4);
const CHAIR = matte(0x3f5a78);
const BLUE_CHAIR = matte(0x2a62ae);
const BLACK = matte(0x272b30);
const RED = matte(0xa81f2d);
const SCREEN = matte(0x7db4e6);
const SHELF = matte(0xf3f0e8);
const COURT_WOOD = matte(0xd9a466);
const BOOKS = [0xb5383a, 0x2f6fb0, 0xe0a63a, 0x3d8a5a, 0x7a4b9c, 0xd9d3c4, 0x34495e].map(matte);
const POSTERS = [0xe9c46a, 0x2a9d8f, 0xe76f51, 0x457b9d].map(matte);

const NARROW_ROOM_DEPTH = 5;
const OFFICE_WIDTH = 3.4;
const CORRIDOR_WIDTH = 1.6;
const ROW_CORRIDOR_WIDTH = 2.4;

// `facing` 1 looks towards the back wall, where the board is; -1 looks the other way
type Facing = 1 | -1;

class Furnisher {
  readonly plan: RoomPlan;
  readonly centerX: number;
  readonly centerZ: number;
  readonly width: number;
  readonly depth: number;
  private readonly boxes: BoxList;
  private readonly floorTop: number;

  constructor(boxes: BoxList, plan: RoomPlan, floorTop: number) {
    this.boxes = boxes;
    this.plan = plan;
    this.floorTop = floorTop;
    this.centerX = (plan.x0 + plan.x1) / 2;
    this.centerZ = (plan.z0 + plan.z1) / 2;
    this.width = plan.x1 - plan.x0;
    this.depth = plan.z1 - plan.z0;
  }

  // `lift` is the height of the bottom of the box above the floor
  put(width: number, height: number, depth: number, x: number, z: number, paint: Paint, lift = 0) {
    this.boxes.add(width, height, depth, x, this.floorTop + lift + height / 2, z, paint);
  }

  chair(x: number, z: number, paint: Paint, facing: Facing = 1) {
    this.put(0.42, 0.07, 0.42, x, z, paint, 0.42);
    this.put(0.42, 0.45, 0.06, x, z + facing * 0.2, paint, 0.5);
    this.put(0.07, 0.42, 0.07, x, z, PAINT.steel);
  }

  table(width: number, depth: number, x: number, z: number, paint: Paint) {
    this.put(width, 0.05, depth, x, z, paint, 0.7);
    for (const side of [-1, 1]) {
      this.put(0.06, 0.7, depth * 0.85, x + side * (width / 2 - 0.08), z, PAINT.steel);
    }
  }

  computer(x: number, z: number, facing: Facing = 1) {
    this.put(0.56, 0.36, 0.05, x, z, BLACK, 0.88);
    this.put(0.5, 0.3, 0.02, x, z + facing * 0.035, SCREEN, 0.91);
    this.put(0.08, 0.14, 0.08, x, z, BLACK, 0.75);
  }

  board() {
    this.put(3, 1, 0.08, this.centerX + 0.6, this.plan.z0 + 0.2, PAINT.white, 0.55);
    this.put(3.1, 0.06, 0.12, this.centerX + 0.6, this.plan.z0 + 0.22, PAINT.steel, 0.5);
  }

  bookshelf(x: number, z: number, width: number, depth: number) {
    this.put(width, 1.45, depth, x, z, SHELF);
    const isWide = width > depth;
    const length = isWide ? width : depth;
    const booksPerRow = Math.floor(length / 0.42) - 1;
    for (let row = 0; row < 3; row++) {
      const lift = 0.12 + row * 0.45;
      for (let index = 0; index < booksPerRow; index++) {
        const offset = -length / 2 + 0.4 + index * 0.42;
        const seed = row * 31 + index + x * 3 + z;
        const book = BOOKS[Math.floor(scatter(seed) * BOOKS.length)];
        if (isWide) this.put(0.36, 0.3, depth + 0.06, x + offset, z, book, lift);
        else this.put(width + 0.06, 0.3, 0.36, x, z + offset, book, lift);
      }
    }
  }
}

// The numbers from `start` up to `end`, one `step` apart
function range(start: number, end: number, step: number): number[] {
  const count = Math.max(0, Math.ceil((end - start) / step));
  return Array.from({ length: count }, (_, index) => start + index * step);
}

function furnishClassroom(room: Furnisher) {
  const { plan, centerX } = room;
  room.board();
  const teacherX = Math.max(plan.x0 + 1.2, centerX - 2.6);
  room.table(1.6, 0.7, teacherX, plan.z0 + 1.5, PAINT.timber);
  room.chair(teacherX, plan.z0 + 0.9, BLACK, -1);
  for (const z of range(plan.z0 + 3.2, plan.z1 - 1, 1.75)) {
    for (const x of range(plan.x0 + 1.7, plan.x1 - 1, 2.35)) {
      room.table(1.5, 0.55, x, z, DESK);
      for (const side of [-1, 1]) room.chair(x + side * 0.38, z + 0.55, CHAIR);
    }
  }
}

function furnishComputerLab(room: Furnisher) {
  const { plan, centerX, width } = room;
  room.board();
  const teacherX = Math.max(plan.x0 + 1.2, centerX - 2.8);
  room.table(1.8, 0.7, teacherX, plan.z0 + 1.5, PAINT.timber);
  room.computer(teacherX, plan.z0 + 1.5, -1);
  const rowLength = width - 2.6;
  for (const z of range(plan.z0 + 3.2, plan.z1 - 1, 1.9)) {
    room.table(rowLength, 0.75, centerX, z, DESK);
    for (const x of range(centerX - rowLength / 2 + 0.55, centerX + rowLength / 2 - 0.3, 1.05)) {
      room.computer(x, z - 0.12);
      room.chair(x, z + 0.62, BLACK);
    }
  }
}

function furnishStudio(room: Furnisher) {
  const { plan } = room;
  for (const z of range(plan.z0 + 2.4, plan.z1 - 1.4, 3.1)) {
    for (const x of range(plan.x0 + 2.4, plan.x1 - 1.4, 3.6)) {
      room.table(2.4, 1.2, x, z, TABLE);
      for (const side of [-1, 1]) {
        room.chair(x + side * 0.6, z + 0.95, CHAIR);
        room.chair(x + side * 0.6, z - 0.95, CHAIR, -1);
      }
      for (let model = 0; model < 4; model++) { // small models made by students
        const height = 0.15 + scatter(x + model) * 0.5;
        const offset = scatter(z + model) * 0.5 - 0.25;
        room.put(0.22, height, 0.22, x - 0.7 + model * 0.35, z + offset, model % 2 ? SHELF : PAINT.timber, 0.75);
      }
    }
  }
  for (const x of range(plan.x0 + 2, plan.x1 - 1, 2)) {
    room.put(1.2, 0.8, 0.05, x, plan.z0 + 0.2, POSTERS[Math.floor(scatter(x) * POSTERS.length)], 0.6);
  }
}

function furnishMeetingRoom(room: Furnisher) {
  const { centerX, centerZ, width } = room;
  const length = Math.min(width - 3, 7);
  room.board();
  room.table(length, 1.6, centerX, centerZ, PAINT.timber);
  for (const x of range(centerX - length / 2 + 0.5, centerX + length / 2, 0.95)) {
    room.chair(x, centerZ + 1.2, BLACK);
    room.chair(x, centerZ - 1.2, BLACK, -1);
  }
}

function furnishLibrary(room: Furnisher) {
  const { plan, centerX, centerZ, width, depth } = room;
  room.bookshelf(centerX + 0.9, plan.z1 - 0.4, width - 3, 0.45);
  if (depth < NARROW_ROOM_DEPTH) {
    for (const x of range(plan.x0 + 2, plan.x1 - 2.4, 2.6)) {
      room.table(1.6, 0.8, x, centerZ - 0.1, TABLE);
      for (const side of [-1, 1]) room.chair(x + side * 0.4, centerZ - 0.8, BLUE_CHAIR, -1);
    }
    return;
  }
  room.bookshelf(plan.x1 - 0.4, centerZ, 0.45, depth - 2.4);
  for (const z of range(plan.z0 + 1.8, plan.z1 - 1.8, 2.7)) {
    for (const x of range(plan.x0 + 2.2, plan.x1 - 1.8, 3)) {
      room.table(1.8, 0.95, x, z, TABLE);
      for (const side of [-1, 1]) {
        room.chair(x + side * 0.45, z + 0.8, BLUE_CHAIR);
        room.chair(x + side * 0.45, z - 0.8, BLUE_CHAIR, -1);
      }
    }
  }
}

// Red seats on steps that rise towards the back of the hall
function furnishAmphitheatre(room: Furnisher) {
  const { plan, centerX, width } = room;
  room.put(width - 1.6, 0.18, 2, centerX, plan.z0 + 1.4, PAINT.timber);
  room.put(2.4, 0.75, 0.6, centerX, plan.z0 + 1.6, PAINT.door, 0.18);
  room.put(4, 1.1, 0.06, centerX, plan.z0 + 0.2, PAINT.white, 0.55);
  range(plan.z0 + 3.4, plan.z1 - 1.7, 0.95).forEach((z, row) => {
    const step = row * 0.1;
    if (row > 0) room.put(width - 1.2, step, 0.95, centerX, z, matte(0x6d1a22));
    for (const x of range(plan.x0 + 1.1, plan.x1 - 0.8, 0.62)) {
      const isAisle = Math.abs(x - centerX) <= 0.55;
      if (isAisle) continue;
      room.put(0.5, 0.4, 0.45, x, z - 0.1, RED, step);
      room.put(0.5, 0.42, 0.1, x, z + 0.18, matte(0x8c1a26), step + 0.4);
    }
  });
}

function furnishCourt(room: Furnisher) {
  const { centerX, centerZ } = room;
  const width = room.width - 2.4;
  const depth = room.depth - 2;
  room.put(room.width - 1, 0.015, room.depth - 0.8, centerX, centerZ, COURT_WOOD);
  const line = (lineWidth: number, lineDepth: number, x: number, z: number) =>
    room.put(lineWidth, 0.02, lineDepth, x, z, PAINT.white);
  line(0.1, depth, centerX, centerZ);
  for (const side of [-1, 1]) {
    line(width, 0.1, centerX, centerZ + (side * depth) / 2);
    line(0.1, depth, centerX + (side * width) / 2, centerZ);
    line(0.1, depth, centerX + (side * width) / 4, centerZ);
    room.put(0.12, 1.5, 0.12, centerX + side * (width / 2 + 0.4), centerZ, PAINT.steel);
    room.put(0.08, 0.6, 1.2, centerX + side * (width / 2 + 0.3), centerZ, PAINT.white, 1.2);
  }
}

function furnishFitnessRoom(room: Furnisher) {
  const { plan } = room;
  for (const x of range(plan.x0 + 1.6, plan.x1 - 1, 1.8)) {
    room.put(0.8, 0.2, 1.8, x, plan.z0 + 2, BLACK); // running machine
    room.put(0.8, 0.08, 0.1, x, plan.z0 + 1.2, SCREEN, 1.1);
    room.put(0.06, 1.1, 0.06, x, plan.z0 + 1.2, PAINT.steel);
    room.put(0.4, 0.45, 1.3, x, plan.z1 - 3, RED); // weight bench
    room.put(1.5, 0.08, 0.08, x, plan.z1 - 3.5, PAINT.steel, 0.95);
    for (const side of [-1, 1]) room.put(0.1, 0.4, 0.4, x + side * 0.65, plan.z1 - 3.5, BLACK, 0.79);
  }
}

function furnishOffice(room: Furnisher) {
  const { plan, centerX, centerZ, width } = room;
  const deskOffsets = width > 7 ? [-2.4, 2.2] : [0.4];
  for (const offset of deskOffsets) {
    room.table(1.7, 0.8, centerX + offset, centerZ, DESK);
    room.computer(centerX + offset, centerZ + 0.1, -1);
    room.chair(centerX + offset, centerZ - 0.8, BLACK, -1);
    room.chair(centerX + offset, centerZ + 1.1, CHAIR);
  }
  room.put(Math.min(3, width - 2), 1.3, 0.45, centerX + 0.8, plan.z1 - 0.45, PAINT.timber);
  room.put(0.5, 0.5, 0.5, plan.x1 - 0.7, plan.z1 - 0.7, PAINT.pot);
  room.put(0.7, 0.7, 0.7, plan.x1 - 0.7, plan.z1 - 0.7, PAINT.leaf, 0.5);
}

// One row of small offices along the front windows, with a corridor behind them
function furnishOfficeRow(room: Furnisher) {
  const { plan, width } = room;
  const count = Math.round(width / OFFICE_WIDTH);
  const officeWidth = width / count;
  const wallZ = plan.z0 + ROW_CORRIDOR_WIDTH;
  const officeDepth = plan.z1 - wallZ;
  const z = wallZ + officeDepth / 2;
  for (let index = 0; index < count; index++) {
    const x = plan.x0 + officeWidth * (index + 0.5);
    if (index > 0) room.put(0.1, 1.5, officeDepth, x - officeWidth / 2, z, PAINT.white);
    room.put(officeWidth - 1, 1.5, 0.1, x + 0.5, wallZ, PAINT.white);
    room.table(1.5, 0.7, x, z, DESK);
    room.computer(x, z);
    room.chair(x, z + 0.75, BLACK);
  }
}

// Small offices on both sides of a corridor. The one behind the entrance stays empty.
function furnishOfficeWing(room: Furnisher) {
  const { plan, centerZ, width, depth } = room;
  if (plan.doorSide === "left" || plan.doorSide === "right") {
    furnishOfficeRow(room);
    return;
  }
  const count = Math.round(width / OFFICE_WIDTH);
  const officeWidth = width / count;
  const officeDepth = (depth - CORRIDOR_WIDTH) / 2;
  const entranceSide = plan.doorSide === "back" ? -1 : 1;
  const entranceIndex = plan.isDoorAtEnd ? count - 1 : 0;
  for (const side of [-1, 1]) {
    const z = centerZ + side * (CORRIDOR_WIDTH / 2 + officeDepth / 2);
    const corridorWallZ = centerZ + side * (CORRIDOR_WIDTH / 2);
    for (let index = 0; index < count; index++) {
      const x = plan.x0 + officeWidth * (index + 0.5);
      if (index > 0) room.put(0.1, 1.5, officeDepth, x - officeWidth / 2, z, PAINT.white);
      if (side === entranceSide && index === entranceIndex) continue;
      room.put(officeWidth - 1, 1.5, 0.1, x + 0.5, corridorWallZ, PAINT.white);
      room.table(1.5, 0.7, x, z, DESK);
      room.computer(x, z);
      room.chair(x, z + side * 0.75, BLACK, side === 1 ? 1 : -1);
    }
  }
}

const FURNISH: Record<Furniture, (room: Furnisher) => void> = {
  classroom: furnishClassroom,
  computers: furnishComputerLab,
  studio: furnishStudio,
  library: furnishLibrary,
  meeting: furnishMeetingRoom,
  amphitheatre: furnishAmphitheatre,
  court: furnishCourt,
  fitness: furnishFitnessRoom,
  office: furnishOffice,
  "office-wing": furnishOfficeWing,
};

export function furnishRoom(boxes: BoxList, furniture: Furniture, plan: RoomPlan, floorTop: number) {
  FURNISH[furniture](new Furnisher(boxes, plan, floorTop));
}
