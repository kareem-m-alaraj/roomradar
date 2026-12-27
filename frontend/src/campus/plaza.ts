// The plaza between A and B. It is a raised deck: the streets around it are one floor lower.
// Positions are measured like on a map, in metres: x goes east and y goes north (y is -z in 3D).
// The outline comes from OpenStreetMap.
import * as THREE from "three";
import { STREET_LEVEL } from "./floorPlan";
import { matte, PAINT } from "./materials";
import { BoxList, createCanvas, createCanvasTexture, createSign, scatter } from "./shapes";
import { createCrowns } from "./trees";
import type { Crown } from "./trees";

type Point = [x: number, y: number];
type Area = [west: number, south: number, east: number, north: number];

const WIDTH = 124;
const LENGTH = 101;
const OUTLINE: Point[] = [[0, 0], [124, 0], [124, 50], [53, 50], [53, 101], [0, 101]];
const SUNKEN_COURTS: Area[] = [[59, 5, 68, 16], [59, 34, 68, 45]];
const DECK_TOP = -0.1;
const PIXELS_PER_METRE = 16;
const PAVING_SLAB = 1.5;
const STAIR_STEPS = 22;
const STEP_DEPTH = 0.38;
const LANDING_DEPTH = 1.4;
const UNIVERSITY_NAME = "INTERNATIONAL UNIVERSITY OF SARAJEVO";

function toVectors(points: Point[]): THREE.Vector2[] {
  return points.map(([x, y]) => new THREE.Vector2(x, y));
}

// Pale slabs with straight brown bands, and diagonals in the middle
function createPavingTexture(): THREE.Texture {
  const scale = PIXELS_PER_METRE;
  const { canvas, pen } = createCanvas(WIDTH * scale, LENGTH * scale);
  pen.fillStyle = "#c2b7a4";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  const slab = PAVING_SLAB * scale;
  for (let column = 0; column < WIDTH / PAVING_SLAB; column++) {
    for (let row = 0; row < LENGTH / PAVING_SLAB; row++) {
      const tone = 212 + Math.floor(scatter(column * 91 + row) * 18);
      pen.fillStyle = `rgb(${tone + 14} ${tone + 4} ${tone - 14})`;
      pen.fillRect(column * slab, row * slab, slab - 1, slab - 1);
    }
  }
  const drawBand = (from: Point, to: Point, color = "rgb(150 128 113)") => {
    pen.strokeStyle = color;
    pen.lineWidth = 0.8 * scale;
    pen.beginPath();
    pen.moveTo(from[0] * scale, (LENGTH - from[1]) * scale);
    pen.lineTo(to[0] * scale, (LENGTH - to[1]) * scale);
    pen.stroke();
  };
  for (const y of [4, 11, 18, 32, 39, 46]) drawBand([1.5, y], [73, y]);
  for (const x of [4, 12, 20, 28, 36, 44, 52]) drawBand([x, 1], [x, 50]);
  for (const x of [20, 36]) {
    drawBand([x - 12, 15], [x + 12, 35]);
    drawBand([x - 12, 35], [x + 12, 15]);
  }
  drawBand([9, 25], [56, 25], "rgb(74 84 92)"); // the dark line towards Building B

  const texture = createCanvasTexture(canvas);
  texture.repeat.set(1 / WIDTH, 1 / LENGTH);
  return texture;
}

function createPaving(): THREE.Mesh {
  const shape = new THREE.Shape(toVectors(OUTLINE));
  for (const [west, south, east, north] of SUNKEN_COURTS) {
    shape.holes.push(
      new THREE.Path(toVectors([[west, south], [east, south], [east, north], [west, north]])),
    );
  }
  const paving = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({ map: createPavingTexture(), roughness: 0.9 }),
  );
  paving.rotation.x = -Math.PI / 2;
  paving.position.y = -0.06;
  paving.receiveShadow = true;
  return paving;
}

