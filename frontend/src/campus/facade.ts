// The outside of a building, drawn after the photos of the real one.
// Every floor has its own part, so the map can take off the floors above the one you look at.
import * as THREE from "three";
import { FLOORS } from "./campusData";
import type { BuildingCode } from "./campusData";
import {
  ATRIUM,
  BACK,
  FLOOR_HEIGHT,
  HALF_WIDTH,
  LOWER_FRONT,
  ROOF_HEIGHT,
  UPPER_FRONT,
} from "./floorPlan";
import { PAINT } from "./materials";
import type { Paint } from "./materials";
import { BoxList, createSign, scatter } from "./shapes";

type Range = [number, number];
type WindowHole = { center: number; bottom: number; width: number; height: number };

type Wall = {
  direction: "x" | "z"; // the way the wall looks: "z" is the front or back, "x" is a side
  at: number;
  outwards: 1 | -1;
  along: Range;
  height: Range;
  paint: Paint;
  windows?: WindowHole[];
  hasStripes?: boolean;
};

const SIDES = [-1, 1] as const;
const WALL_THICKNESS = 0.3;
const WING_START = 7.8; // the striped wings begin here, counted from the middle
const WING_WALL = 25.6;
const WING_TOP = 8.7;
const PORTAL_HALF_WIDTH = 3.8;
const PORTAL_TOP = 12.4;
const STRIPE_GAP = 0.58;
const STRIPE_HEIGHT = 0.16;
const ARCH_STEPS = 6;
const SIGN_BLUE = "#1766b0";

// A range on the right side of the building, or the same range mirrored to the left
function mirror(side: 1 | -1, from: number, to: number): Range {
  return side === 1 ? [from, to] : [-to, -from];
}

function createWindowRow(
  [from, to]: Range,
  spacing: number,
  bottom: number,
  width = 1.8,
  height = 1.8,
): WindowHole[] {
  const count = Math.max(1, Math.floor((to - from) / spacing));
  const gap = (to - from) / count;
  return Array.from({ length: count }, (_, index) => ({
    center: from + gap * (index + 0.5),
    bottom,
    width,
    height,
  }));
}

// Builds a wall with real holes, and sets the glass back inside them
function addWall(boxes: BoxList, wall: Wall) {
  const { direction, at, outwards, paint, windows = [], hasStripes = false } = wall;
  const [from, to] = wall.along;
  const [bottom, top] = wall.height;

  // `near` and `far` are distances from the face of the wall, positive is outside
  function put([start, end]: Range, [low, high]: Range, [near, far]: Range, piece: Paint) {
    const first = Math.min(at + outwards * near, at + outwards * far);
    const last = Math.max(at + outwards * near, at + outwards * far);
    if (direction === "z") boxes.addBetween(start, end, low, high, first, last, piece);
    else boxes.addBetween(first, last, low, high, start, end, piece);
  }

  // The parts of the wall between the windows, from left to right
  function getSolidParts(): Range[] {
    const edges = windows.flatMap((hole) => [
      hole.center - hole.width / 2,
      hole.center + hole.width / 2,
    ]);
    const points = [from, ...edges, to];
    return points.flatMap((point, index): Range[] =>
      index % 2 === 0 ? [[point, points[index + 1]]] : [],
    );
  }

  const holeBottom = windows[0]?.bottom ?? top;
  const holeTop = windows[0] ? holeBottom + windows[0].height : top;
  const thickness: Range = [-WALL_THICKNESS, 0];
  put([from, to], [bottom, holeBottom], thickness, paint);
  if (windows.length > 0) {
    put([from, to], [holeTop, top], thickness, paint);
    for (const part of getSolidParts()) put(part, [holeBottom, holeTop], thickness, paint);
  }
  for (const hole of windows) addWindow(hole);
  if (hasStripes) addStripes();

  function addWindow({ center, width }: WindowHole) {
    const left = center - width / 2;
    const right = center + width / 2;
    const bar = 0.09;
    const seed = center * 7 + holeBottom * 13 + at;
    const glass = scatter(seed) > 0.6 ? PAINT.darkGlass : PAINT.glass;
    put([left, right], [holeBottom, holeTop], [-0.26, -0.2], glass);
    put([left, left + bar], [holeBottom, holeTop], [-0.24, -0.1], PAINT.frame);
    put([right - bar, right], [holeBottom, holeTop], [-0.24, -0.1], PAINT.frame);
    put([left, right], [holeBottom, holeBottom + bar], [-0.24, -0.1], PAINT.frame);
    put([left, right], [holeTop - bar, holeTop], [-0.24, -0.1], PAINT.frame);
    if (width > 1.5) {
      const middle = center + width * 0.17;
      put([middle, middle + 0.07], [holeBottom, holeTop], [-0.22, -0.13], PAINT.frame);
    }
    put([left - 0.05, right + 0.05], [holeBottom - 0.05, holeBottom], [-0.1, 0.06], PAINT.steel);

    const isBlindDown = scatter(seed + 77) > 0.62;
    if (isBlindDown) {
      const drop = (holeTop - holeBottom) * (0.25 + scatter(seed + 5) * 0.5);
      put([left + bar, right - bar], [holeTop - drop, holeTop - bar], [-0.199, -0.19], PAINT.blind);
    }
  }

  function addStripes() {
    for (let low = bottom + 0.28; low < top - 0.1; low += STRIPE_GAP) {
      const high = low + STRIPE_HEIGHT;
      const crossesWindows = windows.length > 0 && high > holeBottom && low < holeTop;
      const parts: Range[] = crossesWindows ? getSolidParts() : [[from, to]];
      for (const part of parts) put(part, [low, high], [0, 0.035], PAINT.stripe);
    }
  }
}

