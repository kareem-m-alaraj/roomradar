// One building: the floors around the atrium, the rooms inside and the facade around them.
import * as THREE from "three";
import { FLOORS, hasRoofInFront, placedRooms } from "./campusData";
import type { BuildingCode, PlacedRoom } from "./campusData";
import { createFacade } from "./facade";
import {
  ATRIUM,
  BACK,
  FLOOR_HEIGHT,
  getFrontWall,
  getRoomPlan,
  HALF_WIDTH,
  LOWER_FRONT,
  ROOF_BACK,
  UPPER_FRONT,
} from "./floorPlan";
import type { RoomPlan, Side } from "./floorPlan";
import { furnishRoom } from "./furniture";
import { floorMaterials, matte, PAINT } from "./materials";
import { BoxList, scatter } from "./shapes";

const WALL_HEIGHT = 1.7; // inside, walls are cut at this height so that you can look in from above
const WALL_WIDTH = 0.2;
const DOOR_WIDTH = 1.4;
const TILE_HEIGHT = 0.1;
const EDGE = HALF_WIDTH - 0.1; // floors end just inside the facade
const STAIR_STEPS = 11;

const BUILDING_STYLE: Record<BuildingCode, { groundWall: number; banner: number }> = {
  A: { groundWall: 0x7fa9c2, banner: 0x8fc044 },
  B: { groundWall: 0xa9a5b8, banner: 0xd8307c },
};

export type RoomTile = THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;

type Interior = { group: THREE.Group; tiles: Map<string, RoomTile> };

// --- The floor around the atrium ---

function addFloorSlabs(boxes: BoxList, floor: number) {
  const top = floor * FLOOR_HEIGHT - 0.01;
  const back = BACK + 0.1;
  const slab = (x0: number, x1: number, z0: number, z1: number) =>
    boxes.addBetween(x0, x1, top - 0.3, top, z0, z1, PAINT.slab);
  if (floor <= 0) {
    slab(-EDGE, EDGE, back, (floor === 0 ? LOWER_FRONT : 24.5) - 0.1);
    return;
  }
  slab(-EDGE, EDGE, back, ATRIUM.z0);
  slab(-EDGE, EDGE, ATRIUM.z1, (floor === 1 ? LOWER_FRONT : UPPER_FRONT) - 0.1);
  slab(-EDGE, ATRIUM.x0, ATRIUM.z0, ATRIUM.z1);
  slab(ATRIUM.x1, EDGE, ATRIUM.z0, ATRIUM.z1);
  if (floor === 1) {
    slab(-EDGE, -7.9, LOWER_FRONT - 0.1, 25); // the floor of the two wings
    slab(7.9, EDGE, LOWER_FRONT - 0.1, 25);
  }
}

// The floor you see: a flat shape with a hole for the atrium
function createFloorFinish(floor: number): THREE.Mesh {
  const front = (floor >= 2 ? UPPER_FRONT : LOWER_FRONT) - 0.1;
  const outline = new THREE.Shape([
    new THREE.Vector2(-EDGE, -front),
    new THREE.Vector2(EDGE, -front),
    new THREE.Vector2(EDGE, -BACK - 0.1),
    new THREE.Vector2(-EDGE, -BACK - 0.1),
  ]);
  if (floor > 0) {
    outline.holes.push(
      new THREE.Path([
        new THREE.Vector2(ATRIUM.x0, -ATRIUM.z1),
        new THREE.Vector2(ATRIUM.x1, -ATRIUM.z1),
        new THREE.Vector2(ATRIUM.x1, -ATRIUM.z0),
        new THREE.Vector2(ATRIUM.x0, -ATRIUM.z0),
      ]),
    );
  }
  const material = floor < 0 ? floorMaterials.creamTiles : floorMaterials.granite;
  const finish = new THREE.Mesh(new THREE.ShapeGeometry(outline), material);
  finish.rotation.x = -Math.PI / 2;
  finish.position.y = floor * FLOOR_HEIGHT + 0.01;
  finish.receiveShadow = true;
  return finish;
}