// Walls on the side of A, and an open passage with pillars in front of B
function addSupports(boxes: BoxList) {
  boxes.addOnPlan([0, 0.3], [0, 50], [STREET_LEVEL, DECK_TOP], PAINT.base);
  boxes.addOnPlan([0, 54], [0, 0.3], [STREET_LEVEL, DECK_TOP], PAINT.base);
  boxes.addOnPlan([53.7, 54], [0, 50], [STREET_LEVEL, DECK_TOP], PAINT.base);
  const passageRoofs: Area[] = [
    [54, 0, 59, 50], [68, 0, 73, 50], [59, 0, 68, 5], [59, 16, 68, 34], [59, 45, 68, 50],
  ];
  for (const [west, south, east, north] of passageRoofs) {
    boxes.addOnPlan([west, east], [south, north], [-0.75, DECK_TOP], matte(0xc9c5bc));
  }
  for (const x of [58.4, 68.6]) {
    for (const y of [0.6, 10, 17, 25, 33, 40, 49.4]) {
      boxes.addOnPlan([x - 0.35, x + 0.35], [y - 0.35, y + 0.35], [STREET_LEVEL, -0.7], PAINT.base);
    }
  }
}

function addCourtTables(boxes: BoxList, parasols: BoxList) {
  for (const [west, south, , north] of SUNKEN_COURTS) {
    for (const y of [south + 3, north - 3]) {
      const x = west + 4.5;
      boxes.add(1.8, 0.75, 1.8, x, STREET_LEVEL + 0.4, -y, PAINT.timber);
      boxes.add(0.12, 2.4, 0.12, x, STREET_LEVEL + 1.2, -y, PAINT.dark);
      parasols.add(4.4, 1, 4.4, x, STREET_LEVEL + 2.7, -y, matte(0x8d4a35));
    }
  }
}

// One of the two wide staircases from the plaza down to the street
function addStaircase(boxes: BoxList, group: THREE.Group, south: number, north: number) {
  const stepHeight = -STREET_LEVEL / STAIR_STEPS;
  const half = STAIR_STEPS / 2;
  const getEdge = (step: number) => -step * STEP_DEPTH - (step >= half ? LANDING_DEPTH : 0);

  for (let step = 0; step < STAIR_STEPS; step++) {
    const top = -(step + 1) * stepHeight + 0.04;
    const extra = step * 0.09; // lower steps are a little wider
    const east = getEdge(step);
    const west = east - STEP_DEPTH - (step === half - 1 ? LANDING_DEPTH : 0);
    const width: [number, number] = [south - extra, north + extra];
    boxes.addOnPlan([west, east], width, [STREET_LEVEL, top - 0.05], matte(0x5d656b));
    boxes.addOnPlan([west, east], width, [top - 0.05, top], matte(0x8b9398));
  }

  const third = (north - south) / 3;
  const flightLength = half * STEP_DEPTH;
  const flightDrop = half * stepHeight;
  for (const y of [south + 0.3, south + third, south + 2 * third, north - 0.3]) {
    for (const firstStep of [0, half]) {
      const x = getEdge(firstStep);
      const top = -firstStep * stepHeight;
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(Math.hypot(flightLength, flightDrop), 0.07, 0.07),
        new THREE.MeshStandardMaterial({ color: PAINT.steel.color, metalness: 0.6, roughness: 0.3 }),
      );
      rail.position.set(x - flightLength / 2, top - flightDrop / 2 + 0.95, -y);
      rail.rotation.z = Math.atan2(flightDrop, flightLength);
      group.add(rail);
      for (let post = 0; post <= 4; post++) {
        const share = post / 4;
        boxes.add(0.08, 0.95, 0.08, x - flightLength * share, top - flightDrop * share + 0.45, -y, PAINT.dark);
      }
    }
  }
}

// The entrance of the canteen, under the deck between the two staircases
function addCanteen(boxes: BoxList, group: THREE.Group) {
  boxes.addOnPlan([-0.12, 0], [18, 34], [STREET_LEVEL + 0.9, -1.2], PAINT.darkGlass);
  boxes.addOnPlan([-5, 0], [21, 31], [-1.1, -0.1], PAINT.cream);
  boxes.addOnPlan([-5.2, 0], [20.8, 31.2], [-0.1, 0.08], matte(0x77828b));
  boxes.addOnPlan([-1.6, -0.2], [23.5, 28.5], [STREET_LEVEL, -1.1], PAINT.darkGlass);
  boxes.addOnPlan([-5.03, -5], [23.8, 28.2], [-1.02, -0.18], matte(0x2c3b46));
  for (const y of [22, 30]) {
    boxes.addOnPlan([-4.7, -4.1], [y - 0.3, y + 0.3], [STREET_LEVEL, -1.1], PAINT.base);
  }
  const sign = createSign("canteen", 4, 0.75, "#ffffff");
  sign.position.set(-5.05, -0.6, -26);
  sign.rotation.y = -Math.PI / 2;
  group.add(sign);
}