// --- The parts of a building ---

// The grey lower level, which you only see from the street
function addBaseLevel(boxes: BoxList) {
  const height: Range = [-FLOOR_HEIGHT, 0];
  addWall(boxes, {
    direction: "z", at: BACK, outwards: -1, along: [-HALF_WIDTH, HALF_WIDTH], height,
    paint: PAINT.base, windows: createWindowRow([-24, 24], 5, -2.2, 1.7, 1.2),
  });
  boxes.addBetween(-HALF_WIDTH, HALF_WIDTH, -FLOOR_HEIGHT, 0, 24.5, 24.8, PAINT.base);
  for (const side of SIDES) {
    addWall(boxes, {
      direction: "x", at: side * HALF_WIDTH, outwards: side, along: [BACK, 25], height,
      paint: PAINT.base, windows: createWindowRow([-23, 23], 5.2, -2.2, 1.7, 1.2),
    });
  }
}

function addBackAndSides(boxes: BoxList, floor: number) {
  const bottom = floor * FLOOR_HEIGHT;
  const height: Range = [bottom, bottom + FLOOR_HEIGHT];
  const sill = bottom + 1;
  const hasStripes = floor > 0;
  const front = floor >= 2 ? UPPER_FRONT : LOWER_FRONT;

  const back = { direction: "z", at: BACK, outwards: -1, height, paint: PAINT.cream } as const;
  addWall(boxes, { ...back, along: [-26, -9], windows: createWindowRow([-25, -10], 3.4, sill), hasStripes });
  addWall(boxes, { ...back, along: [-9, 9], windows: createWindowRow([-8, 8], 3.2, sill) });
  addWall(boxes, { ...back, along: [9, 26], windows: createWindowRow([10, 25], 3.4, sill), hasStripes });

  for (const side of SIDES) {
    const wall = {
      direction: "x", at: side * HALF_WIDTH, outwards: side, height, paint: PAINT.cream,
    } as const;
    addWall(boxes, { ...wall, along: [BACK, -6], windows: createWindowRow([-24, -7], 3.4, sill, 1.2), hasStripes });
    addWall(boxes, { ...wall, along: [-6, 3], windows: floor === 0 ? createWindowRow([-5, 2], 3.5, sill, 1) : [] });
    addWall(boxes, { ...wall, along: [3, front], windows: createWindowRow([4, front - 0.5], 3.4, sill, 1.3) });
  }
}

// A glass box with a metal grid that hangs on the side of the building
function addGlassBay(boxes: BoxList, side: 1 | -1, [z0, z1]: Range, [bottom, top]: Range, depth: number) {
  const [x0, x1] = mirror(side, HALF_WIDTH, HALF_WIDTH + depth);
  boxes.addBetween(x0, x1, bottom, top, z0, z1, PAINT.darkGlass);
  const rows = Math.round((top - bottom) / 1.9);
  for (let row = 0; row <= rows; row++) {
    const y = bottom + ((top - bottom) / rows) * row;
    boxes.addBetween(x0 - 0.04, x1 + 0.04, y - 0.05, y + 0.05, z0 - 0.04, z1 + 0.04, PAINT.frame);
  }
  const columns = Math.round((z1 - z0) / 1.25);
  for (let column = 0; column <= columns; column++) {
    const z = z0 + ((z1 - z0) / columns) * column;
    boxes.addBetween(x0 - 0.045, x1 + 0.045, bottom, top, z - 0.045, z + 0.045, PAINT.frame);
  }
}