// The timber edge with a glass railing, and the coloured banners that hang in the atrium
function addRailing(boxes: BoxList, floorTop: number, building: BuildingCode) {
  const { x0, x1, z0, z1 } = ATRIUM;
  const middleZ = (z0 + z1) / 2;
  const edges = [
    { width: x1 - x0, depth: 0.2, x: 0, z: z0 },
    { width: x1 - x0, depth: 0.2, x: 0, z: z1 },
    { width: 0.2, depth: z1 - z0, x: x0, z: middleZ },
    { width: 0.2, depth: z1 - z0, x: x1, z: middleZ },
  ];
  for (const { width, depth, x, z } of edges) {
    boxes.add(width + 0.15, 0.9, depth + 0.15, x, floorTop - 0.25, z, PAINT.timber);
    boxes.add(width, 0.8, depth, x, floorTop + 0.6, z, PAINT.clear);
    boxes.add(width, 0.06, depth, x, floorTop + 1.03, z, PAINT.steel);
  }
  for (const x of [-7.5, 7.5]) {
    boxes.add(1.1, 3, 0.06, x, floorTop - 1.2, z0 + 0.2, matte(BUILDING_STYLE[building].banner));
  }
}

function addPlant(boxes: BoxList, leaves: BoxList, x: number, z: number, floorTop: number) {
  boxes.add(0.7, 0.6, 0.7, x, floorTop + 0.3, z, PAINT.pot);
  for (let index = 0; index < 4; index++) {
    const shiftX = scatter(x + index) * 0.7 - 0.35;
    const shiftZ = scatter(z + index) * 0.7 - 0.35;
    leaves.add(0.8, 0.9, 0.8, x + shiftX, floorTop + 1 + index * 0.22, z + shiftZ, PAINT.leaf);
  }
}

// Round tables and the red kiosk of the café in the atrium
function addCafe(boxes: BoxList, roundBoxes: BoxList, building: BuildingCode) {
  const tableTop = matte(0xffffff);
  const kioskRed = matte(0xa3262c);
  for (let index = 0; index < 12; index++) {
    const x = -8 + (index % 4) * 4.2 + scatter(index) * 0.8;
    const z = -5 + Math.floor(index / 4) * 3.6 + scatter(index + 20) * 0.6;
    roundBoxes.add(1.1, 0.05, 1.1, x, 0.75, z, tableTop);
    roundBoxes.add(0.1, 0.72, 0.1, x, 0.37, z, matte(0xaab1b7));
    for (let chair = 0; chair < 4; chair++) {
      const angle = (chair * Math.PI) / 2 + scatter(index);
      const chairX = x + Math.cos(angle) * 0.95;
      const chairZ = z + Math.sin(angle) * 0.95;
      boxes.add(0.42, 0.06, 0.42, chairX, 0.46, chairZ, PAINT.steel);
      boxes.add(0.4, 0.4, 0.05, chairX, 0.72, chairZ + 0.2, PAINT.steel);
    }
  }
  const kioskX = building === "A" ? -8.5 : 8.5;
  boxes.add(4.4, 1.1, 2.2, kioskX, 0.55, -9, matte(0xf4ead6));
  boxes.add(4.5, 0.12, 2.3, kioskX, 1.15, -9, kioskRed);
  for (const side of [-1, 1]) boxes.add(0.1, 1.5, 0.1, kioskX + side * 2.1, 1.9, -8, PAINT.steel);
  boxes.add(4.8, 0.35, 2.6, kioskX, 2.75, -9, kioskRed);
}

function createCore(building: BuildingCode, floor: number): THREE.Group {
  const boxes = new BoxList();
  const roundBoxes = new BoxList();
  const leaves = new BoxList();
  const floorTop = floor * FLOOR_HEIGHT;

  addFloorSlabs(boxes, floor);
  for (const x of [-12.8, -4.5, 4.5, 12.8]) {
    for (const z of [ATRIUM.z0 - 0.9, ATRIUM.z1 + 0.9]) {
      roundBoxes.add(0.7, WALL_HEIGHT, 0.7, x, floorTop + WALL_HEIGHT / 2, z, PAINT.white);
      roundBoxes.add(0.72, 0.06, 0.72, x, floorTop + WALL_HEIGHT, z, PAINT.cutWall);
    }
  }
  if (floor > 0) {
    addRailing(boxes, floorTop, building);
    for (const x of [-9, -3, 3, 9]) addPlant(boxes, leaves, x, ATRIUM.z1 + 0.8, floorTop);
  }
  if (floor === 0) addCafe(boxes, roundBoxes, building);

  return new THREE.Group().add(
    createFloorFinish(floor),
    ...boxes.toMeshes(),
    ...roundBoxes.toMeshes(new THREE.CylinderGeometry(0.5, 0.5, 1, 20)),
    ...leaves.toMeshes(new THREE.IcosahedronGeometry(0.5, 1)),
  );
}