// --- Planters, benches, the blue board and the chessboard ---

function getPlanterPositions(): Point[] {
  const positions: Point[] = [];
  for (let x = 2.5; x < 73; x += 3.6) {
    const isBesideBoard = x >= 9 && x <= 21;
    if (!isBesideBoard) positions.push([x, 1]);
  }
  for (let x = 55; x < 72; x += 3.6) positions.push([x, 49]);
  for (const y of [1.6, 18, 21, 31, 34]) positions.push([1.4, y]);
  for (const [west, south, east, north] of SUNKEN_COURTS) {
    for (let x = west + 1.5; x < east; x += 3) positions.push([x, south - 0.7], [x, north + 0.7]);
    for (let y = south + 2.7; y < north - 1; y += 2.8) positions.push([west - 1.2, y]);
  }
  for (const distance of [8.4, 11, 13.6]) { // beside the door of A
    positions.push([26.5 - distance, 49.4], [26.5 + distance, 49.4]);
  }
  return positions;
}

function addPlanter(boxes: BoxList, crowns: Crown[], [x, y]: Point) {
  const z = -y;
  const growth = scatter(x * 3 + z);
  const height = 1.8 + growth;
  const color = growth > 0.8 ? 0x8a6a3a : 0x47743a;
  boxes.add(2.2, 0.75, 1.1, x, 0.32, z, PAINT.pale);
  boxes.add(2.35, 0.12, 1.25, x, 0.74, z, PAINT.white);
  crowns.push({ shape: "cone", width: 1.25, height: height + 0.4, x, y: 1 + height / 2, z, color });
}

function addBench(boxes: BoxList, [x, y]: Point, isAlongX: boolean) {
  const [width, depth] = isAlongX ? [2.2, 0.5] : [0.5, 2.2];
  boxes.add(width, 0.1, depth, x, 0.42, -y, PAINT.timber);
  boxes.add(width * 0.8, 0.4, depth * 0.8, x, 0.17, -y, matte(0x6f7478));
}

function addBoardAndChess(boxes: BoxList, group: THREE.Group) {
  const blue = matte(0x2463ae);
  const x = 15;
  const z = -1.4;
  boxes.add(9.6, 4, 0.5, x, 2.3, z, blue);
  boxes.add(9.62, 0.7, 0.52, x, 3.1, z, matte(0xe9f0f7));
  boxes.add(9.7, 0.15, 0.6, x, 4.35, z, matte(0x17457d));
  for (const side of [-1, 1]) {
    boxes.add(0.3, 0.5, 1.6, x + side * 4, 0.2, z, PAINT.dark);
    const sign = createSign(UNIVERSITY_NAME, 8.8, 0.55, "#ffffff");
    sign.position.set(x, 1.95, z + side * 0.28);
    sign.rotation.y = side < 0 ? Math.PI : 0;
    group.add(sign);
  }
  boxes.add(9.6, 0.03, 9.6, x, -0.03, -8, blue);
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 8; column++) {
      const paint = (row + column) % 2 ? PAINT.white : matte(0x4d87cc);
      boxes.add(1, 0.04, 1, 11.5 + column, 0, -11.5 + row, paint);
    }
  }
}

export function createPlaza(): THREE.Group {
  const group = new THREE.Group();
  const boxes = new BoxList();
  const parasols = new BoxList();
  const crowns: Crown[] = [];

  addSupports(boxes);
  addCourtTables(boxes, parasols);
  addStaircase(boxes, group, 4, 16);
  addStaircase(boxes, group, 36, 48);
  addCanteen(boxes, group);
  for (const position of getPlanterPositions()) addPlanter(boxes, crowns, position);
  for (const x of [26, 33.2, 40.4, 47.6]) addBench(boxes, [x, 2.6], true);
  for (const y of [19.5, 32.5]) addBench(boxes, [3.2, y], false);
  addBoardAndChess(boxes, group);

  return group.add(
    createPaving(),
    ...boxes.toMeshes(),
    ...parasols.toMeshes(new THREE.ConeGeometry(0.5, 1, 10)),
    createCrowns(crowns),
  );
}