// The bays are cut per floor, so they can be taken off together with the floors
function addGlassBays(boxes: BoxList, floor: number) {
  const bottom = floor * FLOOR_HEIGHT;
  const top = bottom + FLOOR_HEIGHT;
  for (const side of SIDES) {
    if (floor >= 1) addGlassBay(boxes, side, [-4.6, 1.6], [bottom + (floor === 1 ? 0.3 : 0), top], 1.5);
    if (floor === 1) addGlassBay(boxes, side, [9.6, 16.4], [bottom + 0.9, top], 1.2);
    if (floor === 2) addGlassBay(boxes, side, [9.6, 16.4], [bottom, top - 0.8], 1.2);
  }
}

function addGroundFront(boxes: BoxList) {
  const wall = {
    direction: "z", at: LOWER_FRONT, outwards: 1, height: [0, FLOOR_HEIGHT] as Range, paint: PAINT.cream,
  } as const;
  for (const side of SIDES) {
    addWall(boxes, {
      ...wall, along: mirror(side, WING_START, HALF_WIDTH),
      windows: createWindowRow(mirror(side, WING_START + 0.5, 25.5), 3.5, 0.9, 1.8, 1.9),
    });
    addWall(boxes, {
      ...wall, along: mirror(side, 3.6, WING_START),
      windows: createWindowRow(mirror(side, 4, WING_START), 3.4, 0.9, 1.8, 1.9),
    });
    for (let index = 0; index < 5; index++) {
      const x = side * (WING_START + 0.6 + index * 4.25);
      boxes.addBetween(x - 0.48, x + 0.48, 0, FLOOR_HEIGHT - 0.1, 24.5, 25.46, PAINT.column);
    }
    boxes.addBetween(side * 5.8 - 0.1, side * 5.8 + 0.1, 3.5, 3.75, LOWER_FRONT, 22.25, PAINT.steel);
  }
}

// The striped wings on the columns, the terrace on top and the glass canopy beside the portal
function addWings(boxes: BoxList) {
  const bottom = FLOOR_HEIGHT - 0.1;
  const height: Range = [bottom, WING_TOP];
  const terrace = 2 * FLOOR_HEIGHT;
  for (const side of SIDES) {
    const [x0, x1] = mirror(side, WING_START, HALF_WIDTH);
    addWall(boxes, {
      direction: "z", at: WING_WALL, outwards: 1, along: [x0, x1], height, paint: PAINT.cream,
      windows: createWindowRow(mirror(side, WING_START + 0.4, 25.6), 3.5, FLOOR_HEIGHT + 1.4, 1.9, 1.9),
      hasStripes: true,
    });
    addWall(boxes, {
      direction: "x", at: side * WING_START, outwards: side === 1 ? -1 : 1, along: [LOWER_FRONT, WING_WALL],
      height, paint: PAINT.cream, hasStripes: true,
    });
    addWall(boxes, {
      direction: "x", at: side * HALF_WIDTH, outwards: side, along: [UPPER_FRONT, WING_WALL],
      height, paint: PAINT.cream, hasStripes: true,
    });
    addWall(boxes, {
      direction: "z", at: LOWER_FRONT, outwards: 1, along: mirror(side, 3.6, WING_START),
      height: [FLOOR_HEIGHT, WING_TOP - 0.4], paint: PAINT.cream,
      windows: createWindowRow(mirror(side, 4, WING_START), 3.4, FLOOR_HEIGHT + 1.4),
    });
    boxes.addBetween(x0, x1, bottom - 0.02, FLOOR_HEIGHT - 0.35, 21.9, WING_WALL - 0.02, PAINT.steel);
    boxes.addBetween(x0 - 0.08, x1 + 0.08, WING_TOP, WING_TOP + 0.09, 25.2, 25.75, PAINT.steel);
    boxes.addBetween(...mirror(side, 25.7, 26.1), WING_TOP, WING_TOP + 0.09, UPPER_FRONT, 25.7, PAINT.steel);
    boxes.addBetween(...mirror(side, WING_START, 25.7), terrace - 0.1, terrace + 0.05, 20.05, 25.3, PAINT.roof);
    boxes.addBetween(...mirror(side, PORTAL_HALF_WIDTH, WING_START), terrace - 0.1, terrace + 0.05, 20.05, 21.95, PAINT.roof);
    addCanopy(boxes, side);
  }
}