// --- The rooms of the floor you look at ---

type WallStyle = { floorTop: number; isOutside: boolean; color: number };

// A light wall with a dark top, like the cut walls on an architect's plan
function addInnerWall(boxes: BoxList, plan: { x0: number; x1: number; z0: number; z1: number }, style: WallStyle) {
  const width = Math.max(plan.x1 - plan.x0, WALL_WIDTH);
  const depth = Math.max(plan.z1 - plan.z0, WALL_WIDTH);
  const x = (plan.x0 + plan.x1) / 2;
  const z = (plan.z0 + plan.z1) / 2;
  const solidHeight = style.isOutside ? 0.8 : WALL_HEIGHT;
  const paint = matte(style.isOutside ? PAINT.cream.color : style.color);
  boxes.add(width, solidHeight, depth, x, style.floorTop + solidHeight / 2, z, paint);
  if (style.isOutside) {
    const glassHeight = WALL_HEIGHT - solidHeight;
    boxes.add(width, glassHeight, depth, x, style.floorTop + solidHeight + glassHeight / 2, z, PAINT.clear);
  }
  boxes.add(width + 0.02, 0.06, depth + 0.02, x, style.floorTop + WALL_HEIGHT, z, PAINT.cutWall);
}

function addRoomWalls(boxes: BoxList, plan: RoomPlan, floor: number, color: number) {
  const floorTop = floor * FLOOR_HEIGHT;
  const positions: Record<Side, number> = { back: plan.z0, front: plan.z1, left: plan.x0, right: plan.x1 };
  for (const side of ["back", "front", "left", "right"] as const) {
    const at = positions[side];
    const isAcross = side === "back" || side === "front";
    const [start, end] = isAcross ? [plan.x0, plan.x1] : [plan.z0, plan.z1];
    const touchesFacade = isAcross ? at === BACK || at >= UPPER_FRONT : Math.abs(at) === HALF_WIDTH;
    const style = { floorTop, color, isOutside: floor >= 0 && touchesFacade };
    const addPiece = (from: number, to: number) =>
      addInnerWall(
        boxes,
        isAcross ? { x0: from, x1: to, z0: at, z1: at } : { x0: at, x1: at, z0: from, z1: to },
        style,
      );
    if (side !== plan.doorSide) {
      addPiece(start, end);
      continue;
    }
    const doorStart = plan.isDoorAtEnd ? end - 0.6 - DOOR_WIDTH : start + 0.6;
    addPiece(start, doorStart);
    addPiece(doorStart + DOOR_WIDTH, end);
    const inwards = side === "front" || side === "right" ? -1 : 1;
    const doorAt = at + inwards * 0.65; // the open door swings into the room
    const y = floorTop + WALL_HEIGHT / 2;
    if (isAcross) boxes.add(0.08, WALL_HEIGHT, 1.1, doorStart, y, doorAt, PAINT.door);
    else boxes.add(1.1, WALL_HEIGHT, 0.08, doorAt, y, doorStart, PAINT.door);
  }
}

// Coloured by room status, and also the part of the room that you can click
function createTile(room: PlacedRoom, plan: RoomPlan): RoomTile {
  const tile = new THREE.Mesh(
    new THREE.BoxGeometry(plan.x1 - plan.x0 - 0.2, TILE_HEIGHT, plan.z1 - plan.z0 - 0.2),
    new THREE.MeshStandardMaterial({ roughness: 0.75 }),
  );
  tile.position.set(
    (plan.x0 + plan.x1) / 2,
    room.floor * FLOOR_HEIGHT + TILE_HEIGHT / 2,
    (plan.z0 + plan.z1) / 2,
  );
  tile.receiveShadow = true;
  tile.name = room.id;
  return tile;
}