function addCanopy(boxes: BoxList, side: 1 | -1) {
  const [x0, x1] = mirror(side, PORTAL_HALF_WIDTH, WING_START);
  boxes.addBetween(x0, x1, WING_TOP - 0.42, WING_TOP - 0.25, 25.9, 26.1, PAINT.frame);
  boxes.addBetween(x0, x1, WING_TOP + 0.1, WING_TOP + 0.25, 21.9, 22.1, PAINT.frame);
  boxes.addBetween(x0, x1, WING_TOP - 0.2, WING_TOP - 0.1, 23.9, 24, PAINT.frame);
  for (let rib = 0; rib <= 3; rib++) {
    const x = side * (3.95 + rib * 1.25);
    boxes.addBetween(x - 0.05, x + 0.05, WING_TOP - 0.25, WING_TOP - 0.05, 22, 26, PAINT.frame);
  }
  boxes.addBetween(x0, x1, WING_TOP - 0.05, WING_TOP, 22, 26, PAINT.clear);
}

function addUpperFront(boxes: BoxList, floor: number) {
  const bottom = floor * FLOOR_HEIGHT;
  addWall(boxes, {
    direction: "z", at: UPPER_FRONT, outwards: 1, along: [-HALF_WIDTH, HALF_WIDTH],
    height: [bottom, bottom + FLOOR_HEIGHT], paint: PAINT.cream,
    windows: createWindowRow([-25, 25], 3.55, bottom + 0.95, 1.8, 1.7),
  });
}

// The grey entrance: two stepped arches, one behind the other, with an orange line around them
function addPortal(boxes: BoxList) {
  for (const side of SIDES) {
    boxes.addBetween(...mirror(side, 2.3, PORTAL_HALF_WIDTH), 0, PORTAL_TOP, 26, 27, PAINT.portal);
    boxes.addBetween(...mirror(side, 1.75, PORTAL_HALF_WIDTH), 0, PORTAL_TOP, 20, 26, PAINT.portal);
    for (let step = 0; step < ARCH_STEPS; step++) {
      const rise = step * 0.55;
      const shift = step * 0.002; // a hair apart, or the overlapping faces would flicker
      boxes.addBetween(...mirror(side, 2.3 - 0.34 * (step + 1), 2.35), 7.9 + rise, PORTAL_TOP, 26 + shift, 26.98 - shift, PAINT.portal);
      boxes.addBetween(...mirror(side, 1.75 - 0.24 * (step + 1), 1.8), 7.1 + rise, PORTAL_TOP, 24.4, 25.98 - shift, PAINT.portal);
    }
    boxes.addBetween(...mirror(side, 2.95, 3.13), 0, 11.6, 27, 27.05, PAINT.orange);
    addWall(boxes, {
      direction: "z", at: 22.6, outwards: 1, along: mirror(side, 0, 1.8), height: [3.3, 11], paint: PAINT.cream,
      windows: [{ center: side * 1.25, bottom: 5.6, width: 0.7, height: 1.7 }],
    });
  }
  boxes.addBetween(-PORTAL_HALF_WIDTH, PORTAL_HALF_WIDTH, 11.2, PORTAL_TOP, 20, 26.99, PAINT.portal);
  boxes.addBetween(-3.13, 3.13, 11.42, 11.6, 27, 27.05, PAINT.orange);
  boxes.addBetween(-3.9, 3.9, PORTAL_TOP, PORTAL_TOP + 0.1, 19.9, 27.1, PAINT.steel);
  addEntranceDoor(boxes);
}

function addEntranceDoor(boxes: BoxList) {
  boxes.addBetween(-1.75, 1.75, 0, 3.3, 22.2, 22.3, PAINT.darkGlass);
  boxes.addBetween(-1.75, 1.75, 3.1, 3.3, 22.2, 22.7, PAINT.frame);
  boxes.addBetween(-1.75, 1.75, 2.35, 2.45, 22.3, 22.4, PAINT.frame);
  for (const x of [-1.7, -1.05, 0, 1.05, 1.7]) {
    boxes.addBetween(x - 0.05, x + 0.05, 0, 3.1, 22.3, 22.42, PAINT.frame);
  }
  boxes.addBetween(-3.7, 3.7, -0.04, 0.03, LOWER_FRONT, 28.2, PAINT.base);
}