function addStairsAndLift(boxes: BoxList, side: 1 | -1, floor: number) {
  const floorTop = floor * FLOOR_HEIGHT;
  const stairPaint = matte(0xc3c5c6);
  addInnerWall(
    boxes,
    { x0: side * HALF_WIDTH, x1: side * HALF_WIDTH, z0: -6, z1: 3 },
    { floorTop, isOutside: floor >= 0, color: PAINT.white.color },
  );
  for (let step = 0; step < STAIR_STEPS; step++) {
    const height = 0.15 * (step + 1);
    boxes.add(0.48, height, 2.6, side * (18.6 + step * 0.5), floorTop + height / 2, -4.3, stairPaint);
  }
  boxes.add(1.6, 0.15, 5.6, side * 24.9, floorTop + 0.15 * STAIR_STEPS, -2.8, stairPaint);
  boxes.add(2.6, WALL_HEIGHT, 2.6, side * 17.6, floorTop + WALL_HEIGHT / 2, 1.4, matte(0xe6e7e6));
  boxes.add(2.64, 0.06, 2.64, side * 17.6, floorTop + WALL_HEIGHT, 1.4, matte(0x8b949c));
  for (const offset of [-0.42, 0.42]) {
    boxes.add(0.08, 1.6, 0.78, side * 16.28, floorTop + 0.8, 1.4 + offset, PAINT.steel);
  }
}

// The open roof in front of the top floors of A, with a glass wall between it and the corridor
function addRoofTerrace(boxes: BoxList, floor: number) {
  const floorTop = floor * FLOOR_HEIGHT;
  boxes.addBetween(-EDGE, EDGE, floorTop + 0.01, floorTop + 0.05, ROOF_BACK, UPPER_FRONT, PAINT.roof);
  for (const side of [-1, 1]) {
    const x = side * (HALF_WIDTH - 0.15);
    boxes.add(0.3, 0.8, UPPER_FRONT - ROOF_BACK, x, floorTop + 0.4, (ROOF_BACK + UPPER_FRONT) / 2, PAINT.cream);
  }
  const corridorEnds = floor === 2 ? [[-16, -8.4], [8.4, 16]] : [[-16, 16]];
  for (const [x0, x1] of corridorEnds) {
    addInnerWall(
      boxes,
      { x0, x1, z0: ROOF_BACK, z1: ROOF_BACK },
      { floorTop, isOutside: true, color: PAINT.cream.color },
    );
  }
}

function createInterior(building: BuildingCode, floor: number): Interior {
  const group = new THREE.Group();
  const boxes = new BoxList();
  const tiles = new Map<string, RoomTile>();
  const wallColor = floor === 0 ? BUILDING_STYLE[building].groundWall : PAINT.white.color;

  for (const room of placedRooms) {
    if (room.building !== building || room.floor !== floor) continue;
    const plan = getRoomPlan(room);
    const tile = createTile(room, plan);
    tiles.set(room.id, tile);
    group.add(tile);
    addRoomWalls(boxes, plan, floor, wallColor);
    furnishRoom(boxes, room.furniture, plan, floor * FLOOR_HEIGHT + TILE_HEIGHT);
  }
  addStairsAndLift(boxes, -1, floor);
  addStairsAndLift(boxes, 1, floor);
  if (hasRoofInFront(building, floor)) addRoofTerrace(boxes, floor);
  if (building === "B" && floor === 1) { // two front rooms reach under the edge of the glass canopy
    for (const [x0, x1] of [[-7.9, -4.5], [4.5, 7.9]]) {
      boxes.addBetween(x0, x1, FLOOR_HEIGHT - 0.3, FLOOR_HEIGHT, LOWER_FRONT - 0.1, getFrontWall(1), PAINT.slab);
    }
  }
  group.add(...boxes.toMeshes());
  return { group, tiles };
}

export type CampusBuilding = {
  root: THREE.Group;
  showWhole: () => void;
  showFloor: (floor: number) => Map<string, RoomTile>;
};

export function createBuilding(code: BuildingCode): CampusBuilding {
  const root = new THREE.Group();
  const facade = createFacade(code);
  const cores = new Map(FLOORS.map((floor) => [floor, createCore(code, floor)]));
  const interiors = new Map<number, Interior>(); // built when a floor is opened for the first time
  root.add(facade.roof, ...facade.floors.values(), ...cores.values());

  function setOpenFloor(openFloor: number | null) {
    facade.roof.visible = openFloor === null;
    for (const floor of FLOORS) {
      const isBelow = openFloor === null || floor < openFloor;
      facade.floors.get(floor)!.visible = isBelow;
      cores.get(floor)!.visible = isBelow || floor === openFloor;
      const interior = interiors.get(floor);
      if (interior) interior.group.visible = floor === openFloor;
    }
  }

  return {
    root,
    showWhole: () => setOpenFloor(null),
    showFloor(floor) {
      const interior = interiors.get(floor) ?? createInterior(code, floor);
      if (!interiors.has(floor)) {
        interiors.set(floor, interior);
        root.add(interior.group);
      }
      setOpenFloor(floor);
      return interior.tiles;
    },
  };
}