function addRoofTop(boxes: BoxList) {
  const { x0, x1, z0, z1 } = ATRIUM;
  const edge = HALF_WIDTH - 0.2; // just inside the walls
  const slabs = [
    [-edge, edge, BACK + 0.2, z0],
    [-edge, edge, z1, UPPER_FRONT - 0.2],
    [-edge, x0, z0, z1],
    [x1, edge, z0, z1],
  ];
  for (const [left, right, back, front] of slabs) {
    boxes.addBetween(left, right, ROOF_HEIGHT - 0.2, ROOF_HEIGHT + 0.02, back, front, PAINT.roof);
  }

  const parapets = [
    [-HALF_WIDTH, HALF_WIDTH, BACK, BACK + 0.35],
    [-HALF_WIDTH, HALF_WIDTH, UPPER_FRONT - 0.35, UPPER_FRONT],
    [-HALF_WIDTH, 0.35 - HALF_WIDTH, BACK, UPPER_FRONT],
    [HALF_WIDTH - 0.35, HALF_WIDTH, BACK, UPPER_FRONT],
  ];
  for (const [left, right, back, front] of parapets) {
    const top = ROOF_HEIGHT + 0.75;
    boxes.addBetween(left, right, ROOF_HEIGHT, top, back, front, PAINT.cream);
    boxes.addBetween(left - 0.08, right + 0.08, top, top + 0.09, back - 0.08, front + 0.08, PAINT.steel);
  }

  // The skylight above the atrium
  boxes.addBetween(x0 - 0.3, x1 + 0.3, ROOF_HEIGHT, ROOF_HEIGHT + 0.7, z0 - 0.3, z0, PAINT.steel);
  boxes.addBetween(x0 - 0.3, x1 + 0.3, ROOF_HEIGHT, ROOF_HEIGHT + 0.7, z1, z1 + 0.3, PAINT.steel);
  boxes.addBetween(x0, x1, ROOF_HEIGHT + 0.59, ROOF_HEIGHT + 0.65, z0, z1, PAINT.clear);
  for (let x = x0; x <= x1; x += 2) {
    boxes.addBetween(x - 0.06, x + 0.06, ROOF_HEIGHT + 0.6, ROOF_HEIGHT + 0.75, z0, z1, PAINT.frame);
  }
  for (const side of SIDES) addStairHead(boxes, side);
}

// The black block with a yellow band above each staircase
function addStairHead(boxes: BoxList, side: 1 | -1) {
  const x = side * 20.5;
  const bottom = ROOF_HEIGHT + 0.02;
  boxes.addBetween(x - 4, x + 4, bottom, bottom + 3.6, -5.2, 2.2, PAINT.charcoal);
  boxes.addBetween(x - 4.05, x + 4.05, bottom + 2.15, bottom + 2.85, -5.25, 2.25, PAINT.yellow);
  boxes.addBetween(x - 4.1, x + 4.1, bottom + 3.6, bottom + 3.72, -5.3, 2.3, PAINT.steel);
  for (const z of [-17, 12]) {
    boxes.addBetween(side * 17 - 1.3, side * 17 + 1.3, ROOF_HEIGHT, ROOF_HEIGHT + 1.4, z - 0.8, z + 0.8, PAINT.steel);
  }
}

function createNameSigns(building: BuildingCode): THREE.Mesh[] {
  const letter = createSign(building, 1.5, 1.5, SIGN_BLUE);
  letter.position.set(0, 4.6, 22.63);
  const logo = createSign("IUS", 4, 1.8, "#f2f2ee");
  logo.position.set(-20.5, ROOF_HEIGHT + 4.6, 0);
  if (building === "A") return [letter, logo];

  const university = createSign("INTERNATIONAL UNIVERSITY OF SARAJEVO", 17, 1, SIGN_BLUE);
  university.position.set(15.5, 11.45, UPPER_FRONT + 0.06);
  return [letter, logo, university];
}

export type Facade = { floors: Map<number, THREE.Group>; roof: THREE.Group };

export function createFacade(building: BuildingCode): Facade {
  const floors = new Map<number, THREE.Group>();
  for (const floor of FLOORS) {
    const boxes = new BoxList();
    if (floor === -1) addBaseLevel(boxes);
    else {
      addBackAndSides(boxes, floor);
      addGlassBays(boxes, floor);
      if (floor === 0) addGroundFront(boxes);
      else if (floor === 1) addWings(boxes);
      else addUpperFront(boxes, floor);
    }
    floors.set(floor, new THREE.Group().add(...boxes.toMeshes()));
  }

  const roofBoxes = new BoxList();
  addPortal(roofBoxes);
  addRoofTop(roofBoxes);
  const roof = new THREE.Group().add(...roofBoxes.toMeshes(), ...createNameSigns(building));
  return { floors, roof };
}
